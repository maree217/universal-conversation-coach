import { ConversationIntelligence } from '../src/guidance/conversation-intelligence.js';
import { getConfig } from '../src/config/config.js';

console.log('🧪 TESTING COACHING SYSTEM WITH MOCK DATA');
console.log('═'.repeat(60));

// Initialize coaching system
const config = getConfig();
const coaching = new ConversationIntelligence(config);

// Mock interview scenario
const mockExchanges = [
  {
    speaker: 'remote',
    text: 'Tell me about your experience with AI transformation projects.'
  },
  {
    speaker: 'user', 
    text: 'I have led three major AI implementations, focusing on Microsoft Copilot integration.'
  },
  {
    speaker: 'remote',
    text: 'What kind of results did you achieve with those implementations?'
  },
  {
    speaker: 'user',
    text: 'We saw significant productivity gains, particularly in document processing workflows.'
  },
  {
    speaker: 'remote',
    text: 'How do you handle resistance to AI adoption in large organizations?'
  },
  {
    speaker: 'user',
    text: 'I start with pilot projects to demonstrate value before rolling out enterprise-wide.'
  }
];

// Test coaching generation
async function testCoaching() {
  console.log('\n📋 LOADED CONTEXT:');
  if (coaching.interviewContext) {
    console.log(`Role: ${coaching.interviewContext.role}`);
    console.log(`Company: ${coaching.interviewContext.company}`);
    console.log(`Interviewer: ${coaching.interviewContext.interviewer?.name} (${coaching.interviewContext.interviewer?.title})`);
  } else {
    console.log('❌ No interview context loaded!');
    return;
  }

  console.log('\n🎭 MOCK INTERVIEW EXCHANGES:');
  console.log('─'.repeat(40));

  for (let i = 0; i < mockExchanges.length; i++) {
    const exchange = mockExchanges[i];
    const speaker = exchange.speaker === 'remote' ? 'INTERVIEWER' : 'YOU';
    
    console.log(`${speaker}: "${exchange.text}"`);
    
    // Add to conversation history
    coaching.addTranscript(exchange.text, exchange.speaker);
    
    // Generate coaching after user responses
    if (exchange.speaker === 'user') {
      console.log('\n🎯 GENERATING COACHING...');
      
      try {
        const guidance = await coaching.generateGuidance();
        
        if (guidance) {
          console.log('\n✅ COACHING RESULT:');
          console.log('─'.repeat(40));
          console.log(guidance.guidance);
          console.log('─'.repeat(40));
          console.log(`Context: ${guidance.context}`);
          console.log(`Timestamp: ${guidance.timestamp}`);
        } else {
          console.log('❌ No coaching generated');
        }
      } catch (error) {
        console.error('❌ Coaching generation error:', error.message);
      }
      
      console.log('\n' + '═'.repeat(60) + '\n');
    }
  }

  console.log('🏁 MOCK TEST COMPLETE');
}

// Run the test
testCoaching().catch(error => {
  console.error('❌ Test failed:', error);
  process.exit(1);
});