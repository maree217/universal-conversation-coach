import { createMicCaptureStream } from '../src/audio/mic-capture.js';
import { getConfig } from '../src/config/config.js';

console.log('🔍 DEBUGGING AUDIO CAPTURE');
console.log('═'.repeat(50));

const config = getConfig();

console.log('📋 Audio Configuration:');
console.log(`Mic Device: ${config.audio.micDeviceName}`);
console.log(`Sample Rate: ${config.audio.sampleRate}`);
console.log(`Channels: ${config.audio.channels}`);

console.log('\n🎤 Testing microphone capture for 10 seconds...');
console.log('Please speak clearly into your microphone.');
console.log('This will show RAW audio data capture (not transcription).\n');

try {
  const mic = createMicCaptureStream(config);
  
  let frameCount = 0;
  let totalAudio = 0;
  let maxAmplitude = 0;
  
  mic.on('frame', (frame) => {
    frameCount++;
    
    // Calculate audio level
    const pcm = frame.pcm;
    let sum = 0;
    let max = 0;
    
    for (let i = 0; i < pcm.length; i += 2) {
      const sample = pcm.readInt16LE(i);
      const amplitude = Math.abs(sample);
      sum += amplitude;
      max = Math.max(max, amplitude);
    }
    
    const avgAmplitude = sum / (pcm.length / 2);
    totalAudio += avgAmplitude;
    maxAmplitude = Math.max(maxAmplitude, max);
    
    // Show live audio level every 50 frames (~1 second)
    if (frameCount % 50 === 0) {
      const seconds = Math.floor(frameCount / 50);
      const level = Math.floor((avgAmplitude / 32768) * 100);
      const bar = '█'.repeat(Math.floor(level / 5));
      console.log(`[${seconds}s] Audio Level: ${level.toString().padStart(2)}% ${bar}`);
    }
  });
  
  // Stop after 10 seconds
  setTimeout(() => {
    mic.stop();
    
    console.log('\n📊 CAPTURE SUMMARY:');
    console.log(`Total Frames: ${frameCount}`);
    console.log(`Max Amplitude: ${maxAmplitude} / 32768`);
    console.log(`Avg Audio Level: ${Math.floor((totalAudio / frameCount / 32768) * 100)}%`);
    
    if (maxAmplitude < 1000) {
      console.log('\n⚠️  VERY LOW AUDIO DETECTED');
      console.log('This suggests:');
      console.log('- Microphone not working');
      console.log('- Wrong audio device selected');
      console.log('- Microphone permissions denied');
    } else {
      console.log('\n✅ AUDIO CAPTURE WORKING');
      console.log('Microphone is receiving audio data properly.');
    }
    
    process.exit(0);
  }, 10000);
  
} catch (error) {
  console.error('❌ Audio capture failed:', error.message);
  process.exit(1);
}