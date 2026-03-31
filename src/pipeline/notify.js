/**
 * Module de notification — Webhook / Telegram
 */

import config from '../config/config.js';
import logger from '../storage/logger.js';

/**
 * Envoie une notification quand un script est généré
 */
export async function notify(script, filename) {
  const titre = script.meta?.titre || 'Nouveau script';
  const format = script.meta?.format || '—';
  const urgence = script.meta?.urgence || '—';

  // ── Webhook générique ────────────────────────────────────────────────
  if (config.notifications.webhookUrl) {
    try {
      const payload = {
        event: 'script_generated',
        titre,
        format,
        urgence,
        filename,
        timestamp: new Date().toISOString(),
      };

      await fetch(config.notifications.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      logger.debug(`Webhook notifié: ${config.notifications.webhookUrl}`);
    } catch (err) {
      logger.warn(`Webhook échoué: ${err.message}`);
    }
  }

  // ── Telegram ──────────────────────────────────────────────────────────
  if (config.notifications.telegramToken && config.notifications.telegramChatId) {
    try {
      const urgenceEmoji = urgence === 'breaking' ? '🚨' : urgence === 'fort' ? '🔥' : '📰';
      const message = `${urgenceEmoji} *Nouveau script MKD généré*\n\n*${titre}*\nFormat: ${format} | Urgence: ${urgence}\nFichier: \`${filename}\``;

      const url = `https://api.telegram.org/bot${config.notifications.telegramToken}/sendMessage`;
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.notifications.telegramChatId,
          text: message,
          parse_mode: 'Markdown',
        }),
      });

      logger.debug(`Telegram notifié`);
    } catch (err) {
      logger.warn(`Telegram échoué: ${err.message}`);
    }
  }
}

export default { notify };
