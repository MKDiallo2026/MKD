/**
 * @module logger
 * @description Logger structuré avec timestamps et niveaux de log
 */

/**
 * Formate un timestamp ISO lisible
 * @returns {string} Timestamp formaté [HH:MM:SS]
 */
function timestamp() {
  return `[${new Date().toISOString().replace('T', ' ').substring(0, 19)}]`;
}

/**
 * Logger principal — tous les messages passent par ici
 */
export const logger = {
  /**
   * Log d'information standard
   * @param {string} message - Message à logger
   * @param {*} [data] - Données optionnelles supplémentaires
   */
  info(message, data) {
    const line = `${timestamp()} ℹ️  ${message}`;
    if (data !== undefined) {
      console.log(line, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
    } else {
      console.log(line);
    }
  },

  /**
   * Log de succès
   * @param {string} message - Message à logger
   * @param {*} [data] - Données optionnelles
   */
  success(message, data) {
    const line = `${timestamp()} ✅ ${message}`;
    if (data !== undefined) {
      console.log(line, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
    } else {
      console.log(line);
    }
  },

  /**
   * Log d'erreur
   * @param {string} message - Message d'erreur
   * @param {Error|*} [error] - Erreur ou données supplémentaires
   */
  error(message, error) {
    const line = `${timestamp()} ❌ ${message}`;
    if (error instanceof Error) {
      console.error(line, error.message);
      if (process.env.DEBUG === 'true') console.error(error.stack);
    } else if (error !== undefined) {
      console.error(line, typeof error === 'object' ? JSON.stringify(error) : error);
    } else {
      console.error(line);
    }
  },

  /**
   * Log de skip (article ou étape ignorée)
   * @param {string} message - Raison du skip
   */
  skip(message) {
    console.log(`${timestamp()} ⏭  ${message}`);
  },

  /**
   * Log lié à la vidéo
   * @param {string} message - Message vidéo
   * @param {*} [data] - Données optionnelles
   */
  video(message, data) {
    const line = `${timestamp()} 🎬 ${message}`;
    if (data !== undefined) {
      console.log(line, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
    } else {
      console.log(line);
    }
  },

  /**
   * Log lié à une publication
   * @param {string} message - Message de publication
   * @param {*} [data] - Données optionnelles
   */
  publish(message, data) {
    const line = `${timestamp()} 📢 ${message}`;
    if (data !== undefined) {
      console.log(line, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
    } else {
      console.log(line);
    }
  },

  /**
   * Log de notification
   * @param {string} message - Message de notification
   */
  notify(message) {
    console.log(`${timestamp()} 🔔 ${message}`);
  },

  /**
   * Log d'avertissement
   * @param {string} message - Message d'avertissement
   * @param {*} [data] - Données optionnelles
   */
  warn(message, data) {
    const line = `${timestamp()} ⚠️  ${message}`;
    if (data !== undefined) {
      console.warn(line, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
    } else {
      console.warn(line);
    }
  },

  /**
   * Séparateur visuel pour les sections du pipeline
   * @param {string} label - Titre de la section
   */
  section(label) {
    const bar = '═'.repeat(60);
    console.log(`\n${bar}`);
    console.log(`  ${timestamp()} 🚀 ${label.toUpperCase()}`);
    console.log(`${bar}\n`);
  },
};

export default logger;
