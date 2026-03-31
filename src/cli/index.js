#!/usr/bin/env node
/**
 * MKD Media Intelligence — CLI principal
 */

import { program } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { createInterface } from 'readline';
import { table } from 'table';

// Chargement différé pour éviter les erreurs si .env manquant
async function loadModules() {
  const { runPipeline } = await import('../pipeline/pipeline.js');
  const { fetchRecentArticles } = await import('../fetcher/rss.js');
  const { selectTopArticles } = await import('../fetcher/ranker.js');
  const { generateScript } = await import('../generator/claude.js');
  const { saveScript, listScripts, loadScript } = await import('../storage/store.js');
  const { startScheduler, CRON_PRESETS } = await import('../scheduler/scheduler.js');
  return { runPipeline, fetchRecentArticles, selectTopArticles, generateScript, saveScript, listScripts, loadScript, startScheduler, CRON_PRESETS };
}

// ── Banner ──────────────────────────────────────────────────────────────────
function printBanner() {
  console.log(chalk.red.bold(`
╔══════════════════════════════════════════╗
║   MKD MEDIA INTELLIGENCE                ║
║   Automation Géopolitique Africaine     ║
╚══════════════════════════════════════════╝
`));
}

// ── Commande: generate ──────────────────────────────────────────────────────
async function cmdGenerate(options) {
  printBanner();
  const { runPipeline } = await loadModules();

  const spinner = ora({
    text: 'Démarrage du pipeline...',
    color: 'red',
  }).start();

  try {
    const results = await runPipeline({
      format: options.format,
      hoursBack: parseInt(options.hours || 24),
      maxArticles: parseInt(options.max || 5),
      skipCache: options.skipCache,
      dryRun: options.dryRun,
    });

    spinner.succeed(chalk.green('Pipeline terminé !'));

    console.log('\n' + chalk.bold('── Résumé ──────────────────────────────'));
    console.log(`Articles collectés:  ${chalk.cyan(results.articles_fetches)}`);
    console.log(`Articles filtrés:    ${chalk.cyan(results.articles_filtres)}`);
    console.log(`Scripts générés:     ${chalk.green(results.scripts_generes)}`);
    console.log(`Erreurs:             ${results.erreurs > 0 ? chalk.red(results.erreurs) : chalk.green(0)}`);
    console.log(`Durée:               ${chalk.yellow((results.duree_ms / 1000).toFixed(1) + 's')}`);

    if (results.scripts.length > 0) {
      console.log('\n' + chalk.bold('── Scripts générés ─────────────────────'));
      for (const s of results.scripts) {
        console.log(`  ${chalk.green('✓')} ${s.titre || s.filename}`);
      }
    }

    console.log('\n' + chalk.dim(`Fichiers dans: output/scripts/`));

  } catch (err) {
    spinner.fail(chalk.red(`Erreur: ${err.message}`));
    if (err.message.includes('ANTHROPIC_API_KEY')) {
      console.log(chalk.yellow('\n  → Créez un fichier .env avec votre ANTHROPIC_API_KEY'));
      console.log(chalk.dim('  → cp .env.example .env && nano .env'));
    }
    process.exit(1);
  }
}

// ── Commande: fetch ──────────────────────────────────────────────────────────
async function cmdFetch(options) {
  printBanner();
  const { fetchRecentArticles, selectTopArticles } = await loadModules();

  const spinner = ora('Récupération des flux RSS...').start();

  try {
    const articles = await fetchRecentArticles(parseInt(options.hours || 24));
    const top = selectTopArticles(articles, parseInt(options.max || 20));
    spinner.succeed(`${articles.length} articles collectés, ${top.length} pertinents`);

    const rows = [
      [chalk.bold('Score'), chalk.bold('Source'), chalk.bold('Titre'), chalk.bold('Date')],
      ...top.map(a => [
        chalk.yellow(a.score_local),
        chalk.cyan(a.source.slice(0, 15)),
        a.titre.slice(0, 55),
        new Date(a.date).toLocaleDateString('fr-FR'),
      ]),
    ];

    console.log('\n' + table(rows, {
      columns: { 0: { width: 6 }, 1: { width: 16 }, 2: { width: 56 }, 3: { width: 12 } },
    }));

  } catch (err) {
    spinner.fail(chalk.red(`Erreur: ${err.message}`));
    process.exit(1);
  }
}

