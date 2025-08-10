
// Test harness for AzureStreamer (ESM)
import { getConfig } from '../src/config/config.js';
import { AzureStreamer } from '../src/transcription/azure-streamer.js';
import { createMicCaptureStream } from '../src/audio/mic-capture.js';

async function main() {
  const cfg = getConfig();
  const stt = new AzureStreamer(cfg);
  stt.on('interim', data => {
    console.log('[interim]', data.text);
  });
  stt.on('final', data => {
    console.log('[final]', data.text);
  });
  stt.on('error', err => {
    console.error('[error]', err);
  });

  stt.startSession({ language: 'en-US' });

  const mic = createMicCaptureStream(cfg, { durationSec: 10 });
  mic.on('frame', frame => {
    stt.pushFrame(frame.pcm);
  });
  mic.on('end', () => {
    stt.stopSession();
    console.log('Mic capture ended.');
  });
}

main();
