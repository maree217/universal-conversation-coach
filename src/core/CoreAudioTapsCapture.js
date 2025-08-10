import { spawn } from 'child_process';
import { EventEmitter } from 'events';
import { existsSync } from 'fs';
import path from 'path';

/**
 * Modern audio capture using Core Audio Taps (macOS 14.2+)
 * Eliminates BlackHole phantom audio issues by using native macOS APIs
 */
export class CoreAudioTapsCapture extends EventEmitter {
  constructor() {
    super();
    this.isActive = false;
    this.swiftProcess = null;
    this.audioBuffer = Buffer.alloc(0);
    this.stats = {
      startTime: null,
      chunksProcessed: 0,
      bytesProcessed: 0,
      errors: 0
    };
    
    // Check for Swift binary
    this.swiftBinaryPath = this.findSwiftAudioTee();
  }

  /**
   * Find the AudioTee Swift binary
   */
  findSwiftAudioTee() {
    const possiblePaths = [
      path.join(process.cwd(), 'src/core/AudioTeeCapture.swift'),
      '/usr/local/bin/audiotee',
      path.join(process.cwd(), 'audiotee')
    ];

    for (const swiftPath of possiblePaths) {
      if (existsSync(swiftPath)) {
        return swiftPath;
      }
    }

    return null;
  }

  /**
   * Check if Core Audio Taps is available (macOS 14.2+)
   */
  async isSupported() {
    try {
      const { execSync } = await import('child_process');
      const osVersion = execSync('sw_vers -productVersion', { encoding: 'utf8' }).trim();
      const [major, minor] = osVersion.split('.').map(Number);
      
      // Require macOS 14.2+
      const isVersionSupported = major > 14 || (major === 14 && minor >= 2);
      const hasBinary = this.swiftBinaryPath !== null;
      
      return {
        supported: isVersionSupported && hasBinary,
        osVersion,
        requiredVersion: '14.2+',
        hasBinary,
        binaryPath: this.swiftBinaryPath
      };
      
    } catch (error) {
      return {
        supported: false,
        error: error.message,
        osVersion: 'unknown',
        requiredVersion: '14.2+',
        hasBinary: false
      };
    }
  }

