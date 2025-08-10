#!/usr/bin/env node

/**
 * Microsoft Teams Real-Time Coaching System
 * Main entry point for the integrated coaching application
 */

import { CoachingApp } from './core/CoachingApp.js';
import { launchBrowser } from './automation/browser.js';
import { getConfig } from './config/config.js';

async function main() {
  console.log('🚀 Microsoft Teams Real-Time Coaching System');
  console.log('━'.repeat(50));
  console.log();
  
  let coachingApp = null;
  let browser = null;
  let page = null;
  
  try {
    // Create and initialize the coaching app
    coachingApp = new CoachingApp();
    await coachingApp.initialize();
    
    // Check if browser automation is requested
    const launchTeams = process.argv.includes('--teams');
    
    if (launchTeams) {
      console.log('🌐 Launching Teams browser...');
      const config = getConfig();
      const browserResult = await launchBrowser(config);
      browser = browserResult.browser;
      page = browserResult.page;
      
      console.log('✅ Teams browser launched');
      console.log('   Please join your Teams meeting manually');
      console.log('   The coaching system will start automatically\n');
      
      // Wait a moment for user to navigate
      await new Promise(resolve => setTimeout(resolve, 3000));
    } else {
      console.log('💡 Tip: Use --teams flag to launch Teams browser');
      console.log('   Running in standalone mode (use with existing Teams call)\n');
    }
    
    // Start the coaching system
    await coachingApp.start();
    
    // Handle page close if browser was launched
    if (page) {
      page.on('close', async () => {
        console.log('\n⚠️  Browser closed, shutting down...');
        await coachingApp.shutdown();
      });
    }
    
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