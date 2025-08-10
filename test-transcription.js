#!/usr/bin/env node
import { AudioCapture } from './src/core/AudioCapture.js';
import { SpeechTranscription } from './src/core/SpeechTranscription.js';
import { ConfigManager } from './src/core/ConfigManager.js';

console.log('🎯 INTEGRATED TRANSCRIPTION TEST');
console.log('═'.repeat(50));

let audioCapture, speechTranscription, config;
let transcriptCount = 0;

async function main() {
  try {
    // Load configuration
    config = new ConfigManager();
    console.log('\n✅ Configuration loaded');

    // Create components
    audioCapture = new AudioCapture();
    speechTranscription = new SpeechTranscription(config.get());

    // Setup transcription event handlers
    speechTranscription.on('interim', (result) => {
      console.log(`\n🔄 [INTERIM]: "${result.text}"`);
    });

    speechTranscription.on('final', (result) => {
      transcriptCount++;
      console.log(`\n✅ [FINAL #${transcriptCount}]: "${result.text}"`);
      console.log(`   Confidence: ${Math.round(result.confidence * 100)}%`);
    });

    speechTranscription.on('error', (error) => {
      console.error('\n❌ Transcription error:', error.message);
    });

    // Connect audio to transcription
    audioCapture.on('audioFrame', (frame) => {
      speechTranscription.pushAudioFrame(frame.data);
    });

    // Start both systems
    console.log('\n🎤 Starting audio capture...');
    await audioCapture.start();

    console.log('🎯 Starting speech transcription...');
    await speechTranscription.start();

    console.log('\n🗣️  READY FOR SPEECH:');
    console.log('   Say: "Hello, this is a test of real-time transcription"');
    console.log('   Try: "The weather is nice today"');
    console.log('   Try: "Testing one two three"');
    console.log('\n⏱️  Test will run for 30 seconds...\n');

    // Stop after 30 seconds
    setTimeout(async () => {
      console.log('\n\n🛑 Stopping test...');
      
      await speechTranscription.stop();
      audioCapture.stop();
      
      const audioStats = audioCapture.getStats();
      const speechStats = speechTranscription.getStats();
      
      console.log('\n📊 FINAL RESULTS:');
      console.log('━'.repeat(40));
      console.log(`Audio capture:`);
      console.log(`   Duration: ${audioStats.duration} seconds`);
      console.log(`   Microphone working: ${audioStats.isWorking ? '✅' : '❌'}`);
      console.log(`   Silence ratio: ${audioStats.silenceRatio}%`);
      
      console.log(`\nTranscription:`);
      console.log(`   Final transcripts: ${speechStats.finalCount}`);
      console.log(`   Interim results: ${speechStats.interimCount}`);
      console.log(`   Errors: ${speechStats.errors}`);
      console.log(`   Rate: ${speechStats.avgTranscriptsPerMinute}/min`);
      
      if (speechStats.finalCount > 0) {
        console.log('\n🎉 SUCCESS: Real-time transcription is working!');
        console.log('   Ready for coaching integration.');
      } else if (speechStats.interimCount > 0) {
        console.log('\n⚠️  PARTIAL SUCCESS: Detected speech but no final transcripts');
        console.log('   May need to speak louder or adjust microphone.');
      } else {
        console.log('\n❌ NO TRANSCRIPTION: Speech not detected');
        console.log('   Check microphone levels and try speaking louder.');
      }
      
      process.exit(0);
    }, 30000);

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    if (error.message.includes('Azure Speech credentials')) {
      console.log('\n💡 Fix: Check your .env file contains:');
      console.log('   AZURE_SPEECH_KEY=your_key_here');
      console.log('   AZURE_SPEECH_REGION=your_region_here');
    }
    process.exit(1);
  }
}

// Graceful shutdown on Ctrl+C
process.on('SIGINT', async () => {
  console.log('\n\n⏹️  Interrupted by user');
  if (speechTranscription) await speechTranscription.stop();
  if (audioCapture) audioCapture.stop();
  process.exit(0);
});

main();