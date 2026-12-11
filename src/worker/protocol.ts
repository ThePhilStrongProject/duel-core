/** Messages between the page and the submission worker. All plain data (structured-clone safe). */
import type { Program } from '../core/isa.ts';
import type { Metrics, SubmissionResult, TestCase } from '../core/score.ts';

export interface SubmitRequest {
  type: 'submit';
  /** Chosen by the page; echoed on every response so stale replies can be ignored. */
  id: number;
  program: Program;
  tests: TestCase[];
}

export type SubmitResponse =
  | { type: 'progress'; id: number; index: number; total: number; pass: boolean; cycles: number }
  | { type: 'done'; id: number; result: SubmissionResult; metrics: Metrics | null }
  | { type: 'error'; id: number; message: string };
