#!/usr/bin/env node
import { AudioCapture } from './src/core/AudioCapture.js';
import { WhisperTranscription } from './src/core/WhisperTranscription.js';
import { ConfigManager } from './src/core/ConfigManager.js';

console.log('🎙️ OPENAI WHISPER TRANSCRIPTION TEST');
console.log('═'.repeat(50));

let audioCapture, whisperTranscription, config;
let transcriptCount = 0;

async function main() {
  try {
    // Load configuration
    config = new ConfigManager();
    console.log('\n✅ Configuration loaded');

    // Create components
    audioCapture = new AudioCapture();
    whisperTranscription = new WhisperTranscription(config.get());

    // Setup transcription event handlers
    whisperTranscription.on('final', (result) => {
      transcriptCount++;
      console.log(`\n✅ [TRANSCRIPT #${transcriptCount}]: "${result.text}"`);
      console.log(`   Processing time: ${result.processingTime}ms`);
    });

    whisperTranscription.on('error', (error) => {
      console.error('\n❌ Whisper error:', error.message);
    });

    // Connect audio to transcription
    audioCapture.on('audioFrame', (frame) => {
      whisperTranscription.pushAudioFrame(frame.data);
    });

    // Start both systems
    console.log('\n🎤 Starting audio capture...');
    await audioCapture.start();

    console.log('🎯 Starting Whisper transcription...');
    await whisperTranscription.start();

    console.log('\n🗣️  READY FOR SPEECH:');
    console.log('   Whisper will process audio every 5 seconds');
    console.log('   Speak naturally during your Teams call');
    console.log('   Much better with low audio levels than Azure!');
    console.log('\n⏱️  Test will run for 30 seconds...\n');

    // Stop after 30 seconds
    setTimeout(async () => {
      console.log('\n\n🛑 Stopping test...');
      
      await whisperTranscription.stop();
      audioCapture.stop();
      
      const audioStats = audioCapture.getStats();
      const whisperStats = whisperTranscription.getStats();
      
      console.log('\n📊 FINAL RESULTS:');
      console.log('━'.repeat(40));
      console.log(`Audio capture:`);
      console.log(`   Duration: ${audioStats.duration} seconds`);
      console.log(`   Microphone working: ${audioStats.isWorking ? '✅' : '❌'}`);
      console.log(`   Silence ratio: ${audioStats.silenceRatio}%`);
      
      console.log(`\nWhisper transcription:`);
      console.log(`   Total transcripts: ${whisperStats.totalTranscripts}`);
      console.log(`   Errors: ${whisperStats.errors}`);
      console.log(`   Rate: ${whisperStats.avgTranscriptsPerMinute}/min`);
      
      if (whisperStats.totalTranscripts > 0) {
        console.log('\n🎉 SUCCESS: Whisper transcription is working!');
        console.log('   OpenAI Whisper handles low audio much better than Azure.');
      } else {
        console.log('\n⚠️  NO TRANSCRIPTION: Speech not detected by Whisper');
        console.log('   Try speaking louder or check microphone.');
      }
      
      process.exit(0);
    }, 30000);

  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    if (error.message.includes('OpenAI API key')) {
      console.log('\n💡 Fix: Check your .env file contains:');
      console.log('   OPENAI_API_KEY=your_key_here');
    }
    process.exit(1);
  }
}

// Graceful shutdown on Ctrl+C
process.on('SIGINT', async () => {
  console.log('\n\n⏹️  Interrupted by user');
  if (whisperTranscription) await whisperTranscription.stop();
  if (audioCapture) audioCapture.stop();
  process.exit(0);
});

main();