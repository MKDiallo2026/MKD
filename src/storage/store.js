/**
 * Module de stockage — sauvegarde et lecture des scripts
 */

import { writeFile, readFile, readdir, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { SCRIPTS_DIR } from '../config/config.js';
import logger from './logger.js';

// Crée le répertoire de sortie si nécessaire
async function ensureDir(dir) {
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
}

/**
 * Sauvegarde un script JSON sur disque
 */
export async function saveScript(script) {
  await ensureDir(SCRIPTS_DIR);

  const titre = script.meta?.titre || script._generation?.article_titre || 'sans-titre';
  const slug = titre
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 50);

  const date = new Date().toISOString().split('T')[0];
  const format = script.meta?.format || script._generation?.format || 'moyen';
  const filename = `${date}_${format}_${slug}.json`;
  const filepath = join(SCRIPTS_DIR, filename);

  await writeFile(filepath, JSON.stringify(script, null, 2), 'utf-8');
  logger.info(`Script sauvegardé: ${filename}`);

  return { filepath, filename };
}

/**
 * Charge un script par nom de fichier
 */
export async function loadScript(filename) {
  const filepath = join(SCRIPTS_DIR, filename);
  const raw = await readFile(filepath, 'utf-8');
  return JSON.parse(raw);
}

/**
 * Liste tous les scripts sauvegardés
 */
export async function listScripts() {
  await ensureDir(SCRIPTS_DIR);
  const files = await readdir(SCRIPTS_DIR);
  const jsonFiles = files.filter(f => f.endsWith('.json')).sort().reverse();

  const scripts = [];
  for (const file of jsonFiles) {
    try {
      const script = await loadScript(file);
      scripts.push({
        filename: file,
        titre: script.meta?.titre || '—',
        format: script.meta?.format || '—',
        urgence: script.meta?.urgence || '—',
        genere_le: script._generation?.genere_le || '—',
        source: script._generation?.source || '—',
      });
    } catch {
      // Ignore les fichiers corrompus
    }
  }

  return scripts;
}

/**
 * Sauvegarde le cache des articles déjà traités
 */
export async function saveProcessedIds(ids) {
  const cachePath = join(SCRIPTS_DIR, '.processed_cache.json');
  await writeFile(cachePath, JSON.stringify({ ids: [...ids], updated: new Date().toISOString() }), 'utf-8');
}

/**
 * Charge le cache des articles déjà traités
 */
export async function loadProcessedIds() {
  const cachePath = join(SCRIPTS_DIR, '.processed_cache.json');
  try {
    const raw = await readFile(cachePath, 'utf-8');
    return new Set(JSON.parse(raw).ids || []);
  } catch {
    return new Set();
  }
}

export default { saveScript, loadScript, listScripts, saveProcessedIds, loadProcessedIds };
