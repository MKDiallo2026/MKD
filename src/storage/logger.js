/**
 * Logger Winston — logs structurés avec rotation
 */

import { createLogger, format, transports } from 'winston';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { LOGS_DIR } from '../config/config.js';
import config from '../config/config.js';

if (!existsSync(LOGS_DIR)) {
  mkdirSync(LOGS_DIR, { recursive: true });
}

const logger = createLogger({
  level: config.log.level,
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: [
    // Console — format lisible
    new transports.Console({
      format: format.combine(
        format.colorize(),
        format.printf(({ timestamp, level, message }) =>
          `[${timestamp}] ${level}: ${message}`
        )
      ),
    }),
    // Fichier — tous les logs
    new transports.File({
      filename: join(LOGS_DIR, 'mkd.log'),
      maxsize: 5 * 1024 * 1024, // 5MB
      maxFiles: 5,
      tailable: true,
    }),
    // Fichier — erreurs seulement
    new transports.File({
      filename: join(LOGS_DIR, 'errors.log'),
      level: 'error',
    }),
  ],
});

export default logger;
