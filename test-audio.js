#!/usr/bin/env node
import { AudioCapture } from './src/core/AudioCapture.js';

console.log('🧪 Testing simplified AudioCapture system...\n');

const audioCapture = new AudioCapture();

// Test microphone capture with validation
audioCapture.on('audioFrame', (frame) => {
  // Don't spam with individual frames, just verify we're getting data
  if (frame.level > 2) {
    // Only log when we detect actual speech
  }
});

audioCapture.on('error', (error) => {
  console.error('\n❌ Audio capture error:', error.message);
  process.exit(1);
});

async function runTest() {
  try {
    console.log('Phase 1: Testing microphone access...');
    await audioCapture.start();
    
    console.log('\n✅ Audio capture started successfully!');
    console.log('🎙️  Speak into your microphone to see audio levels...');
    console.log('📊 Stats will be displayed every second');
    console.log('⏹️  Press Ctrl+C to stop\n');
    
    // Display stats every 5 seconds
    const statsInterval = setInterval(() => {
      const stats = audioCapture.getStats();
      console.log(`\n📈 Audio Stats: ${stats.duration}s | Silence: ${stats.silenceRatio}% | Working: ${stats.isWorking ? '✅' : '❌'}`);
    }, 5000);
    
    // Graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n\n🛑 Stopping test...');
      clearInterval(statsInterval);
      audioCapture.stop();
      
      const finalStats = audioCapture.getStats();
      console.log('\n📊 Final Statistics:');
      console.log(`   Duration: ${finalStats.duration} seconds`);
      console.log(`   Total frames: ${finalStats.frames}`);
      console.log(`   Silence ratio: ${finalStats.silenceRatio}%`);
      console.log(`   Microphone working: ${finalStats.isWorking ? '✅ YES' : '❌ NO'}`);
      console.log(`   Max amplitude: ${finalStats.maxAmplitude}`);
      
      if (finalStats.isWorking) {
        console.log('\n✅ PASS: Microphone capture is working correctly!');
        console.log('   Ready for transcription integration.');
      } else {
        console.log('\n❌ FAIL: Microphone not detecting speech properly.');
        console.log('   Check: System Settings > Privacy & Security > Microphone');
      }
      
      process.exit(0);
    });
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

runTest();