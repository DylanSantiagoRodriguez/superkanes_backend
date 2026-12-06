import sharp from 'sharp';
import { unzipSync, strFromU8 } from 'fflate';
import { signatureImage, signatureWord } from './signature-document';

const sample = () =>
  sharp(
    Buffer.from(
      '<svg width="600" height="200"><rect width="600" height="200" fill="white"/><path d="M30 150 Q100 10 160 130 T350 80 L500 130" stroke="black" stroke-width="4" fill="none"/></svg>',
    ),
  )
    .png()
    .toBuffer();
describe('evidencia de firma', () => {
  it('rechaza firma vacía, archivo falso y dimensiones excesivas', async () => {
    const blank = await sharp({
      create: { width: 600, height: 200, channels: 4, background: '#ffffff00' },
    })
      .png()
      .toBuffer();
    const huge = await sharp({
      create: { width: 2000, height: 2000, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    for (const value of [
      undefined,
      blank,
      huge,
      Buffer.from('<svg/>'),
      Buffer.alloc(1024 * 1024 + 1),
    ])
      await expect(signatureImage(value)).rejects.toThrow();
  });
  it('normaliza PNG y coloca sus bytes dentro de un Word con texto y formato', async () => {
    const image = await signatureImage(await sample());
    expect((await sharp(image).metadata()).format).toBe('png');
    const buffer = await signatureWord(
      {
        title: 'Historia sintética',
        lines: ['Paciente: DEMO'],
        document: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Evaluación clínica',
                  marks: [{ type: 'bold' }],
                },
              ],
            },
          ],
        },
      },
      image,
      'Tutor DEMO',
      '2026-12-06T12:00:00Z',
      'a'.repeat(64),
    );
    const zip = unzipSync(buffer),
      xml = strFromU8(zip['word/document.xml']);
    expect(xml).toContain('Evaluación clínica');
    expect(xml).toContain('Tutor DEMO');
    expect(xml).toContain('<w:b');
    expect(xml).toContain('<w:drawing>');
    expect(xml).toContain('a'.repeat(64));
    const images = Object.entries(zip).filter(
      ([name]) => name.startsWith('word/media/') && name.endsWith('.png'),
    );
    expect(images).toHaveLength(1);
    expect(Buffer.from(images[0][1])).toEqual(image);
  });
});
