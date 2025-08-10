import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { EventEmitter } from 'events';

export class SpeechTranscription extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.recognizer = null;
    this.isActive = false;
    this.sessionStats = {
      startTime: null,
      totalTranscripts: 0,
      interimCount: 0,
      finalCount: 0,
      errors: 0
    };
  }

  /**
   * Start single Azure Speech-to-Text session
   */
  async start() {
    if (this.isActive) {
      throw new Error('Speech transcription already active');
    }

    console.log('🎯 Starting Azure Speech transcription...');
    
    try {
      // Validate configuration
      if (!this.config.AZURE_SPEECH_KEY || !this.config.AZURE_SPEECH_REGION) {
        throw new Error('Azure Speech credentials missing in environment');
      }

      // Create Azure Speech configuration
      const speechConfig = sdk.SpeechConfig.fromSubscription(
        this.config.AZURE_SPEECH_KEY,
        this.config.AZURE_SPEECH_REGION
      );
      
      speechConfig.speechRecognitionLanguage = 'en-US';
      speechConfig.outputFormat = sdk.OutputFormat.Detailed;
      
      // Create push stream for audio input with explicit PCM format
      const audioFormat = sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1);
      const pushStream = sdk.AudioInputStream.createPushStream(audioFormat);
      const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream);
      
      // Create recognizer
      this.recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
      this.pushStream = pushStream;
      
      this.setupEventHandlers();
      
      // Start continuous recognition
      this.recognizer.startContinuousRecognitionAsync(
        () => {
          console.log('✅ Azure Speech recognition started');
          this.isActive = true;
          this.sessionStats.startTime = Date.now();
          this.emit('started');
        },
        (error) => {
          console.error('❌ Failed to start recognition:', error);
          this.sessionStats.errors++;
          this.emit('error', error);
        }
      );

    } catch (error) {
      console.error('❌ Speech transcription setup failed:', error.message);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Setup Azure Speech event handlers
   */
  setupEventHandlers() {
    // Interim results (partial transcription)
    this.recognizer.recognizing = (s, e) => {
      if (e.result.reason === sdk.ResultReason.RecognizingSpeech && e.result.text) {
        this.sessionStats.interimCount++;
        console.log(`[interim] ${e.result.text}`);
        this.emit('interim', {
          text: e.result.text,
          confidence: 0.5, // Interim results have lower confidence
          timestamp: Date.now()
        });
      }
    };

    // Final results (completed transcription)
    this.recognizer.recognized = (s, e) => {
      if (e.result.reason === sdk.ResultReason.RecognizedSpeech && e.result.text) {
        this.sessionStats.finalCount++;
        this.sessionStats.totalTranscripts++;
        
        // Extract confidence score from detailed results
        let confidence = 0.8; // Default confidence
        if (e.result.json) {
          try {
            const detailed = JSON.parse(e.result.json);
            confidence = detailed.NBest?.[0]?.Confidence || 0.8;
          } catch (err) {
            // Use default confidence if parsing fails
          }
        }
        
        console.log(`[final] "${e.result.text}" (confidence: ${Math.round(confidence * 100)}%)`);
        this.emit('final', {
          text: e.result.text,
          confidence: confidence,
          timestamp: Date.now(),
          duration: e.result.duration
        });
      } else if (e.result.reason === sdk.ResultReason.NoMatch) {
        console.log('[no match] Speech could not be recognized');
      }
    };

    // Handle errors
    this.recognizer.canceled = (s, e) => {
      console.error(`[canceled] Reason=${e.reason}: ${e.errorDetails}`);
      this.sessionStats.errors++;
      
      if (e.reason === sdk.CancellationReason.Error) {
        this.emit('error', new Error(e.errorDetails));
      }
    };

    // Session events
    this.recognizer.sessionStarted = (s, e) => {
      console.log('🔄 Speech recognition session started');
    };

    this.recognizer.sessionStopped = (s, e) => {
      console.log('⏹️  Speech recognition session stopped');
      this.isActive = false;
    };
  }

  /**
   * Push audio frame to Azure Speech with gain boost
   */
  pushAudioFrame(audioBuffer) {
    if (this.isActive && this.pushStream && audioBuffer.length > 0) {
      try {
        // Boost audio gain for quiet microphones (multiply by 4)
        const boostedBuffer = this.boostAudioGain(audioBuffer, 4);
        this.pushStream.write(boostedBuffer);
      } catch (error) {
        console.error('[pushAudioFrame] Error:', error.message);
        this.sessionStats.errors++;
      }
    }
  }

  /**
   * Boost audio gain to help Azure Speech detect quiet speech
   */
  boostAudioGain(buffer, gainMultiplier = 4) {
    const boosted = Buffer.alloc(buffer.length);
    
    for (let i = 0; i < buffer.length; i += 2) {
      let sample = buffer.readInt16LE(i);
      
      // Apply gain boost (with saturation protection)
      sample = Math.max(-32768, Math.min(32767, sample * gainMultiplier));
      
      boosted.writeInt16LE(sample, i);
    }
    
    return boosted;
  }

  /**
   * Stop transcription
   */
  async stop() {
    if (!this.isActive || !this.recognizer) {
      return;
    }

    console.log('🛑 Stopping speech transcription...');
    
    return new Promise((resolve) => {
      this.recognizer.stopContinuousRecognitionAsync(() => {
        if (this.pushStream) {
          this.pushStream.close();
        }
        if (this.recognizer) {
          this.recognizer.close();
        }
        this.isActive = false;
        console.log('✅ Speech transcription stopped');
        resolve();
      });
    });
  }

  /**
   * Get transcription statistics
   */
  getStats() {
    const runtime = this.sessionStats.startTime ? 
      Math.round((Date.now() - this.sessionStats.startTime) / 1000) : 0;
    
    return {
      ...this.sessionStats,
      runtime: runtime,
      isActive: this.isActive,
      avgTranscriptsPerMinute: runtime > 0 ? 
        Math.round((this.sessionStats.totalTranscripts * 60) / runtime) : 0
    };
  }
}