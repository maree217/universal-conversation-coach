// Test conversation intelligence with microphone input
import { getConfig } from '../src/config/config.js';
import { createMicCaptureStream } from '../src/audio/mic-capture.js';
import { AzureStreamer } from '../src/transcription/azure-streamer.js';
import { ConversationIntelligence } from '../src/guidance/conversation-intelligence.js';

async function main() {
  console.log('🎙️  Testing End-to-End Conversation Intelligence');
  console.log('Speak into your microphone to test real-time AI coaching...\n');
  
  const config = getConfig();
  
  // Initialize conversation intelligence
  const conversationAI = new ConversationIntelligence(config);
  
  // Initialize microphone and speech recognition
  const mic = createMicCaptureStream(config);
  const stt = new AzureStreamer(config);
  
  // Track conversation
  let transcriptCount = 0;
  
  stt.on('interim', d => {
    if (d.text.trim()) {
      console.log(`[Speaking...] ${d.text}`);
    }
  });
  
  stt.on('final', async d => {
    if (d.text.trim()) {
      transcriptCount++;
      console.log(`\n[Final ${transcriptCount}] "${d.text}"\n`);
      
      // Add to conversation intelligence
      conversationAI.addTranscript(d.text, 'user');
      
      // Generate guidance after every 2 transcripts
      if (transcriptCount % 2 === 0) {
        console.log('🤖 Analyzing conversation...');
        
        // Generate coaching guidance
        const guidance = await conversationAI.generateGuidance();
        if (guidance) {
          console.log('\n' + '='.repeat(60));
          console.log('🎯 REAL-TIME COACHING GUIDANCE:');
          console.log('='.repeat(60));
          console.log(guidance.guidance);
          console.log('='.repeat(60) + '\n');
        }
        
        // Also analyze sentiment
        const sentiment = await conversationAI.analyzeSentiment();
        if (sentiment) {
          console.log(`📊 Sentiment: ${sentiment.sentiment} | Engagement: ${sentiment.engagement} | Confidence: ${sentiment.confidence}`);
          console.log(`💭 ${sentiment.summary}\n`);
        }
      }
    }
  });
  
  stt.on('error', e => console.error('[STT Error]', e));
  
  // Start the pipeline
  stt.startSession({ language: 'en-US' });
  
  // Connect microphone to speech recognition
  mic.on('frame', frame => {
    try {
      stt.pushFrame(frame.pcm);
    } catch (e) {
      // Ignore frame processing errors
    }
  });
  
  console.log('✅ Pipeline started! Speak naturally...');
  console.log('   - Your speech will be transcribed in real-time');
  console.log('   - AI coaching guidance will appear after every 2 phrases');
  console.log('   - Press Ctrl+C to stop\n');
  
  // Cleanup on exit
  process.on('SIGINT', () => {
    console.log('\n\n📊 Session Summary:');
    const stats = conversationAI.getStats();
    console.log(`Total transcripts: ${stats.totalTranscripts}`);
    console.log(`Session duration: ${stats.conversationStarted ? 
      new Date(Date.now() - Date.parse(stats.conversationStarted)).toISOString().substr(11, 8) 
      : 'N/A'}`);
    
    mic.stop();
    stt.stopSession();
    console.log('\n👋 Conversation intelligence test completed!');
    process.exit(0);
  });
}

main().catch(console.error);