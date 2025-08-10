#!/usr/bin/env node

/**
 * Microsoft Teams Real-Time Coaching System - MINIMAL Terminal Version
 * Ultra-minimal display showing ONLY conversation and tips
 */

import { CoachingApp } from './core/CoachingApp.js';

async function main() {
  console.log('🎯 Teams Coaching System - Minimal Mode');
  console.log('━'.repeat(50));
  console.log('✨ Clean display - just conversation and tips!');
  console.log();
  
  let coachingApp = null;
  
  try {
    // Create coaching app with minimal display
    coachingApp = new CoachingApp('minimal');
    await coachingApp.initialize();
    
    // Start the coaching system
    await coachingApp.start();
    
    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n\n⚠️  Received interrupt signal');
      await coachingApp.shutdown();
    });
    
    process.on('SIGTERM', async () => {
      console.log('\n\n⚠️  Received termination signal');
      await coachingApp.shutdown();
    });
    
  } catch (error) {
    console.error('\n❌ Fatal error:', error.message);
    
    if (error.message.includes('OPENAI_API_KEY')) {
      console.log('\n💡 Fix: Add your OpenAI API key to .env file:');
      console.log('   OPENAI_API_KEY=your_key_here');
    }
    
    if (coachingApp) {
      await coachingApp.stop();
    }
    
    process.exit(1);
  }
}

// Run the application
main().catch(error => {
  console.error('❌ Unhandled error:', error);
  process.exit(1);
});