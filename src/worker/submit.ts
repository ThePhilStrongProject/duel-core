/**
 * The submission worker's logic, kept free of worker globals so it can be
 * unit-tested. Runs tests in order, posts progress after each, and stops
 * at the first failure (docs/UI.md "Debugger and submission").
 */
import { metrics, runTests } from '../core/score.ts';
import type { SubmitRequest, SubmitResponse } from './protocol.ts';

export function handleSubmit(req: SubmitRequest, post: (msg: SubmitResponse) => void): void {
  if (req?.type !== 'submit') return;
  const { id, program, tests } = req;
  try {
    const result = runTests(program, tests, (index, r) =>
      post({ type: 'progress', id, index, total: tests.length, pass: r.pass, cycles: r.cycles }),
    );
    post({ type: 'done', id, result, metrics: result.pass ? metrics(program, result.cycles) : null });
  } catch (e) {
    post({ type: 'error', id, message: e instanceof Error ? e.message : String(e) });
  }
}
