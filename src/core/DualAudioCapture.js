import { spawn } from 'child_process';
import { EventEmitter } from 'events';

export class DualAudioCapture extends EventEmitter {
  constructor() {
    super();
    this.micProcess = null;
    this.remoteProcess = null;
    this.isCapturing = false;
    this.audioStats = {
      mic: { frames: 0, maxAmplitude: 0, silenceFrames: 0 },
      remote: { frames: 0, maxAmplitude: 0, silenceFrames: 0 }
    };
  }

  /**
   * Start dual audio capture (microphone + remote audio)
   */
  async start() {
    if (this.isCapturing) {
      throw new Error('Audio capture already running');
    }

    console.log('🎤 Starting dual audio capture...');
    console.log('   Mic: 1MORE PistonBuds (device 0)');
    console.log('   Remote: BlackHole 2ch (device 1)');
    
    // Start microphone capture (your voice)
    this.startMicCapture();
    
    // Start remote audio capture (other participants via BlackHole)
    this.startRemoteCapture();
    
    this.isCapturing = true;
    console.log('✅ Dual audio capture started');
    
    return true;
  }

  /**
   * Capture your microphone
   */
  startMicCapture() {
    const ffmpegArgs = [
      '-hide_banner',
      '-f', 'avfoundation',
      '-i', ':0', // 1MORE PistonBuds PRO Q30 (device 0)
      '-ar', '16000',
      '-ac', '1',
      '-f', 's16le',
      'pipe:1'
    ];

    console.log('[MIC] Starting capture from 1MORE PistonBuds...');
    this.micProcess = spawn('ffmpeg', ffmpegArgs);
    
    this.setupAudioProcessing(this.micProcess, 'mic');
  }

  /**
   * Capture remote audio through BlackHole
   */
  startRemoteCapture() {
    const ffmpegArgs = [
      '-hide_banner',
      '-f', 'avfoundation',
      '-i', ':1', // BlackHole 2ch (device 1)
      '-ar', '16000',
      '-ac', '1',
      '-f', 's16le',
      'pipe:1'
    ];

    console.log('[REMOTE] Starting capture from BlackHole...');
    this.remoteProcess = spawn('ffmpeg', ffmpegArgs);
    
    this.setupAudioProcessing(this.remoteProcess, 'remote');
  }

  /**
   * Setup audio processing for a stream
   */
  setupAudioProcessing(process, source) {
    const FRAME_SIZE = 640; // 20ms at 16kHz mono
    let buffer = Buffer.alloc(0);
    let frameCount = 0;

    process.stdout.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);

      // Process complete frames
      while (buffer.length >= FRAME_SIZE) {
        const frame = buffer.subarray(0, FRAME_SIZE);
        buffer = buffer.subarray(FRAME_SIZE);

        this.processAudioFrame(frame, frameCount, source);
        frameCount++;
      }
    });

    process.stderr.on('data', (data) => {
      const output = data.toString();
      if (output.includes('error') || output.includes('Error')) {
        console.error(`[${source.toUpperCase()} Error]:`, output.trim());
      }
    });

    process.on('close', (code) => {
      if (code !== 0) {
        console.error(`[${source.toUpperCase()}] Process exited with code ${code}`);
        this.emit('error', new Error(`${source} FFmpeg exited with code ${code}`));
      }
    });
  }

  /**
   * Process audio frame and calculate levels
   */
  processAudioFrame(frame, frameIndex, source) {
    // Calculate audio amplitude
    let sum = 0;
    let max = 0;

    for (let i = 0; i < frame.length; i += 2) {
      const sample = frame.readInt16LE(i);
      const amplitude = Math.abs(sample);
      sum += amplitude;
      max = Math.max(max, amplitude);
    }

    const avgAmplitude = sum / (frame.length / 2);
    const level = Math.floor((avgAmplitude / 32768) * 100);

    // Update stats
    this.audioStats[source].frames++;
    this.audioStats[source].maxAmplitude = Math.max(this.audioStats[source].maxAmplitude, max);
    
    if (level < 1) {
      this.audioStats[source].silenceFrames++;
    }

    // Emit audio frame with source identification
    this.emit('audioFrame', {
      data: frame,
      level: level,
      source: source, // 'mic' or 'remote'
      timestamp: Date.now(),
      frameIndex: frameIndex
    });

    // Log if we're getting audio from remote
    if (source === 'remote' && level > 1 && frameIndex % 50 === 0) {
      console.log(`📞 [REMOTE AUDIO] Level: ${level}% - Capturing Teams/call audio`);
    }
  }

  /**
   * Stop audio capture
   */
  stop() {
    if (this.micProcess && this.isCapturing) {
      console.log('\n🛑 Stopping dual audio capture...');
      this.micProcess.kill('SIGINT');
      this.remoteProcess.kill('SIGINT');
      this.isCapturing = false;
    }
  }

  /**
   * Get current audio statistics
   */
  getStats() {
    return {
      mic: {
        ...this.audioStats.mic,
        silenceRatio: Math.round((this.audioStats.mic.silenceFrames / Math.max(this.audioStats.mic.frames, 1)) * 100),
        isWorking: this.audioStats.mic.maxAmplitude > 100
      },
      remote: {
        ...this.audioStats.remote,
        silenceRatio: Math.round((this.audioStats.remote.silenceFrames / Math.max(this.audioStats.remote.frames, 1)) * 100),
        isWorking: this.audioStats.remote.maxAmplitude > 100
      }
    };
  }
}