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
