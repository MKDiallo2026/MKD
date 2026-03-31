/**
 * @module dalle
 * @description Génération d'images de fond pour miniatures via DALL-E 3 (OpenAI)
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const OPENAI_API_URL = 'https://api.openai.com/v1/images/generations';

/**
 * Génère une image de fond via DALL-E 3 à partir d'un concept visuel
 * L'image est en format paysage 1792x1024 pour les miniatures YouTube.
 *
 * @param {string} miniatureConcept - Description visuelle issue du script Claude
 * @returns {Promise<string>} URL publique de l'image générée (valide ~1h)
 */
export async function generateThumbnailImage(miniatureConcept) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY manquant dans .env');
  }

  if (!miniatureConcept || miniatureConcept.trim().length === 0) {
    throw new Error('DALL-E: concept visuel vide');
  }

  // Enrichissement du prompt pour un style broadcast professionnel
  const enhancedPrompt = `${miniatureConcept} — photorealistic, dramatic cinematic lighting, geopolitical news visual, Africa context, dark atmospheric background, professional broadcast quality, ultra-detailed, 4K resolution, no text overlay, no watermarks`;

  return apiCall(async () => {
    logger.info(`[dalle] Génération image: "${miniatureConcept.substring(0, 80)}..."`);

    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt: enhancedPrompt,
        size: '1792x1024',
        quality: 'standard',
        n: 1,
        response_format: 'url',
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const err = new Error(`DALL-E API ${response.status}: ${errorBody}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const imageUrl = data.data?.[0]?.url;

    if (!imageUrl) {
      throw new Error('DALL-E: URL image absente dans la réponse');
    }

    logger.success(`[dalle] Image générée: ${imageUrl.substring(0, 60)}...`);
    return imageUrl;
  }, 'DALLE:generateThumbnailImage');
}

export default { generateThumbnailImage };
