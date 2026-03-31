/**
 * @module sheets
 * @description Log optionnel vers Google Sheets via l'API Google
 * Activé uniquement si GOOGLE_SHEETS_ID est défini dans .env
 */

import { google } from 'googleapis';
import { logger } from './logger.js';

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_ID;
const SHEET_NAME = process.env.GOOGLE_SHEETS_TAB || 'Pipeline Logs';

/**
 * Crée un client Google Sheets authentifié via Service Account
 * @returns {import('googleapis').sheets_v4.Sheets|null} Client Sheets ou null si non configuré
 */
function getSheetsClient() {
  if (!SPREADSHEET_ID || !process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    return null;
  }

  try {
    const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    return google.sheets({ version: 'v4', auth });
  } catch (error) {
    logger.warn('[sheets] Impossible de créer le client Sheets', error.message);
    return null;
  }
}

/**
 * Ajoute une ligne de log dans Google Sheets
 *
 * @param {Object} entry - Données à logger
 * @param {string} entry.titre - Titre de l'article/vidéo
 * @param {string} entry.source - Nom de la source RSS
 * @param {number} entry.score - Score d'intérêt Claude (1-10)
 * @param {string} [entry.youtubeUrl] - URL YouTube publié
 * @param {string} [entry.facebookUrl] - URL Facebook publié
 * @param {string} [entry.tiktokUrl] - URL TikTok publié
 * @param {string} [entry.status] - Status: 'success' | 'partial' | 'error'
 * @param {string} [entry.error] - Message d'erreur si applicable
 * @returns {Promise<void>}
 */
export async function logToSheets(entry) {
  const sheets = getSheetsClient();
  if (!sheets) return; // Google Sheets non configuré — skip silencieux

  try {
    const now = new Date().toISOString();
    const row = [
      now,
      entry.titre || '',
      entry.source || '',
      entry.score || '',
      entry.youtubeUrl || '',
      entry.facebookUrl || '',
      entry.tiktokUrl || '',
      entry.status || 'success',
      entry.error || '',
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A:I`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [row] },
    });

    logger.info(`[sheets] Ligne loggée: ${entry.titre}`);
  } catch (error) {
    // Ne pas bloquer le pipeline si Sheets échoue
    logger.warn('[sheets] Impossible de logger dans Sheets', error.message);
  }
}

/**
 * Initialise l'en-tête du Google Sheet si vide
 * @returns {Promise<void>}
 */
export async function initSheetsHeader() {
  const sheets = getSheetsClient();
  if (!sheets) return;

  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A1:I1`,
    });

    const rows = response.data.values || [];
    if (rows.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: `${SHEET_NAME}!A1:I1`,
        valueInputOption: 'RAW',
        requestBody: {
          values: [[
            'Date',
            'Titre',
            'Source',
            'Score',
            'YouTube URL',
            'Facebook URL',
            'TikTok URL',
            'Status',
            'Erreur',
          ]],
        },
      });
      logger.info('[sheets] En-tête initialisé');
    }
  } catch (error) {
    logger.warn('[sheets] Impossible d\'initialiser l\'en-tête', error.message);
  }
}

export default { logToSheets, initSheetsHeader };
