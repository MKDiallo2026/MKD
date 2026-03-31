/**
 * @module facebook
 * @description Publication de vidéos sur une Page Facebook via Graph API
 * Utilise le Page Access Token pour uploader et publier
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const FB_GRAPH_BASE = 'https://graph.facebook.com/v19.0';

/**
 * Publie une vidéo sur une Page Facebook depuis une URL publique
 *
 * @param {Object} params - Paramètres de publication
 * @param {string} params.videoUrl - URL publique de la vidéo (InVideo)
 * @param {string} params.legende - Légende/description du post Facebook
 * @param {string[]} params.hashtags - Hashtags à ajouter à la légende
 * @param {string} [params.titre] - Titre de la vidéo
 * @returns {Promise<string>} URL du post Facebook publié
 */
export async function publishToFacebook({ videoUrl, legende, hashtags, titre }) {
  if (!process.env.FACEBOOK_PAGE_ID || !process.env.FACEBOOK_ACCESS_TOKEN) {
    throw new Error('FACEBOOK_PAGE_ID ou FACEBOOK_ACCESS_TOKEN manquant dans .env');
  }

  return apiCall(async () => {
    const pageId = process.env.FACEBOOK_PAGE_ID;
    const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;

    // Construire la description complète avec hashtags
    const hashtagString = (hashtags || []).join(' ');
    const fullDescription = `${legende}\n\n${hashtagString}`.trim();

    logger.publish(`[facebook] Upload vidéo vers page ${pageId}`);

    // Étape 1 : Upload de la vidéo via URL source
    const uploadResponse = await fetch(`${FB_GRAPH_BASE}/${pageId}/videos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        file_url: videoUrl,
        description: fullDescription.substring(0, 2200),
        title: titre ? titre.substring(0, 255) : 'MKD Media Intelligence',
        published: true,
        access_token: accessToken,
      }),
    });

    if (!uploadResponse.ok) {
      const errorBody = await uploadResponse.json().catch(() => ({}));
      const errMsg = errorBody?.error?.message || await uploadResponse.text();
      const err = new Error(`Facebook API ${uploadResponse.status}: ${errMsg}`);
      err.status = uploadResponse.status;
      throw err;
    }

    const uploadData = await uploadResponse.json();
    const videoId = uploadData.id;

    if (!videoId) {
      throw new Error('Facebook: ID vidéo absent dans la réponse');
    }

    const postUrl = `https://www.facebook.com/${pageId}/videos/${videoId}`;
    logger.success(`[facebook] Publié: ${postUrl}`);
    return postUrl;
  }, 'Facebook:publishVideo');
}

/**
 * Publie un post texte avec lien sur la Page Facebook (fallback si vidéo échoue)
 *
 * @param {Object} params - Paramètres du post
 * @param {string} params.message - Texte du post
 * @param {string} [params.link] - URL à partager
 * @returns {Promise<string>} URL du post Facebook
 */
export async function publishTextPost({ message, link }) {
  if (!process.env.FACEBOOK_PAGE_ID || !process.env.FACEBOOK_ACCESS_TOKEN) {
    throw new Error('Credentials Facebook manquants dans .env');
  }

  return apiCall(async () => {
    const pageId = process.env.FACEBOOK_PAGE_ID;
    const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;

    const body = {
      message: message.substring(0, 63206), // Limite Facebook
      access_token: accessToken,
    };
    if (link) body.link = link;

    const response = await fetch(`${FB_GRAPH_BASE}/${pageId}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const errMsg = errorBody?.error?.message || await response.text();
      const err = new Error(`Facebook API ${response.status}: ${errMsg}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const postUrl = `https://www.facebook.com/${pageId}/posts/${data.id?.split('_')[1] || data.id}`;
    logger.success(`[facebook] Post texte publié: ${postUrl}`);
    return postUrl;
  }, 'Facebook:publishTextPost');
}

export default { publishToFacebook, publishTextPost };
