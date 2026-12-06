import { BadRequestException } from '@nestjs/common';
import {
  Document,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
} from 'docx';
import sharp from 'sharp';
import { createHash } from 'node:crypto';

export const digest = (value: string | Buffer) =>
  createHash('sha256').update(value).digest('hex');
export interface SignatureSnapshot {
  title: string;
  lines: string[];
  document?: unknown;
  originalFile?: string;
}

export async function signatureImage(buffer?: Buffer): Promise<Buffer> {
  try {
    if (!buffer?.length || buffer.length > 1024 * 1024) throw new Error('size');
    const input = sharp(buffer, {
      limitInputPixels: 2000000,
      failOn: 'warning',
    });
    const meta = await input.metadata();
    if (
      meta.format !== 'png' ||
      (meta.pages ?? 1) !== 1 ||
      !meta.width ||
      !meta.height ||
      meta.width < 100 ||
      meta.height < 50
    )
      throw new Error('format');
    const image = await input
      .flatten({ background: '#ffffff' })
      .resize({
        width: 1200,
        height: 600,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .removeAlpha()
      .png()
      .toBuffer();
    const stats = await sharp(image).stats();
    if (
      stats.channels.every((c) => c.stdev < 2) ||
      stats.channels.every((c) => c.mean > 254.8)
    )
      throw new Error('empty');
    return image;
  } catch {
    throw new BadRequestException({
      code: 'SIGNATURE_IMAGE_INVALID',
      message:
        'Dibuja una firma visible. Se admite PNG de hasta 1 MiB y 2 megapíxeles.',
    });
  }
}

type Node = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string }[];
  content?: Node[];
};
function paragraphs(value: unknown): Paragraph[] {
  const node = value as Node | undefined;
  if (!node) return [];
  if (['paragraph', 'heading', 'codeBlock'].includes(node.type ?? '')) {
    const runs = (node.content ?? []).map(
      (n) =>
        new TextRun({
          text: n.text ?? '',
          break: n.type === 'hardBreak' ? 1 : undefined,
          bold: n.marks?.some((m) => m.type === 'bold'),
          italics: n.marks?.some((m) => m.type === 'italic'),
          underline: n.marks?.some((m) => m.type === 'underline')
            ? {}
            : undefined,
          strike: n.marks?.some((m) => m.type === 'strike'),
        }),
    );
    const align = node.attrs?.textAlign;
    return [
      new Paragraph({
        children: runs,
        heading:
          node.type === 'heading'
            ? [
                HeadingLevel.HEADING_1,
                HeadingLevel.HEADING_2,
                HeadingLevel.HEADING_3,
              ][Math.min(2, Math.max(0, Number(node.attrs?.level ?? 1) - 1))]
            : undefined,
        alignment:
          align === 'center'
            ? AlignmentType.CENTER
            : align === 'right'
              ? AlignmentType.RIGHT
              : align === 'justify'
                ? AlignmentType.JUSTIFIED
                : AlignmentType.LEFT,
      }),
    ];
  }
  if (node.type === 'listItem')
    return [
      new Paragraph({ text: '•' }),
      ...(node.content ?? []).flatMap(paragraphs),
    ];
  return (node.content ?? []).flatMap(paragraphs);
}

export async function signatureWord(
  snapshot: SignatureSnapshot,
  image: Buffer,
  signer: string,
  date: string,
  hash: string,
): Promise<Buffer> {
  const { width = 600, height = 200 } = await sharp(image).metadata();
  const scale = Math.min(320 / width, 130 / height);
  return Packer.toBuffer(
    new Document({
      creator: 'SUPERKANES',
      title: snapshot.title,
      sections: [
        {
          children: [
            new Paragraph({
              text: snapshot.title,
              heading: HeadingLevel.TITLE,
            }),
            ...snapshot.lines.flatMap((line) =>
              line.split('\n').map((text) => new Paragraph({ text })),
            ),
            ...paragraphs(snapshot.document),
            new Paragraph({
              text: 'Firma del tutor',
              heading: HeadingLevel.HEADING_2,
            }),
            new Paragraph({
              children: [
                new ImageRun({
                  type: 'png',
                  data: image,
                  transformation: {
                    width: Math.round(width * scale),
                    height: Math.round(height * scale),
                  },
                  altText: {
                    title: 'Firma del tutor',
                    description: `Firma manuscrita de ${signer}`,
                    name: 'Firma',
                  },
                }),
              ],
            }),
            new Paragraph({ text: signer }),
            new Paragraph({ text: `Fecha de firma (UTC): ${date}` }),
            new Paragraph({
              text: `SHA-256 del documento de referencia: ${hash}`,
            }),
            new Paragraph({
              text: 'Firma manuscrita capturada electrónicamente. La copia Word es editable; la evidencia original se conserva en SUPERKANES.',
            }),
          ],
        },
      ],
    }),
  );
}
