#!/usr/bin/env node
import { spawn } from 'child_process';

console.log('🔧 Audio Debug Test - Raw FFmpeg Output\n');

// Test raw audio capture with verbose output
const ffmpegArgs = ['-hide_banner', '-f', 'avfoundation', '-i', ':1', '-ar', '16000', '-ac', '1', '-t', '5', '-f', 's16le', 'pipe:1'];

console.log('Command:', 'ffmpeg', ffmpegArgs.join(' '));
console.log('\n📊 Raw audio data analysis (5 seconds):');

const ffmpegProcess = spawn('ffmpeg', ffmpegArgs);
let frameCount = 0;
let totalBytes = 0;
let maxAmplitude = 0;
let frameBuffer = Buffer.alloc(0);

ffmpegProcess.stdout.on('data', (chunk) => {
  totalBytes += chunk.length;
  frameBuffer = Buffer.concat([frameBuffer, chunk]);
  
  // Process 20ms frames (640 bytes at 16kHz mono)
  while (frameBuffer.length >= 640) {
    const frame = frameBuffer.subarray(0, 640);
    frameBuffer = frameBuffer.subarray(640);
    
    // Calculate amplitude
    let sum = 0;
    let max = 0;
    for (let i = 0; i < frame.length; i += 2) {
      const sample = Math.abs(frame.readInt16LE(i));
      sum += sample;
      max = Math.max(max, sample);
    }
    
    const avgAmplitude = sum / (frame.length / 2);
    const level = Math.floor((avgAmplitude / 32768) * 100);
    maxAmplitude = Math.max(maxAmplitude, max);
    
    if (frameCount % 25 === 0) { // Every 500ms
      const status = level > 2 ? '🎤' : '🔇';
      const bars = '█'.repeat(Math.floor(level / 5)) + '░'.repeat(20 - Math.floor(level / 5));
      console.log(`${status} Frame ${frameCount.toString().padStart(3)}: ${level.toString().padStart(2)}% [${bars}] max:${max}`);
    }
    
    frameCount++;
  }
});

ffmpegProcess.stderr.on('data', (data) => {
  console.error('FFmpeg:', data.toString().trim());
});

ffmpegProcess.on('close', (code) => {
  console.log('\n📈 Final Results:');
  console.log(`   Exit code: ${code}`);
  console.log(`   Total bytes: ${totalBytes}`);
  console.log(`   Frames processed: ${frameCount}`);
  console.log(`   Max amplitude: ${maxAmplitude}`);
  console.log(`   Duration: ~${Math.round(frameCount / 50)} seconds`);
  console.log(`   Audio detected: ${maxAmplitude > 1000 ? '✅ YES' : '❌ NO'}`);
  
  if (maxAmplitude === 0) {
    console.log('\n⚠️  No audio detected. Possible issues:');
    console.log('   • Microphone permission denied');
    console.log('   • Wrong audio device selected');
    console.log('   • Microphone muted or very quiet');
    console.log('   • System audio settings issue');
  }
});