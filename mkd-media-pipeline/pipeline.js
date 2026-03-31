/**
 * @module pipeline
 * @description Orchestrateur principal du MKD Media Intelligence Pipeline
 * Point d'entrée unique : récupère, filtre, génère et publie le contenu vidéo
 */

import 'dotenv/config';

import { fetchAllSources } from './src/rss/fetcher.js';
import { isRelevant, getMatchedKeywords } from './src/filters/keywords.js';
import { isProcessed, markProcessed } from './src/filters/dedup.js';
import { translateArticle } from './src/ai/deepl.js';
import { generateScript, buildFullNarration } from './src/ai/claude.js';
import { generateNarration } from './src/media/elevenlabs.js';
import { generateThumbnailImage } from './src/ai/dalle.js';
import { generateThumbnail } from './src/media/bannerbear.js';
import { createYouTubeVideo, createFacebookVideo, createTikTokVideo } from './src/media/invideo.js';
import { uploadVideo as uploadToYouTube } from './src/publish/youtube.js';
import { publishToFacebook } from './src/publish/facebook.js';
import { publishToTikTok } from './src/publish/buffer.js';
import { logToSheets } from './src/utils/sheets.js';
import { logger } from './src/utils/logger.js';

/**
 * Envoie une notification Telegram avec les liens de publication
 *
 * @param {string} message - Message Markdown à envoyer
 * @returns {Promise<void>}
 */
async function sendTelegramNotification(message) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    return; // Telegram non configuré — skip silencieux
  }

  try {
    const url = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: process.env.TELEGRAM_CHAT_ID,
        text: message,
        parse_mode: 'Markdown',
        disable_web_page_preview: false,
      }),
    });

    if (!response.ok) {
      logger.warn('[telegram] Notification échouée', await response.text());
    } else {
      logger.notify(`[telegram] Notification envoyée`);
    }
  } catch (error) {
    logger.warn('[telegram] Erreur notification', error.message);
  }
}

/**
 * Traite un article unique : génère et publie le contenu vidéo multi-plateforme
 *
 * @param {Object} article - Article RSS à traiter
 * @returns {Promise<Object>} Résultats de publication { youtubeUrl, facebookUrl, tiktokUrl, score }
 */
