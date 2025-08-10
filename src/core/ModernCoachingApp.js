import { EventEmitter } from 'events';
import { CoreAudioTapsCapture } from './CoreAudioTapsCapture.js';
import { AudioCapture } from './AudioCapture.js';
import { WhisperTranscription } from './WhisperTranscription.js';
import { SimplifiedConversationCoach } from '../guidance/simplified-conversation-coach.js';
import { WebDisplay } from '../display/WebDisplay.js';

/**
 * Modern Coaching App using Core Audio Taps (macOS 14.2+)
 * Eliminates BlackHole phantom audio issues by using native macOS APIs
 */
export class ModernCoachingApp extends EventEmitter {
  constructor(config, displayType = 'web') {
    super();
    
    this.config = config;
    this.displayType = displayType;
    
    // Core components
    this.systemAudioCapture = null;
    this.microphoneCapture = null;
    this.transcription = null;
    this.intelligence = null;
    this.display = null;
    
    this.isRunning = false;
    this.sessionStats = {
      startTime: null,
      transcripts: 0,
      coaching: 0,
      errors: 0
    };
  }

  /**
   * Initialize the coaching system
   */
  async initialize() {
    try {
      console.log('🚀 Initializing Modern Coaching System...');
      console.log('   Core Audio Taps + Microphone Capture');
      
      // Check Core Audio Taps support
      const coreAudioTaps = new CoreAudioTapsCapture();
      const support = await coreAudioTaps.isSupported();
      
      if (support.supported) {
        console.log('✅ Core Audio Taps supported');
        console.log(`   macOS: ${support.osVersion}`);
        this.systemAudioCapture = coreAudioTaps;
      } else {
        console.log('⚠️  Core Audio Taps not available, falling back to traditional capture');
        console.log(`   Reason: ${support.error || 'macOS 14.2+ required'}`);
        
        // Fallback to AudioCapture
        const { AudioCapture } = await import('./AudioCapture.js');
        this.systemAudioCapture = new AudioCapture();
      }
      
      // Microphone capture for user voice
      this.microphoneCapture = new AudioCapture();
      
      // Transcription and intelligence
      this.transcription = new WhisperTranscription(this.config);
      this.intelligence = new SimplifiedConversationCoach(this.config);
      
      // Display
      if (this.displayType === 'web') {
        this.display = new WebDisplay();
      } else {
        const { MinimalTerminalDisplay } = await import('../display/MinimalTerminalDisplay.js');
        this.display = new MinimalTerminalDisplay();
      }
      
      // Setup event handlers
      this.setupEventHandlers();
      
      console.log('✅ Modern Coaching System initialized');
      return true;
      
    } catch (error) {
      console.error('❌ Failed to initialize coaching system:', error.message);
      this.sessionStats.errors++;
      throw error;
    }
  }

  /**
   * Setup event handlers between components
   */
  setupEventHandlers() {
    let frameCount = 0;

    // System Audio → Transcription
    this.systemAudioCapture.on('audioFrame', (frame) => {
      // Label system audio clearly
      frame.source = frame.source || 'system-audio';
      frame.speaker = 'remote';
      
      this.transcription.pushAudioFrame(frame.data);
      
      // Update display every 25 frames (~1 second)
      frameCount++;
      if (frameCount % 25 === 0) {
        this.display.updateAudioLevel(frame.level || 0, 'system');
      }
      
      // Log system audio detection
      if (frame.level > 5 && frameCount % 100 === 0) {
        console.log(`📡 System audio detected: ${frame.level}% (${frame.source})`);
      }
    });

    // Microphone Audio → Transcription  
    this.microphoneCapture.on('audioFrame', (frame) => {
      // Label microphone audio clearly
      frame.source = 'microphone';
      frame.speaker = 'user';
      
      this.transcription.pushAudioFrame(frame.data);
      
      if (frameCount % 25 === 0) {
        this.display.updateAudioLevel(frame.level || 0, 'microphone');
      }
      
      // Log microphone detection
      if (frame.level > 5 && frameCount % 100 === 0) {
        console.log(`🎤 Microphone audio detected: ${frame.level}%`);
      }
    });

    // Transcription → Intelligence
    this.transcription.on('final', (result) => {
      console.log(`✅ [TRANSCRIPT]: "${result.text}"`);
      
      this.sessionStats.transcripts++;
      
      // Determine speaker (simplified - could be enhanced with voice recognition)
      const speaker = this.determineSpeaker(result.text);
      
      this.display.addTranscript(result.text, speaker);
      this.intelligence.addTranscript(result.text, speaker);
    });

    // Intelligence → Display (Coaching)
    this.intelligence.on('guidance', (guidance) => {
      console.log(`💡 [COACHING]: ${guidance.message}`);
      
      this.sessionStats.coaching++;
      this.display.showCoaching(guidance.message, guidance.persona);
    });

    // Error handling
    this.systemAudioCapture.on('error', (error) => {
      console.error('❌ System audio capture error:', error.message);
      this.sessionStats.errors++;
    });

    this.microphoneCapture.on('error', (error) => {
      console.error('❌ Microphone capture error:', error.message);
      this.sessionStats.errors++;
    });

    this.transcription.on('error', (error) => {
      console.error('❌ Transcription error:', error.message);
      this.sessionStats.errors++;
    });
  }

