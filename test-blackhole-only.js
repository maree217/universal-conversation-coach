#!/usr/bin/env node

import { spawn } from 'child_process';

console.log('🔍 Testing BlackHole audio capture directly...');
console.log('System output should be set to Dark Star (headphones only)');
console.log('If phantom audio still appears, the issue is with BlackHole itself');

const ffmpeg = spawn('ffmpeg', [
  '-f', 'avfoundation',
  '-i', ':1',  // BlackHole 2ch
  '-ar', '16000',
  '-ac', '1', 
  '-f', 'wav',
  '-'
], { stdio: ['pipe', 'pipe', 'pipe'] });

let chunkCount = 0;
let hasData = false;

ffmpeg.stdout.on('data', (data) => {
  hasData = true;
  chunkCount++;
  if (chunkCount % 50 === 0) {
    console.log(`📞 BlackHole receiving audio: ${chunkCount} chunks`);
  }
});

ffmpeg.stderr.on('data', (data) => {
  const error = data.toString();
  if (error.includes('error') || error.includes('failed')) {
    console.log('❌ BlackHole error:', error.trim());
  }
});

console.log('Running for 10 seconds...');
console.log('If BlackHole is truly isolated, you should see NO audio chunks');

setTimeout(() => {
  ffmpeg.kill('SIGTERM');
  
  console.log('\n📊 BLACKHOLE ISOLATION TEST RESULTS:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  if (!hasData) {
    console.log('✅ BlackHole is SILENT - No phantom audio detected');
    console.log('   → The multi-output routing is the problem');
    console.log('   → Need to fix the Multi-Output Device configuration');
  } else {
    console.log('❌ BlackHole is STILL receiving phantom audio');
    console.log(`   → Received ${chunkCount} audio chunks`);
    console.log('   → Something is directly routing audio to BlackHole');
    console.log('   → Need to find what application is using BlackHole');
  }
  
  process.exit(0);
}, 10000);