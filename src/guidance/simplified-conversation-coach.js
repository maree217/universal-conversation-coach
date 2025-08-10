import OpenAI from 'openai';
import { EventEmitter } from 'events';

export class SimplifiedConversationCoach extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.openai = new OpenAI({
      apiKey: config.OPENAI_API_KEY
    });
    
    // Rolling conversation buffer
    this.conversationHistory = [];
    this.maxHistoryLength = 10;
    
    console.log('[SimplifiedConversationCoach] Initialized with API key:', 
                config.OPENAI_API_KEY ? 'present' : 'missing');
  }

  /**
   * Start the conversation coach
   */
  start() {
    console.log('✅ Dynamic conversation coach loaded');
    // Coach is always ready, no initialization needed
  }

  /**
   * Stop the conversation coach
   */
  stop() {
    // Nothing to clean up
  }

  /**
   * Add transcription to conversation history
   */
  addTranscript(text, speaker = 'user') {
    const timestamp = new Date().toISOString();
    const entry = {
      timestamp,
      speaker,
      text: text.trim()
    };

    this.conversationHistory.push(entry);
    console.log(`[SimplifiedConversationCoach] Added transcript: "${text}"`);

    // Keep conversation history manageable
    if (this.conversationHistory.length > this.maxHistoryLength) {
      this.conversationHistory.shift();
    }
  }

  /**
   * Detect conversation mode - simplified to 2 modes
   */
  detectConversationMode(recentHistory) {
    const allText = recentHistory.map(h => h.text).join(' ').toLowerCase();
    
    // Professional keywords (covers job interviews, business calls, recruitment)
    const professionalKeywords = [
      // Career/Job related
      'job', 'work', 'interview', 'position', 'role', 'career', 'experience',
      'cv', 'resume', 'salary', 'benefits', 'qualifications', 'skills',
      
      // Business related  
      'project', 'business', 'company', 'client', 'meeting', 'proposal',
      'solution', 'strategy', 'implementation', 'technical', 'architect',
      'transformation', 'enterprise', 'leadership', 'management', 'team',
      'budget', 'deliverables', 'requirements', 'contract'
    ];

    // Count professional keywords
    const professionalScore = professionalKeywords.reduce((score, keyword) => {
      return score + (allText.includes(keyword) ? 1 : 0);
    }, 0);

    // Return professional mode if 2+ professional keywords detected
    return professionalScore >= 2 ? 'professional' : 'friend';
  }

  /**
   * Build mode-specific system prompts
   */
  buildSystemPrompt(mode) {
    const prompts = {
      friend: `You are a supportive friend providing conversational guidance during a casual call. 
      Keep responses warm, encouraging, and help them navigate social situations. Be relatable, 
      offer emotional support, and suggest natural conversation flow. Max 2 sentences.`,
      
      professional: `You are a career and business coach providing guidance during a professional call. 
      This could be a job interview, client meeting, or business discussion. Help them communicate 
      professionally, showcase expertise, build rapport, and handle questions confidently. Max 2 sentences.`
    };

    return prompts[mode];
  }

  /**
   * Build conversation context prompt
   */
  buildConversationPrompt(recentHistory, mode) {
    const conversation = recentHistory.map(h => 
      `${h.speaker === 'user' ? 'You' : 'Other person'}: ${h.text}`
    ).join('\n');

    const modeContext = mode === 'professional' ? 
      'professional/business/career context' : 'casual/friendly context';

    return `Based on this ${modeContext} conversation:

${conversation}

Provide a brief, actionable tip (max 2 sentences) to help them respond effectively.`;
  }

  /**
   * Generate smart conversational guidance
   */
  async generateGuidance() {
    if (!this.openai || this.conversationHistory.length < 2) {
      return null;
    }

    try {
      // Get recent conversation
      const recentHistory = this.conversationHistory.slice(-4);
      
      // Detect conversation mode (friend vs professional)
      const mode = this.detectConversationMode(recentHistory);
      
      const completion = await this.openai.chat.completions.create({
        model: this.config.COACHING_MODEL || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: this.buildSystemPrompt(mode)
          },
          {
            role: 'user',
            content: this.buildConversationPrompt(recentHistory, mode)
          }
        ],
        max_tokens: 80,  // Shorter responses
        temperature: 0.7
      });

      const guidance = completion.choices[0]?.message?.content?.trim();
      
      if (guidance) {
        console.log(`[SimplifiedConversationCoach] Generated ${mode} guidance`);
        return {
          guidance: guidance,
          timestamp: Date.now(),
          persona: mode,  // Now just 'friend' or 'professional'
          conversationContext: recentHistory.length
        };
      }

      return null;
    } catch (error) {
      console.error('[SimplifiedConversationCoach] Error generating guidance:', error.message);
      return null;
    }
  }

  /**
   * Get conversation statistics
   */
  getStats() {
    return {
      totalTranscripts: this.conversationHistory.length,
      recentMode: this.conversationHistory.length >= 2 ? 
        this.detectConversationMode(this.conversationHistory.slice(-4)) : 'unknown'
    };
  }
}