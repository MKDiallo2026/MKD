/**
 * Module Claude — génération de scripts via Anthropic API
 */

import Anthropic from '@anthropic-ai/sdk';
import config from '../config/config.js';
import { SYSTEM_PROMPT, SCRIPT_PROMPTS } from '../config/prompts.js';
import logger from '../storage/logger.js';

let client = null;

function getClient() {
  if (!client) {
    if (!config.claude.apiKey) {
      throw new Error('ANTHROPIC_API_KEY manquant dans .env');
    }
    client = new Anthropic({ apiKey: config.claude.apiKey });
  }
  return client;
}

/**
 * Génère un script vidéo pour un article donné
 * @param {Object} article - Article normalisé
 * @param {string} format - 'court' | 'moyen' | 'long'
 * @returns {Object} Script JSON parsé
 */
export async function generateScript(article, format = null) {
  const scriptFormat = format ?? config.pipeline.defaultFormat;
  const promptTemplate = SCRIPT_PROMPTS[scriptFormat];

  if (!promptTemplate) {
    throw new Error(`Format inconnu: ${scriptFormat}. Utilisez: court, moyen, long`);
  }

  const userMessage = `${promptTemplate}

ARTICLE SOURCE :
Titre: ${article.titre}
Source: ${article.source} (${article.region})
Date: ${new Date(article.date).toLocaleDateString('fr-FR')}
Lien: ${article.lien}

Résumé:
${article.description}

${article.contenu_complet ? `Contenu complet:\n${article.contenu_complet.slice(0, 2000)}` : ''}

Génère maintenant le script JSON complet.`;

  logger.info(`Génération script [${scriptFormat}] pour: "${article.titre.slice(0, 60)}..."`);

  const anthropic = getClient();
  const response = await anthropic.messages.create({
    model: config.claude.model,
    max_tokens: scriptFormat === 'long' ? 8000 : scriptFormat === 'moyen' ? 4000 : 2000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
  });

  const rawText = response.content[0].text;

  // Extrait le JSON de la réponse
  let script;
  try {
    // Cherche un bloc JSON dans la réponse
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Pas de JSON trouvé dans la réponse');
    script = JSON.parse(jsonMatch[0]);
  } catch (err) {
    logger.error(`Erreur parsing JSON: ${err.message}`);
    logger.debug(`Réponse brute: ${rawText.slice(0, 500)}`);
    throw new Error(`Claude n'a pas retourné de JSON valide: ${err.message}`);
  }

  // Enrichit le script avec les métadonnées de génération
  script._generation = {
    article_id: article.id,
    article_titre: article.titre,
    source: article.source,
    lien_source: article.lien,
    format: scriptFormat,
    modele: config.claude.model,
    genere_le: new Date().toISOString(),
    tokens_utilises: response.usage?.output_tokens || null,
  };

  return script;
}

/**
 * Évalue la pertinence d'un article via Claude (plus précis que le scoring local)
 */
export async function evaluateRelevance(article) {
  const { RELEVANCE_PROMPT } = await import('../config/prompts.js');
  const anthropic = getClient();

  const response = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001', // Modèle rapide pour le tri
    max_tokens: 200,
    system: RELEVANCE_PROMPT,
    messages: [{
      role: 'user',
      content: `Titre: ${article.titre}\nSource: ${article.source}\nRésumé: ${article.description.slice(0, 300)}`
    }],
  });

  try {
    const jsonMatch = response.content[0].text.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch[0]);
  } catch {
    return { score: 50, raison: 'Évaluation indisponible', angle: null, urgence: 'normal' };
  }
}

export default { generateScript, evaluateRelevance };
