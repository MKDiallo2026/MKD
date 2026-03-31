/**
 * @module fetcher
 * @description Récupère et parse tous les flux RSS des sources configurées
 */

import 'dotenv/config';
import Parser from 'rss-parser';
import { SOURCES } from './sources.js';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const parser = new Parser({
  timeout: 15000,
  customFields: {
    item: ['description', 'summary', 'content:encoded', 'media:content'],
  },
});

/**
 * @typedef {Object} Article
 * @property {string} title - Titre de l'article
 * @property {string} link - URL de l'article
 * @property {string} description - Résumé/description
 * @property {string} pubDate - Date de publication ISO
 * @property {string} sourceName - Nom de la source
 * @property {'fr'|'en'} language - Langue de l'article
 * @property {number} priority - Priorité de la source (1-3)
 */

/**
 * Récupère et parse un flux RSS unique
 *
 * @param {{ name: string, url: string, language: string, priority: number }} source
 * @returns {Promise<Article[]>} Liste d'articles parsés
 */
async function fetchSingleSource(source) {
  return apiCall(async () => {
    const feed = await parser.parseURL(source.url);
    const articles = (feed.items || []).map((item) => ({
      title: (item.title || '').trim(),
      link: item.link || item.guid || '',
      description: (
        item.description ||
        item.summary ||
        item['content:encoded'] ||
        ''
      ).replace(/<[^>]*>/g, '').substring(0, 1000).trim(), // strip HTML
      pubDate: item.pubDate || item.isoDate || new Date().toISOString(),
      sourceName: source.name,
      language: source.language,
      priority: source.priority,
    })).filter((a) => a.title && a.link);

    logger.success(`[rss] ${source.name} — ${articles.length} articles récupérés`);
    return articles;
  }, `RSS:${source.name}`);
}

/**
 * Récupère tous les flux RSS en parallèle (par groupe de 5 pour éviter la surcharge)
 * Les sources sont triées par priorité avant le fetch.
 *
 * @returns {Promise<Article[]>} Tous les articles de toutes les sources, dédupliqués par URL
 */
export async function fetchAllSources() {
  logger.info(`[rss] Démarrage fetch — ${SOURCES.length} sources configurées`);

  // Trier par priorité croissante (1 = haute priorité traité en premier)
  const sorted = [...SOURCES].sort((a, b) => a.priority - b.priority);

  const allArticles = [];
  const seenLinks = new Set();

  // Traitement par batch de 5 sources en parallèle
  const batchSize = 5;
  for (let i = 0; i < sorted.length; i += batchSize) {
    const batch = sorted.slice(i, i + batchSize);
    const results = await Promise.allSettled(batch.map(fetchSingleSource));

    for (const result of results) {
      if (result.status === 'fulfilled') {
        for (const article of result.value) {
          if (!seenLinks.has(article.link)) {
            seenLinks.add(article.link);
            allArticles.push(article);
          }
        }
      } else {
        logger.error(`[rss] Batch fetch échoué`, result.reason);
      }
    }
  }

  logger.success(`[rss] Total: ${allArticles.length} articles uniques récupérés`);
  return allArticles;
}

// Test direct: node src/rss/fetcher.js
if (process.argv[1].includes('fetcher.js')) {
  const articles = await fetchAllSources();
  logger.info(`[test] ${articles.length} articles, 3 premiers:`);
  articles.slice(0, 3).forEach((a) => {
    console.log(`  - [${a.sourceName}] ${a.title.substring(0, 80)}`);
  });
}

export default { fetchAllSources };
