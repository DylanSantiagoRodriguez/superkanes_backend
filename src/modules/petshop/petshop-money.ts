import { BadRequestException } from '@nestjs/common';

export function amount(value: string): bigint {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,11})$/.test(value))
    throw new BadRequestException('Importe COP entero inválido');
  return BigInt(value);
}
export function totalAmount(
  lines: { precio: string; cantidad: number }[],
): string {
  const total = lines.reduce(
    (sum, line) => sum + amount(line.precio) * BigInt(line.cantidad),
    0n,
  );
  if (total < 0n || total > 9999999999999999n)
    throw new BadRequestException('Total fuera del límite');
  return total.toString();
}
export function averageAmount(total: string, count: string): string {
  const n = BigInt(count);
  return n === 0n ? '0' : ((BigInt(total) * 2n + n) / (2n * n)).toString();
}
export function bogotaToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
  }).format(new Date());
}
