/**
 * @module claude
 * @description Génération de scripts vidéo géopolitiques via Claude API (Anthropic)
 * Modèle : claude-opus-4-6 — retourne un JSON structuré multi-plateforme
 */

import 'dotenv/config';
import { logger } from '../utils/logger.js';
import { apiCall } from '../utils/retry.js';

const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-opus-4-6';
const MAX_TOKENS = 4000;

/** Score minimum requis pour traiter un article (sur 10) */
const MIN_INTEREST_SCORE = 6;

/**
 * Prompt système définissant le persona MKD Media Intelligence
 */
const SYSTEM_PROMPT = `Tu es MKD Media Intelligence — un analyste géopolitique et créateur de contenu vidéo expert, spécialisé dans les affaires africaines, mondiales et les mécanismes de manipulation politique et médiatique. Ton audience : Francophones africains et diaspora 18-45 ans. Style : analytique, percutant, pédagogique, jamais complotiste sans preuve mais toujours critique. Tu connectes les événements actuels à l'histoire profonde. RÈGLE ABSOLUE : retourner UNIQUEMENT du JSON valide sans texte avant ni après.`;

/**
 * @typedef {Object} ScriptYouTube
 * @property {string} titre - Titre accrocheur YouTube (60 chars max)
 * @property {string} description - Description SEO (500 chars)
 * @property {Object} script - Script structuré
 * @property {string} script.hook - Accroche (15-20 secondes)
 * @property {string} script.partie_1 - Contexte historique
 * @property {string} script.partie_2 - Analyse des acteurs
 * @property {string} script.partie_3 - Enjeux géopolitiques
 * @property {string} script.conclusion - Appel à l'action
 * @property {string[]} tags - Tags YouTube
 * @property {string} miniature_concept - Description visuelle pour DALL-E
 */

/**
 * @typedef {Object} ScriptFacebook
 * @property {string} legende - Légende du post
 * @property {string} script_video - Script court 90 secondes
 * @property {string[]} hashtags - Hashtags Facebook
 * @property {string} meilleur_horaire - Heure optimale de publication
 */

/**
 * @typedef {Object} ScriptTikTok
 * @property {string} legende - Légende TikTok (150 chars max)
 * @property {string} script_video - Script 45 secondes
 * @property {string} texte_ecran - Texte affiché à l'écran
 * @property {string[]} hashtags - Hashtags TikTok viraux
 * @property {string} son_suggere - Son/musique recommandé
 */

/**
 * @typedef {Object} ScriptMeta
 * @property {string} sujet_detecte - Sujet principal détecté
 * @property {string} angle_editorial - Angle choisi
 * @property {number} niveau_interet - Score 1-10
 * @property {string[]} sources_recommandees - Sources supplémentaires conseillées
 */

/**
 * @typedef {Object} GeneratedScript
 * @property {ScriptYouTube} youtube
 * @property {ScriptFacebook} facebook
 * @property {ScriptTikTok} tiktok
 * @property {ScriptMeta} meta
 */

/**
 * Construit le prompt utilisateur pour un article donné
 *
 * @param {Object} article - Article RSS à scripter
 * @returns {string} Prompt formaté
 */
