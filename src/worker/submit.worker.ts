/// <reference lib="webworker" />
/** Web Worker entry: runs submissions off the main thread. */
import type { SubmitRequest, SubmitResponse } from './protocol.ts';
import { handleSubmit } from './submit.ts';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<SubmitRequest>) => void) | null;
  postMessage(msg: SubmitResponse): void;
};

scope.onmessage = (e) => handleSubmit(e.data, (msg) => scope.postMessage(msg));
