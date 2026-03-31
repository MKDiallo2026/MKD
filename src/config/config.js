import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = join(__dirname, '..', '..');
export const OUTPUT_DIR = join(ROOT_DIR, 'output');
export const SCRIPTS_DIR = join(OUTPUT_DIR, 'scripts');
export const LOGS_DIR = join(OUTPUT_DIR, 'logs');

export const config = {
  claude: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-6',
  },
  scheduler: {
    cron: process.env.CRON_SCHEDULE || '0 7 * * *',
  },
  pipeline: {
    maxArticles: parseInt(process.env.MAX_ARTICLES_PER_RUN || '10'),
    defaultFormat: process.env.DEFAULT_SCRIPT_FORMAT || 'moyen',
    relevanceThreshold: parseInt(process.env.RELEVANCE_THRESHOLD || '60'),
  },
  notifications: {
    webhookUrl: process.env.WEBHOOK_URL || null,
    telegramToken: process.env.TELEGRAM_BOT_TOKEN || null,
    telegramChatId: process.env.TELEGRAM_CHAT_ID || null,
  },
  log: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

export default config;
