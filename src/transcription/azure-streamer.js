// Azure Speech SDK streaming transcription implementation (ESM)
// Usage: new AzureStreamer(configObj)
import { ISTTStreamer } from './ISTTStreamer.js';
import sdk from 'microsoft-cognitiveservices-speech-sdk';

export class AzureStreamer extends ISTTStreamer {
  constructor(config, speakerType = 'unknown') {
    super();
    this.config = config;
    this.speakerType = speakerType; // 'mic' or 'remote'
    this.session = null;
    this.listeners = { interim: [], final: [], error: [] };
  }

  startSession(meta) {
    const key = this.config?.azure?.speech?.key || process.env.AZURE_SPEECH_KEY;
    const region = this.config?.azure?.speech?.region || process.env.AZURE_SPEECH_REGION;
    console.log('[AzureStreamer] Using key:', key ? key.substring(0, 8) + '...' : 'MISSING');
    console.log('[AzureStreamer] Using region:', region || 'MISSING');
    if (!key || !region) {
      throw new Error('[AzureStreamer] Missing Azure Speech key or region. Set in config or env.');
    }
    const speechConfig = sdk.SpeechConfig.fromSubscription(key, region);
    speechConfig.speechRecognitionLanguage = meta.language || 'en-US';
    // Build audio stream format matching our mic capture (16kHz 16-bit mono PCM)
    const sampleRate = meta.sampleRate || this.config?.audio?.sampleRate || 16000;
    const format = sdk.AudioStreamFormat.getWaveFormatPCM(sampleRate, 16, 1);
    this.audioStream = sdk.AudioInputStream.createPushStream(format);
    const audioConfig = sdk.AudioConfig.fromStreamInput(this.audioStream);
    this.recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
    this.recognizer.sessionStarted = () => console.log(`[${this.speakerType} stt] Session started`);
    this.recognizer.sessionStopped = () => console.log('[stt] Session stopped');
    this.recognizer.recognizing = (s, e) => {
      this.listeners.interim.forEach(fn => fn({ text: e.result.text, offset: e.result.offset }));
    };
    this.recognizer.recognized = (s, e) => {
      if (e.result.reason === sdk.ResultReason.RecognizedSpeech) {
        this.listeners.final.forEach(fn => fn({ text: e.result.text, offset: e.result.offset }));
      }
    };
    this.recognizer.canceled = (s, e) => {
      console.error('[stt canceled]', e.errorCode, e.errorDetails || '', e.reason);
      this.listeners.error.forEach(fn => fn({ code: e.errorCode, message: e.errorDetails, reason: e.reason }));
    };
    this.recognizer.startContinuousRecognitionAsync();
    this.session = true;
    return 'azure-session';
  }

  pushFrame(pcmFrame) {
    if (this.audioStream) {
      // Ensure we only write the exact bytes of this frame (Buffer or Uint8Array)
      this.audioStream.write(Buffer.from(pcmFrame));
    }
  }

  stopSession() {
    if (this.recognizer) {
      this.recognizer.stopContinuousRecognitionAsync();
      this.audioStream.close();
      this.session = null;
    }
  }

  on(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event].push(callback);
    }
  }
}
