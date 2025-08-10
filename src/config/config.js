import config from 'config';
import dotenv from 'dotenv';

// Load environment variables from .env if present (silent if file missing)
dotenv.config();

export function getConfig() {
  // Get base config and manually merge environment variables
  const cfg = config.util.toObject();
  
  // Manual environment variable overrides
  if (process.env.AZURE_SPEECH_KEY) {
    cfg.azure = cfg.azure || {};
    cfg.azure.speech = cfg.azure.speech || {};
    cfg.azure.speech.key = process.env.AZURE_SPEECH_KEY;
  }
  
  if (process.env.AZURE_SPEECH_REGION) {
    cfg.azure = cfg.azure || {};
    cfg.azure.speech = cfg.azure.speech || {};
    cfg.azure.speech.region = process.env.AZURE_SPEECH_REGION;
  }
  
  if (process.env.AZURE_OPENAI_KEY) {
    cfg.azure = cfg.azure || {};
    cfg.azure.openai = cfg.azure.openai || {};
    cfg.azure.openai.key = process.env.AZURE_OPENAI_KEY;
  }
  
  if (process.env.OPENAI_API_KEY) {
    cfg.openai = cfg.openai || {};
    cfg.openai.apiKey = process.env.OPENAI_API_KEY;
  }
  
  return cfg;
}
