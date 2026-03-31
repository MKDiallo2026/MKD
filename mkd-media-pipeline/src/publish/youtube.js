/**
 * @module youtube
 * @description Upload de vidéos sur YouTube via l'API Google avec OAuth2
 * Gère l'authentification par refresh_token et la mise à jour des miniatures
 */

import 'dotenv/config';
import { createReadStream, statSync } from 'fs';
import { google } from 'googleapis';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

/**
 * Crée et configure le client OAuth2 Google avec rafraîchissement auto du token
 *
 * @returns {import('googleapis').Auth.OAuth2Client} Client OAuth2 authentifié
 */
function createOAuthClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.YOUTUBE_CLIENT_ID,
    process.env.YOUTUBE_CLIENT_SECRET,
    'urn:ietf:wg:oauth:2.0:oob' // Redirect URI pour desktop/server
  );

  oauth2Client.setCredentials({
    refresh_token: process.env.YOUTUBE_REFRESH_TOKEN,
  });

  return oauth2Client;
}

/**
 * Télécharge une miniature depuis une URL et la retourne en Buffer
 *
 * @param {string} thumbnailUrl - URL publique de la miniature (Bannerbear)
 * @returns {Promise<Buffer>} Buffer de l'image
 */
async function fetchThumbnailBuffer(thumbnailUrl) {
  const response = await fetch(thumbnailUrl);
  if (!response.ok) {
    throw new Error(`Impossible de télécharger la miniature: ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Upload une vidéo sur YouTube avec titre, description, tags et miniature
 *
 * @param {string} videoPath - Chemin local du fichier vidéo (MP4)
 * @param {string} title - Titre de la vidéo YouTube (100 chars max)
 * @param {string} description - Description (5000 chars max, SEO)
 * @param {string[]} tags - Tags YouTube (max 500 chars total)
 * @param {string} thumbnailUrl - URL publique de la miniature Bannerbear
 * @returns {Promise<string>} URL YouTube publique de la vidéo uploadée
 */
export async function uploadVideo(videoPath, title, description, tags, thumbnailUrl) {
  if (!process.env.YOUTUBE_CLIENT_ID || !process.env.YOUTUBE_CLIENT_SECRET || !process.env.YOUTUBE_REFRESH_TOKEN) {
    throw new Error('Credentials YouTube OAuth2 manquants dans .env');
  }

  return apiCall(async () => {
    const auth = createOAuthClient();
    const youtube = google.youtube({ version: 'v3', auth });

    // Vérifier que le fichier existe
    let fileSize;
    try {
      fileSize = statSync(videoPath).size;
    } catch {
      throw new Error(`Fichier vidéo introuvable: ${videoPath}`);
    }

    logger.publish(`[youtube] Upload démarré: "${title.substring(0, 50)}" (${(fileSize / 1024 / 1024).toFixed(1)} MB)`);

    // Tronquer les tags si trop longs (limite YouTube: 500 chars total)
    let truncatedTags = tags || [];
    const tagsString = truncatedTags.join(',');
    if (tagsString.length > 490) {
      const safeLength = 0;
      truncatedTags = [];
      let charCount = 0;
      for (const tag of tags) {
        if (charCount + tag.length + 1 > 490) break;
        truncatedTags.push(tag);
        charCount += tag.length + 1;
      }
    }

    // Upload de la vidéo
    const uploadResponse = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: title.substring(0, 100),
          description: description.substring(0, 5000),
          tags: truncatedTags,
          categoryId: '25', // Actualités & Politique
          defaultLanguage: 'fr',
          defaultAudioLanguage: 'fr',
        },
        status: {
          privacyStatus: 'public',
          selfDeclaredMadeForKids: false,
          madeForKids: false,
        },
      },
      media: {
        body: createReadStream(videoPath),
      },
    });

    const videoId = uploadResponse.data.id;
    if (!videoId) {
      throw new Error('YouTube: ID vidéo absent dans la réponse d\'upload');
    }

    logger.success(`[youtube] Vidéo uploadée: ID ${videoId}`);

    // Upload de la miniature personnalisée
    if (thumbnailUrl) {
      try {
        logger.info(`[youtube] Upload miniature pour ${videoId}`);
        const thumbnailBuffer = await fetchThumbnailBuffer(thumbnailUrl);

        await youtube.thumbnails.set({
          videoId,
          media: {
            mimeType: 'image/png',
            body: thumbnailBuffer,
          },
        });

        logger.success(`[youtube] Miniature définie pour ${videoId}`);
      } catch (thumbError) {
        // Ne pas bloquer si miniature échoue
        logger.error(`[youtube] Miniature échouée (non bloquant)`, thumbError);
      }
    }

    const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
    logger.publish(`[youtube] Publié: ${youtubeUrl}`);
    return youtubeUrl;
  }, 'YouTube:uploadVideo');
}

export default { uploadVideo };
