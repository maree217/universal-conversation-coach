#!/usr/bin/env node
import { AudioCapture } from './src/core/AudioCapture.js';

console.log('🎙️  SPEECH DETECTION TEST');
console.log('━'.repeat(50));
console.log('Please speak clearly into your microphone...');
console.log('This test will run for 15 seconds.\n');

const audioCapture = new AudioCapture();
let speechDetected = false;
let maxAmplitude = 0;
let speechFrames = 0;

audioCapture.on('audioFrame', (frame) => {
  if (frame.level > 1) { // Enhanced sensitivity
    speechFrames++;
    maxAmplitude = Math.max(maxAmplitude, frame.data.readInt16LE(0));
  }
  
  // Look for actual speech patterns (bursts of audio)
  if (frame.level > 2) {
    speechDetected = true;
  }
});

audioCapture.on('error', (error) => {
  console.error('\n❌ Error:', error.message);
  process.exit(1);
});

async function runSpeechTest() {
  try {
    await audioCapture.start();
    
    console.log('✅ Audio capture started');
    console.log('🗣️  Say: "Hello, this is a test of the microphone capture system"');
    console.log('⏱️  Test duration: 15 seconds\n');
    
    // Stop after 15 seconds
    setTimeout(() => {
      console.log('\n\n🛑 Test completed!');
      audioCapture.stop();
      
      const stats = audioCapture.getStats();
      console.log('\n📊 RESULTS:');
      console.log(`   Speech detected: ${speechDetected ? '✅ YES' : '❌ NO'}`);
      console.log(`   Max amplitude: ${maxAmplitude}`);
      console.log(`   Speech frames: ${speechFrames}`);
      console.log(`   Total frames: ${stats.frames}`);
      console.log(`   Speech ratio: ${Math.round((speechFrames / stats.frames) * 100)}%`);
      console.log(`   Microphone working: ${stats.isWorking ? '✅' : '❌'}`);
      
      if (speechDetected && speechFrames > 10) {
        console.log('\n🎉 SUCCESS: Ready for transcription!');
      } else {
        console.log('\n⚠️  Speech not clearly detected. Try:');
        console.log('   • Speak louder and closer to microphone');
        console.log('   • Check System Settings > Sound > Input');
        console.log('   • Increase microphone input volume');
      }
      
      process.exit(speechDetected ? 0 : 1);
    }, 15000);
    
  } catch (error) {
    console.error('\n❌ Failed to start:', error.message);
    process.exit(1);
  }
}

runSpeechTest();