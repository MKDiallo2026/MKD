/**
 * Scheduler — exécution automatique du pipeline selon un cron
 */

import cron from 'node-cron';
import { runPipeline } from '../pipeline/pipeline.js';
import config from '../config/config.js';
import logger from '../storage/logger.js';

let activeTask = null;

/**
 * Démarre le scheduler
 */
export function startScheduler(cronExpression = null, pipelineOptions = {}) {
  const expression = cronExpression || config.scheduler.cron;

  if (!cron.validate(expression)) {
    throw new Error(`Expression cron invalide: "${expression}"`);
  }

  logger.info(`Scheduler démarré — cron: "${expression}"`);
  logger.info(`Prochain run: ${getNextRun(expression)}`);

  activeTask = cron.schedule(expression, async () => {
    logger.info('Scheduler: déclenchement automatique du pipeline');
    try {
      const results = await runPipeline(pipelineOptions);
      logger.info(`Scheduler: run terminé — ${results.scripts_generes} scripts générés`);
    } catch (err) {
      logger.error(`Scheduler: erreur pipeline — ${err.message}`);
    }
  }, {
    timezone: 'Africa/Conakry', // Fuseau horaire Guinée
  });

  return activeTask;
}

/**
 * Arrête le scheduler
 */
export function stopScheduler() {
  if (activeTask) {
    activeTask.stop();
    activeTask = null;
    logger.info('Scheduler arrêté');
  }
}

/**
 * Calcule la prochaine exécution (approximatif)
 */
function getNextRun(expression) {
  try {
    const parts = expression.split(' ');
    const [min, hour] = parts;
    if (!isNaN(hour) && !isNaN(min)) {
      const next = new Date();
      next.setHours(parseInt(hour), parseInt(min), 0, 0);
      if (next <= new Date()) next.setDate(next.getDate() + 1);
      return next.toLocaleString('fr-FR', { timeZone: 'Africa/Conakry' });
    }
  } catch {}
  return 'calculé par node-cron';
}

export const CRON_PRESETS = {
  'matin':    '0 7 * * *',   // 7h00 chaque jour
  'midi':     '0 12 * * *',  // 12h00 chaque jour
  'soir':     '0 18 * * *',  // 18h00 chaque jour
  'biheure':  '0 */2 * * *', // Toutes les 2 heures
  'hebdo':    '0 8 * * 1',   // Lundi 8h00
  'test':     '*/2 * * * *', // Toutes les 2 minutes (test uniquement)
};

export default { startScheduler, stopScheduler, CRON_PRESETS };
