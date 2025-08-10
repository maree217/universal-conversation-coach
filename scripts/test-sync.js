import { getConfig } from '../src/config/config.js';
import { createMicCaptureStream } from '../src/audio/mic-capture.js';
import { createRemoteCaptureStream } from '../src/audio/remote-capture.js';
import { createSynchronizer } from '../src/audio/sync.js';

const DURATION_MS = 8000;

console.log('[sync-test] Starting sync test for', DURATION_MS, 'ms');
const config = getConfig();

const mic = createMicCaptureStream(config, { frameDurationMs: 20 });
const remote = createRemoteCaptureStream(config, { frameDurationMs: 20 });
const sync = createSynchronizer();

let pairCount = 0;
let lastLog = performance.now();

mic.on('frame', f => sync.ingest(f));
remote.on('frame', f => sync.ingest(f));

sync.on('pair', ({ index, mic: m, remote: r }) => {
  pairCount++;
  const now = performance.now();
  if (now - lastLog > 1000) {
    lastLog = now;
    function rms(buf) {
      let sum = 0;
      for (let i = 0; i < buf.length; i += 2) {
        const sample = buf.readInt16LE(i);
        sum += sample * sample;
      }
      return Math.sqrt(sum / (buf.length / 2));
    }
    const micRms = rms(m.pcm).toFixed(0);
    const remoteRms = rms(r.pcm).toFixed(0);
    console.log(`[sync-test] Pairs: ${pairCount} LastFrame: ${index} RMS mic=${micRms} remote=${remoteRms}`);
  }
});

setTimeout(() => {
  console.log('[sync-test] Stopping after duration. Total pairs:', pairCount);
  mic.stop();
  remote.stop();
  process.exit(0);
}, DURATION_MS);
