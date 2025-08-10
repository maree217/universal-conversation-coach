import { EventEmitter } from 'events';
import chalk from 'chalk';

export class TerminalDisplay extends EventEmitter {
  constructor() {
    super();
    this.isActive = false;
    this.transcriptHistory = [];
    this.coachingHistory = [];
    this.maxHistorySize = 10;
    this.lastUpdateTime = null;
  }

  /**
   * Start the display
   */
  start() {
    this.isActive = true;
    this.clearScreen();
    this.showHeader();
  }

  /**
   * Stop the display
   */
  stop() {
    this.isActive = false;
  }

  /**
   * Clear terminal screen
   */
  clearScreen() {
    console.clear();
  }

  /**
   * Show application header
   */
  showHeader() {
    console.log(chalk.cyan('═'.repeat(60)));
    console.log(chalk.cyan.bold('       🎯 TEAMS REAL-TIME COACHING SYSTEM'));
    console.log(chalk.cyan('═'.repeat(60)));
    console.log();
  }

  /**
   * Show instructions
   */
  showInstructions(instructions) {
    console.log(chalk.gray('Instructions:'));
    instructions.forEach(instruction => {
      console.log(chalk.gray(`  ${instruction}`));
    });
    console.log();
  }

  /**
   * Update status line
   */
  updateStatus(status, color = 'white') {
    if (!this.isActive) return;
    
    const colorFn = chalk[color] || chalk.white;
    process.stdout.write(`\r${colorFn(`[STATUS] ${status}`)}`);
  }

  /**
   * Add transcript to display
   */
  addTranscript(text, speaker = 'user') {
    if (!this.isActive) return;
    
    const timestamp = new Date().toLocaleTimeString();
    const entry = { timestamp, speaker, text };
    
    this.transcriptHistory.push(entry);
    if (this.transcriptHistory.length > this.maxHistorySize) {
      this.transcriptHistory.shift();
    }
    
    // Display transcript
    console.log();
    if (speaker === 'user') {
      console.log(chalk.blue(`[${timestamp}] YOU:`), text);
    } else {
      console.log(chalk.yellow(`[${timestamp}] THEM:`), text);
    }
  }

  /**
   * Show coaching guidance prominently
   */
  showCoaching(guidance) {
    if (!this.isActive) return;
    
    const timestamp = new Date().toLocaleTimeString();
    this.coachingHistory.push({ timestamp, guidance });
    
    // Clear and redraw with coaching
    this.clearScreen();
    this.showHeader();
    
    // Show coaching prominently
    console.log(chalk.green('╔════════════════════════════════════════════════════════╗'));
    console.log(chalk.green('║                  💡 COACHING TIP                        ║'));
    console.log(chalk.green('╠════════════════════════════════════════════════════════╣'));
    
    // Word wrap the guidance
    const words = guidance.split(' ');
    let line = '';
    words.forEach(word => {
      if ((line + word).length > 54) {
        console.log(chalk.green('║ ') + chalk.white(line.padEnd(54)) + chalk.green(' ║'));
        line = word + ' ';
      } else {
        line += word + ' ';
      }
    });
    if (line.trim()) {
      console.log(chalk.green('║ ') + chalk.white(line.padEnd(54)) + chalk.green(' ║'));
    }
    
    console.log(chalk.green('╚════════════════════════════════════════════════════════╝'));
    console.log();
    
    // Show recent conversation context
    this.showRecentConversation();
    
    // Update timestamp
    console.log(chalk.gray(`\n⏰ Last update: ${timestamp}`));
  }

  /**
   * Show recent conversation history
   */
  showRecentConversation() {
    if (this.transcriptHistory.length === 0) return;
    
    console.log(chalk.cyan('\n📝 Recent Conversation:'));
    console.log(chalk.cyan('─'.repeat(40)));
    
    const recent = this.transcriptHistory.slice(-3);
    recent.forEach(entry => {
      const speaker = entry.speaker === 'user' ? 'YOU' : 'THEM';
      const color = entry.speaker === 'user' ? 'blue' : 'yellow';
      console.log(chalk[color](`${speaker}:`), entry.text);
    });
  }

  /**
   * Show error message
   */
  showError(title, message) {
    if (!this.isActive) return;
    
    console.log();
    console.log(chalk.red(`❌ ${title}:`), message);
  }

  /**
   * Show warning message
   */
  showWarning(message) {
    if (!this.isActive) return;
    
    console.log();
    console.log(chalk.yellow(`⚠️  ${message}`));
  }

  /**
   * Show success message
   */
  showSuccess(message) {
    if (!this.isActive) return;
    
    console.log();
    console.log(chalk.green(`✅ ${message}`));
  }

  /**
   * Display session statistics
   */
  showStatistics(stats) {
    console.log(chalk.cyan('\n📊 Session Statistics:'));
    console.log(chalk.cyan('─'.repeat(40)));
    console.log(`Runtime: ${stats.runtime}s`);
    console.log(`Transcripts: ${stats.transcriptCount}`);
    console.log(`Coaching tips: ${stats.coachingCount}`);
  }
}