  /**
   * Simple speaker determination (could be enhanced)
   */
  determineSpeaker(text) {
    // This is a simplified approach
    // In a real implementation, you might use:
    // - Voice recognition
    // - Audio source analysis
    // - Conversation patterns
    
    // For now, assume shorter responses might be user
    if (text.length < 30 && (text.includes('yeah') || text.includes('okay') || text.includes('yes'))) {
      return 'user';
    }
    
    return 'remote';
  }

  /**
   * Start the coaching system
   */
  async start() {
    if (this.isRunning) {
      throw new Error('Coaching system already running');
    }

    try {
      console.log('🎬 Starting Modern Coaching System...');
      
      this.sessionStats.startTime = Date.now();
      
      // Start system audio capture (Core Audio Taps or fallback)
      console.log('🎵 Starting system audio capture...');
      await this.systemAudioCapture.start();
      
      // Start microphone capture
      console.log('🎤 Starting microphone capture...');
      await this.microphoneCapture.start();
      
      // Start transcription
      console.log('🎯 Starting transcription...');
      await this.transcription.start();
      
      // Start intelligence
      console.log('🧠 Starting conversation intelligence...');
      this.intelligence.start();
      
      // Start display
      console.log('🖥️  Starting display...');
      await this.display.start();
      
      this.isRunning = true;
      console.log('✅ Modern Coaching System is running!');
      console.log('');
      
      if (this.displayType === 'web') {
        console.log('🌐 Web interface: http://localhost:3001');
        console.log('   Open this URL for clean coaching display');
      }
      
      console.log('');
      this.emit('started');
      
    } catch (error) {
      console.error('❌ Failed to start coaching system:', error.message);
      this.sessionStats.errors++;
      await this.stop(); // Cleanup on failure
      throw error;
    }
  }

  /**
   * Stop the coaching system
   */
  async stop() {
    if (!this.isRunning) return;

    console.log('🛑 Stopping Modern Coaching System...');
    
    this.isRunning = false;
    
    // Stop components in reverse order
    if (this.display) {
      await this.display.stop();
    }
    
    if (this.intelligence) {
      this.intelligence.stop();
    }
    
    if (this.transcription) {
      await this.transcription.stop();
    }
    
    if (this.systemAudioCapture) {
      await this.systemAudioCapture.stop();
    }
    
    if (this.microphoneCapture) {
      await this.microphoneCapture.stop();
    }

    // Print session statistics
    this.printSessionStats();
    
    console.log('✅ Modern Coaching System stopped');
    this.emit('stopped');
  }

  /**
   * Print session statistics
   */
  printSessionStats() {
    const duration = this.sessionStats.startTime ? 
      Math.round((Date.now() - this.sessionStats.startTime) / 1000) : 0;
    
    console.log('');
    console.log('📊 SESSION STATISTICS:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Duration: ${duration} seconds`);
    console.log(`Transcripts: ${this.sessionStats.transcripts}`);
    console.log(`Coaching tips: ${this.sessionStats.coaching}`);
    console.log(`Errors: ${this.sessionStats.errors}`);
    
    if (this.systemAudioCapture && this.systemAudioCapture.getStats) {
      const audioStats = this.systemAudioCapture.getStats();
      console.log(`Audio chunks: ${audioStats.chunksProcessed || 'N/A'}`);
    }
    
    if (this.transcription && this.transcription.getStats) {
      const transcriptStats = this.transcription.getStats();
      console.log(`Whisper calls: ${transcriptStats.totalTranscripts || 'N/A'}`);
    }
    
    console.log('');
  }

  /**
   * Get current status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      sessionStats: this.sessionStats,
      systemAudio: this.systemAudioCapture?.getStats() || null,
      microphone: this.microphoneCapture?.getStats() || null,
      transcription: this.transcription?.getStats() || null
    };
  }
}

export default ModernCoachingApp;