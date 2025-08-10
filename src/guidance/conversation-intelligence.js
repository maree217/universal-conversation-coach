import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class ConversationIntelligence {
  constructor(config) {
    this.config = config;
    this.openai = new OpenAI({
      apiKey: config.OPENAI_API_KEY
    });
    
    // Rolling conversation buffer
    this.conversationHistory = [];
    this.maxHistoryLength = 10;
    
    // Load interview context
    this.interviewContext = this.loadInterviewContext();
    
    console.log('[ConversationIntelligence] Initialized with API key:', 
                config.OPENAI_API_KEY ? 'present' : 'missing');
    console.log('[ConversationIntelligence] Interview context loaded:', 
                this.interviewContext ? `${this.interviewContext.role} at ${this.interviewContext.company}` : 'none');
  }

  /**
   * Load interview context from JSON file
   */
  loadInterviewContext() {
    try {
      const contextPath = path.join(__dirname, '../../interview-context.json');
      const contextData = fs.readFileSync(contextPath, 'utf8');
      return JSON.parse(contextData);
    } catch (error) {
      console.warn('[ConversationIntelligence] Could not load interview context:', error.message);
      return null;
    }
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
    
    // Only add non-empty transcripts
    if (entry.text.length > 0) {
      this.conversationHistory.push(entry);
      
      // Keep only recent history
      if (this.conversationHistory.length > this.maxHistoryLength) {
        this.conversationHistory.shift();
      }
      
      console.log(`[ConversationIntelligence] Added transcript: "${entry.text}"`);
    }
  }

  /**
   * Analyze conversation and provide coaching guidance
   */
  /**
   * Simple context-aware coaching generation
   */
  async generateGuidance() {
    if (this.conversationHistory.length === 0) return null;
    if (!this.interviewContext) {
      console.warn('[ConversationIntelligence] No interview context loaded, providing generic coaching');
    }

    try {
      // Get the last exchange for coaching
      const lastExchange = this.conversationHistory.slice(-2);
      if (lastExchange.length === 0) return null;

      const interviewerQuestion = lastExchange.find(e => e.speaker === 'remote')?.text || '';
      const yourResponse = lastExchange.find(e => e.speaker === 'user')?.text || '';

      // Build context-aware prompt
      const contextPrompt = this.buildCoachingPrompt(interviewerQuestion, yourResponse);

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: contextPrompt }],
        temperature: 0.5,
        max_tokens: 150
      });

      const guidance = response.choices[0].message.content;
      console.log('[ConversationIntelligence] Generated context-aware guidance');
      
      return {
        timestamp: new Date().toISOString(),
        guidance,
        context: `Q: ${interviewerQuestion} | A: ${yourResponse}`,
        conversationLength: this.conversationHistory.length
      };

    } catch (error) {
      console.error('[ConversationIntelligence] Error generating guidance:', error);
      return {
        timestamp: new Date().toISOString(),
        guidance: 'Stay confident, reference your proven experience, and ask strategic follow-up questions.',
        error: error.message
      };
    }
  }

  /**
   * Build context-aware coaching prompt
   */
  buildCoachingPrompt(interviewerQuestion, yourResponse) {
    const basePrompt = `You are coaching a Senior AI Architect during a live interview. Provide ONE specific, actionable coaching tip (under 50 words).`;
    
    if (!this.interviewContext) {
      return `${basePrompt}

Interview Exchange:
Interviewer: "${interviewerQuestion}"
Your Response: "${yourResponse}"

Focus on: Senior architect communication, business value emphasis, strategic positioning.`;
    }

    // Context-aware prompt
    return `${basePrompt}

INTERVIEW CONTEXT:
Role: ${this.interviewContext.role}
Company: ${this.interviewContext.company}
Interviewer: ${this.interviewContext.interviewer?.name} (${this.interviewContext.interviewer?.title})

YOUR KEY STRENGTHS TO LEVERAGE:
${this.interviewContext.your_key_strengths?.map(s => `- ${s}`).join('\n') || ''}

COMPANY CHALLENGES TO ADDRESS:
${this.interviewContext.company_context?.challenges?.map(c => `- ${c}`).join('\n') || ''}

STRATEGIC TALKING POINTS:
${this.interviewContext.strategic_talking_points?.map(p => `- ${p}`).join('\n') || ''}

AVOID:
${this.interviewContext.topics_to_avoid?.map(a => `- ${a}`).join('\n') || ''}

CURRENT EXCHANGE:
Interviewer: "${interviewerQuestion}"
Your Response: "${yourResponse}"

Provide coaching focused on: ${this.interviewContext.coaching_focus?.join(', ') || 'executive communication, business outcomes'}`;
  }

  /**
   * Analyze conversation sentiment and engagement
   */
  async analyzeSentiment() {
    if (this.conversationHistory.length === 0) {
      return null;
    }

    try {
      const recentText = this.conversationHistory
        .slice(-3)
        .map(entry => entry.text)
        .join(' ');

      const prompt = `Analyze the sentiment and engagement level of this conversation snippet:

"${recentText}"

Return a JSON object with:
{
  "sentiment": "positive|neutral|negative",
  "engagement": "high|medium|low", 
  "confidence": 0.0-1.0,
  "summary": "brief analysis"
}`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 150
      });

      const analysis = JSON.parse(response.choices[0].message.content);
      console.log('[ConversationIntelligence] Sentiment analysis:', analysis);
      
      return analysis;

    } catch (error) {
      console.error('[ConversationIntelligence] Error analyzing sentiment:', error);
      return {
        sentiment: 'neutral',
        engagement: 'medium',
        confidence: 0.0,
        summary: 'Unable to analyze',
        error: error.message
      };
    }
  }

  /**
   * Get conversation statistics
   */
  getStats() {
    return {
      totalTranscripts: this.conversationHistory.length,
      recentActivity: this.conversationHistory.slice(-3),
      conversationStarted: this.conversationHistory[0]?.timestamp,
      lastActivity: this.conversationHistory[this.conversationHistory.length - 1]?.timestamp
    };
  }

  /**
   * Clear conversation history
   */
  clearHistory() {
    this.conversationHistory = [];
    console.log('[ConversationIntelligence] Conversation history cleared');
  }
}