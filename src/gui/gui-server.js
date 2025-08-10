import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class GUIServer {
  constructor(port = 3001) {
    this.port = port;
    this.server = null;
    this.clients = new Set();
  }

  start() {
    this.server = http.createServer((req, res) => {
      if (req.url === '/' || req.url === '/index.html') {
        this.serveHTML(res);
      } else if (req.url === '/events') {
        this.handleSSE(req, res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    });

    this.server.listen(this.port, () => {
      console.log(`[GUI] Coaching dashboard available at http://localhost:${this.port}`);
    });
  }

  serveHTML(res) {
    const htmlPath = path.join(__dirname, 'coaching-display.html');
    fs.readFile(htmlPath, 'utf8', (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Error loading page');
        return;
      }
      
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  }

  handleSSE(req, res) {
    // Set up Server-Sent Events for real-time updates
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    res.write('data: {"type":"connected"}\n\n');
    
    this.clients.add(res);
    
    req.on('close', () => {
      this.clients.delete(res);
    });
  }

  // Send transcript update to all connected clients
  sendTranscript(speaker, text) {
    const data = {
      type: 'transcript',
      speaker,
      text,
      timestamp: new Date().toISOString()
    };
    
    this.broadcast(data);
  }

  // Send coaching guidance to all connected clients
  sendGuidance(guidance, context = null) {
    const data = {
      type: 'guidance',
      guidance,
      context,
      timestamp: new Date().toISOString()
    };
    
    this.broadcast(data);
  }

  // Send topics update
  sendTopics(topics) {
    const data = {
      type: 'topics',
      topics,
      timestamp: new Date().toISOString()
    };
    
    this.broadcast(data);
  }

  // Send conversation statistics
  sendStats(stats) {
    const data = {
      type: 'stats',
      stats,
      timestamp: new Date().toISOString()
    };
    
    this.broadcast(data);
  }

  broadcast(data) {
    const message = `data: ${JSON.stringify(data)}\n\n`;
    
    this.clients.forEach(client => {
      try {
        client.write(message);
      } catch (err) {
        this.clients.delete(client);
      }
    });
  }

  stop() {
    if (this.server) {
      this.server.close();
      this.clients.clear();
      console.log('[GUI] Server stopped');
    }
  }
}