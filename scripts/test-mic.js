import { createMicCaptureStream } from '../src/audio/mic-capture.js';
import { getConfig } from '../src/config/config.js';

console.log('Starting microphone test...');
console.log('This script will record audio for a few seconds and save it to mic_test.wav.');
console.log('Please speak into your microphone.');

const config = getConfig();
const { stop } = createMicCaptureStream(config);

setTimeout(() => {
  console.log('Stopping microphone test...');
  stop();
}, 5000); // Record for 5 seconds