function buildUserPrompt(article) {
  const date = article.pubDate
    ? new Date(article.pubDate).toLocaleDateString('fr-FR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Date inconnue';

  return `Analyse cet article d'actualité et génère un contenu vidéo multi-plateforme complet.

ARTICLE :
Titre : ${article.title}
Source : ${article.sourceName}
Date : ${date}
Résumé : ${article.description || 'Aucun résumé disponible'}

INSTRUCTIONS :
1. Évalue d'abord le niveau_interet (1-10) selon la pertinence géopolitique/africaine
2. Si le sujet mérite une vidéo, génère les scripts complets
3. Le script YouTube doit durer environ 8-12 minutes (1500-2000 mots lus à voix haute)
4. Le script Facebook doit durer 90 secondes (~225 mots)
5. Le script TikTok doit durer 45 secondes (~110 mots)
6. Ton style : analytique, direct, connecte l'actualité à l'histoire profonde

Retourne UNIQUEMENT ce JSON valide :
{
  "youtube": {
    "titre": "string (60 chars max, accrocheur)",
    "description": "string (500 chars, SEO optimisé)",
    "script": {
      "hook": "string (accroche 20 secondes, question rhétorique ou fait choc)",
      "partie_1": "string (contexte historique approfondi)",
      "partie_2": "string (analyse des acteurs et motivations)",
      "partie_3": "string (enjeux géopolitiques et conséquences)",
      "conclusion": "string (synthèse + appel à l'abonnement)"
    },
    "tags": ["array", "de", "10", "tags"],
    "miniature_concept": "string (description visuelle détaillée pour DALL-E)"
  },
  "facebook": {
    "legende": "string (légende engageante avec emoji)",
    "script_video": "string (90 secondes, conversationnel)",
    "hashtags": ["#array", "#hashtags"],
    "meilleur_horaire": "string (ex: Mardi 19h00 heure de Paris)"
  },
  "tiktok": {
    "legende": "string (150 chars max avec emojis)",
    "script_video": "string (45 secondes, très dynamique)",
    "texte_ecran": "string (texte affiché à l'écran, court et percutant)",
    "hashtags": ["#array", "#hashtags", "#viraux"],
    "son_suggere": "string (description du son/ambiance recommandé)"
  },
  "meta": {
    "sujet_detecte": "string",
    "angle_editorial": "string",
    "niveau_interet": number,
    "sources_recommandees": ["array", "de", "sources"]
  }
}`;
}

/**
 * Appelle l'API Claude pour générer un script vidéo complet depuis un article
 * Retourne null si le score d'intérêt est inférieur au seuil.
 *
 * @param {Object} article - Article RSS à scripter
 * @param {string} article.title - Titre de l'article
 * @param {string} [article.description] - Résumé
 * @param {string} article.sourceName - Nom de la source
 * @param {string} [article.pubDate] - Date de publication
 * @returns {Promise<GeneratedScript|null>} Script généré ou null si non pertinent
 */
export async function generateScript(article) {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY manquant dans .env');
  }

  return apiCall(async () => {
    const response = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: buildUserPrompt(article),
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      const err = new Error(`Claude API ${response.status}: ${errorBody}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    const rawContent = data.content?.[0]?.text;

    if (!rawContent) {
      throw new Error('Claude API: réponse vide ou format inattendu');
    }

    // Parse JSON strict — Claude peut parfois ajouter des backticks
    let parsed;
    try {
      const cleaned = rawContent
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleaned);
    } catch {
      logger.error('[claude] JSON invalide reçu:', rawContent.substring(0, 200));
      throw new Error('Claude API: JSON invalide dans la réponse');
    }

    // Vérification du score d'intérêt
    const score = parsed?.meta?.niveau_interet;
    if (typeof score !== 'number' || score < MIN_INTEREST_SCORE) {
      logger.skip(
        `[claude] Article ignoré — score trop bas: ${score}/10 — "${article.title.substring(0, 60)}"`
      );
      return null;
    }

    logger.success(
      `[claude] Script généré — score: ${score}/10 — "${article.title.substring(0, 60)}"`
    );
    return parsed;
  }, 'Claude:generateScript');
}

/**
 * Concatène toutes les parties du script YouTube en texte continu
 * pour la génération audio ElevenLabs
 *
 * @param {GeneratedScript} scriptData - Données générées par Claude
 * @returns {string} Script complet pour TTS
 */
export function buildFullNarration(scriptData) {
  const { hook, partie_1, partie_2, partie_3, conclusion } = scriptData.youtube.script;
  return [hook, partie_1, partie_2, partie_3, conclusion]
    .filter(Boolean)
    .join('\n\n');
}

// Test direct : node src/ai/claude.js
if (process.argv[1].includes('claude.js')) {
  const testArticle = {
    title: 'Le Mali rompt ses accords de défense avec la France',
    description:
      'Le gouvernement de transition malien a officiellement mis fin aux accords militaires avec Paris, marquant une rupture historique dans les relations franco-maliennes après 60 ans de coopération.',
    sourceName: 'RFI Afrique',
    pubDate: new Date().toISOString(),
    language: 'fr',
  };

  logger.section('Test Claude API');
  const result = await generateScript(testArticle);
  if (result) {
    logger.success('Script généré avec succès');
    console.log('Score:', result.meta.niveau_interet);
    console.log('Titre YouTube:', result.youtube.titre);
    console.log('Sujet:', result.meta.sujet_detecte);
  } else {
    logger.skip('Article ignoré (score trop bas)');
  }
}

export default { generateScript, buildFullNarration };
