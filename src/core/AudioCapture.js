import { spawn } from 'child_process';
import { EventEmitter } from 'events';

export class AudioCapture extends EventEmitter {
  constructor() {
    super();
    this.ffmpegProcess = null;
    this.isCapturing = false;
    this.audioStats = {
      frames: 0,
      maxAmplitude: 0,
      avgAmplitude: 0,
      silenceFrames: 0
    };
  }

  /**
   * Start microphone capture with validation
   */
  async start() {
    if (this.isCapturing) {
      throw new Error('Audio capture already running');
    }

    console.log('🎤 Starting microphone capture...');
    
    // Test microphone access first
    const microphoneWorking = await this.testMicrophone();
    if (!microphoneWorking) {
      throw new Error('Microphone not accessible or not working');
    }

    const ffmpegArgs = [
      '-hide_banner',
      '-f', 'avfoundation',
      '-i', ':2', // MacBook Air Microphone (audio device 2)
      '-ar', '16000', // 16kHz for Azure Speech
      '-ac', '1', // Mono
      '-f', 's16le',
      'pipe:1'
    ];

    console.log(`[AudioCapture] Starting: ffmpeg ${ffmpegArgs.join(' ')}`);
    this.ffmpegProcess = spawn('ffmpeg', ffmpegArgs);

    this.setupAudioProcessing();
    this.isCapturing = true;
    
    console.log('✅ Microphone capture started');
    return true;
  }

  /**
   * Test if microphone is working
   */
  async testMicrophone() {
    console.log('🧪 Testing microphone access...');
    
    return new Promise((resolve) => {
      const testArgs = [
        '-hide_banner',
        '-f', 'avfoundation',
        '-i', ':2', // MacBook Air Microphone (audio device 2)
        '-t', '1', // 1 second test
        '-f', 'null',
        '-'
      ];

      const testProcess = spawn('ffmpeg', testArgs);
      let hasAudio = false;

      testProcess.stderr.on('data', (data) => {
        const output = data.toString();
        if (output.includes('Stream #0:0: Audio:')) {
          hasAudio = true;
        }
      });

      testProcess.on('close', (code) => {
        if (code === 0 && hasAudio) {
          console.log('✅ Microphone test passed');
          resolve(true);
        } else {
          console.log('❌ Microphone test failed');
          console.log('Check: System Settings > Privacy & Security > Microphone');
          resolve(false);
        }
      });
    });
  }

  /**
   * Setup audio processing and validation
   */
  setupAudioProcessing() {
    const FRAME_SIZE = 640; // 20ms at 16kHz mono (16000 * 0.02 * 2 bytes)
    let buffer = Buffer.alloc(0);
    let frameCount = 0;

    this.ffmpegProcess.stdout.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);

      // Process complete frames
      while (buffer.length >= FRAME_SIZE) {
        const frame = buffer.subarray(0, FRAME_SIZE);
        buffer = buffer.subarray(FRAME_SIZE);

        this.processAudioFrame(frame, frameCount);
        frameCount++;
      }
    });

    this.ffmpegProcess.stderr.on('data', (data) => {
      const error = data.toString();
      if (error.includes('error') || error.includes('Error')) {
        console.error('[AudioCapture Error]:', error.trim());
        this.emit('error', new Error(error));
      }
    });

    this.ffmpegProcess.on('close', (code) => {
      if (code !== 0) {
        console.error(`[AudioCapture] Process exited with code ${code}`);
        this.emit('error', new Error(`FFmpeg exited with code ${code}`));
      }
      this.isCapturing = false;
    });
  }

  /**
   * Process audio frame and calculate levels
   */
  processAudioFrame(frame, frameIndex) {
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
    this.audioStats.frames++;
    this.audioStats.maxAmplitude = Math.max(this.audioStats.maxAmplitude, max);
    this.audioStats.avgAmplitude = (this.audioStats.avgAmplitude + avgAmplitude) / 2;

    if (level < 1) {
      this.audioStats.silenceFrames++;
    }

    // Visual feedback disabled - handled by display system
    // Reduces terminal spam

    // Emit audio frame for transcription
    this.emit('audioFrame', {
      data: frame,
      level: level,
      timestamp: Date.now(),
      frameIndex: frameIndex
    });

    // Warn if too much silence
    if (frameIndex > 0 && frameIndex % 250 === 0) { // Every 5 seconds
      const silenceRatio = this.audioStats.silenceFrames / this.audioStats.frames;
      if (silenceRatio > 0.9) {
        console.log('⚠️  Mostly silence detected - check microphone');
      }
    }
  }

  /**
   * Display visual audio level feedback
   */
  displayAudioLevel(level, rawAmplitude) {
    // Boost sensitivity for very quiet microphones
    const boostedLevel = Math.min(100, level * 5); // 5x sensitivity boost
    const bars = Math.floor(boostedLevel / 5);
    const visualization = '█'.repeat(bars) + '░'.repeat(20 - bars);
    const status = rawAmplitude > 100 ? '🎤' : '🔇'; // Use raw amplitude for status
    
    // Clear line and show audio level
    process.stdout.write(`\r${status} Audio: ${boostedLevel.toString().padStart(2)}% [${visualization}] (raw: ${rawAmplitude})`);
    
    if (rawAmplitude < 100) {
      process.stdout.write(' (Very quiet - check mic level)');
    } else if (rawAmplitude > 5000) {
      process.stdout.write(' (Good level - speech detected!)');
    }
  }

  /**
   * Stop audio capture
   */
  stop() {
    if (this.ffmpegProcess && this.isCapturing) {
      console.log('\n🛑 Stopping audio capture...');
      this.ffmpegProcess.kill('SIGINT');
      this.isCapturing = false;
    }
  }

  /**
   * Get current audio statistics
   */
  getStats() {
    const silenceRatio = this.audioStats.silenceFrames / Math.max(this.audioStats.frames, 1);
    return {
      ...this.audioStats,
      silenceRatio: Math.round(silenceRatio * 100),
      isWorking: silenceRatio < 0.8,
      duration: Math.round(this.audioStats.frames / 50) // seconds
    };
  }
}