import { EventEmitter } from 'events';
import readline from 'readline';

export class StableTerminalDisplay extends EventEmitter {
  constructor() {
    super();
    this.isActive = false;
    this.lastTranscript = '';
    this.lastCoaching = '';
    this.stats = {
      transcripts: 0,
      coachings: 0,
      runtime: 0
    };
    this.audioLevel = 0;
    this.updateInterval = null;
  }

  /**
   * Start the display with fixed layout
   */
  start() {
    this.isActive = true;
    this.setupTerminal();
    this.render();
    
    // Update display every second (not every audio frame!)
    this.updateInterval = setInterval(() => {
      this.stats.runtime++;
      this.updateStatusLine();
    }, 1000);
  }

  /**
   * Setup terminal for stable display
   */
  setupTerminal() {
    // Clear screen and hide cursor
    process.stdout.write('\x1B[2J\x1B[H');
    process.stdout.write('\x1B[?25l'); // Hide cursor
    
    // Handle terminal resize
    process.stdout.on('resize', () => {
      this.render();
    });
  }

  /**
   * Render the fixed layout
   */
  render() {
    if (!this.isActive) return;
    
    const width = process.stdout.columns || 80;
    const line = '═'.repeat(width);
    
    // Clear and move to top
    process.stdout.write('\x1B[2J\x1B[H');
    
    // Header (lines 1-3)
    this.writeLine(1, line);
    this.writeLine(2, this.centerText('🎯 TEAMS REAL-TIME COACHING SYSTEM', width));
    this.writeLine(3, line);
    
    // Status bar (line 5)
    this.writeLine(5, `⏱️  Runtime: ${this.formatTime(this.stats.runtime)} | 📝 Transcripts: ${this.stats.transcripts} | 💡 Tips: ${this.stats.coachings}`);
    
    // Audio level (line 6) - Single line that updates in place
    this.writeLine(6, this.getAudioBar());
    
    // Separator (line 7)
    this.writeLine(7, '─'.repeat(width));
    
    // Last transcript (lines 9-11)
    this.writeLine(9, '📝 LAST TRANSCRIPT:');
    if (this.lastTranscript) {
      const wrapped = this.wrapText(this.lastTranscript, width - 4);
      wrapped.slice(0, 2).forEach((line, i) => {
        this.writeLine(10 + i, '   ' + line);
      });
    }
    
    // Separator (line 13)
    this.writeLine(13, '─'.repeat(width));
    
    // Coaching tip box (lines 15-20)
    this.writeLine(15, '💡 CURRENT COACHING TIP:');
    if (this.lastCoaching) {
      this.writeLine(16, '╔' + '═'.repeat(width - 2) + '╗');
      const wrapped = this.wrapText(this.lastCoaching, width - 6);
      wrapped.slice(0, 3).forEach((line, i) => {
        this.writeLine(17 + i, '║ ' + line.padEnd(width - 4) + ' ║');
      });
      this.writeLine(20, '╚' + '═'.repeat(width - 2) + '╝');
    } else {
      this.writeLine(17, '   Waiting for conversation context...');
    }
    
    // Instructions (line 22)
    this.writeLine(22, '─'.repeat(width));
    this.writeLine(23, 'Press Ctrl+C to stop | Speak naturally during your Teams call');
  }

  /**
   * Write text at specific line
   */
  writeLine(line, text) {
    process.stdout.write(`\x1B[${line};1H\x1B[K${text}`);
  }

  /**
   * Update just the status line without clearing screen
   */
  updateStatusLine() {
    if (!this.isActive) return;
    this.writeLine(5, `⏱️  Runtime: ${this.formatTime(this.stats.runtime)} | 📝 Transcripts: ${this.stats.transcripts} | 💡 Tips: ${this.stats.coachings}`);
  }

  /**
   * Update audio level visualization (single line)
   */
  updateAudioLevel(level, rawAmplitude) {
    this.audioLevel = Math.min(100, Math.floor(level * 5)); // Store boosted level
    if (this.isActive) {
      this.writeLine(6, this.getAudioBar(rawAmplitude));
    }
  }

  /**
   * Get audio bar visualization
   */
  getAudioBar(rawAmplitude = 0) {
    const bars = Math.floor(this.audioLevel / 5);
    const visualization = '█'.repeat(bars) + '░'.repeat(20 - bars);
    const status = this.audioLevel > 5 ? '🎤' : '🔇';
    
    let indicator = '';
    if (rawAmplitude < 100) {
      indicator = ' (Silent)';
    } else if (rawAmplitude > 1000) {
      indicator = ' (Speaking)';
    } else if (rawAmplitude > 500) {
      indicator = ' (Activity)';
    }
    
    return `${status} Audio: [${visualization}]${indicator}`;
  }

  /**
   * Add transcript without clearing screen
   */
  addTranscript(text, speaker = 'user') {
    if (!this.isActive) return;
    
    this.stats.transcripts++;
    this.lastTranscript = text;
    
    // Update transcript area only
    this.writeLine(9, '📝 LAST TRANSCRIPT:');
    const wrapped = this.wrapText(text, process.stdout.columns - 4);
    wrapped.slice(0, 2).forEach((line, i) => {
      this.writeLine(10 + i, '   ' + line);
    });
    
    // Clear any overflow
    this.writeLine(12, ' '.repeat(process.stdout.columns));
  }

  /**
   * Show coaching without clearing screen
   */
  showCoaching(guidance) {
    if (!this.isActive) return;
    
    this.stats.coachings++;
    this.lastCoaching = guidance;
    
    const width = process.stdout.columns || 80;
    
    // Update coaching area only
    this.writeLine(15, '💡 CURRENT COACHING TIP:');
    this.writeLine(16, '╔' + '═'.repeat(width - 2) + '╗');
    
    const wrapped = this.wrapText(guidance, width - 6);
    wrapped.slice(0, 3).forEach((line, i) => {
      this.writeLine(17 + i, '║ ' + line.padEnd(width - 4) + ' ║');
    });
    
    this.writeLine(20, '╚' + '═'.repeat(width - 2) + '╝');
  }

  /**
   * Show error without disrupting layout
   */
  showError(title, message) {
    if (!this.isActive) return;
    this.writeLine(24, `❌ ${title}: ${message}`);
  }

  /**
   * Wrap text to fit width
   */
  wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';
    
    words.forEach(word => {
      if ((currentLine + word).length > maxWidth) {
        if (currentLine) lines.push(currentLine.trim());
        currentLine = word + ' ';
      } else {
        currentLine += word + ' ';
      }
    });
    
    if (currentLine) lines.push(currentLine.trim());
    return lines;
  }

  /**
   * Center text
   */
  centerText(text, width) {
    const padding = Math.floor((width - text.length) / 2);
    return ' '.repeat(padding) + text;
  }

  /**
   * Format time as MM:SS
   */
  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * Stop the display
   */
  stop() {
    this.isActive = false;
    
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    
    // Show cursor again
    process.stdout.write('\x1B[?25h');
    
    // Move to bottom of screen
    process.stdout.write('\x1B[25;1H\n');
  }
}