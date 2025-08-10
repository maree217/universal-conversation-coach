import { EventEmitter } from 'events';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class WebDisplay extends EventEmitter {
  constructor() {
    super();
    this.isActive = false;
    this.server = null;
    this.clients = new Set();
    this.conversationHistory = [];
    this.currentTip = '';
    this.interviewContext = null;
  }

  /**
   * Start the web server and display
   */
  async start() {
    this.isActive = true;
    
    // Load interview context
    await this.loadInterviewContext();
    
    // Create HTTP server
    this.server = createServer((req, res) => {
      if (req.url === '/') {
        this.serveHTML(res);
      } else if (req.url === '/events') {
        this.handleSSE(req, res);
      } else if (req.url === '/style.css') {
        this.serveCSS(res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    });

    // Start server on available port
    const port = await this.findAvailablePort(3000);
    
    return new Promise((resolve) => {
      this.server.listen(port, () => {
        console.log(`\n🌐 Web coaching interface: http://localhost:${port}`);
        console.log('Open this URL in your browser for a clean display\n');
        resolve();
      });
    });
  }

  /**
   * Find available port
   */
  async findAvailablePort(startPort) {
    return new Promise((resolve) => {
      const server = createServer();
      server.listen(startPort, () => {
        const port = server.address().port;
        server.close(() => resolve(port));
      });
      server.on('error', () => {
        resolve(this.findAvailablePort(startPort + 1));
      });
    });
  }

  /**
   * Serve HTML page
   */
  serveHTML(res) {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎯 Smart Conversation Coach</title>
    <link rel="stylesheet" href="/style.css">
</head>
<body>
    <div class="dashboard">
        <header>
            <h1>🎯 Smart Conversation Coach</h1>
        </header>
        
        <div class="main-layout">
            <!-- Static Strategy Box (Left) -->
            <div class="strategy-box">
                <h2>🎯 QUICK REFERENCE</h2>
                <div id="strategy-content" class="strategy-content">
                    <div class="loading">Loading...</div>
                </div>
            </div>
            
            <!-- Active Coaching (Right, Main Focus) -->
            <div class="coaching-main">
                <h2>🎯 ACTIVE COACHING</h2>
                <div id="active-coaching" class="coaching-content">
                    <div class="waiting-coaching">
                        <div class="waiting-icon">💭</div>
                        <p>Listening for conversation...</p>
                        <small>Start speaking during your call to receive coaching</small>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Small Conversation History (Bottom) -->
        <div class="conversation-history">
            <h3>📝 CONVERSATION HISTORY (Reference Only)</h3>
            <div id="conversation" class="conversation-content">
                <p class="no-conversation">No conversation yet...</p>
            </div>
        </div>
    </div>

    <script>
        const conversation = document.getElementById('conversation');
        const coaching = document.getElementById('active-coaching');
        const strategyContent = document.getElementById('strategy-content');
        
        // Connect to server-sent events
        const eventSource = new EventSource('/events');
        
        eventSource.onmessage = function(event) {
            const data = JSON.parse(event.data);
            
            if (data.type === 'transcript') {
                addTranscript(data.text, data.timestamp);
            } else if (data.type === 'coaching') {
                showCoaching(data.guidance, data.persona);
            } else if (data.type === 'strategy') {
                loadStrategy(data.context);
            }
        };
        
        function addTranscript(text, timestamp) {
            // Remove no conversation message
            const noConv = conversation.querySelector('.no-conversation');
            if (noConv) noConv.remove();
            
            const div = document.createElement('div');
            div.className = 'transcript-item';
            div.innerHTML = \`<span class="timestamp">\${timestamp}</span> \${text}\`;
            conversation.appendChild(div);
            
            // Auto-scroll to bottom
            conversation.scrollTop = conversation.scrollHeight;
            
            // Keep only last 8 transcripts (small reference area)
            const transcripts = conversation.querySelectorAll('.transcript-item');
            if (transcripts.length > 8) {
                transcripts[0].remove();
            }
        }
        
        function showCoaching(guidance, persona = 'friend') {
            const personaEmojis = {
                friend: '👥',
                professional: '💼'
            };
            
            const personaColors = {
                friend: '#28a745',
                professional: '#007bff'
            };
            
            coaching.innerHTML = \`
                <div class="coaching-tip">
                    <div class="tip-header">
                        <div class="tip-icon">\${personaEmojis[persona] || '💡'}</div>
                        <div class="persona-badge" style="background: \${personaColors[persona] || '#28a745'}">\${persona.toUpperCase()}</div>
                    </div>
                    <div class="tip-text">\${guidance}</div>
                </div>
            \`;
        }
        
        function loadStrategy(context) {
            if (!context) return;
            
            let html = \`
                <div class="role-info">
                    <strong>Role:</strong> \${context.role || 'Not specified'}
                </div>
                <div class="company-info">
                    <strong>Company:</strong> \${context.company || 'Not specified'}
                </div>
            \`;
            
            if (context.keyStrengths && context.keyStrengths.length > 0) {
                html += \`
                    <div class="strengths-section">
                        <strong>KEY STRENGTHS:</strong>
                        <ul>
                            \${context.keyStrengths.map(strength => \`<li>\${strength}</li>\`).join('')}
                        </ul>
                    </div>
                \`;
            }
            
            if (context.talkingPoints && context.talkingPoints.length > 0) {
                html += \`
                    <div class="talking-points-section">
                        <strong>TALKING POINTS:</strong>
                        <ul>
                            \${context.talkingPoints.map(point => \`<li>\${point}</li>\`).join('')}
                        </ul>
                    </div>
                \`;
            }
            
            strategyContent.innerHTML = html;
        }
        
        eventSource.onerror = function(event) {
            console.error('SSE connection error:', event);
        };
    </script>
</body>
</html>`;
    
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
  }

  /**
   * Serve CSS styles
   */
  serveCSS(res) {
    const css = `
body {
    font-family: system-ui, -apple-system, sans-serif;
    margin: 0;
    padding: 0;
    background: #f8f9fa;
    color: #333;
    line-height: 1.5;
}

.dashboard {
    max-width: 1400px;
    margin: 0 auto;
    padding: 20px;
    min-height: 100vh;
}

header {
    text-align: center;
    margin-bottom: 30px;
    padding-bottom: 20px;
    border-bottom: 3px solid #e9ecef;
}

header h1 {
    margin: 0;
    font-size: 2.2em;
    color: #2c3e50;
    font-weight: 600;
}

/* Main Layout - Two Column */
.main-layout {
    display: grid;
    grid-template-columns: 350px 1fr;
    gap: 30px;
    margin-bottom: 30px;
    height: 500px;
}

/* Strategy Box (Left Column - Static) */
.strategy-box {
    background: #ffffff;
    border-radius: 12px;
    padding: 25px;
    border: 2px solid #dee2e6;
    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}

.strategy-box h2 {
    margin: 0 0 20px 0;
    font-size: 1.3em;
    color: #495057;
    border-bottom: 2px solid #e9ecef;
    padding-bottom: 10px;
}

.strategy-content {
    font-size: 0.95em;
}

.role-info, .company-info {
    margin-bottom: 15px;
    padding: 10px;
    background: #f8f9fa;
    border-radius: 6px;
}

.strengths-section, .talking-points-section {
    margin-top: 20px;
}

.strengths-section strong, .talking-points-section strong {
    color: #495057;
    font-size: 0.9em;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.strategy-content ul {
    margin: 8px 0;
    padding-left: 20px;
}

.strategy-content li {
    margin: 6px 0;
    color: #6c757d;
}

.loading {
    text-align: center;
    color: #6c757d;
    font-style: italic;
    margin-top: 50px;
}

/* Active Coaching (Right Column - Main Focus) */
.coaching-main {
    background: #ffffff;
    border-radius: 12px;
    padding: 25px;
    border: 3px solid #007bff;
    box-shadow: 0 8px 16px rgba(0,123,255,0.15);
    position: relative;
}

.coaching-main h2 {
    margin: 0 0 25px 0;
    font-size: 1.4em;
    color: #007bff;
    border-bottom: 2px solid #007bff;
    padding-bottom: 10px;
}

.coaching-content {
    min-height: 400px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.waiting-coaching {
    text-align: center;
    color: #6c757d;
}

.waiting-icon {
    font-size: 3em;
    margin-bottom: 20px;
    opacity: 0.7;
}

.waiting-coaching p {
    font-size: 1.2em;
    margin: 10px 0;
}

.waiting-coaching small {
    font-size: 0.9em;
    color: #adb5bd;
}

/* Active Coaching Tip */
.coaching-tip {
    text-align: left;
    width: 100%;
}

.tip-header {
    display: flex;
    align-items: center;
    gap: 15px;
    margin-bottom: 15px;
}

.tip-icon {
    font-size: 2em;
}

.persona-badge {
    color: white;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 0.8em;
    font-weight: bold;
    letter-spacing: 0.5px;
}

.tip-text {
    font-size: 1.2em;
    line-height: 1.6;
    color: #495057;
    background: #f8f9fa;
    padding: 20px;
    border-radius: 8px;
    border-left: 5px solid #28a745;
}

/* Conversation History (Bottom - Small Reference) */
.conversation-history {
    background: #ffffff;
    border-radius: 8px;
    padding: 20px;
    border: 1px solid #dee2e6;
    max-height: 180px;
    overflow: hidden;
    margin-top: 20px;
}

.conversation-history h3 {
    margin: 0 0 15px 0;
    font-size: 1em;
    color: #6c757d;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 500;
}

.conversation-content {
    max-height: 150px;
    overflow-y: auto;
    font-size: 0.9em;
    color: #495057;
    line-height: 1.4;
}

.transcript-item {
    margin: 8px 0;
    padding: 8px 12px;
    background: #f8f9fa;
    border-radius: 6px;
    border-left: 3px solid #dee2e6;
    word-wrap: break-word;
    overflow-wrap: break-word;
}

.timestamp {
    color: #6c757d;
    font-size: 0.75em;
    font-weight: 600;
    margin-right: 8px;
    display: inline-block;
    min-width: 60px;
}

.no-conversation {
    text-align: center;
    color: #adb5bd;
    font-style: italic;
    margin: 30px 0;
}

/* Responsive Design */
@media (max-width: 1200px) {
    .main-layout {
        grid-template-columns: 300px 1fr;
        gap: 20px;
    }
    
    .dashboard {
        padding: 15px;
    }
}

@media (max-width: 900px) {
    .main-layout {
        grid-template-columns: 1fr;
        height: auto;
    }
    
    .strategy-box {
        order: 2;
        margin-bottom: 20px;
    }
    
    .coaching-main {
        order: 1;
        margin-bottom: 20px;
    }
    
    header h1 {
        font-size: 1.8em;
    }
}

@media (max-width: 600px) {
    .dashboard {
        padding: 10px;
    }
    
    header h1 {
        font-size: 1.5em;
    }
    
    .strategy-box, .coaching-main {
        padding: 15px;
    }
    
    .conversation-history {
        padding: 15px;
    }
}

/* Scrollbar Styling */
.conversation-content::-webkit-scrollbar,
.strategy-content::-webkit-scrollbar {
    width: 6px;
}

.conversation-content::-webkit-scrollbar-track,
.strategy-content::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 3px;
}

.conversation-content::-webkit-scrollbar-thumb,
.strategy-content::-webkit-scrollbar-thumb {
    background: #c1c1c1;
    border-radius: 3px;
}

.conversation-content::-webkit-scrollbar-thumb:hover,
.strategy-content::-webkit-scrollbar-thumb:hover {
    background: #a8a8a8;
}
`;
    
    res.writeHead(200, { 'Content-Type': 'text/css' });
    res.end(css);
  }

  /**
   * Handle Server-Sent Events
   */
  handleSSE(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    // Add client to set
    this.clients.add(res);

    // Send strategy context first
    if (this.interviewContext) {
      res.write(`data: ${JSON.stringify({
        type: 'strategy',
        context: {
          role: this.interviewContext.role,
          company: this.interviewContext.company,
          keyStrengths: this.interviewContext.your_key_strengths,
          talkingPoints: this.interviewContext.strategic_talking_points
        }
      })}\n\n`);
    }

    // Send existing conversation history
    this.conversationHistory.forEach(item => {
      res.write(`data: ${JSON.stringify(item)}\n\n`);
    });

    // Send current tip if exists
    if (this.currentTip) {
      res.write(`data: ${JSON.stringify({
        type: 'coaching',
        guidance: this.currentTip
      })}\n\n`);
    }

    // Handle client disconnect
    req.on('close', () => {
      this.clients.delete(res);
    });
  }

  /**
   * Broadcast to all connected clients
   */
  broadcast(data) {
    const message = `data: ${JSON.stringify(data)}\n\n`;
    this.clients.forEach(client => {
      try {
        client.write(message);
      } catch (error) {
        this.clients.delete(client);
      }
    });
  }

  /**
   * Add transcript and update strategy panel
   */
  addTranscript(text, speaker = 'user') {
    if (!this.isActive) return;
    
    const timestamp = new Date().toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit',
      second: '2-digit'
    });
    
    const transcriptData = {
      type: 'transcript',
      text: text,
      timestamp: timestamp,
      speaker: speaker
    };
    
    this.conversationHistory.push(transcriptData);
    
    // Keep only last 8 transcripts (small reference area)
    if (this.conversationHistory.length > 8) {
      this.conversationHistory.shift();
    }
    
    // Update strategy panel with recent conversation insights
    this.updateStrategyPanel();
    
    this.broadcast(transcriptData);
  }

  /**
   * Show coaching tip with persona detection
   */
  showCoaching(guidance, persona = 'general') {
    if (!this.isActive) return;
    
    this.currentTip = guidance;
    
    this.broadcast({
      type: 'coaching',
      guidance: guidance,
      persona: persona
    });
  }

  /**
   * Show error
   */
  showError(title, message) {
    if (!this.isActive) return;
    
    this.broadcast({
      type: 'error',
      title: title,
      message: message
    });
  }

  /**
   * Update strategy panel based on conversation
   */
  updateStrategyPanel() {
    if (this.conversationHistory.length === 0) return;
    
    const allText = this.conversationHistory.map(h => h.text).join(' ').toLowerCase();
    
    // Detect conversation context
    let mode = 'Casual Chat';
    let company = 'Friend/Personal';
    let strengths = ['Being yourself', 'Active listening', 'Natural conversation'];
    let talkingPoints = ['Ask follow-up questions', 'Share related experiences', 'Be genuine'];
    
    // Check for professional keywords
    const professionalKeywords = [
      'job', 'work', 'interview', 'experience', 'role', 'company', 'project',
      'skills', 'technical', 'architect', 'transformation', 'business'
    ];
    
    const professionalCount = professionalKeywords.filter(keyword => 
      allText.includes(keyword)
    ).length;
    
    if (professionalCount >= 2) {
      mode = 'Professional Call';
      company = 'Career/Business Context';
      strengths = [
        'Relevant experience',
        'Clear communication', 
        'Strategic thinking',
        'Problem-solving approach'
      ];
      talkingPoints = [
        'Highlight specific achievements',
        'Connect experience to their needs',
        'Ask strategic questions',
        'Show enthusiasm and competence'
      ];
    }
    
    // Send update to web interface
    this.broadcast({
      type: 'strategy',
      context: {
        role: mode,
        company: company,
        keyStrengths: strengths,
        talkingPoints: talkingPoints
      }
    });
  }

  /**
   * Load conversation profiles 
   */
  async loadInterviewContext() {
    // Initialize empty - will be populated dynamically during conversation
    this.interviewContext = {
      role: 'Conversation Coach',
      company: 'Listening...',
      your_key_strengths: [],
      strategic_talking_points: []
    };
    console.log('✅ Dynamic conversation coach loaded');
  }

  // Unused methods from interface - do nothing
  updateAudioLevel() {}
  updateStatusLine() {}
  render() {}

  /**
   * Stop the web server
   */
  stop() {
    this.isActive = false;
    
    if (this.server) {
      this.server.close();
      console.log('✅ Web interface stopped');
    }
    
    // Close all client connections
    this.clients.forEach(client => {
      try {
        client.end();
      } catch (error) {
        // Ignore errors when closing
      }
    });
    this.clients.clear();
  }
}