/**
 * @module elevenlabs
 * @description Génération de narration audio MP3 via ElevenLabs TTS
 * Modèle : eleven_multilingual_v2 — optimisé pour le français
 */

import 'dotenv/config';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

/** Limite de caractères par appel ElevenLabs (plan standard = 5000) */
const MAX_CHARS_PER_CALL = 4500;

/**
 * Génère un fichier audio MP3 à partir d'un texte via ElevenLabs
 *
 * @param {string} text - Texte complet de la narration (script YouTube)
 * @param {string} [outputPath] - Chemin de sortie optionnel (défaut: /tmp/audio_timestamp.mp3)
 * @returns {Promise<string>} Chemin local du fichier MP3 généré
 */
export async function generateNarration(text, outputPath) {
  if (!process.env.ELEVENLABS_API_KEY) {
    throw new Error('ELEVENLABS_API_KEY manquant dans .env');
  }
  if (!process.env.ELEVENLABS_VOICE_ID) {
    throw new Error('ELEVENLABS_VOICE_ID manquant dans .env');
  }

  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  const apiUrl = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;

  // Tronquer si trop long (limite API)
  const truncatedText = text.length > MAX_CHARS_PER_CALL
    ? text.substring(0, MAX_CHARS_PER_CALL) + '...'
    : text;

  if (text.length > MAX_CHARS_PER_CALL) {
    logger.warn(
      `[elevenlabs] Texte tronqué: ${text.length} → ${MAX_CHARS_PER_CALL} chars`
    );
  }

  return apiCall(async () => {
    logger.info(`[elevenlabs] Génération audio: ${truncatedText.length} caractères`);

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: truncatedText,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.75,
          similarity_boost: 0.85,
          style: 0.0,
          use_speaker_boost: true,
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const err = new Error(`ElevenLabs API ${response.status}: ${errorBody}`);
      err.status = response.status;
      throw err;
    }

    // Récupérer le buffer audio
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);

    if (audioBuffer.length === 0) {
      throw new Error('ElevenLabs: buffer audio vide reçu');
    }

    // Déterminer le chemin de sauvegarde
    const timestamp = Date.now();
    const filePath = outputPath || `/tmp/audio_${timestamp}.mp3`;

    // Créer le dossier si nécessaire
    const dir = filePath.substring(0, filePath.lastIndexOf('/'));
    if (dir && !existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    writeFileSync(filePath, audioBuffer);
    logger.success(
      `[elevenlabs] Audio généré: ${filePath} (${(audioBuffer.length / 1024).toFixed(0)} KB)`
    );

    return filePath;
  }, 'ElevenLabs:generateNarration');
}

export default { generateNarration };
