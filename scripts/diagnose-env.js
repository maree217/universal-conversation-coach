// Quick environment diagnostics for Azure Speech
import dotenv from 'dotenv';

// Load environment variables from .env
dotenv.config();

console.log('[diagnose] AZURE_SPEECH_KEY set?', !!process.env.AZURE_SPEECH_KEY);
console.log('[diagnose] AZURE_SPEECH_REGION:', process.env.AZURE_SPEECH_REGION || '(missing)');
