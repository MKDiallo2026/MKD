/**
 * Module de scoring — évalue la pertinence des articles pour MKD
 */

import { RELEVANCE_KEYWORDS } from '../config/feeds.js';
import config from '../config/config.js';

/**
 * Score basé sur mots-clés (rapide, sans API)
 */
export function scoreArticleLocal(article) {
  const text = `${article.titre} ${article.description}`.toLowerCase();
  let score = 0;

  // Bonus priorité source
  score += article.priorite * 2;

  // Score mots-clés critiques (×3)
  for (const kw of RELEVANCE_KEYWORDS.critical) {
    if (text.includes(kw.toLowerCase())) score += 30;
  }

  // Score mots-clés importants (×2)
  for (const kw of RELEVANCE_KEYWORDS.important) {
    if (text.includes(kw.toLowerCase())) score += 20;
  }

  // Score mots-clés contextuels (×1)
  for (const kw of RELEVANCE_KEYWORDS.contextual) {
    if (text.includes(kw.toLowerCase())) score += 10;
  }

  // Bonus fraîcheur (moins de 6h = +20, moins de 24h = +10)
  const ageH = (Date.now() - new Date(article.date)) / 3600000;
  if (ageH < 6) score += 20;
  else if (ageH < 24) score += 10;

  // Cap à 100
  return Math.min(score, 100);
}

/**
 * Filtre et classe les articles par pertinence
 */
export function rankArticles(articles, threshold = null) {
  const minScore = threshold ?? config.pipeline.relevanceThreshold;

  const scored = articles.map(a => ({
    ...a,
    score_local: scoreArticleLocal(a),
  }));

  return scored
    .filter(a => a.score_local >= minScore)
    .sort((a, b) => b.score_local - a.score_local);
}

/**
 * Sélectionne le top N articles les plus pertinents
 */
export function selectTopArticles(articles, n = null) {
  const max = n ?? config.pipeline.maxArticles;
  const ranked = rankArticles(articles);
  return ranked.slice(0, max);
}

export default { scoreArticleLocal, rankArticles, selectTopArticles };
