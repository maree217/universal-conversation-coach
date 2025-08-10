import { spawn } from 'child_process';

console.log('🎤 MICROPHONE PERMISSIONS TEST');
console.log('═'.repeat(40));
console.log('This will test if we can access your microphone.');
console.log('You should see a macOS permission dialog if permissions are not granted.');
console.log('\nTesting for 3 seconds...\n');

// Simple FFmpeg test to trigger microphone permission dialog
const ffmpeg = spawn('ffmpeg', [
  '-f', 'avfoundation',
  '-i', ':1',  // MacBook Air Microphone
  '-t', '3',   // 3 seconds
  '-f', 'null',
  '-'
]);

ffmpeg.stderr.on('data', (data) => {
  const output = data.toString();
  console.log('[ffmpeg]:', output.trim());
});

ffmpeg.on('close', (code) => {
  if (code === 0) {
    console.log('\n✅ MICROPHONE ACCESS GRANTED');
    console.log('Permissions are working. The transcription issue is elsewhere.');
  } else {
    console.log('\n❌ MICROPHONE ACCESS DENIED');
    console.log('Please grant microphone permissions to Terminal in:');
    console.log('System Settings > Privacy & Security > Microphone');
  }
  process.exit(code);
});