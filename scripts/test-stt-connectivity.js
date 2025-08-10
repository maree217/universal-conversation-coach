// Minimal connectivity test: sends a second of silence to verify WebSocket handshake
import { AzureStreamer } from '../src/transcription/azure-streamer.js';
import { getConfig } from '../src/config/config.js';

async function main() {
  const cfg = getConfig();
  console.log('[test] Config azure.speech:', JSON.stringify(cfg.azure?.speech, null, 2));
  const stt = new AzureStreamer(cfg);
  stt.on('error', e => console.error('[connectivity error]', e));
  stt.on('interim', d => console.log('[interim]', d.text));
  stt.on('final', d => console.log('[final]', d.text));
  stt.startSession({ language: 'en-US', sampleRate: 16000 });
  // Send 50 frames (20ms each) of silence (1000ms total)
  const frameSamples = 16000 * 0.02; // 320 samples
  const bytes = frameSamples * 2; // 16-bit
  const silentFrame = Buffer.alloc(bytes, 0);
  for (let i = 0; i < 50; i++) {
    stt.pushFrame(silentFrame);
    await new Promise(r => setTimeout(r, 20));
  }
  setTimeout(() => {
    stt.stopSession();
    console.log('Connectivity test completed.');
  }, 1500);
}

main();
