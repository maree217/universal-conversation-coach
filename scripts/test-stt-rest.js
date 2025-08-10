// Test REST-based STT (buffered approach)
import { getConfig } from '../src/config/config.js';
import { AzureRESTStreamer } from '../src/transcription/azure-rest-streamer.js';
import { createMicCaptureStream } from '../src/audio/mic-capture.js';

async function main() {
  const cfg = getConfig();
  const stt = new AzureRESTStreamer(cfg);
  
  stt.on('interim', data => {
    console.log('[rest interim]', data.text);
  });
  stt.on('final', data => {
    console.log('[rest final]', data.text, 'confidence:', data.confidence);
  });
  stt.on('error', err => {
    console.error('[rest error]', err);
  });

  console.log('Starting 5-second recording (speak now)...');
  stt.startSession({ language: 'en-US' });

  const mic = createMicCaptureStream(cfg, { durationSec: 5 });
  mic.on('frame', frame => {
    stt.pushFrame(frame.pcm);
  });
  
  mic.on('end', () => {
    console.log('Recording ended, processing...');
    stt.stopSession();
    setTimeout(() => process.exit(0), 3000);
  });
}

main().catch(console.error);
