import { amount, totalAmount, averageAmount } from './petshop-money';

describe('Petshop COP exactos', () => {
  it('preserva importes mayores que Number.MAX_SAFE_INTEGER', () => {
    expect(totalAmount([{ precio: '999999999999', cantidad: 10000 }])).toBe(
      '9999999999990000',
    );
    expect(amount('999999999999')).toBe(999999999999n);
  });
  it.each(['1.00', '-1', '1e3', '', '1000000000000'])(
    'rechaza precio inválido %s',
    (value) => {
      expect(() => amount(value)).toThrow();
    },
  );
  it('rechaza total fuera del límite y redondea solo promedio half-up', () => {
    expect(() =>
      totalAmount([{ precio: '999999999999', cantidad: 10001 }]),
    ).toThrow();
    expect(averageAmount('5', '2')).toBe('3');
    expect(averageAmount('4', '3')).toBe('1');
    expect(averageAmount('0', '0')).toBe('0');
    expect(averageAmount('9999999999999999', '1')).toBe('9999999999999999');
  });
});
