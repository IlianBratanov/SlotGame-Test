import { describe, it, expect } from 'vitest';
import { formatMoney } from './format';

describe('formatMoney', () => {
  it('always shows two decimals', () => {
    expect(formatMoney(5)).toBe('5.00');
    expect(formatMoney(0.5)).toBe('0.50');
  });

  it('groups thousands with a space', () => {
    expect(formatMoney(1000)).toBe('1 000.00');
    expect(formatMoney(1234567.891)).toBe('1 234 567.89');
  });
});
