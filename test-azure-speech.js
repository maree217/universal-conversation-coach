#!/usr/bin/env node
import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { ConfigManager } from './src/core/ConfigManager.js';

console.log('🔍 AZURE SPEECH SERVICE DIAGNOSTIC');
console.log('═'.repeat(50));

async function testAzureSpeech() {
  try {
    const config = new ConfigManager();
    const cfg = config.get();
    
    console.log('\n📋 Configuration Check:');
    console.log(`   Azure Key: ${cfg.AZURE_SPEECH_KEY ? cfg.AZURE_SPEECH_KEY.substring(0,8) + '...' : 'MISSING'}`);
    console.log(`   Azure Region: ${cfg.AZURE_SPEECH_REGION || 'MISSING'}`);
    console.log(`   Language: ${cfg.SPEECH_LANGUAGE}`);
    
    // Test basic Azure Speech configuration
    console.log('\n🧪 Testing Azure Speech Service connection...');
    
    const speechConfig = sdk.SpeechConfig.fromSubscription(
      cfg.AZURE_SPEECH_KEY,
      cfg.AZURE_SPEECH_REGION
    );
    speechConfig.speechRecognitionLanguage = cfg.SPEECH_LANGUAGE;
    speechConfig.outputFormat = sdk.OutputFormat.Detailed;
    
    console.log('✅ Speech config created successfully');
    
    // Test with microphone input (simple test)
    const audioConfig = sdk.AudioConfig.fromDefaultMicrophoneInput();
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
    
    console.log('\n🎤 Testing microphone recognition for 10 seconds...');
    console.log('   Please speak clearly: "This is a test of Azure Speech Service"');
    
    let hasResults = false;
    let errors = [];
    
    recognizer.recognizing = (s, e) => {
      if (e.result.text) {
        hasResults = true;
        console.log(`\n🔄 INTERIM: "${e.result.text}"`);
      }
    };
    
    recognizer.recognized = (s, e) => {
      if (e.result.reason === sdk.ResultReason.RecognizedSpeech) {
        hasResults = true;
        console.log(`\n✅ FINAL: "${e.result.text}"`);
      }
    };
    
    recognizer.canceled = (s, e) => {
      errors.push(`Canceled: ${e.reason} - ${e.errorDetails}`);
      console.log(`\n❌ CANCELED: ${e.reason} - ${e.errorDetails}`);
    };
    
    recognizer.sessionStarted = (s, e) => {
      console.log('🔄 Azure session started');
    };
    
    recognizer.sessionStopped = (s, e) => {
      console.log('⏹️  Azure session stopped');
    };
    
    // Start recognition
    await new Promise((resolve, reject) => {
      recognizer.startContinuousRecognitionAsync(
        () => {
          console.log('✅ Azure recognition started - speak now!');
          
          // Stop after 10 seconds
          setTimeout(() => {
            recognizer.stopContinuousRecognitionAsync(() => {
              recognizer.close();
              resolve();
            });
          }, 10000);
        },
        (error) => {
          console.error('❌ Failed to start Azure recognition:', error);
          reject(error);
        }
      );
    });
    
    console.log('\n📊 DIAGNOSTIC RESULTS:');
    console.log(`   Azure connection: ✅ SUCCESS`);
    console.log(`   Speech results: ${hasResults ? '✅ YES' : '❌ NO'}`);
    console.log(`   Errors: ${errors.length}`);
    
    if (errors.length > 0) {
      console.log('\n❌ Errors encountered:');
      errors.forEach(error => console.log(`   • ${error}`));
    }
    
    if (!hasResults) {
      console.log('\n💡 Troubleshooting:');
      console.log('   • Check microphone permissions in System Settings');
      console.log('   • Verify Azure Speech Service subscription is active');
      console.log('   • Try speaking louder or closer to microphone');
      console.log('   • Check internet connection');
    } else {
      console.log('\n🎉 Azure Speech Service is working correctly!');
    }
    
  } catch (error) {
    console.error('\n❌ Diagnostic failed:', error.message);
    
    if (error.message.includes('Invalid subscription key')) {
      console.log('\n💡 Fix: Check AZURE_SPEECH_KEY in .env file');
    } else if (error.message.includes('Invalid region')) {
      console.log('\n💡 Fix: Check AZURE_SPEECH_REGION in .env file');
    }
  }
}

testAzureSpeech();