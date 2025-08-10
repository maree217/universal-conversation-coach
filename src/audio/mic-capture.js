import { spawn } from 'child_process';
import fs from 'fs';
import { EventEmitter } from 'events';

export function createMicCaptureStream(config, options = {}) {
  const { micDeviceName, sampleRate, channels } = config.audio;
  const frameDurationMs = options.frameDurationMs || 20;
  const bytesPerSample = 2; // 16-bit
  const samplesPerFrame = Math.round(sampleRate * (frameDurationMs / 1000));
  const bytesPerFrame = samplesPerFrame * channels * bytesPerSample;

  // Use FFmpeg for reliable microphone access with device selection
  const deviceSpecifier = /^\d+$/.test(micDeviceName) 
    ? `:${micDeviceName}` 
    : `:${micDeviceName}`;

  const ffmpegArgs = [
    '-hide_banner',
    '-f', 'avfoundation',
    '-i', deviceSpecifier,
    '-ar', sampleRate.toString(),
    '-ac', channels.toString(), 
    '-f', 's16le',
    'pipe:1'
  ];

  console.log(`[mic-capture] Starting FFmpeg with: ${ffmpegArgs.join(' ')}`);
  const ffmpegProcess = spawn('ffmpeg', ffmpegArgs);

  const emitter = new EventEmitter();
  const outputFileStream = options.writeWav ? fs.createWriteStream('mic_test.wav') : null;

  let leftover = null;
  let frameIndex = 0;
  const startTime = performance.now();

  ffmpegProcess.stdout.on('data', chunk => {
    if (outputFileStream) outputFileStream.write(chunk);
    
    let working = leftover ? Buffer.concat([leftover, chunk]) : chunk;
    while (working.length >= bytesPerFrame) {
      const frame = working.subarray(0, bytesPerFrame);
      working = working.subarray(bytesPerFrame);
      const timestampMs = startTime + (frameIndex * frameDurationMs);
      emitter.emit('frame', { pcm: frame, timestampMs, frameIndex, source: 'mic' });
      frameIndex++;
    }
    leftover = working.length ? working : null;
  });

  ffmpegProcess.stderr.on('data', (data) => {
    const s = data.toString();
    if (s.toLowerCase().includes('error')) {
      console.error(`[mic-capture ffmpeg]: ${s}`);
    }
  });

  ffmpegProcess.on('close', (code) => {
    if (code !== 0) {
      console.error(`[mic-capture] FFmpeg exited with code ${code}`);
    }
    if (outputFileStream) outputFileStream.end();
  });

  console.log('[mic-capture] Mic capture started.');

  return {
    stop: () => {
      console.log('[mic-capture] Stopping mic capture...');
      ffmpegProcess.kill('SIGINT');
      if (outputFileStream) outputFileStream.end();
    },
    on: (...args) => emitter.on(...args),
    sampleRate,
    bytesPerFrame,
    frameDurationMs
  };
}