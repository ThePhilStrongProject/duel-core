/**
 * Promise wrapper around the submission worker. One submission at a time:
 * a new one cancels the one in flight. Cancelling terminates the worker,
 * which stops even a test that is mid-run; the next submission starts a
 * fresh worker.
 */
import type { Program } from '../core/isa.ts';
import type { Metrics, SubmissionResult, TestCase } from '../core/score.ts';
import type { SubmitRequest, SubmitResponse } from '../worker/protocol.ts';

/** The parts of a Worker the runner uses, so tests can supply a stand-in. */
export interface WorkerLike {
  onmessage: ((e: { data: SubmitResponse }) => void) | null;
  onerror: ((e: { message?: string }) => void) | null;
  postMessage(msg: SubmitRequest): void;
  terminate(): void;
}

export interface Progress {
  index: number;
  total: number;
  pass: boolean;
  cycles: number;
}

export interface SubmitOptions {
  onProgress?: (p: Progress) => void;
  signal?: AbortSignal;
}

export interface SubmitOutcome {
  result: SubmissionResult;
  /** Present when every test passed. */
  metrics: Metrics | null;
}

export function createSubmitWorker(): WorkerLike {
  return new Worker(new URL('../worker/submit.worker.ts', import.meta.url), {
    type: 'module',
    name: 'duel-core-submit',
  }) as unknown as WorkerLike;
}

const abortError = () => new DOMException('Submission cancelled', 'AbortError');

interface Pending {
  id: number;
  resolve: (o: SubmitOutcome) => void;
  reject: (e: unknown) => void;
  onProgress: ((p: Progress) => void) | undefined;
  cleanup: () => void;
}

export class SubmissionRunner {
  private worker: WorkerLike | null = null;
  private pending: Pending | null = null;
  private nextId = 1;

  constructor(private readonly createWorker: () => WorkerLike = createSubmitWorker) {}

  submit(program: Program, tests: TestCase[], opts: SubmitOptions = {}): Promise<SubmitOutcome> {
    this.cancel();
    if (opts.signal?.aborted) return Promise.reject(abortError());

    const id = this.nextId++;
    const worker = this.ensureWorker();
    return new Promise<SubmitOutcome>((resolve, reject) => {
      const onAbort = () => this.cancel();
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      this.pending = {
        id,
        resolve,
        reject,
        onProgress: opts.onProgress,
        cleanup: () => opts.signal?.removeEventListener('abort', onAbort),
      };
      worker.postMessage({ type: 'submit', id, program, tests });
    });
  }

  /** Stop the submission in flight, if any. Its promise rejects with an AbortError. */
  cancel(): void {
    const p = this.pending;
    if (p === null) return;
    this.discardWorker();
    this.settle(p, () => p.reject(abortError()));
  }

  /** Cancel and release the worker. */
  dispose(): void {
    this.cancel();
    this.discardWorker();
  }

  get busy(): boolean {
    return this.pending !== null;
  }

  private ensureWorker(): WorkerLike {
    if (this.worker !== null) return this.worker;
    const w = this.createWorker();
    w.onmessage = (e) => this.onMessage(w, e.data);
    w.onerror = (e) => this.onCrash(w, e.message ?? 'submission worker failed');
    this.worker = w;
    return w;
  }

  private discardWorker(): void {
    if (this.worker === null) return;
    this.worker.onmessage = null;
    this.worker.onerror = null;
    this.worker.terminate();
    this.worker = null;
  }

  private onMessage(from: WorkerLike, msg: SubmitResponse): void {
    const p = this.pending;
    if (from !== this.worker || p === null || msg.id !== p.id) return; // stale
    switch (msg.type) {
      case 'progress':
        p.onProgress?.({ index: msg.index, total: msg.total, pass: msg.pass, cycles: msg.cycles });
        return;
      case 'done':
        this.settle(p, () => p.resolve({ result: msg.result, metrics: msg.metrics }));
        return;
      case 'error':
        this.settle(p, () => p.reject(new Error(msg.message)));
        return;
    }
  }

  private onCrash(from: WorkerLike, message: string): void {
    if (from !== this.worker) return;
    const p = this.pending;
    this.discardWorker();
    if (p !== null) this.settle(p, () => p.reject(new Error(message)));
  }

  private settle(p: Pending, finish: () => void): void {
    if (this.pending === p) this.pending = null;
    p.cleanup();
    finish();
  }
}
