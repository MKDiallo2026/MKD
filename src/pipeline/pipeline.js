/**
 * Pipeline principal — orchestre fetch → scoring → génération → sauvegarde
 */

import { fetchRecentArticles, fetchAllFeeds } from '../fetcher/rss.js';
import { selectTopArticles } from '../fetcher/ranker.js';
import { generateScript } from '../generator/claude.js';
import { saveScript, saveProcessedIds, loadProcessedIds } from '../storage/store.js';
import { notify } from './notify.js';
import config from '../config/config.js';
import logger from '../storage/logger.js';

export async function runPipeline(options = {}) {
  const {
    format = config.pipeline.defaultFormat,
    hoursBack = 24,
    maxArticles = config.pipeline.maxArticles,
    skipCache = false,
    dryRun = false,
    singleArticle = null,
  } = options;

  const startTime = Date.now();
  logger.info('=== MKD Pipeline démarré ===');

  const results = {
    articles_fetches: 0,
    articles_filtres: 0,
    scripts_generes: 0,
    scripts_sauvegardes: 0,
    erreurs: 0,
    scripts: [],
    debut: new Date().toISOString(),
    fin: null,
    duree_ms: null,
  };

  try {
    // ── 1. FETCH ────────────────────────────────────────────────────────
    logger.info(`Étape 1/4: Fetch des articles (${hoursBack}h)`);
    let articles;

    if (singleArticle) {
      articles = [singleArticle];
    } else {
      articles = await fetchRecentArticles(hoursBack);
    }
    results.articles_fetches = articles.length;

    // ── 2. FILTRE & DÉDUPLIQUE ──────────────────────────────────────────
    logger.info(`Étape 2/4: Scoring et filtrage (${articles.length} articles)`);

    const processedIds = skipCache ? new Set() : await loadProcessedIds();
    const newArticles = articles.filter(a => !processedIds.has(a.id));

    logger.info(`Articles non traités: ${newArticles.length}/${articles.length}`);

    const topArticles = selectTopArticles(newArticles, maxArticles);
    results.articles_filtres = topArticles.length;

    if (topArticles.length === 0) {
      logger.info('Aucun article pertinent trouvé. Pipeline terminé.');
      return results;
    }

    logger.info(`Top articles sélectionnés: ${topArticles.length}`);
    for (const a of topArticles) {
      logger.info(`  [${a.score_local}pts] ${a.titre.slice(0, 60)}`);
    }

    if (dryRun) {
      logger.info('Mode dry-run: génération skippée.');
      results.scripts = topArticles.map(a => ({ titre: a.titre, score: a.score_local }));
      return results;
    }

    // ── 3. GÉNÉRATION ───────────────────────────────────────────────────
    logger.info(`Étape 3/4: Génération des scripts [format: ${format}]`);

    for (const article of topArticles) {
      try {
        logger.info(`Génération: "${article.titre.slice(0, 50)}..."`);
        const script = await generateScript(article, format);
        results.scripts_generes++;

        // ── 4. SAUVEGARDE ───────────────────────────────────────────────
        const { filename } = await saveScript(script);
        results.scripts_sauvegardes++;
        results.scripts.push({ filename, titre: script.meta?.titre, score: article.score_local });

        // Marque comme traité
        processedIds.add(article.id);
        await saveProcessedIds(processedIds);

        // Notification optionnelle
        await notify(script, filename);

        // Pause entre les appels API (rate limiting)
        if (topArticles.indexOf(article) < topArticles.length - 1) {
          await new Promise(r => setTimeout(r, 2000));
        }
      } catch (err) {
        logger.error(`Erreur sur article "${article.titre.slice(0, 40)}": ${err.message}`);
        results.erreurs++;
      }
    }

  } catch (err) {
    logger.error(`Erreur pipeline: ${err.message}`);
    results.erreurs++;
  }

  results.fin = new Date().toISOString();
  results.duree_ms = Date.now() - startTime;

  logger.info(`=== Pipeline terminé en ${(results.duree_ms / 1000).toFixed(1)}s ===`);
  logger.info(`  Articles: ${results.articles_fetches} → ${results.articles_filtres} pertinents`);
  logger.info(`  Scripts générés: ${results.scripts_generes} | Erreurs: ${results.erreurs}`);

  return results;
}

export default { runPipeline };
