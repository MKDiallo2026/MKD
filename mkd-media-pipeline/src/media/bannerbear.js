/**
 * @module bannerbear
 * @description Génération de miniatures YouTube branded via Bannerbear
 * Utilise un template Bannerbear avec superposition titre + image fond + labels
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const BANNERBEAR_API_BASE = 'https://api.bannerbear.com/v2';

/** Timeout maximum pour la génération d'image (2 minutes) */
const IMAGE_GENERATION_TIMEOUT_MS = 2 * 60 * 1000;
/** Intervalle de polling */
const POLL_INTERVAL_MS = 3_000;

/**
 * Poll le statut d'une image Bannerbear jusqu'à completion
 *
 * @param {string} uid - UID de l'image Bannerbear
 * @returns {Promise<string>} URL publique PNG de la miniature
 */
async function pollImageStatus(uid) {
  const startTime = Date.now();

  while (Date.now() - startTime < IMAGE_GENERATION_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

    const response = await fetch(`${BANNERBEAR_API_BASE}/images/${uid}`, {
      headers: {
        Authorization: `Bearer ${process.env.BANNERBEAR_API_KEY}`,
      },
    });

    if (!response.ok) {
      const err = new Error(`Bannerbear poll ${response.status}: ${await response.text()}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const elapsed = Math.round((Date.now() - startTime) / 1000);
    logger.info(`[bannerbear] Image ${uid} — status: ${data.status} (${elapsed}s)`);

    if (data.status === 'completed') {
      const imageUrl = data.image_url_png || data.image_url || data.url;
      if (!imageUrl) {
        throw new Error('Bannerbear: status completed mais aucune URL image');
      }
      return imageUrl;
    }

    if (data.status === 'failed') {
      throw new Error(
        `Bannerbear: génération échouée — ${data.error_message || 'raison inconnue'}`
      );
    }
    // Statuts en attente: 'pending', 'generating'
  }

  throw new Error(`Bannerbear: timeout après ${IMAGE_GENERATION_TIMEOUT_MS / 60000} minutes`);
}

/**
 * Génère une miniature YouTube via Bannerbear avec le template configuré
 *
 * @param {Object} params - Paramètres de la miniature
 * @param {string} params.titreYoutube - Titre principal à afficher
 * @param {string} params.dalleImageUrl - URL de l'image de fond DALL-E
 * @param {string} params.sourceName - Nom de la source (ex: "RFI Afrique")
 * @returns {Promise<string>} URL publique PNG de la miniature finale
 */
export async function generateThumbnail({ titreYoutube, dalleImageUrl, sourceName }) {
  if (!process.env.BANNERBEAR_API_KEY) {
    throw new Error('BANNERBEAR_API_KEY manquant dans .env');
  }
  if (!process.env.BANNERBEAR_TEMPLATE_ID) {
    throw new Error('BANNERBEAR_TEMPLATE_ID manquant dans .env');
  }

  const todayFormatted = new Date().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return apiCall(async () => {
    logger.info(`[bannerbear] Génération miniature: "${titreYoutube.substring(0, 50)}"`);

    const response = await fetch(`${BANNERBEAR_API_BASE}/images`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.BANNERBEAR_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template: process.env.BANNERBEAR_TEMPLATE_ID,
        modifications: [
          {
            name: 'titre',
            text: titreYoutube,
          },
          {
            name: 'image_fond',
            image_url: dalleImageUrl,
          },
          {
            name: 'source_label',
            text: sourceName || 'MKD Media',
          },
          {
            name: 'date_label',
            text: todayFormatted,
          },
        ],
        webhook_url: null, // Polling synchrone
        transparent: false,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const err = new Error(`Bannerbear API ${response.status}: ${errorBody}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const uid = data.uid;

    if (!uid) {
      throw new Error('Bannerbear: UID absent dans la réponse de création');
    }

    logger.info(`[bannerbear] Job créé: ${uid}`);

    // Si déjà completed (rare mais possible)
    if (data.status === 'completed') {
      const imageUrl = data.image_url_png || data.image_url;
      logger.success(`[bannerbear] Miniature prête: ${imageUrl.substring(0, 60)}...`);
      return imageUrl;
    }

    // Sinon polling
    const imageUrl = await pollImageStatus(uid);
    logger.success(`[bannerbear] Miniature prête: ${imageUrl.substring(0, 60)}...`);
    return imageUrl;
  }, 'Bannerbear:generateThumbnail');
}

export default { generateThumbnail };
