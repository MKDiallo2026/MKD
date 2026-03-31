/**
 * Dashboard terminal — vue en temps réel du système
 */

import chalk from 'chalk';
import { listScripts } from '../storage/store.js';
import { fetchRecentArticles } from '../fetcher/rss.js';
import { selectTopArticles } from '../fetcher/ranker.js';
import config from '../config/config.js';
import { existsSync } from 'fs';
import { join } from 'path';
import { ROOT_DIR } from '../config/config.js';

export async function showDashboard() {
  console.clear();

  console.log(chalk.red.bold(`
╔══════════════════════════════════════════════════════════╗
║   MKD MEDIA INTELLIGENCE — Dashboard                    ║
║   ${new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Conakry' })}                          ║
╚══════════════════════════════════════════════════════════╝
`));

  // ── Config ────────────────────────────────────────────────────────────
  const hasEnv = existsSync(join(ROOT_DIR, '.env'));
  const hasKey = !!config.claude.apiKey;

  console.log(chalk.bold('── Configuration ──────────────────────────────────'));
  console.log(`  Fichier .env:       ${hasEnv ? chalk.green('✓ présent') : chalk.red('✗ manquant (cp .env.example .env)')}`);
  console.log(`  ANTHROPIC_API_KEY:  ${hasKey ? chalk.green('✓ configurée') : chalk.red('✗ non définie')}`);
  console.log(`  Modèle Claude:      ${chalk.cyan(config.claude.model)}`);
  console.log(`  Cron schedule:      ${chalk.cyan(config.scheduler.cron)}`);
  console.log(`  Format par défaut:  ${chalk.cyan(config.pipeline.defaultFormat)}`);
  console.log(`  Seuil pertinence:   ${chalk.cyan(config.pipeline.relevanceThreshold + '/100')}`);

  // ── Scripts ────────────────────────────────────────────────────────────
  console.log('\n' + chalk.bold('── Scripts générés ────────────────────────────────'));
  const scripts = await listScripts();

  if (scripts.length === 0) {
    console.log(chalk.dim('  Aucun script. Lancez: mkd generate'));
  } else {
    const recent = scripts.slice(0, 5);
    for (const s of recent) {
      const urgenceColor = s.urgence === 'breaking' ? chalk.red : s.urgence === 'fort' ? chalk.yellow : chalk.dim;
      console.log(`  ${urgenceColor('●')} [${chalk.cyan(s.format)}] ${s.titre.slice(0, 50)} — ${chalk.dim(s.source)}`);
    }
    if (scripts.length > 5) {
      console.log(chalk.dim(`  ... et ${scripts.length - 5} autres. Voir: mkd list`));
    }
    console.log(`\n  Total: ${chalk.green(scripts.length)} script(s)`);
  }

  // ── Sources RSS ────────────────────────────────────────────────────────
  const { RSS_FEEDS } = await import('../config/feeds.js');
  console.log('\n' + chalk.bold('── Sources RSS ────────────────────────────────────'));
  const byRegion = RSS_FEEDS.reduce((acc, f) => {
    acc[f.region] = (acc[f.region] || 0) + 1;
    return acc;
  }, {});
  for (const [region, count] of Object.entries(byRegion)) {
    console.log(`  ${chalk.cyan(region.padEnd(12))} ${count} source(s)`);
  }

  // ── Commandes rapides ─────────────────────────────────────────────────
  console.log('\n' + chalk.bold('── Commandes rapides ──────────────────────────────'));
  console.log(chalk.dim('  mkd generate              →  Pipeline complet (fetch + génération)'));
  console.log(chalk.dim('  mkd generate -f court     →  Générer des scripts courts (Reels/Shorts)'));
  console.log(chalk.dim('  mkd generate -f long      →  Générer des analyses longues'));
  console.log(chalk.dim('  mkd fetch                 →  Voir les articles sans générer'));
  console.log(chalk.dim('  mkd script                →  Génération manuelle (sujet libre)'));
  console.log(chalk.dim('  mkd list                  →  Lister tous les scripts'));
  console.log(chalk.dim('  mkd view                  →  Lire le dernier script'));
  console.log(chalk.dim('  mkd schedule -p matin     →  Scheduler automatique (7h00)'));

  console.log('\n' + chalk.dim('═'.repeat(58)));
}
