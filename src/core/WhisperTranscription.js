import OpenAI from 'openai';
import { EventEmitter } from 'events';
import fs from 'fs';
import { spawn } from 'child_process';

export class WhisperTranscription extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.openai = new OpenAI({
      apiKey: config.OPENAI_API_KEY
    });
    this.isActive = false;
    this.audioBuffer = Buffer.alloc(0);
    this.sessionStats = {
      startTime: null,
      totalTranscripts: 0,
      errors: 0,
      lastTranscriptTime: null
    };
    this.processingInterval = null;
    this.CHUNK_DURATION_MS = 5000; // Process every 5 seconds for near real-time
  }

  /**
   * Start Whisper transcription session
   */
  async start() {
    if (this.isActive) {
      throw new Error('Whisper transcription already active');
    }

    console.log('🎯 Starting OpenAI Whisper transcription...');
    
    if (!this.config.OPENAI_API_KEY) {
      throw new Error('OpenAI API key missing in environment');
    }

    this.isActive = true;
    this.sessionStats.startTime = Date.now();
    this.audioBuffer = Buffer.alloc(0);

    // Process audio chunks periodically for near real-time transcription
    this.processingInterval = setInterval(() => {
      if (this.audioBuffer.length > 0) {
        this.processAudioChunk();
      }
    }, this.CHUNK_DURATION_MS);

    console.log('✅ Whisper transcription started');
    console.log(`   Processing chunks every ${this.CHUNK_DURATION_MS/1000} seconds`);
    this.emit('started');
  }

  /**
   * Push audio frame to buffer
   */
  pushAudioFrame(audioBuffer) {
    if (this.isActive && audioBuffer.length > 0) {
      // Accumulate audio in buffer
      this.audioBuffer = Buffer.concat([this.audioBuffer, audioBuffer]);
    }
  }

  /**
   * Process accumulated audio chunk with Whisper
   */
  async processAudioChunk() {
    if (this.audioBuffer.length < 16000) { // Need at least 1 second of audio
      return;
    }

    try {
      const audioToProcess = this.audioBuffer;
      this.audioBuffer = Buffer.alloc(0); // Clear buffer for next chunk

      // Create temporary WAV file for Whisper API
      const tempFile = `/tmp/whisper_${Date.now()}.wav`;
      await this.createWavFile(audioToProcess, tempFile);

      // Send to Whisper API
      console.log('🔄 Processing audio chunk with Whisper...');
      const startTime = Date.now();

      const transcription = await this.openai.audio.transcriptions.create({
        file: fs.createReadStream(tempFile),
        model: 'whisper-1',
        language: 'en',
        prompt: 'This is a natural conversation between people.',
        temperature: 0.2 // Lower temperature for more accurate transcription
      });

      const processingTime = Date.now() - startTime;

      // Clean up temp file
      fs.unlinkSync(tempFile);

      if (transcription.text && transcription.text.trim().length > 0) {
        const text = transcription.text.trim();
        
        // Filter out Microsoft spam transcripts
        if (this.isSpamTranscript(text)) {
          console.log(`🚫 [WHISPER SPAM FILTERED]: "${text}"`);
          return; // Skip this transcript entirely
        }
        
        this.sessionStats.totalTranscripts++;
        this.sessionStats.lastTranscriptTime = Date.now();
        
        console.log(`✅ [WHISPER ${processingTime}ms]: "${text}"`);
        
        this.emit('final', {
          text: text,
          confidence: 0.95, // Whisper generally has high accuracy
          timestamp: Date.now(),
          processingTime: processingTime
        });
      } else {
        console.log('🔇 [WHISPER]: No speech detected in chunk');
      }

    } catch (error) {
      console.error('❌ Whisper processing error:', error.message);
      this.sessionStats.errors++;
      this.emit('error', error);
    }
  }

  /**
   * Check if transcript is spam from background Microsoft content
   */
  isSpamTranscript(text) {
    const normalizedText = text.toLowerCase().trim();
    
    // AGGRESSIVE Microsoft spam filtering
    const spamPatterns = [
      // Any mention of "Microsoft Teams" with www.microsoft.com
      /microsoft teams.*www\.microsoft\.com/i,
      /microsoft.*www\.microsoft\.com.*teams/i,
      
      // Pure Microsoft spam phrases
      /^microsoft teams microsoft teams/i,
      /microsoft teams.*microsoft teams.*microsoft teams/i,
      /^(microsoft\s*){3,}/i,  // "Microsoft Microsoft Microsoft"
      
      // VS Code extension phantom audio
      /this is a conversation during a microsoft teams call/i,
      /microsoft mechanics/i,
      /call of duty/i,
      /conversation series/i,
      
      // Repetitive patterns (same phrase 2+ times)
      /^(.{10,})\s*\1/i,  // Any phrase 10+ chars repeated
      
      // Just dots, periods, ellipsis
      /^[.\s…]+$/,
      /^\.{3,}$/,
      
      // Repetitive words
      /^(\w+)\s+\1\s+\1/i,  // Same word 3+ times
      /^so,?\s*(so,?\s*){3,}/i,
      /^he{8,}$/i,
      
      // URLs or web content
      /(www\.[^\s]+)/i,
      /\.com\b/i,
      
      // Whisper artifacts
      /^[a-z]$/, // Single letters
      /^(um|uh|ah)\s*(um|uh|ah)\s*(um|uh|ah)/i,
      
      // VS Code or system notifications
      /notification/i,
      /update available/i,
      /extension/i
    ];
    
    // Check against spam patterns
    for (const pattern of spamPatterns) {
      if (pattern.test(text)) {
        return true;
      }
    }
    
    // Check for excessive word repetition
    const words = normalizedText.split(/\s+/);
    const wordCounts = {};
    for (const word of words) {
      if (word.length > 1) {
        wordCounts[word] = (wordCounts[word] || 0) + 1;
        if (wordCounts[word] >= 3) {  // More aggressive: 3+ times
          return true;
        }
      }
    }
    
    // Block if contains "microsoft" and is very short or repetitive
    if (normalizedText.includes('microsoft') && 
        (text.length < 50 || words.length < 5)) {
      return true;
    }
    
    // Block pure nonsense (very short with no real words)
    if (text.length < 10 && !/\b(i|you|we|the|and|is|are|was)\b/i.test(text)) {
      return true;
    }
    
    return false;
  }

  /**
   * Create WAV file from PCM buffer
   */
  async createWavFile(pcmBuffer, outputPath) {
    return new Promise((resolve, reject) => {
      // Use FFmpeg to convert raw PCM to WAV
      const ffmpeg = spawn('ffmpeg', [
        '-hide_banner',
        '-f', 's16le',
        '-ar', '16000',
        '-ac', '1',
        '-i', 'pipe:0',
        '-f', 'wav',
        '-y',
        outputPath
      ]);

      ffmpeg.stdin.write(pcmBuffer);
      ffmpeg.stdin.end();

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`FFmpeg failed with code ${code}`));
        }
      });

      ffmpeg.on('error', reject);
    });
  }

  /**
   * Stop transcription
   */
  async stop() {
    if (!this.isActive) {
      return;
    }

    console.log('🛑 Stopping Whisper transcription...');
    
    // Process any remaining audio
    if (this.audioBuffer.length > 0) {
      await this.processAudioChunk();
    }

    // Clear interval
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }

    this.isActive = false;
    console.log('✅ Whisper transcription stopped');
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
        Math.round((this.sessionStats.totalTranscripts * 60) / runtime) : 0,
      timeSinceLastTranscript: this.sessionStats.lastTranscriptTime ?
        Math.round((Date.now() - this.sessionStats.lastTranscriptTime) / 1000) : null
    };
  }
}