  /**
   * Start capturing system audio using Core Audio Taps
   */
  async start() {
    if (this.isActive) {
      throw new Error('Core Audio Taps capture already active');
    }

    // Check system compatibility
    const support = await this.isSupported();
    if (!support.supported) {
      const error = new Error(`Core Audio Taps not supported: ${support.error || 'macOS 14.2+ required'}`);
      error.details = support;
      throw error;
    }

    console.log('🎵 Starting Core Audio Taps capture...');
    console.log(`   Using: ${support.binaryPath}`);
    console.log(`   macOS: ${support.osVersion} (requires 14.2+)`);

    try {
      // Compile and run Swift AudioTee if using .swift file
      if (this.swiftBinaryPath.endsWith('.swift')) {
        this.swiftProcess = spawn('swift', [this.swiftBinaryPath], {
          stdio: ['pipe', 'pipe', 'pipe']
        });
      } else {
        // Run compiled binary
        this.swiftProcess = spawn(this.swiftBinaryPath, [], {
          stdio: ['pipe', 'pipe', 'pipe']
        });
      }

      this.setupSwiftProcessHandlers();
      this.isActive = true;
      this.stats.startTime = Date.now();

      console.log('✅ Core Audio Taps capture started');
      console.log('   Capturing all system audio via native macOS APIs');
      
      this.emit('started');
      return true;

    } catch (error) {
      console.error('❌ Failed to start Core Audio Taps:', error.message);
      this.stats.errors++;
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Setup handlers for Swift AudioTee process
   */
  setupSwiftProcessHandlers() {
    if (!this.swiftProcess) return;

    let pendingData = Buffer.alloc(0);
    let expectingMetadata = true;

    this.swiftProcess.stdout.on('data', (data) => {
      pendingData = Buffer.concat([pendingData, data]);
      
      while (pendingData.length > 0) {
        if (expectingMetadata) {
          // Look for newline separator between JSON metadata and audio data
          const newlineIndex = pendingData.indexOf('\n');
          if (newlineIndex === -1) break; // Need more data
          
          try {
            const metadataJson = pendingData.slice(0, newlineIndex).toString('utf8');
            const metadata = JSON.parse(metadataJson);
            
            // Move to audio data
            pendingData = pendingData.slice(newlineIndex + 1);
            expectingMetadata = false;
            
            // We now expect audio data of size metadata.dataSize
            this.expectedAudioSize = metadata.dataSize;
            
          } catch (error) {
            console.error('❌ Failed to parse audio metadata:', error.message);
            this.stats.errors++;
            break;
          }
          
        } else {
          // Reading audio data
          if (pendingData.length >= this.expectedAudioSize) {
            const audioData = pendingData.slice(0, this.expectedAudioSize);
            pendingData = pendingData.slice(this.expectedAudioSize);
            
            // Process the audio chunk
            this.processAudioChunk(audioData);
            
            // Prepare for next metadata
            expectingMetadata = true;
            this.expectedAudioSize = 0;
          } else {
            break; // Need more data
          }
        }
      }
    });

    this.swiftProcess.stderr.on('data', (data) => {
      const message = data.toString();
      // Filter out progress messages, keep only errors
      if (!message.includes('🎤') && !message.includes('Press Ctrl+C')) {
        console.error('AudioTee:', message.trim());
        
        // If we see Swift compilation errors, this is a fallback scenario
        if (message.includes('error:') || message.includes('failed to build')) {
          console.log('⚠️  Swift compilation issues detected - will fall back to legacy capture');
        }
      }
    });

    this.swiftProcess.on('close', (code) => {
      if (code !== 0 && this.isActive) {
        console.error(`❌ AudioTee process exited with code ${code}`);
        this.stats.errors++;
      }
      this.cleanup();
    });

    this.swiftProcess.on('error', (error) => {
      console.error('❌ AudioTee process error:', error.message);
      this.stats.errors++;
      this.emit('error', error);
      this.cleanup();
    });
  }

  /**
   * Process audio chunk from Swift AudioTee
   */
  processAudioChunk(audioData) {
    if (!this.isActive) return;

    this.stats.chunksProcessed++;
    this.stats.bytesProcessed += audioData.length;

    // Emit audio data for transcription
    this.emit('audioFrame', {
      data: audioData,
      timestamp: Date.now(),
      source: 'system-audio-taps',
      level: this.calculateAudioLevel(audioData)
    });

    // Periodic stats
    if (this.stats.chunksProcessed % 100 === 0) {
      const runtime = (Date.now() - this.stats.startTime) / 1000;
      console.log(`📊 Core Audio Taps: ${this.stats.chunksProcessed} chunks, ${runtime.toFixed(1)}s runtime`);
    }
  }

  /**
   * Calculate basic audio level for monitoring
   */
  calculateAudioLevel(audioData) {
    if (audioData.length < 2) return 0;

    let sum = 0;
    const samples = audioData.length / 2; // 16-bit samples

    for (let i = 0; i < audioData.length; i += 2) {
      const sample = audioData.readInt16LE(i);
      sum += Math.abs(sample);
    }

    const average = sum / samples;
    return Math.min(100, Math.round((average / 32768) * 100));
  }

  /**
   * Stop Core Audio Taps capture
   */
  async stop() {
    if (!this.isActive) return;

    console.log('🛑 Stopping Core Audio Taps capture...');
    
    this.isActive = false;
    
    if (this.swiftProcess) {
      this.swiftProcess.kill('SIGTERM');
      
      // Give it time to clean up
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      if (!this.swiftProcess.killed) {
        this.swiftProcess.kill('SIGKILL');
      }
    }

    this.cleanup();
    console.log('✅ Core Audio Taps capture stopped');
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.isActive = false;
    this.swiftProcess = null;
    this.audioBuffer = Buffer.alloc(0);
    this.emit('stopped');
  }

  /**
   * Get capture statistics
   */
  getStats() {
    const runtime = this.stats.startTime ? 
      Math.round((Date.now() - this.stats.startTime) / 1000) : 0;

    return {
      ...this.stats,
      runtime,
      isActive: this.isActive,
      avgChunksPerSecond: runtime > 0 ? 
        Math.round(this.stats.chunksProcessed / runtime) : 0,
      mbProcessed: (this.stats.bytesProcessed / 1024 / 1024).toFixed(2)
    };
  }

  /**
   * Check if currently capturing
   */
  get active() {
    return this.isActive;
  }
}

export default CoreAudioTapsCapture;