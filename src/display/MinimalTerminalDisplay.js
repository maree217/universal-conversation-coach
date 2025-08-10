import { EventEmitter } from 'events';

export class MinimalTerminalDisplay extends EventEmitter {
  constructor() {
    super();
    this.isActive = false;
  }

  /**
   * Start the minimal display
   */
  start() {
    this.isActive = true;
    console.log('\n🎯 Teams Coaching System Active');
    console.log('━'.repeat(50));
    console.log('Speak naturally during your Teams call...\n');
  }

  /**
   * Add transcript - just show it simply
   */
  addTranscript(text, speaker = 'user') {
    if (!this.isActive) return;
    
    const timestamp = new Date().toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit',
      second: '2-digit'
    });
    
    console.log(`[${timestamp}] ${text}`);
  }

  /**
   * Show coaching - just display the tip
   */
  showCoaching(guidance) {
    if (!this.isActive) return;
    
    console.log(`\n💡 ${guidance}\n`);
  }

  /**
   * Show error - minimal format
   */
  showError(title, message) {
    if (!this.isActive) return;
    console.log(`❌ ${title}: ${message}`);
  }

  // Unused methods from interface - do nothing
  updateAudioLevel() {}
  updateStatusLine() {}
  render() {}
  
  /**
   * Stop the display
   */
  stop() {
    this.isActive = false;
    console.log('\n✅ Coaching session ended\n');
  }
}