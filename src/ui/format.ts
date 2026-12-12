import type { Failure } from '../core/score.ts';

/** Display formatting (docs/ISA.md "Scoring"). Text is upper-cased by CSS, not here. */

/** Mean cycles to 1 decimal place. */
export function formatCycles(cycles: number): string {
  return cycles.toFixed(1);
}

/** player ÷ par to 2 decimal places, e.g. "0.86×". Lower is better. */
export function formatRatio(player: number, par: number): string {
  if (par === 0) return '--';
  return `${(player / par).toFixed(2)}×`;
}

/** 1-based line number, at least two digits. */
export function lineNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

export function ticketLine(ticket: string, spec: string): string {
  return `Ticket ${ticket}: ${spec}`;
}


/** One-line reason a run failed, e.g. "output 2 should be 6, got 5". */
export function describeFailure(f: Failure): string {
  switch (f.kind) {
    case 'wrong-value':
      return `output ${f.index + 1} should be ${f.expected}, got ${f.actual}`;
    case 'missing-output':
      return `expected ${f.expectedCount} outputs, got ${f.actualCount}`;
    case 'extra-output':
      return `expected ${f.expectedCount} outputs, got ${f.actualCount}`;
    case 'timeout':
      return 'did not halt within 100,000 cycles';
  }
}

/** Match modes as players see them (docs/PLAN.md, Phase 2 "Match rules"). */
export const MODE_NAME = { race: 'Race', golf: 'Golf', budget: 'Budget' } as const;
export const MODE_RULE = {
  race: 'Fewest cycles wins',
  golf: 'Fewest instructions wins',
  budget: 'Lowest cost wins',
} as const;

/** Match points are kept in halves: 5 → "2½". */
export function formatPoints(halves: number): string {
  const whole = Math.floor(halves / 2);
  return halves % 2 === 0 ? String(whole) : whole === 0 ? '½' : `${whole}½`;
}

/** The headline for a finished match, from this player's side. */
export function matchVerdict(
  result: { winner: 'you' | 'rival' | 'draw'; resigned: 'you' | 'rival' | null },
  rival: string,
): string {
  const who = result.winner === 'you' ? 'You win the match' : result.winner === 'rival' ? `${rival} wins the match` : 'The match is drawn';
  if (result.resigned === 'you') return `${who}: you resigned`;
  if (result.resigned === 'rival') return `${who}: ${rival} resigned`;
  return who;
}
