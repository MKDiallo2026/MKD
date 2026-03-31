/**
 * @module buffer
 * @description Publication sur TikTok et Facebook via l'API Buffer
 * Buffer.com permet de programmer et publier sur TikTok avec une API officielle
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const BUFFER_API_BASE = 'https://api.bufferapp.com/1';

/**
 * Crée un post Buffer et le publie immédiatement (ou le programme)
 *
 * @param {Object} params - Paramètres du post
 * @param {string} params.profileId - ID du profil Buffer (TikTok ou Facebook)
 * @param {string} params.text - Texte/légende du post
 * @param {string} params.videoUrl - URL de la vidéo à publier
 * @param {boolean} [params.now=true] - Publier immédiatement
 * @param {string} [params.platform] - Nom de la plateforme pour les logs
 * @returns {Promise<string>} URL du post créé ou ID du post Buffer
 */
async function createBufferPost({ profileId, text, videoUrl, now = true, platform = 'unknown' }) {
  return apiCall(async () => {
    const formData = new URLSearchParams();
    formData.append('profile_ids[]', profileId);
    formData.append('text', text.substring(0, 2200));
    formData.append('now', now.toString());
    formData.append('access_token', process.env.BUFFER_ACCESS_TOKEN);

    // Ajouter l'URL média si disponible
    if (videoUrl) {
      formData.append('media[video]', videoUrl);
    }

    const response = await fetch(`${BUFFER_API_BASE}/updates/create.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const errMsg = errorBody?.error || errorBody?.message || await response.text();
      const err = new Error(`Buffer API ${response.status}: ${errMsg}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();

    if (!data.success && !data.updates) {
      throw new Error(`Buffer: publication échouée — ${JSON.stringify(data)}`);
    }

    const updateId = data.updates?.[0]?.id || data.id;
    logger.success(`[buffer:${platform}] Post créé: ID ${updateId}`);
    return updateId;
  }, `Buffer:${platform}`);
}

/**
 * Publie une vidéo sur TikTok via Buffer
 *
 * @param {Object} params - Paramètres TikTok
 * @param {string} params.videoUrl - URL publique de la vidéo verticale (9:16)
 * @param {string} params.legende - Légende TikTok (max 2200 chars)
 * @param {string[]} params.hashtags - Hashtags TikTok
 * @param {string} [params.son] - Son suggéré (informatif seulement)
 * @returns {Promise<string>} ID du post Buffer créé
 */
export async function publishToTikTok({ videoUrl, legende, hashtags, son }) {
  if (!process.env.BUFFER_ACCESS_TOKEN || !process.env.BUFFER_TIKTOK_PROFILE_ID) {
    throw new Error('BUFFER_ACCESS_TOKEN ou BUFFER_TIKTOK_PROFILE_ID manquant dans .env');
  }

  const hashtagString = (hashtags || []).join(' ');
  const fullCaption = `${legende}\n\n${hashtagString}`.trim();

  if (son) {
    logger.info(`[buffer:tiktok] Son suggéré: ${son}`);
  }

  logger.publish(`[buffer:tiktok] Publication TikTok en cours`);

  const postId = await createBufferPost({
    profileId: process.env.BUFFER_TIKTOK_PROFILE_ID,
    text: fullCaption,
    videoUrl,
    now: true,
    platform: 'tiktok',
  });

  return `https://www.tiktok.com/@mkdmedia/video/${postId}`;
}

/**
 * Publie une vidéo sur Facebook via Buffer (alternative à l'API directe)
 *
 * @param {Object} params - Paramètres Facebook
 * @param {string} params.videoUrl - URL publique de la vidéo
 * @param {string} params.legende - Légende Facebook
 * @param {string[]} params.hashtags - Hashtags
 * @returns {Promise<string>} ID du post Buffer créé
 */
export async function publishFacebookViaBuffer({ videoUrl, legende, hashtags }) {
  if (!process.env.BUFFER_ACCESS_TOKEN || !process.env.BUFFER_FACEBOOK_PROFILE_ID) {
    throw new Error('BUFFER_ACCESS_TOKEN ou BUFFER_FACEBOOK_PROFILE_ID manquant dans .env');
  }

  const hashtagString = (hashtags || []).join(' ');
  const fullCaption = `${legende}\n\n${hashtagString}`.trim();

  logger.publish(`[buffer:facebook] Publication Facebook via Buffer en cours`);

  const postId = await createBufferPost({
    profileId: process.env.BUFFER_FACEBOOK_PROFILE_ID,
    text: fullCaption,
    videoUrl,
    now: true,
    platform: 'facebook',
  });

  return postId;
}

export default { publishToTikTok, publishFacebookViaBuffer };
