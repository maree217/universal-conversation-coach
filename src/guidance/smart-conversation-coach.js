import OpenAI from 'openai';

export class SmartConversationCoach {
  constructor(config) {
    this.config = config;
    this.openai = new OpenAI({
      apiKey: config.OPENAI_API_KEY
    });
    
    // Rolling conversation buffer
    this.conversationHistory = [];
    this.maxHistoryLength = 10;
    
    console.log('[SmartConversationCoach] Initialized with API key:', 
                config.OPENAI_API_KEY ? 'present' : 'missing');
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
    console.log(`[SmartConversationCoach] Added transcript: "${text}"`);

    // Keep conversation history manageable
    if (this.conversationHistory.length > this.maxHistoryLength) {
      this.conversationHistory.shift();
    }
  }

  /**
   * Detect conversation persona - simplified to 2 modes
   */
  detectConversationPersona(recentHistory) {
    const allText = recentHistory.map(h => h.text).join(' ').toLowerCase();
    
    // Professional keywords (work/career/business related)
    const professionalKeywords = [
      // Career/Job related
      'job', 'career', 'work', 'position', 'role', 'interview', 'cv', 'resume',
      'experience', 'qualifications', 'salary', 'benefits', 'employer', 'company',
      
      // Business/Client related  
      'project', 'proposal', 'budget', 'client', 'business', 'meeting', 
      'solution', 'requirements', 'deliverables', 'timeline', 'contract',
      
      // Professional skills/experience
      'skills', 'expertise', 'leadership', 'management', 'technical', 'architect',
      'transformation', 'strategy', 'implementation', 'development', 'results'
    ];

    // Count professional keywords
    const professionalScore = professionalKeywords.reduce((score, keyword) => {
      return score + (allText.includes(keyword) ? 1 : 0);
    }, 0);

    // If 2+ professional keywords, it's professional. Otherwise friendly.
    return professionalScore >= 2 ? 'professional' : 'friend';
  }

  /**
   * Build persona-specific system prompt - simplified to 2 modes
   */
  buildPersonaSystemPrompts(persona) {
    const prompts = {
      friend: `You are a supportive friend providing conversational guidance during a casual call. 
      Keep responses warm, encouraging, and help them navigate social situations or personal topics. 
      Be relatable and offer emotional support when needed. Keep advice brief and friendly.`,
      
      professional: `You are a career and business coach providing guidance during professional calls 
      (interviews, recruiters, clients, business meetings). Help them communicate confidently, 
      showcase relevant experience, and handle professional conversations strategically. 
      Focus on competence, value proposition, and strategic positioning. Keep advice actionable and brief.`
    };

    return prompts[persona] || prompts.friend;
  }

  /**
   * Build conversation context prompt
   */
  buildConversationPrompt(recentHistory, persona) {
    const conversation = recentHistory.map(h => 
      `${h.speaker === 'user' ? 'You' : 'Other person'}: ${h.text}`
    ).join('\n');

    const contextLabel = persona === 'professional' ? 'professional' : 'friendly';
    return `Based on this ${contextLabel} conversation:

${conversation}

Provide a brief, actionable coaching tip (max 2 sentences) to help them respond effectively.`;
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
      const recentHistory = this.conversationHistory.slice(-4); // Last 4 exchanges
      
      // Detect conversation persona/context
      const persona = this.detectConversationPersona(recentHistory);
      
      const completion = await this.openai.chat.completions.create({
        model: this.config.COACHING_MODEL || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: this.buildPersonaSystemPrompts(persona)
          },
          {
            role: 'user',
            content: this.buildConversationPrompt(recentHistory, persona)
          }
        ],
        max_tokens: 100,
        temperature: 0.7
      });

      const guidance = completion.choices[0]?.message?.content?.trim();
      
      if (guidance) {
        console.log(`[SmartConversationCoach] Generated ${persona} guidance`);
        return {
          guidance: guidance,
          timestamp: Date.now(),
          persona: persona,
          conversationContext: recentHistory.length
        };
      }

      return null;
    } catch (error) {
      console.error('[SmartConversationCoach] Error generating guidance:', error.message);
      return null;
    }
  }

  /**
   * Get conversation statistics
   */
  getStats() {
    return {
      totalTranscripts: this.conversationHistory.length,
      recentPersona: this.conversationHistory.length >= 2 ? 
        this.detectConversationPersona(this.conversationHistory.slice(-4)) : 'unknown'
    };
  }
}