async function processArticle(article) {
  const shortTitle = article.title.substring(0, 70);

  // ── Étape 1 : Traduction si nécessaire ──────────────────────────────
  let translatedArticle = article;
  if (article.language === 'en') {
    try {
      translatedArticle = await translateArticle(article);
      logger.info(`[pipeline] Traduit EN→FR: "${shortTitle}"`);
    } catch (err) {
      logger.warn(`[pipeline] Traduction ignorée: ${err.message}`);
    }
  }

  // ── Étape 2 : Génération script Claude ──────────────────────────────
  const scriptData = await generateScript(translatedArticle);
  if (!scriptData) {
    logger.skip(`[pipeline] Ignoré (score bas): "${shortTitle}"`);
    return null;
  }

  const score = scriptData.meta.niveau_interet;
  logger.info(
    `[pipeline] ✅ Article accepté : "${scriptData.youtube.titre}" | Score: ${score}/10`
  );

  // ── Étape 3 : Génération audio + image fond (parallèle) ─────────────
  const fullScript = buildFullNarration(scriptData);

  const [audioResult, dalleResult] = await Promise.allSettled([
    generateNarration(fullScript),
    generateThumbnailImage(scriptData.youtube.miniature_concept),
  ]);

  const audioPath = audioResult.status === 'fulfilled'
    ? audioResult.value
    : (logger.error('[pipeline] ElevenLabs échoué', audioResult.reason), null);

  const dalleImageUrl = dalleResult.status === 'fulfilled'
    ? dalleResult.value
    : (logger.error('[pipeline] DALL-E échoué', dalleResult.reason), null);

  // ── Étape 4 : Génération miniature Bannerbear ────────────────────────
  let thumbnailUrl = null;
  if (dalleImageUrl) {
    try {
      thumbnailUrl = await generateThumbnail({
        titreYoutube: scriptData.youtube.titre,
        dalleImageUrl,
        sourceName: article.sourceName,
      });
    } catch (err) {
      logger.error('[pipeline] Bannerbear échoué', err);
    }
  }

  // ── Étape 5 : Création vidéos (parallèle x3) ────────────────────────
  logger.video(`[pipeline] Création des 3 vidéos en parallèle`);
  const [ytVideoResult, fbVideoResult, ttVideoResult] = await Promise.allSettled([
    createYouTubeVideo(scriptData.youtube.script, audioPath || '', scriptData.youtube.titre),
    createFacebookVideo(scriptData.facebook.script_video, scriptData.youtube.titre),
    createTikTokVideo(scriptData.tiktok, scriptData.youtube.titre),
  ]);

  const ytVideoUrl = ytVideoResult.status === 'fulfilled'
    ? ytVideoResult.value
    : (logger.error('[pipeline] InVideo YouTube échoué', ytVideoResult.reason), null);

  const fbVideoUrl = fbVideoResult.status === 'fulfilled'
    ? fbVideoResult.value
    : (logger.error('[pipeline] InVideo Facebook échoué', fbVideoResult.reason), null);

  const ttVideoUrl = ttVideoResult.status === 'fulfilled'
    ? ttVideoResult.value
    : (logger.error('[pipeline] InVideo TikTok échoué', ttVideoResult.reason), null);

  // ── Étape 6 : Publication multi-plateforme (parallèle) ──────────────
  logger.publish(`[pipeline] Publication en parallèle sur YouTube + Facebook + TikTok`);

  const [ytPubResult, fbPubResult, ttPubResult] = await Promise.allSettled([
    ytVideoUrl
      ? uploadToYouTube(
          ytVideoUrl,
          scriptData.youtube.titre,
          scriptData.youtube.description,
          scriptData.youtube.tags,
          thumbnailUrl
        )
      : Promise.reject(new Error('Pas de vidéo YouTube')),

    fbVideoUrl
      ? publishToFacebook({
          videoUrl: fbVideoUrl,
          legende: scriptData.facebook.legende,
          hashtags: scriptData.facebook.hashtags,
          titre: scriptData.youtube.titre,
        })
      : Promise.reject(new Error('Pas de vidéo Facebook')),

    ttVideoUrl
      ? publishToTikTok({
          videoUrl: ttVideoUrl,
          legende: scriptData.tiktok.legende,
          hashtags: scriptData.tiktok.hashtags,
          son: scriptData.tiktok.son_suggere,
        })
      : Promise.reject(new Error('Pas de vidéo TikTok')),
  ]);

  const publishedYoutube = ytPubResult.status === 'fulfilled'
    ? ytPubResult.value
    : (logger.error('[pipeline] Publication YouTube échouée', ytPubResult.reason), null);

  const publishedFacebook = fbPubResult.status === 'fulfilled'
    ? fbPubResult.value
    : (logger.error('[pipeline] Publication Facebook échouée', fbPubResult.reason), null);

  const publishedTikTok = ttPubResult.status === 'fulfilled'
    ? ttPubResult.value
    : (logger.error('[pipeline] Publication TikTok échouée', ttPubResult.reason), null);

  // ── Étape 7 : Logs résultats ─────────────────────────────────────────
  const results = { publishedYoutube, publishedFacebook, publishedTikTok, score };

  logger.publish(`[pipeline] Résultats pour "${scriptData.youtube.titre}":`);
  if (publishedYoutube) logger.success(`  ▶ YouTube : ${publishedYoutube}`);
  if (publishedFacebook) logger.success(`  ▶ Facebook: ${publishedFacebook}`);
  if (publishedTikTok)  logger.success(`  ▶ TikTok  : ${publishedTikTok}`);

  // ── Étape 8 : Notification Telegram ─────────────────────────────────
  const notifLines = [
    `🎬 *Nouveau contenu publié*`,
    ``,
    `📰 *${scriptData.youtube.titre}*`,
    `📊 Score: ${score}/10 | Source: ${article.sourceName}`,
    ``,
    publishedYoutube  ? `▶️ [YouTube](${publishedYoutube})` : '',
    publishedFacebook ? `📘 [Facebook](${publishedFacebook})` : '',
    publishedTikTok   ? `🎵 [TikTok](${publishedTikTok})` : '',
  ].filter(Boolean).join('\n');

  await sendTelegramNotification(notifLines);

  // ── Étape 9 : Log Google Sheets (optionnel) ──────────────────────────
  await logToSheets({
    titre: scriptData.youtube.titre,
    source: article.sourceName,
    score,
    youtubeUrl: publishedYoutube,
    facebookUrl: publishedFacebook,
    tiktokUrl: publishedTikTok,
    status: (publishedYoutube || publishedFacebook || publishedTikTok) ? 'success' : 'error',
  });

  return results;
}

