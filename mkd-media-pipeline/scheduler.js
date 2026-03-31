/**
 * @module scheduler
 * @description Scheduler cron — lance le pipeline toutes les 15 minutes
 * Protège contre les lancements simultanés avec un flag isRunning
 */

import 'dotenv/config';
import cron from 'node-cron';
import { runPipeline } from './pipeline.js';
import { logger } from './src/utils/logger.js';

/** Flag anti-concurrence — empêche deux exécutions simultanées */
let isRunning = false;

/** Compteur de cycles pour les stats */
let cycleCount = 0;

/**
 * Wrapper sécurisé autour de runPipeline
 * Ignore le déclenchement si un cycle est déjà en cours
 *
 * @returns {Promise<void>}
 */
async function safePipelineRun() {
  if (isRunning) {
    logger.warn('[scheduler] ⚠️  Pipeline déjà en cours — cycle ignoré');
    return;
  }

  isRunning = true;
  cycleCount++;
  const cycleLabel = `Cycle #${cycleCount}`;

  logger.section(`${cycleLabel} — Démarrage`);
  logger.info(`[scheduler] ${new Date().toISOString()} — Lancement automatique`);

  try {
    const stats = await runPipeline();
    logger.success(
      `[scheduler] ${cycleLabel} terminé — ${stats.published} vidéos publiées, ${stats.errors} erreurs`
    );
  } catch (error) {
    logger.error(`[scheduler] ${cycleLabel} échoué de façon inattendue`, error);
  } finally {
    isRunning = false;
  }
}

// ── Démarrage du cron ──────────────────────────────────────────────────
logger.section('MKD MEDIA INTELLIGENCE — SCHEDULER DÉMARRÉ');
logger.info('[scheduler] Fréquence: toutes les 15 minutes');
logger.info('[scheduler] Expression cron: */15 * * * *');
logger.info(`[scheduler] Démarrage à: ${new Date().toISOString()}`);
logger.info('[scheduler] Premier cycle dans: ~15 minutes (ou exécutez "npm run run-once" immédiatement)');

// Cron : toutes les 15 minutes
cron.schedule('*/15 * * * *', safePipelineRun, {
  scheduled: true,
  timezone: 'Europe/Paris',
});

// Gestion propre des signaux système
process.on('SIGINT', () => {
  logger.warn('[scheduler] SIGINT reçu — arrêt propre');
  if (isRunning) {
    logger.warn('[scheduler] Pipeline en cours — attente de la fin du cycle...');
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.warn('[scheduler] SIGTERM reçu — arrêt du scheduler');
  process.exit(0);
});

process.on('uncaughtException', (error) => {
  logger.error('[scheduler] Exception non capturée', error);
  isRunning = false; // Permettre le prochain cycle
});

process.on('unhandledRejection', (reason) => {
  logger.error('[scheduler] Promise rejetée non gérée', reason);
  isRunning = false;
});
