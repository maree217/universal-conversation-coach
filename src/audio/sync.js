// Simple synchronizer: receives frame events from mic & remote sources,
// buffers them by frameIndex, and when both for a given index exist, emits a paired frame.
import { EventEmitter } from 'events';

export function createSynchronizer(options = {}) {
  const emitter = new EventEmitter();
  const buffer = new Map(); // key: frameIndex, value: { mic?, remote? }
  const maxLag = options.maxLag || 50; // frames

  function ingest(frame) {
    const { frameIndex, source } = frame;
    let entry = buffer.get(frameIndex);
    if (!entry) {
      entry = {};
      buffer.set(frameIndex, entry);
    }
    entry[source] = frame;
    if (entry.mic && entry.remote) {
      emitter.emit('pair', { index: frameIndex, mic: entry.mic, remote: entry.remote });
      buffer.delete(frameIndex);
    }
    const minIndex = frameIndex - maxLag;
    for (const key of buffer.keys()) {
      if (key < minIndex) buffer.delete(key);
    }
  }

  return {
    ingest,
    on: (...args) => emitter.on(...args)
  };
}
