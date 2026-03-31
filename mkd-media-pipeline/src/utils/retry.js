/**
 * @module retry
 * @description Helper de retry avec backoff exponentiel pour les appels API
 */

import { logger } from './logger.js';

/**
 * Attend un délai en millisecondes
 * @param {number} ms - Durée d'attente en ms
 * @returns {Promise<void>}
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Exécute une fonction async avec retry automatique et backoff exponentiel
 *
 * @param {Function} fn - Fonction async à exécuter
 * @param {Object} [options] - Options de configuration
 * @param {number} [options.maxRetries=2] - Nombre maximum de tentatives après la première
 * @param {number} [options.baseDelay=1000] - Délai de base en ms (multiplié par 2^tentative)
 * @param {string} [options.label='operation'] - Label pour les logs
 * @param {Function} [options.shouldRetry] - Fonction qui détermine si l'erreur mérite un retry
 * @returns {Promise<*>} Résultat de la fonction
 * @throws {Error} L'erreur de la dernière tentative si toutes échouent
 */
export async function withRetry(fn, options = {}) {
  const {
    maxRetries = 2,
    baseDelay = 1000,
    label = 'operation',
    shouldRetry = () => true,
  } = options;

  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        const delay = baseDelay * Math.pow(2, attempt - 1);
        logger.warn(`[retry] ${label} — tentative ${attempt}/${maxRetries} dans ${delay}ms`);
        await sleep(delay);
      }
      return await fn();
    } catch (error) {
      lastError = error;

      // Erreurs non-retryables (ex: 401 Unauthorized, 404 Not Found)
      if (!shouldRetry(error)) {
        logger.error(`[retry] ${label} — erreur non-retryable: ${error.message}`);
        throw error;
      }

      if (attempt < maxRetries) {
        logger.warn(`[retry] ${label} — échec tentative ${attempt + 1}: ${error.message}`);
      }
    }
  }

  logger.error(`[retry] ${label} — toutes les tentatives ont échoué`);
  throw lastError;
}

/**
 * Détermine si une erreur HTTP mérite un retry
 * Retry sur: 429 (rate limit), 500, 502, 503, 504 et erreurs réseau
 * Ne retry pas sur: 400, 401, 403, 404, 422
 *
 * @param {Error} error - L'erreur à analyser
 * @returns {boolean} true si l'erreur mérite un retry
 */
export function isRetryableError(error) {
  // Erreurs réseau (pas de code HTTP)
  if (!error.status && !error.statusCode) return true;

  const status = error.status || error.statusCode;
  const retryableCodes = [429, 500, 502, 503, 504];
  return retryableCodes.includes(status);
}

/**
 * Version de withRetry préconfigurée pour les appels API (retry x2, délai 1s)
 *
 * @param {Function} fn - Fonction async à exécuter
 * @param {string} label - Label pour les logs
 * @returns {Promise<*>}
 */
export async function apiCall(fn, label) {
  return withRetry(fn, {
    maxRetries: 2,
    baseDelay: 1000,
    label,
    shouldRetry: isRetryableError,
  });
}

export default { withRetry, apiCall, isRetryableError };
