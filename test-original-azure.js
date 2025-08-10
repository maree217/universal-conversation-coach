#!/usr/bin/env node
import { AzureStreamer } from './src/transcription/azure-streamer.js';
import { AudioCapture } from './src/core/AudioCapture.js';
import { getConfig } from './src/config/config.js';

console.log('🔧 ORIGINAL AZURE STREAMER TEST');
console.log('═'.repeat(50));
console.log('Testing the exact original working Azure implementation...\n');

let audioCapture, azureStreamer;
let transcriptCount = 0;

async function main() {
  try {
    const config = getConfig();
    console.log('✅ Configuration loaded\n');

    // Create original Azure streamer (exactly as used in main.js)
    azureStreamer = new AzureStreamer(config, 'mic');
    
    // Setup event handlers (exactly as in main.js)
    azureStreamer.on('interim', d => {
      console.log(`\n🔄 [INTERIM]: "${d.text}"`);
    });
    
    azureStreamer.on('final', d => {
      if (d.text.trim().length > 0) {
        transcriptCount++;
        console.log(`\n✅ [FINAL #${transcriptCount}]: "${d.text}"`);
      }
    });
    
    azureStreamer.on('error', e => {
      console.error('\n❌ Azure error:', e.message || e);
    });
    
    // Start Azure streamer (exactly as in main.js)
    azureStreamer.startSession({ language: 'en-US' });
    
    // Create audio capture
    audioCapture = new AudioCapture();
    
    // Connect audio to Azure (exactly as in main.js)
    audioCapture.on('audioFrame', frame => {
      try {
        // Use original pushFrame method with raw PCM data
        azureStreamer.pushFrame(frame.data);
      } catch (e) {
        // Swallow errors as original code does
      }
    });
    
    console.log('🎤 Starting audio capture...');
    await audioCapture.start();
    
    console.log('🗣️  READY FOR SPEECH (using original Azure implementation):');
    console.log('   This uses the EXACT same code as the working system');
    console.log('   Speak clearly for 20 seconds...\n');
    
    // Stop after 20 seconds
    setTimeout(() => {
      console.log('\n\n🛑 Stopping test...');
      
      azureStreamer.stopSession();
      audioCapture.stop();
      
      const audioStats = audioCapture.getStats();
      
      console.log('\n📊 ORIGINAL IMPLEMENTATION RESULTS:');
      console.log('━'.repeat(50));
      console.log(`Audio capture: ${audioStats.duration}s, Working: ${audioStats.isWorking ? '✅' : '❌'}`);
      console.log(`Transcripts received: ${transcriptCount}`);
      
      if (transcriptCount > 0) {
        console.log('\n🎉 SUCCESS: Original implementation works!');
        console.log('   Problem is in our refactored version.');
      } else {
        console.log('\n⚠️  SAME ISSUE: Original implementation also fails');
        console.log('   Problem may be system-level or configuration.');
      }
      
      process.exit(transcriptCount > 0 ? 0 : 1);
    }, 20000);
    
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  }
}

main();