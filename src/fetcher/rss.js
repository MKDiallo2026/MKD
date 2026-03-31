/**
 * Module de fetch RSS — récupère et normalise les articles
 */

import Parser from 'rss-parser';
import { RSS_FEEDS } from '../config/feeds.js';
import logger from '../storage/logger.js';

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'MKD-Media-Intelligence/1.0 (RSS Reader)',
    'Accept': 'application/rss+xml, application/xml, text/xml',
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent'],
      ['dc:creator', 'creator'],
      ['category', 'categories', { keepArray: true }],
    ],
  },
});

/**
 * Récupère les articles d'un seul feed
 */
async function fetchFeed(feed) {
  try {
    const parsed = await parser.parseURL(feed.url);
    return parsed.items.map(item => ({
      id: Buffer.from(item.link || item.guid || item.title).toString('base64').slice(0, 16),
      titre: item.title?.trim() || '',
      description: item.contentSnippet || item.summary || item.content || '',
      lien: item.link || '',
      date: item.isoDate || item.pubDate || new Date().toISOString(),
      auteur: item.creator || item.author || feed.name,
      categories: item.categories || [],
      source: feed.name,
      region: feed.region,
      priorite: feed.priority,
      tags: feed.tags,
      contenu_complet: item.content || item['content:encoded'] || '',
    }));
  } catch (err) {
    logger.warn(`Feed inaccessible: ${feed.name} — ${err.message}`);
    return [];
  }
}

/**
 * Récupère tous les feeds en parallèle
 */
export async function fetchAllFeeds(feeds = RSS_FEEDS) {
  const results = await Promise.allSettled(feeds.map(f => fetchFeed(f)));
  const articles = [];

  for (const result of results) {
    if (result.status === 'fulfilled') {
      articles.push(...result.value);
    }
  }

  // Déduplique par lien
  const seen = new Set();
  const unique = articles.filter(a => {
    if (seen.has(a.lien)) return false;
    seen.add(a.lien);
    return true;
  });

  // Trie par date (plus récent en premier)
  unique.sort((a, b) => new Date(b.date) - new Date(a.date));

  logger.info(`Fetch terminé: ${unique.length} articles (${articles.length - unique.length} doublons supprimés)`);
  return unique;
}

/**
 * Récupère uniquement les articles des dernières N heures
 */
export async function fetchRecentArticles(hoursBack = 24) {
  const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000);
  const all = await fetchAllFeeds();
  const recent = all.filter(a => new Date(a.date) >= cutoff);
  logger.info(`Articles récents (${hoursBack}h): ${recent.length}/${all.length}`);
  return recent;
}

export default { fetchAllFeeds, fetchRecentArticles };
