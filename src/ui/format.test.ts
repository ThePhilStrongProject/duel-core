import { describe, expect, it } from 'vitest';
import { formatCycles, formatPoints, formatRatio, lineNumber, matchVerdict, ticketLine } from './format.ts';

describe('formatCycles', () => {
  it.each([
    [21, '21.0'],
    [31 / 3, '10.3'],
    [61.19, '61.2'],
    [0, '0.0'],
  ])('%d -> %s', (v, s) => expect(formatCycles(v)).toBe(s));
});

describe('formatRatio', () => {
  it.each([
    [86, 100, '0.86×'],
    [1, 1, '1.00×'],
    [3, 2, '1.50×'],
    [2, 3, '0.67×'],
  ])('%d / %d -> %s', (a, b, s) => expect(formatRatio(a, b)).toBe(s));

  it('shows a dash when par is 0', () => {
    expect(formatRatio(5, 0)).toBe('--');
  });
});

describe('lineNumber', () => {
  it('is 1-based and two digits', () => {
    expect(lineNumber(0)).toBe('01');
    expect(lineNumber(9)).toBe('10');
    expect(lineNumber(120)).toBe('121');
  });
});

describe('ticketLine', () => {
  it('joins ticket and spec', () => {
    expect(ticketLine('0042', 'Output every value doubled.')).toBe('Ticket 0042: Output every value doubled.');
  });
});

describe('formatPoints', () => {
  it('shows half points as ½', () => {
    expect([0, 1, 2, 3, 4, 21].map(formatPoints)).toEqual(['0', '½', '1', '1½', '2', '10½']);
  });
});

describe('matchVerdict', () => {
  it('names the winner and any resignation', () => {
    expect(matchVerdict({ winner: 'you', resigned: null }, 'Bob')).toBe('You win the match');
    expect(matchVerdict({ winner: 'rival', resigned: 'you' }, 'Bob')).toBe('Bob wins the match: you resigned');
    expect(matchVerdict({ winner: 'you', resigned: 'rival' }, 'Bob')).toBe('You win the match: Bob resigned');
    expect(matchVerdict({ winner: 'draw', resigned: null }, 'Bob')).toBe('The match is drawn');
  });
});