/**
 * Fonction principale du pipeline — orchestre tout le cycle complet
 * Peut être appelée directement (run-once) ou par le scheduler (toutes les 15 min)
 *
 * @returns {Promise<Object>} Statistiques du cycle { processed, skipped, published, errors }
 */
export async function runPipeline() {
  const startTime = Date.now();
  const stats = { processed: 0, skipped: 0, published: 0, errors: 0 };

  logger.section('MKD MEDIA INTELLIGENCE PIPELINE — DÉMARRAGE');
  logger.info(`[pipeline] Timestamp: ${new Date().toISOString()}`);

  try {
    // ── 1. Récupérer les articles ────────────────────────────────────
    const articles = await fetchAllSources();
    logger.info(`[pipeline] ${articles.length} articles récupérés depuis les sources RSS`);

    // ── 2. Filtrer et traiter chaque article ─────────────────────────
    for (const article of articles) {
      try {
        // Anti-doublon
        if (isProcessed(article.link)) {
          logger.skip(`[pipeline] Doublon ignoré: "${article.title.substring(0, 60)}"`);
          stats.skipped++;
          continue;
        }

        // Filtre mots-clés géopolitiques
        if (!isRelevant(article)) {
          logger.skip(`[pipeline] Hors sujet: "${article.title.substring(0, 60)}"`);
          stats.skipped++;
          continue;
        }

        const matched = getMatchedKeywords(article);
        logger.info(`[pipeline] Mots-clés: [${matched.slice(0, 3).join(', ')}] — "${article.title.substring(0, 50)}"`);

        // Marquer comme traité AVANT de processer (évite les doublons en cas d'erreur partielle)
        markProcessed(article.link, article.title);
        stats.processed++;

        // Traiter l'article
        const result = await processArticle(article);

        if (result) {
          stats.published++;
          logger.success(`[pipeline] Article #${stats.published} publié avec succès`);
        }

        // Pause entre articles pour éviter le rate limiting
        await new Promise((r) => setTimeout(r, 2000));

      } catch (articleError) {
        stats.errors++;
        logger.error(
          `[pipeline] Erreur article "${article.title?.substring(0, 50)}": ${articleError.message}`
        );
        // Continuer avec l'article suivant — ne jamais arrêter le pipeline
      }
    }

  } catch (fatalError) {
    logger.error('[pipeline] Erreur fatale du pipeline', fatalError);
    stats.errors++;
  }

  // ── Stats finales ────────────────────────────────────────────────
  const duration = Math.round((Date.now() - startTime) / 1000);
  logger.section('PIPELINE TERMINÉ');
  logger.info(`[pipeline] Durée: ${duration}s`);
  logger.info(`[pipeline] Articles traités: ${stats.processed}`);
  logger.info(`[pipeline] Articles ignorés (hors sujet/doublon): ${stats.skipped}`);
  logger.success(`[pipeline] Vidéos publiées: ${stats.published}`);
  if (stats.errors > 0) {
    logger.error(`[pipeline] Erreurs: ${stats.errors}`);
  }

  return stats;
}

// Exécution directe : node pipeline.js
if (process.argv[1].includes('pipeline.js')) {
  runPipeline().catch((err) => {
    logger.error('[pipeline] Erreur non capturée', err);
    process.exit(1);
  });
}

export default { runPipeline };
