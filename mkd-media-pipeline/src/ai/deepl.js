/**
 * @module deepl
 * @description Traduction EN→FR via l'API DeepL
 * Module optionnel — ignoré si DEEPL_API_KEY absent
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const DEEPL_API_URL = 'https://api-free.deepl.com/v2/translate';

/**
 * Traduit un texte de l'anglais vers le français via DeepL
 * Si DEEPL_API_KEY est absent, retourne le texte original sans erreur.
 *
 * @param {string} text - Texte anglais à traduire
 * @returns {Promise<string>} Texte traduit en français (ou original si API non configurée)
 */
export async function translateToFrench(text) {
  if (!text || text.trim().length === 0) return text;

  if (!process.env.DEEPL_API_KEY) {
    logger.warn('[deepl] DEEPL_API_KEY absent — traduction ignorée, texte original conservé');
    return text;
  }

  return apiCall(async () => {
    const response = await fetch(DEEPL_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${process.env.DEEPL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [text],
        source_lang: 'EN',
        target_lang: 'FR',
        formality: 'default',
        tag_handling: 'xml',
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const err = new Error(`DeepL API ${response.status}: ${errorBody}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const translated = data.translations?.[0]?.text;

    if (!translated) {
      throw new Error('DeepL: réponse vide ou format inattendu');
    }

    logger.success(`[deepl] Traduit (${text.length} chars → ${translated.length} chars)`);
    return translated;
  }, 'DeepL:translateToFrench');
}

/**
 * Traduit un article complet (titre + description) si sa langue est 'en'
 * Retourne l'article tel quel si déjà en français ou DeepL non configuré.
 *
 * @param {Object} article - Article RSS
 * @param {string} article.title - Titre
 * @param {string} [article.description] - Description
 * @param {'fr'|'en'} article.language - Langue de l'article
 * @returns {Promise<Object>} Article avec titre et description traduits
 */
export async function translateArticle(article) {
  if (article.language !== 'en') return article;

  try {
    const [translatedTitle, translatedDescription] = await Promise.all([
      translateToFrench(article.title),
      translateToFrench(article.description || ''),
    ]);

    return {
      ...article,
      title: translatedTitle,
      description: translatedDescription,
      originalTitle: article.title,
      originalLanguage: 'en',
      language: 'fr',
    };
  } catch (error) {
    logger.error('[deepl] Erreur traduction article, conservation de l\'original', error);
    return article;
  }
}

export default { translateToFrench, translateArticle };
