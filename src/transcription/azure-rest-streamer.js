// Alternative REST-based STT for environments with WebSocket issues
import https from 'https';
import { ISTTStreamer } from './ISTTStreamer.js';

export class AzureRESTStreamer extends ISTTStreamer {
  constructor(config) {
    super();
    this.config = config;
    this.listeners = { interim: [], final: [], error: [] };
    this.audioBuffer = [];
    this.session = false;
  }

  startSession(meta) {
    this.session = true;
    this.audioBuffer = [];
    console.log('[azure-rest] Session started (buffering mode)');
    return 'azure-rest-session';
  }

  pushFrame(pcmFrame) {
    if (this.session) {
      this.audioBuffer.push(Buffer.from(pcmFrame));
    }
  }

  stopSession() {
    if (!this.session || this.audioBuffer.length === 0) {
      console.log('[azure-rest] Session stopped (no audio)');
      return;
    }

    console.log('[azure-rest] Processing', this.audioBuffer.length, 'frames...');
    const audioData = Buffer.concat(this.audioBuffer);
    
    // Create WAV header for REST API
    const wavBuffer = this.createWavBuffer(audioData, 16000, 1);
    
    this.sendToSpeechAPI(wavBuffer)
      .then(result => {
        if (result.DisplayText) {
          this.listeners.final.forEach(fn => fn({ 
            text: result.DisplayText, 
            offset: 0,
            confidence: result.NBest?.[0]?.Confidence || 1.0
          }));
        }
        console.log('[azure-rest] Session completed');
      })
      .catch(err => {
        this.listeners.error.forEach(fn => fn({ code: 'REST_ERROR', message: err.message }));
      });

    this.session = false;
    this.audioBuffer = [];
  }

  createWavBuffer(pcmData, sampleRate, channels) {
    const header = Buffer.alloc(44);
    const dataSize = pcmData.length;
    const fileSize = dataSize + 36;

    header.write('RIFF', 0);
    header.writeUInt32LE(fileSize, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20); // PCM
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * channels * 2, 28);
    header.writeUInt16LE(channels * 2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(dataSize, 40);

    return Buffer.concat([header, pcmData]);
  }

  async sendToSpeechAPI(wavBuffer) {
    const key = this.config?.azure?.speech?.key || process.env.AZURE_SPEECH_KEY;
    const region = this.config?.azure?.speech?.region || process.env.AZURE_SPEECH_REGION;
    
    return new Promise((resolve, reject) => {
      const options = {
        hostname: `${region}.stt.speech.microsoft.com`,
        path: '/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed',
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'audio/wav',
          'Content-Length': wavBuffer.length
        }
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            if (res.statusCode === 200) {
              resolve(JSON.parse(data));
            } else {
              reject(new Error(`HTTP ${res.statusCode}: ${data}`));
            }
          } catch (e) {
            reject(new Error(`Parse error: ${data}`));
          }
        });
      });

      req.on('error', reject);
      req.write(wavBuffer);
      req.end();
    });
  }

  on(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event].push(callback);
    }
  }
}
