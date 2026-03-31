/**
 * @module invideo
 * @description Création de vidéos multi-format via l'API InVideo
 * Formats : YouTube (16:9 long), Facebook (16:9 90s), TikTok (9:16 45s)
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const INVIDEO_API_BASE = 'https://api.invideo.io/v1';

/** Timeout maximum pour la génération vidéo (10 minutes) */
const VIDEO_GENERATION_TIMEOUT_MS = 10 * 60 * 1000;
/** Intervalle de polling pour vérifier le statut */
const POLL_INTERVAL_MS = 10_000;

/**
 * Attend que la génération soit terminée en interrogeant l'API
 *
 * @param {string} jobId - ID du job InVideo
 * @returns {Promise<string>} URL de téléchargement de la vidéo
 */
async function pollVideoStatus(jobId) {
  const startTime = Date.now();

  while (Date.now() - startTime < VIDEO_GENERATION_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

    const response = await fetch(`${INVIDEO_API_BASE}/videos/${jobId}`, {
      headers: {
        Authorization: `Bearer ${process.env.INVIDEO_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const err = new Error(`InVideo poll ${response.status}: ${await response.text()}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const elapsed = Math.round((Date.now() - startTime) / 1000);

    logger.info(`[invideo] Job ${jobId} — status: ${data.status} (${elapsed}s)`);

    if (data.status === 'completed') {
      const downloadUrl = data.download_url || data.video_url || data.url;
      if (!downloadUrl) {
        throw new Error('InVideo: status completed mais aucune URL de téléchargement');
      }
      return downloadUrl;
    }

    if (data.status === 'failed' || data.status === 'error') {
      throw new Error(`InVideo: génération échouée — ${data.error || data.message || 'raison inconnue'}`);
    }

    // Statuts acceptables en attente: 'queued', 'processing', 'rendering'
  }

  throw new Error(`InVideo: timeout après ${VIDEO_GENERATION_TIMEOUT_MS / 60000} minutes pour job ${jobId}`);
}

/**
 * Crée un job vidéo InVideo avec les paramètres donnés
 *
 * @param {Object} params - Paramètres de la vidéo
 * @returns {Promise<string>} URL de téléchargement
 */
async function createVideoJob(params) {
  if (!process.env.INVIDEO_API_KEY) {
    throw new Error('INVIDEO_API_KEY manquant dans .env');
  }

  return apiCall(async () => {
    const response = await fetch(`${INVIDEO_API_BASE}/videos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.INVIDEO_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const err = new Error(`InVideo API ${response.status}: ${errorBody}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const jobId = data.job_id || data.id || data.video_id;

    if (!jobId) {
      throw new Error('InVideo: job_id absent dans la réponse de création');
    }

    logger.video(`[invideo] Job créé: ${jobId} (${params.format})`);

    // Polling jusqu'à completion
    const downloadUrl = await pollVideoStatus(jobId);
    logger.success(`[invideo] Vidéo prête: ${downloadUrl.substring(0, 60)}...`);
    return downloadUrl;
  }, `InVideo:${params.format}`);
}

/**
 * Crée une vidéo YouTube longue format (16:9, 8-12 minutes)
 *
 * @param {Object} script - Script YouTube généré par Claude
 * @param {string} audioPath - Chemin local du fichier MP3 ElevenLabs
 * @param {string} title - Titre de la vidéo
 * @returns {Promise<string>} URL de téléchargement de la vidéo
 */
export async function createYouTubeVideo(script, audioPath, title) {
  logger.video(`[invideo] Création vidéo YouTube: "${title.substring(0, 50)}"`);

  return createVideoJob({
    format: 'youtube',
    title,
    aspect_ratio: '16:9',
    duration: 'long',
    script: {
      hook: script.hook,
      sections: [script.partie_1, script.partie_2, script.partie_3],
      conclusion: script.conclusion,
    },
    audio_url: audioPath.startsWith('http') ? audioPath : undefined,
    template: 'geopolitics_documentary',
    style: {
      theme: 'dark_cinematic',
      font: 'bold_sans',
      color_scheme: 'dark_gold',
      transitions: 'smooth_cut',
    },
    branding: {
      watermark_text: 'MKD Media Intelligence',
      watermark_position: 'bottom_right',
    },
  });
}

/**
 * Crée une vidéo Facebook courte (16:9, ~90 secondes)
 *
 * @param {Object} script - Script Facebook généré par Claude
 * @param {string} title - Titre de la vidéo
 * @returns {Promise<string>} URL de téléchargement de la vidéo
 */
export async function createFacebookVideo(script, title) {
  logger.video(`[invideo] Création vidéo Facebook: "${title.substring(0, 50)}"`);

  return createVideoJob({
    format: 'facebook',
    title,
    aspect_ratio: '16:9',
    duration: 90,
    script: {
      text: script,
    },
    template: 'news_explainer',
    style: {
      theme: 'bold_news',
      font: 'clean_modern',
      color_scheme: 'dark_red',
      transitions: 'dynamic',
    },
    branding: {
      watermark_text: 'MKD Media Intelligence',
      watermark_position: 'bottom_right',
    },
  });
}

/**
 * Crée une vidéo TikTok verticale (9:16, ~45 secondes)
 *
 * @param {Object} script - Script TikTok généré par Claude
 * @param {string} title - Titre de la vidéo
 * @returns {Promise<string>} URL de téléchargement de la vidéo
 */
export async function createTikTokVideo(script, title) {
  logger.video(`[invideo] Création vidéo TikTok: "${title.substring(0, 50)}"`);

  return createVideoJob({
    format: 'tiktok',
    title,
    aspect_ratio: '9:16',
    duration: 45,
    script: {
      text: typeof script === 'object' ? script.script_video : script,
      screen_text: typeof script === 'object' ? script.texte_ecran : undefined,
    },
    template: 'viral_news_short',
    style: {
      theme: 'energetic_dark',
      font: 'bold_impact',
      color_scheme: 'high_contrast',
      transitions: 'fast_cuts',
      captions: true,
    },
    branding: {
      watermark_text: '@MKDMedia',
      watermark_position: 'top_right',
    },
  });
}

export default { createYouTubeVideo, createFacebookVideo, createTikTokVideo };
