#!/usr/bin/env node

import { CoreAudioTapsCapture } from '../src/core/CoreAudioTapsCapture.js';

async function testSupport() {
  console.log('🔍 Testing Core Audio Taps Support...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  try {
    const capture = new CoreAudioTapsCapture();
    const support = await capture.isSupported();
    
    console.log('\n📊 System Information:');
    console.log(`   macOS Version: ${support.osVersion}`);
    console.log(`   Required: ${support.requiredVersion}`);
    console.log(`   Swift Binary: ${support.hasBinary ? '✅' : '❌'}`);
    console.log(`   Binary Path: ${support.binaryPath || 'Not found'}`);
    
    console.log('\n🎯 Core Audio Taps Support:');
    if (support.supported) {
      console.log('   ✅ SUPPORTED - Core Audio Taps available!');
      console.log('   🎵 Modern coaching system can use native audio capture');
      console.log('   🚀 Run: npm start');
    } else {
      console.log('   ❌ NOT SUPPORTED');
      console.log('   📱 Will fall back to legacy AudioCapture');
      console.log('   🔄 Run: npm run start:minimal');
      
      if (support.error) {
        console.log(`   💡 Reason: ${support.error}`);
      }
    }
    
    console.log('');
    
  } catch (error) {
    console.error('❌ Error testing support:', error.message);
  }
}

testSupport();