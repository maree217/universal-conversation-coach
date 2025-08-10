import { EventEmitter } from 'events';
import { DualAudioCapture } from './DualAudioCapture.js';
import { WhisperTranscription } from './WhisperTranscription.js';
import { SimplifiedConversationCoach } from '../guidance/simplified-conversation-coach.js';
import { ConfigManager } from './ConfigManager.js';
import { StableTerminalDisplay } from '../display/StableTerminalDisplay.js';
import { MinimalTerminalDisplay } from '../display/MinimalTerminalDisplay.js';
import { WebDisplay } from '../display/WebDisplay.js';

export class CoachingApp extends EventEmitter {
  constructor(displayType = 'minimal') {
    super();
    this.displayType = displayType; // 'minimal', 'stable', 'web'
    this.config = null;
    this.audioCapture = null;
    this.transcription = null;
    this.intelligence = null;
    this.display = null;
    this.isRunning = false;
    this.stats = {
      startTime: null,
      transcriptCount: 0,
      coachingCount: 0,
      lastTranscript: null,
      lastCoaching: null
    };
  }

  /**
   * Initialize all components
   */
  async initialize() {
    console.log('🚀 Initializing Teams Coaching System...\n');
    
    try {
      // Load configuration
      this.config = new ConfigManager();
      const cfg = this.config.get();
      
      // Create components
      this.audioCapture = new DualAudioCapture();
      this.transcription = new WhisperTranscription(cfg);
      this.intelligence = new SimplifiedConversationCoach(cfg);
      
      // Create appropriate display
      switch (this.displayType) {
        case 'minimal':
          this.display = new MinimalTerminalDisplay();
          break;
        case 'web':
          this.display = new WebDisplay();
          break;
        case 'stable':
        default:
          this.display = new StableTerminalDisplay();
          break;
      }
      
      // Wire up the pipeline
      this.setupPipeline();
      
      console.log('✅ System initialized successfully\n');
      return true;
      
    } catch (error) {
      console.error('❌ Initialization failed:', error.message);
      throw error;
    }
  }

  /**
   * Setup component pipeline connections
   */
  setupPipeline() {
    let frameCount = 0;
    
    // Audio → Transcription (with reduced display updates)
    this.audioCapture.on('audioFrame', (frame) => {
      this.transcription.pushAudioFrame(frame.data);
      
      // Update display only every 25 frames (~1 second)
      frameCount++;
      if (frameCount % 25 === 0) {
        this.display.updateAudioLevel(frame.level, frame.data.readInt16LE(0));
      }
      
      // Log remote audio detection
      if (frame.source === 'remote' && frame.level > 1 && frameCount % 100 === 0) {
        console.log(`📞 Remote participant audio detected: ${frame.level}%`);
      }
    });
    
    // Transcription → Intelligence → Display
    this.transcription.on('final', async (result) => {
      this.stats.transcriptCount++;
      this.stats.lastTranscript = Date.now();
      
      // Display transcript
      this.display.addTranscript(result.text, 'user');
      
      // Add to conversation history
      this.intelligence.addTranscript(result.text, 'user');
      
      // Generate coaching if we have enough context
      if (this.intelligence.conversationHistory.length >= 2) {
        await this.generateCoaching();
      }
    });
    
    // Handle errors
    this.audioCapture.on('error', (error) => {
      this.display.showError('Audio Error', error.message);
    });
    
    this.transcription.on('error', (error) => {
      this.display.showError('Transcription Error', error.message);
    });
  }

  /**
   * Generate and display coaching
   */
  async generateCoaching() {
    try {
      const guidance = await this.intelligence.generateGuidance();
      
      if (guidance && guidance.guidance) {
        this.stats.coachingCount++;
        this.stats.lastCoaching = Date.now();
        
        // Display coaching with persona
        this.display.showCoaching(guidance.guidance, guidance.persona);
        
        // Emit event for external listeners
        this.emit('coaching', guidance);
      }
    } catch (error) {
      console.error('Coaching generation error:', error.message);
    }
  }

  /**
   * Start the coaching system
   */
  async start() {
    if (this.isRunning) {
      console.log('System already running');
      return;
    }
    
    console.log('🎬 Starting Teams Coaching System...\n');
    
    try {
      // Initialize if not done
      if (!this.config) {
        await this.initialize();
      }
      
      // Start components in sequence
      await this.audioCapture.start();
      await this.transcription.start();
      
      this.isRunning = true;
      this.stats.startTime = Date.now();
      
      // Start display (may be async for web display)
      await this.display.start();
      
      console.log('✅ System is running!\n');
      this.emit('started');
      
    } catch (error) {
      console.error('❌ Failed to start:', error.message);
      this.isRunning = false;
      throw error;
    }
  }

  /**
   * Stop the coaching system
   */
  async stop() {
    if (!this.isRunning) {
      return;
    }
    
    console.log('\n🛑 Stopping Teams Coaching System...');
    
    // Stop components in reverse order
    if (this.transcription) {
      await this.transcription.stop();
    }
    
    if (this.audioCapture) {
      this.audioCapture.stop();
    }
    
    if (this.display) {
      this.display.stop();
    }
    
    this.isRunning = false;
    
    // Show final statistics
    this.showFinalStats();
    
    console.log('✅ System stopped\n');
    this.emit('stopped');
  }

  /**
   * Show final session statistics
   */
  showFinalStats() {
    const runtime = this.stats.startTime ? 
      Math.round((Date.now() - this.stats.startTime) / 1000) : 0;
    
    console.log('\n📊 SESSION STATISTICS:');
    console.log('━'.repeat(40));
    console.log(`Duration: ${runtime} seconds`);
    console.log(`Transcripts: ${this.stats.transcriptCount}`);
    console.log(`Coaching tips: ${this.stats.coachingCount}`);
    console.log(`Audio stats: ${this.audioCapture?.getStats().isWorking ? '✅ Working' : '❌ Issues detected'}`);
    
    const transcriptionStats = this.transcription?.getStats();
    if (transcriptionStats) {
      console.log(`Whisper API calls: ${transcriptionStats.totalTranscripts}`);
      console.log(`Whisper errors: ${transcriptionStats.errors}`);
    }
    
    const conversationStats = this.intelligence?.getStats();
    if (conversationStats) {
      console.log(`Conversation length: ${conversationStats.totalTranscripts} exchanges`);
    }
  }

  /**
   * Get current system status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      ...this.stats,
      audioWorking: this.audioCapture?.getStats().isWorking || false,
      transcriptionActive: this.transcription?.isActive || false,
      runtime: this.stats.startTime ? 
        Math.round((Date.now() - this.stats.startTime) / 1000) : 0
    };
  }

  /**
   * Handle graceful shutdown
   */
  async shutdown() {
    console.log('\n⚠️  Shutting down gracefully...');
    await this.stop();
    process.exit(0);
  }
}