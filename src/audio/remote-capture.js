import { spawn } from 'child_process';
import fs from 'fs';
import { EventEmitter } from 'events';

// Utility to generate a simple WAV header for 16-bit PCM little endian
function writeWavHeader(stream, sampleRate, channels, dataLength = 0xffffffff) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(dataLength - 8, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // Audio format PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  const byteRate = sampleRate * channels * 2;
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(channels * 2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(dataLength - 44, 40);
  stream.write(header);
}

export function createRemoteCaptureStream(config, options = {}) {
  const { remoteDeviceName, sampleRate, channels } = config.audio;

  // If remoteDeviceName is numeric string, treat as index; else treat as literal name
  const deviceSpecifier = /^\d+$/.test(remoteDeviceName)
    ? `:${remoteDeviceName}` // index only (no video device)
    : `:${remoteDeviceName}`; // name path (same syntax for avfoundation)

  const ffmpegArgs = [
    '-hide_banner',
    '-f', 'avfoundation',
    '-i', deviceSpecifier,
    '-ar', sampleRate.toString(),
    '-ac', channels.toString(),
    '-f', 's16le',
    'pipe:1'
  ];

  console.log(`[remote-capture] Starting ffmpeg with args: ${ffmpegArgs.join(' ')}`);

  const ffmpegProcess = spawn('ffmpeg', ffmpegArgs);

  const writeFile = options.writeWav;
  const outputFileStream = writeFile ? fs.createWriteStream('remote_test.wav') : null;
  if (writeFile) writeWavHeader(outputFileStream, sampleRate, channels);

  const emitter = new EventEmitter();

  const frameDurationMs = options.frameDurationMs || 20;
  const bytesPerSample = 2;
  const samplesPerFrame = Math.round(sampleRate * (frameDurationMs / 1000));
  const bytesPerFrame = samplesPerFrame * channels * bytesPerSample;
  let leftover = null;
  let frameIndex = 0;
  const startTime = performance.now();

  ffmpegProcess.stdout.on('data', chunk => {
    if (writeFile) outputFileStream.write(chunk);
    let working = leftover ? Buffer.concat([leftover, chunk]) : chunk;
    while (working.length >= bytesPerFrame) {
      const frame = working.subarray(0, bytesPerFrame);
      working = working.subarray(bytesPerFrame);
      const timestampMs = startTime + (frameIndex * frameDurationMs);
      emitter.emit('frame', { pcm: frame, timestampMs, frameIndex, source: 'remote' });
      frameIndex++;
    }
    leftover = working.length ? working : null;
  });

  ffmpegProcess.stderr.on('data', (data) => {
    const s = data.toString();
    if (s.toLowerCase().includes('error')) console.error(`[ffmpeg stderr]: ${s}`);
  });

  ffmpegProcess.on('close', (code) => {
    if (code !== 0) {
      console.error(`[remote-capture] ffmpeg process exited with code ${code}`);
    } else {
      console.log('[remote-capture] ffmpeg process finished successfully.');
    }
  });

  return {
    stop: () => {
      console.log('[remote-capture] Stopping ffmpeg process...');
      ffmpegProcess.kill('SIGINT');
      if (writeFile) outputFileStream.end();
    },
    on: (...args) => emitter.on(...args),
    sampleRate,
    bytesPerFrame,
    frameDurationMs
  };
}
