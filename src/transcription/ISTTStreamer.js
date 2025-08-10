// Vendor-neutral streaming transcription interface
// Allows easy swapping between Azure, Whisper, etc.

export class ISTTStreamer {
  /**
   * Start a new transcription session
   * @param {Object} meta - metadata (sampleRate, language, etc)
   * @returns {string} sessionId
   */
  startSession(meta) { throw new Error('Not implemented'); }

  /**
   * Push a PCM frame (Uint8Array or Buffer, 16-bit mono)
   * @param {Buffer|Uint8Array} pcmFrame
   */
  pushFrame(pcmFrame) { throw new Error('Not implemented'); }

  /**
   * Stop the current session
   */
  stopSession() { throw new Error('Not implemented'); }

  /**
   * Register event listeners
   * @param {string} event ('interim', 'final', 'error')
   * @param {function} callback
   */
  on(event, callback) { throw new Error('Not implemented'); }
}
