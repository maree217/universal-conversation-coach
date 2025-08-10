// Main entry point for the application
import { launchBrowser } from './automation/browser.js';
import { getConfig } from './config/config.js';
import { createMicCaptureStream } from './audio/mic-capture.js';
import { createRemoteCaptureStream } from './audio/remote-capture.js';
import { AzureStreamer } from './transcription/azure-streamer.js';
import { ConversationIntelligence } from './guidance/conversation-intelligence.js';
import { GUIServer } from './gui/gui-server.js';

async function main() {
  const config = getConfig();
  console.log('[main] Loaded configuration.');

  console.log('[main] Launching browser...');
  const { browser, page } = await launchBrowser(config);

  console.log('[main] Initializing microphone capture...');
  const mic = createMicCaptureStream(config);

  console.log('[main] Initializing conversation intelligence...');
  const conversationAI = new ConversationIntelligence(config);
  
  console.log('[main] Starting GUI server...');
  const guiServer = new GUIServer(3001);
  guiServer.start();

  console.log('[main] Initializing Azure streaming transcription...');
  let micStreamer, remoteStreamer;
  let guidanceTimer;
  try {
    // Separate streamers for mic and remote audio to enable speaker differentiation
    micStreamer = new AzureStreamer(config, 'mic');
    remoteStreamer = new AzureStreamer(config, 'remote');
    
    // Handle mic transcripts (user speaking)
    micStreamer.on('interim', d => {
      console.log('[mic interim]', d.text);
    });
    
    micStreamer.on('final', async d => {
      if (d.text.trim().length > 0) {  // Only process non-empty transcripts
        console.log('[mic final] YOU:', d.text);
        conversationAI.addTranscript(d.text, 'user');
        guiServer.sendTranscript('user', d.text);
        await checkAndGenerateGuidance();
      }
    });
    
    // Handle remote transcripts (remote participant speaking)
    remoteStreamer.on('interim', d => {
      if (d.text.trim().length > 0) {
        console.log('[remote interim]', d.text);
      }
    });
    
    remoteStreamer.on('final', async d => {
      if (d.text.trim().length > 0) {  // Only process non-empty transcripts
        console.log('[remote final] REMOTE:', d.text);
        conversationAI.addTranscript(d.text, 'remote');
        guiServer.sendTranscript('remote', d.text);
        await checkAndGenerateGuidance();
      }
    });
    
    // Generate simple context-aware coaching
    async function checkAndGenerateGuidance() {
      // Only generate coaching when we have at least 2 participants in the conversation
      const recentTranscripts = conversationAI.getStats().totalTranscripts;
      if (recentTranscripts >= 2 && recentTranscripts % 2 === 0) {
        console.log('[main] Generating context-aware coaching...');
        const guidance = await conversationAI.generateGuidance();
        
        if (guidance) {
          // Clear display and show prominent coaching
          console.clear();
          console.log('═'.repeat(80));
          console.log('🎯 INTERVIEW COACHING - LIVE');
          console.log('═'.repeat(80));
          console.log('\n📋 CONTEXT: Senior AI Architect @ TechCorp Financial Services');
          console.log('👤 INTERVIEWER: Sarah Chen (CTO)\n');
          
          // Show recent conversation
          const recentHistory = conversationAI.conversationHistory.slice(-4);
          if (recentHistory.length > 0) {
            console.log('💬 RECENT CONVERSATION:');
            recentHistory.forEach(entry => {
              const speaker = entry.speaker === 'user' ? 'YOU' : 'INTERVIEWER';
              console.log(`${speaker}: "${entry.text}"`);
            });
            console.log('');
          }
          
          // Prominent coaching guidance
          console.log('🎯 COACHING GUIDANCE:');
          console.log('─'.repeat(60));
          console.log(guidance.guidance);
          console.log('─'.repeat(60));
          console.log('\n⏰ Time:', new Date().toLocaleTimeString());
          console.log('📊 Exchanges:', conversationAI.getStats().totalTranscripts);
          
          // Send to GUI (if anyone is watching)
          guiServer.sendGuidance(guidance.guidance, guidance.context);
        }
      }
    }
    
    micStreamer.on('error', e => console.error('[mic stt error]', e));
    remoteStreamer.on('error', e => console.error('[remote stt error]', e));
    
    micStreamer.startSession({ language: 'en-US' });
    remoteStreamer.startSession({ language: 'en-US' });
  } catch (e) {
    console.error('[main] Failed to start Azure STT:', e.message);
  }

  console.log('[main] Initializing remote audio capture...');
  const remote = createRemoteCaptureStream(config);

  // Feed audio frames into respective STT streamers
  if (micStreamer) {
    mic.on('frame', frame => {
      try { micStreamer.pushFrame(frame.pcm); } catch (e) { /* swallow */ }
    });
  }
  
  if (remoteStreamer) {
    remote.on('frame', frame => {
      try { remoteStreamer.pushFrame(frame.pcm); } catch (e) { /* swallow */ }
    });
  }

  console.log('[main] Application is running. Browser automation and audio capture are active.');

  page.on('close', () => {
    console.log('[main] Browser page closed. Stopping services.');
    mic.stop();
    remote.stop();
    if (micStreamer) micStreamer.stopSession();
    if (remoteStreamer) remoteStreamer.stopSession();
    guiServer.stop();
    process.exit(0);
  });
}

main().catch(error => {
  console.error('[main] A fatal error occurred:', error);
  process.exit(1);
});
