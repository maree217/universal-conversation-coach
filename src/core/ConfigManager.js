import dotenv from 'dotenv';

export class ConfigManager {
  constructor() {
    // Load environment variables from .env file
    dotenv.config({ silent: true });
    this.config = this.loadConfig();
    this.validateConfig();
  }

  /**
   * Load configuration from environment variables
   */
  loadConfig() {
    return {
      // Azure Speech Service
      AZURE_SPEECH_KEY: process.env.AZURE_SPEECH_KEY,
      AZURE_SPEECH_REGION: process.env.AZURE_SPEECH_REGION,
      
      // OpenAI API
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      
      // Optional settings
      SPEECH_LANGUAGE: process.env.SPEECH_LANGUAGE || 'en-US',
      COACHING_MODEL: process.env.COACHING_MODEL || 'gpt-4',
      COACHING_ENABLED: process.env.COACHING_ENABLED !== 'false',
      
      // Audio settings
      SAMPLE_RATE: parseInt(process.env.SAMPLE_RATE) || 16000,
      AUDIO_CHANNELS: parseInt(process.env.AUDIO_CHANNELS) || 1,
      AUDIO_DEVICE: process.env.AUDIO_DEVICE || ':0', // Built-in microphone (bypass Teams device)
      
      // Debug settings
      DEBUG_AUDIO: process.env.DEBUG_AUDIO === 'true',
      DEBUG_TRANSCRIPTION: process.env.DEBUG_TRANSCRIPTION === 'true'
    };
  }

  /**
   * Validate required configuration
   */
  validateConfig() {
    const required = ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION'];
    const missing = required.filter(key => !this.config[key]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}\n` +
        'Please check your .env file or environment variables.');
    }

    // Warn about optional but recommended settings
    if (!this.config.OPENAI_API_KEY) {
      console.warn('⚠️  OPENAI_API_KEY not set - coaching features will be disabled');
    }

    console.log('✅ Configuration loaded successfully');
    console.log(`   Azure Region: ${this.config.AZURE_SPEECH_REGION}`);
    console.log(`   Speech Language: ${this.config.SPEECH_LANGUAGE}`);
    console.log(`   Coaching: ${this.config.COACHING_ENABLED ? '✅ Enabled' : '❌ Disabled'}`);
  }

  /**
   * Get configuration object
   */
  get() {
    return this.config;
  }

  /**
   * Get specific configuration value
   */
  getValue(key, defaultValue = undefined) {
    return this.config[key] || defaultValue;
  }

  /**
   * Check if coaching is available
   */
  isCoachingEnabled() {
    return this.config.COACHING_ENABLED && this.config.OPENAI_API_KEY;
  }

  /**
   * Get debug settings
   */
  getDebugFlags() {
    return {
      audio: this.config.DEBUG_AUDIO,
      transcription: this.config.DEBUG_TRANSCRIPTION
    };
  }
}