#!/usr/bin/env node

import { spawn } from 'child_process';
import { EventEmitter } from 'events';

class AudioRoutingTester extends EventEmitter {
  constructor() {
    super();
    this.micProcess = null;
    this.remoteProcess = null;
    this.isRunning = false;
  }

  async testAudioRouting() {
    console.log('\n🔧 AUDIO ROUTING TEST');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    // List available devices first
    await this.listAudioDevices();
    
    console.log('\n🎤 Testing Microphone (Device 0 - Dark Star)...');
    this.testMicrophoneCapture();
    
    await this.sleep(3000);
    
    console.log('\n📞 Testing Remote Audio (Device 1 - BlackHole)...');
    this.testRemoteCapture();
    
    console.log('\n⏱️  Running test for 15 seconds...');
    console.log('💡 Join a Teams call and speak to test both audio streams');
    console.log('🛑 Press Ctrl+C to stop\n');
    
    // Stop after 15 seconds
    setTimeout(() => {
      this.stopTest();
    }, 15000);
    
    // Handle Ctrl+C
    process.on('SIGINT', () => {
      this.stopTest();
    });
  }

  async listAudioDevices() {
    console.log('🔍 Available Audio Devices:');
    
    const ffmpegList = spawn('ffmpeg', [
      '-f', 'avfoundation',
      '-list_devices', 'true',
      '-i', ''
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    
    let deviceOutput = '';
    
    ffmpegList.stderr.on('data', (data) => {
      deviceOutput += data.toString();
    });
    
    return new Promise((resolve) => {
      ffmpegList.on('close', () => {
        // Extract and display audio input devices
        const inputMatch = deviceOutput.match(/AVFoundation audio devices:([\s\S]*?)AVFoundation video devices:/);
        if (inputMatch) {
          const audioDevices = inputMatch[1].trim();
          console.log(audioDevices);
        }
        console.log('');
        resolve();
      });
    });
  }

  testMicrophoneCapture() {
    this.micProcess = spawn('ffmpeg', [
      '-f', 'avfoundation',
      '-i', ':0',  // Device 0 (microphone)
      '-ar', '16000',
      '-ac', '1',
      '-f', 'wav',
      '-'
    ], { stdio: ['pipe', 'pipe', 'pipe'] });

    let micDataReceived = false;
    let micDataCount = 0;

    this.micProcess.stdout.on('data', (data) => {
      if (!micDataReceived) {
        console.log('✅ Microphone audio detected!');
        micDataReceived = true;
      }
      micDataCount++;
      
      if (micDataCount % 50 === 0) {
        console.log(`🎤 Mic data chunks: ${micDataCount}`);
      }
    });

    this.micProcess.stderr.on('data', (data) => {
      const error = data.toString();
      if (error.includes('error') || error.includes('failed')) {
        console.log('❌ Microphone error:', error.trim());
      }
    });
  }

  testRemoteCapture() {
    this.remoteProcess = spawn('ffmpeg', [
      '-f', 'avfoundation',
      '-i', ':1',  // Device 1 (BlackHole)
      '-ar', '16000',
      '-ac', '1',
      '-f', 'wav',
      '-'
    ], { stdio: ['pipe', 'pipe', 'pipe'] });

    let remoteDataReceived = false;
    let remoteDataCount = 0;

    this.remoteProcess.stdout.on('data', (data) => {
      if (!remoteDataReceived) {
        console.log('✅ Remote audio detected from BlackHole!');
        remoteDataReceived = true;
      }
      remoteDataCount++;
      
      if (remoteDataCount % 50 === 0) {
        console.log(`📞 Remote data chunks: ${remoteDataCount}`);
      }
    });

    this.remoteProcess.stderr.on('data', (data) => {
      const error = data.toString();
      if (error.includes('error') || error.includes('failed')) {
        console.log('❌ Remote audio error:', error.trim());
      }
    });
  }

  stopTest() {
    console.log('\n🛑 Stopping audio routing test...');
    
    if (this.micProcess) {
      this.micProcess.kill('SIGTERM');
    }
    
    if (this.remoteProcess) {
      this.remoteProcess.kill('SIGTERM');
    }
    
    console.log('\n📊 AUDIO ROUTING TEST RESULTS:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('If you saw "✅ Remote audio detected from BlackHole!" then:');
    console.log('  → Teams audio routing is working correctly');
    console.log('  → The coaching system will capture both sides');
    console.log('');
    console.log('If you only saw "✅ Microphone audio detected!" then:');
    console.log('  → You need to configure Teams to use the Multi-Output Device');
    console.log('  → Teams → Settings → Devices → Speaker: "Teams + BlackHole"');
    console.log('');
    
    process.exit(0);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Run the test
const tester = new AudioRoutingTester();
tester.testAudioRouting();