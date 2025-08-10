import { createRemoteCaptureStream } from '../src/audio/remote-capture.js';
import { getConfig } from '../src/config/config.js';

console.log('Starting remote audio test...');
console.log('This script will record 10 seconds of system audio and save it to remote_test.wav.');
console.log('Please play some audio on your system (e.g., a YouTube video).');

const config = getConfig();
const { stop } = createRemoteCaptureStream(config);

setTimeout(() => {
  console.log('Stopping remote audio test...');
  stop();
}, 10000); // Record for 10 seconds

