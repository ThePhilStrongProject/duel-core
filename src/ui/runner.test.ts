import { describe, expect, it, vi } from 'vitest';
import { assemble } from '../core/assembler.ts';
import type { Program } from '../core/isa.ts';
import type { TestCase } from '../core/score.ts';
import type { SubmitRequest, SubmitResponse } from '../worker/protocol.ts';
import { handleSubmit } from '../worker/submit.ts';
import { type Progress, SubmissionRunner, type WorkerLike } from './runner.ts';

function asm(text: string): Program {
  const r = assemble(text);
  if ('errors' in r) throw new Error(JSON.stringify(r.errors));
  return r.program;
}

const DOUBLE = asm('loop: IN A\nADD A, A\nOUT A\nJMP loop');
const TESTS: TestCase[] = [
  { input: [3], expected: [6] },
  { input: [], expected: [] },
];

/**
 * Stands in for a Web Worker: runs the real handler, delivering each
 * message on its own macrotask like a real worker would.
 */
class ShimWorker implements WorkerLike {
  onmessage: ((e: { data: SubmitResponse }) => void) | null = null;
  onerror: ((e: { message?: string }) => void) | null = null;
  terminated = false;
  received: SubmitRequest[] = [];
  /** When set, hold messages instead of delivering them. */
  paused = false;
  private held: SubmitResponse[] = [];

  postMessage(msg: SubmitRequest): void {
    this.received.push(msg);
    handleSubmit(msg, (m) => {
      if (this.paused) this.held.push(m);
      else setTimeout(() => this.deliver(m), 0);
    });
  }

  release(): void {
    this.paused = false;
    for (const m of this.held.splice(0)) setTimeout(() => this.deliver(m), 0);
  }

  crash(message: string): void {
    this.onerror?.({ message });
  }

  terminate(): void {
    this.terminated = true;
  }

  private deliver(m: SubmitResponse): void {
    if (!this.terminated) this.onmessage?.({ data: m });
  }
}

function setup() {
  const workers: ShimWorker[] = [];
  const runner = new SubmissionRunner(() => {
    const w = new ShimWorker();
    workers.push(w);
    return w;
  });
  return { runner, workers };
}

describe('SubmissionRunner', () => {
  it('resolves with the result and metrics, and reports progress per test', async () => {
    const { runner } = setup();
    const progress: Progress[] = [];
    const outcome = await runner.submit(DOUBLE, TESTS, { onProgress: (p) => progress.push(p) });
    expect(outcome).toEqual({
      result: { pass: true, cycles: [5, 1] },
      metrics: { cycles: 3, totalCycles: 6, testCount: 2, size: 4, cost: 4 },
    });
    expect(progress).toEqual([
      { index: 0, total: 2, pass: true, cycles: 5 },
      { index: 1, total: 2, pass: true, cycles: 1 },
    ]);
  });

  it('resolves with the first failure', async () => {
    const { runner } = setup();
    const outcome = await runner.submit(asm('x: JMP x'), TESTS);
    expect(outcome.result).toMatchObject({ pass: false, testIndex: 0, failure: { kind: 'timeout' } });
    expect(outcome.metrics).toBeNull();
  });

  it('reuses one worker across submissions', async () => {
    const { runner, workers } = setup();
    await runner.submit(DOUBLE, TESTS);
    await runner.submit(DOUBLE, TESTS);
    expect(workers).toHaveLength(1);
    expect(workers[0]!.received.map((r) => r.id)).toEqual([1, 2]);
  });

  it('rejects worker-side errors', async () => {
    const { runner } = setup();
    const bad: Program = { instructions: [{ op: 'JMP', args: [{ kind: 'target', index: 9 }] }], labels: {} };
    await expect(runner.submit(bad, TESTS)).rejects.toThrow(/invalid program/i);
  });

  it('cancel() terminates the worker and rejects with AbortError; the next submit uses a fresh worker', async () => {
    const { runner, workers } = setup();
    workers.length = 0;
    const p = runner.submit(DOUBLE, TESTS);
    workers[0]!.paused = true;
    runner.cancel();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(workers[0]!.terminated).toBe(true);
    await expect(runner.submit(DOUBLE, TESTS)).resolves.toMatchObject({ result: { pass: true } });
    expect(workers).toHaveLength(2);
  });

  it('an AbortSignal cancels the submission', async () => {
    const { runner, workers } = setup();
    const ctrl = new AbortController();
    const onProgress = vi.fn();
    const p = runner.submit(DOUBLE, TESTS, { signal: ctrl.signal, onProgress });
    workers[0]!.paused = true;
    ctrl.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    workers[0]!.release();
    await new Promise((r) => setTimeout(r, 5));
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('an already-aborted signal rejects without starting a worker', async () => {
    const { runner, workers } = setup();
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(runner.submit(DOUBLE, TESTS, { signal: ctrl.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(workers).toHaveLength(0);
  });

  it('a new submission cancels the one in flight', async () => {
    const { runner } = setup();
    const first = runner.submit(DOUBLE, TESTS);
    const second = runner.submit(DOUBLE, TESTS);
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await expect(second).resolves.toMatchObject({ result: { pass: true } });
  });

  it('rejects when the worker crashes, and recovers with a fresh worker', async () => {
    const { runner, workers } = setup();
    const p = runner.submit(DOUBLE, TESTS);
    workers[0]!.paused = true;
    workers[0]!.crash('boom');
    await expect(p).rejects.toThrow(/boom/);
    expect(workers[0]!.terminated).toBe(true);
    await expect(runner.submit(DOUBLE, TESTS)).resolves.toMatchObject({ result: { pass: true } });
    expect(workers).toHaveLength(2);
  });

  it('ignores stale messages from a cancelled submission', async () => {
    const { runner, workers } = setup();
    const first = runner.submit(DOUBLE, TESTS);
    first.catch(() => undefined);
    const w = workers[0]!;
    // Simulate a late message for submission 1 arriving after submission 2 starts.
    w.paused = true;
    const second = runner.submit(DOUBLE, TESTS);
    w.onmessage?.({ data: { type: 'error', id: 1, message: 'late' } });
    w.release();
    await expect(second).resolves.toMatchObject({ result: { pass: true } });
  });

  it('dispose() terminates the worker and cancels any submission', async () => {
    const { runner, workers } = setup();
    const p = runner.submit(DOUBLE, TESTS);
    workers[0]!.paused = true;
    runner.dispose();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(workers[0]!.terminated).toBe(true);
  });
});