// ── Commande: list ───────────────────────────────────────────────────────────
async function cmdList() {
  printBanner();
  const { listScripts } = await loadModules();

  const scripts = await listScripts();

  if (scripts.length === 0) {
    console.log(chalk.yellow('Aucun script généré pour l\'instant.'));
    console.log(chalk.dim('→ Lancez: mkd generate'));
    return;
  }

  const rows = [
    [chalk.bold('#'), chalk.bold('Format'), chalk.bold('Urgence'), chalk.bold('Titre'), chalk.bold('Date'), chalk.bold('Source')],
    ...scripts.map((s, i) => [
      chalk.dim(i + 1),
      chalk.cyan(s.format),
      s.urgence === 'breaking' ? chalk.red(s.urgence) : s.urgence === 'fort' ? chalk.yellow(s.urgence) : s.urgence,
      s.titre.slice(0, 45),
      s.genere_le !== '—' ? new Date(s.genere_le).toLocaleDateString('fr-FR') : '—',
      s.source.slice(0, 15),
    ]),
  ];

  console.log(table(rows));
  console.log(chalk.dim(`Total: ${scripts.length} script(s) dans output/scripts/`));
}

// ── Commande: view ───────────────────────────────────────────────────────────
async function cmdView(filename) {
  const { listScripts, loadScript } = await loadModules();

  let target = filename;
  if (!target) {
    // Sélectionne le dernier script
    const scripts = await listScripts();
    if (scripts.length === 0) {
      console.log(chalk.yellow('Aucun script disponible.'));
      return;
    }
    target = scripts[0].filename;
    console.log(chalk.dim(`Affichage du dernier script: ${target}\n`));
  }

  const script = await loadScript(target);

  // Affichage formaté
  console.log(chalk.red.bold(`\n══ ${script.meta?.titre || 'Script'} ══\n`));
  console.log(chalk.bold('Format:'), script.meta?.format, '|', chalk.bold('Durée:'), script.meta?.duree_estimee);
  console.log(chalk.bold('Urgence:'), script.meta?.urgence, '|', chalk.bold('Source:'), script._generation?.source);
  console.log(chalk.bold('Tags:'), script.meta?.tags?.join(', '));

  console.log(chalk.yellow.bold('\n[ HOOK — 5 premières secondes ]'));
  console.log(script.hook?.texte);

  if (script.corps) {
    for (const segment of script.corps) {
      console.log(chalk.cyan.bold(`\n[ ${segment.titre_segment} — ${segment.duree} ]`));
      console.log(segment.texte);
    }
  }

  console.log(chalk.green.bold('\n[ CONCLUSION ]'));
  console.log(script.conclusion?.texte);

  console.log(chalk.red.bold('\n[ QUESTION COMMENTAIRES ]'));
  console.log(script.appel_commentaires?.question);

  console.log(chalk.dim('\n── Fichier JSON brut ─────────────────'));
  console.log(chalk.dim(`output/scripts/${target}`));
}

// ── Commande: schedule ───────────────────────────────────────────────────────
async function cmdSchedule(options) {
  printBanner();
  const { startScheduler, CRON_PRESETS } = await loadModules();

  const preset = options.preset ? CRON_PRESETS[options.preset] : null;
  const expression = options.cron || preset || undefined;

  if (options.list) {
    console.log(chalk.bold('\nPrésets disponibles:'));
    for (const [name, expr] of Object.entries(CRON_PRESETS)) {
      console.log(`  ${chalk.cyan(name.padEnd(10))} ${chalk.dim(expr)}`);
    }
    return;
  }

  console.log(chalk.green('Scheduler actif — Ctrl+C pour arrêter\n'));

  startScheduler(expression, {
    format: options.format || 'moyen',
    maxArticles: parseInt(options.max || 5),
  });

  // Maintient le process en vie
  await new Promise(() => {});
}

