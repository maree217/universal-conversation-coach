import { spawn } from 'child_process';

console.log('Testing BlackHole audio capture...');

// Test capture from BlackHole (device 0)
const ffmpegArgs = [
  '-hide_banner',
  '-f', 'avfoundation', 
  '-i', ':0',  // BlackHole audio device
  '-ar', '48000',
  '-ac', '2',
  '-f', 's16le',
  '-t', '5',  // Record for 5 seconds
  'blackhole_test.wav'
];

console.log(`Running: ffmpeg ${ffmpegArgs.join(' ')}`);

const ffmpegProcess = spawn('ffmpeg', ffmpegArgs);

ffmpegProcess.stderr.on('data', (data) => {
  console.log(`[ffmpeg]: ${data.toString()}`);
});

ffmpegProcess.on('close', (code) => {
  if (code === 0) {
    console.log('✅ BlackHole capture successful! Check blackhole_test.wav');
  } else {
    console.log(`❌ BlackHole capture failed with code ${code}`);
    console.log('Try setting your system audio output to BlackHole and play some audio');
  }
});

console.log('Recording from BlackHole for 5 seconds...');
console.log('Make sure:');
console.log('1. System audio output is set to BlackHole 2ch');
console.log('2. Some audio is playing (YouTube, music, etc.)');
console.log('3. Or Teams call audio is routing through BlackHole');