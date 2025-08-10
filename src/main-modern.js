#!/usr/bin/env node

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ModernCoachingApp } from './core/ModernCoachingApp.js';
import { ConfigManager } from './core/ConfigManager.js';

// Get current directory (ES modules)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Modern Coaching System Entry Point
 * Uses Core Audio Taps (macOS 14.2+) for clean system audio capture
 */
async function main() {
  const args = process.argv.slice(2);
  const displayType = args[0] || 'web'; // Default to web interface
  
  console.log('🌟 Modern Conversation Coaching System');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎵 Core Audio Taps - No phantom audio issues!');
  console.log('🎤 Dual capture - System audio + Microphone');
  console.log('🤖 OpenAI Whisper + GPT-4 coaching');
  console.log('');

  try {
    // Load configuration
    const configManager = new ConfigManager();
    const config = configManager.get();
    console.log('✅ Configuration loaded');

    // Validate required API keys
    if (!config.OPENAI_API_KEY) {
      console.error('❌ Missing OPENAI_API_KEY environment variable');
      console.error('   Please set your OpenAI API key in .env file');
      process.exit(1);
    }

    // Create and initialize coaching app
    const app = new ModernCoachingApp(config, displayType);
    await app.initialize();

    // Handle graceful shutdown
    const shutdown = async (signal) => {
      console.log(`\n⚠️  Received ${signal} signal`);
      console.log('⚠️  Shutting down gracefully...');
      
      try {
        await app.stop();
        process.exit(0);
      } catch (error) {
        console.error('❌ Error during shutdown:', error.message);
        process.exit(1);
      }
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    // Start the coaching system
    await app.start();

    // Keep the process running
    process.stdin.resume();

  } catch (error) {
    console.error('❌ Fatal error:', error.message);
    
    if (error.details) {
      console.error('   Details:', error.details);
    }
    
    if (error.message.includes('Core Audio Taps')) {
      console.error('');
      console.error('💡 Troubleshooting:');
      console.error('   1. Ensure you\'re running macOS 14.2 or later');
      console.error('   2. Check that AudioTeeCapture.swift is present');
      console.error('   3. Grant microphone permissions if prompted');
      console.error('   4. Try running: swift --version');
      console.error('');
      console.error('   Falling back to traditional audio capture...');
      
      // Could implement fallback logic here
    }
    
    process.exit(1);
  }
}

// Show usage if help requested
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('Modern Conversation Coaching System');
  console.log('');
  console.log('Usage: node src/main-modern.js [display-type]');
  console.log('');
  console.log('Display Types:');
  console.log('  web      - Clean web interface (default)');
  console.log('  terminal - Minimal terminal display');
  console.log('');
  console.log('Requirements:');
  console.log('  - macOS 14.2+ (for Core Audio Taps)');
  console.log('  - Swift compiler');
  console.log('  - OpenAI API key');
  console.log('');
  console.log('Environment:');
  console.log('  OPENAI_API_KEY - Your OpenAI API key');
  console.log('');
  console.log('Examples:');
  console.log('  node src/main-modern.js web      # Web interface');
  console.log('  node src/main-modern.js terminal # Terminal display');
  console.log('');
  process.exit(0);
}

// Run the main function
main().catch((error) => {
  console.error('❌ Unhandled error:', error);
  process.exit(1);
});