// ── Commande: script (manuel) ────────────────────────────────────────────────
async function cmdScript(options) {
  printBanner();
  const { generateScript, saveScript } = await loadModules();

  // Saisie interactive
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const question = (q) => new Promise(resolve => rl.question(q, resolve));

  console.log(chalk.bold('Génération manuelle d\'un script\n'));

  const titre = await question(chalk.cyan('Titre/sujet de l\'article: '));
  const description = await question(chalk.cyan('Résumé (contexte, faits): '));
  const source = await question(chalk.cyan('Source (ex: RFI, Jeune Afrique): '));
  const lien = await question(chalk.cyan('Lien (optionnel): '));
  rl.close();

  const article = {
    id: Buffer.from(titre).toString('base64').slice(0, 16),
    titre,
    description,
    source: source || 'Manuel',
    region: 'Afrique',
    lien: lien || '',
    date: new Date().toISOString(),
    contenu_complet: '',
    priorite: 10,
  };

  const spinner = ora('Génération du script...').start();

  try {
    const script = await generateScript(article, options.format || 'moyen');
    spinner.succeed('Script généré !');
    const { filename } = await saveScript(script);
    console.log(chalk.green(`\nSauvegardé: output/scripts/${filename}`));
    console.log(chalk.dim(`\nPour lire: mkd view ${filename}`));
  } catch (err) {
    spinner.fail(chalk.red(`Erreur: ${err.message}`));
    process.exit(1);
  }
}

// ── Programme principal ──────────────────────────────────────────────────────
program
  .name('mkd')
  .description('MKD Media Intelligence — Automation géopolitique africaine')
  .version('1.0.0');

program
  .command('generate')
  .alias('g')
  .description('Lance le pipeline complet: fetch → score → génération → sauvegarde')
  .option('-f, --format <format>', 'Format du script: court | moyen | long', 'moyen')
  .option('-h, --hours <heures>', 'Articles des N dernières heures', '24')
  .option('-m, --max <nb>', 'Nombre max de scripts à générer', '5')
  .option('--skip-cache', 'Ignore le cache (re-traite tous les articles)')
  .option('--dry-run', 'Simule sans appeler Claude (test du pipeline)')
  .action(cmdGenerate);

program
  .command('fetch')
  .alias('f')
  .description('Collecte et affiche les articles sans générer de scripts')
  .option('-h, --hours <heures>', 'Articles des N dernières heures', '24')
  .option('-m, --max <nb>', 'Nombre d\'articles à afficher', '20')
  .action(cmdFetch);

program
  .command('list')
  .alias('l')
  .description('Liste tous les scripts générés')
  .action(cmdList);

program
  .command('view [filename]')
  .alias('v')
  .description('Affiche un script (dernier par défaut)')
  .action(cmdView);

program
  .command('script')
  .alias('s')
  .description('Génère un script manuellement (saisie interactive)')
  .option('-f, --format <format>', 'Format: court | moyen | long', 'moyen')
  .action(cmdScript);

program
  .command('schedule')
  .description('Lance le scheduler automatique')
  .option('-c, --cron <expression>', 'Expression cron personnalisée')
  .option('-p, --preset <preset>', 'Préset: matin | midi | soir | biheure | hebdo')
  .option('-f, --format <format>', 'Format des scripts générés', 'moyen')
  .option('-m, --max <nb>', 'Scripts max par run', '5')
  .option('--list', 'Liste les présets disponibles')
  .action(cmdSchedule);

program.parse(process.argv);

// Affiche l'aide si aucune commande
if (!process.argv.slice(2).length) {
  printBanner();
  program.outputHelp();
}
