/**
 * @module dedup
 * @description Anti-doublon — stockage persistant des URLs déjà traitées
 * Utilise un fichier JSON local comme datastore léger
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { logger } from '../utils/logger.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = resolve(__dirname, '../../data/processed_urls.json');
const DATA_DIR = dirname(DATA_PATH);

// Durée de rétention des URLs traitées : 30 jours
const RETENTION_DAYS = 30;

/**
 * @typedef {Object} ProcessedEntry
 * @property {string} url - URL de l'article
 * @property {string} processedAt - Timestamp ISO du traitement
 * @property {string} [titre] - Titre de l'article (pour debug)
 */

/**
 * Charge le store depuis le fichier JSON
 * Crée le fichier s'il n'existe pas.
 *
 * @returns {Map<string, ProcessedEntry>} Map URL → entry
 */
function loadStore() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!existsSync(DATA_PATH)) {
    writeFileSync(DATA_PATH, JSON.stringify([], null, 2), 'utf8');
    return new Map();
  }

  try {
    const raw = readFileSync(DATA_PATH, 'utf8');
    const entries = JSON.parse(raw);
    return new Map(entries.map((e) => [e.url, e]));
  } catch (error) {
    logger.error('[dedup] Erreur lecture processed_urls.json — reset', error);
    writeFileSync(DATA_PATH, JSON.stringify([], null, 2), 'utf8');
    return new Map();
  }
}

/**
 * Sauvegarde le store dans le fichier JSON
 *
 * @param {Map<string, ProcessedEntry>} store - Map à sauvegarder
 */
function saveStore(store) {
  const entries = Array.from(store.values());
  writeFileSync(DATA_PATH, JSON.stringify(entries, null, 2), 'utf8');
}

/**
 * Purge les entrées plus vieilles que RETENTION_DAYS jours
 *
 * @param {Map<string, ProcessedEntry>} store - Map à nettoyer
 * @returns {number} Nombre d'entrées supprimées
 */
function purgeOldEntries(store) {
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;

  for (const [url, entry] of store.entries()) {
    if (new Date(entry.processedAt).getTime() < cutoff) {
      store.delete(url);
      removed++;
    }
  }

  return removed;
}

/**
 * Vérifie si une URL a déjà été traitée
 *
 * @param {string} url - URL à vérifier
 * @returns {boolean} true si déjà traitée
 */
export function isProcessed(url) {
  const store = loadStore();
  return store.has(url);
}

/**
 * Marque une URL comme traitée et la persiste
 *
 * @param {string} url - URL à marquer
 * @param {string} [titre] - Titre optionnel pour debug
 * @returns {void}
 */
export function markProcessed(url, titre = '') {
  const store = loadStore();

  store.set(url, {
    url,
    processedAt: new Date().toISOString(),
    titre: titre.substring(0, 100),
  });

  // Purge périodique (toutes les 100 nouvelles entrées)
  if (store.size % 100 === 0) {
    const removed = purgeOldEntries(store);
    if (removed > 0) {
      logger.info(`[dedup] Purge: ${removed} URLs anciennes supprimées`);
    }
  }

  saveStore(store);
}

/**
 * Retourne le nombre d'URLs stockées
 * @returns {number}
 */
export function getProcessedCount() {
  return loadStore().size;
}

/**
 * Vide complètement le store (pour les tests uniquement)
 * @returns {void}
 */
export function resetStore() {
  if (existsSync(DATA_PATH)) {
    writeFileSync(DATA_PATH, JSON.stringify([], null, 2), 'utf8');
    logger.warn('[dedup] Store réinitialisé');
  }
}

export default { isProcessed, markProcessed, getProcessedCount, resetStore };
