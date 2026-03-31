/**
 * @module keywords
 * @description Filtre géopolitique — ne retient que les articles pertinents
 * Couvre: géopolitique, Afrique, manipulation, histoire, guerre, colonisation
 */

/**
 * Mots-clés en français déclenchant la pertinence d'un article
 * @type {string[]}
 */
const KEYWORDS_FR = [
  'géopolitique',
  'manipulation',
  'histoire',
  'guerre',
  'propagande',
  'colonisation',
  'afrique',
  'guinée',
  'empire',
  'néocolonialisme',
  'souveraineté',
  "coup d'état",
  'coup d etat',
  'sanctions',
  'dette',
  'ingérence',
  'multipolarité',
  'désinformation',
  'complot',
  'révolution',
  'résistance',
  'domination',
  'exploitation',
  'ressources naturelles',
  // Extensions thématiques pertinentes
  'colonialisme',
  'impérialisme',
  'putsch',
  'milice',
  'mercenaire',
  'uranium',
  'cobalt',
  'pétrole',
  'françafrique',
  'transition',
  'junte',
  'diplomatie',
];

/**
 * Mots-clés en anglais déclenchant la pertinence d'un article
 * @type {string[]}
 */
const KEYWORDS_EN = [
  'geopolitics',
  'manipulation',
  'history',
  'war',
  'propaganda',
  'colonialism',
  'africa',
  'guinea',
  'empire',
  'neocolonialism',
  'sovereignty',
  'coup',
  'sanctions',
  'debt',
  'interference',
  'multipolarity',
  'disinformation',
  'conspiracy',
  'revolution',
  'resistance',
  'domination',
  'exploitation',
  'natural resources',
  // Extensions
  'imperialism',
  'mercenary',
  'uranium',
  'cobalt',
  'oil',
  'junta',
  'militia',
  'diplomacy',
  'regime',
  'colonial',
];

/** Ensemble combiné (tous en minuscules pour la comparaison) */
const ALL_KEYWORDS = [...new Set([...KEYWORDS_FR, ...KEYWORDS_EN])];

/**
 * Vérifie si un article est pertinent pour le pipeline MKD
 * La vérification est insensible à la casse.
 * Il suffit qu'UN SEUL mot-clé soit présent dans le titre ou la description.
 *
 * @param {Object} article - Article RSS à évaluer
 * @param {string} article.title - Titre de l'article
 * @param {string} [article.description] - Description/résumé de l'article
 * @returns {boolean} true si l'article est pertinent
 */
export function isRelevant(article) {
  const text = `${article.title} ${article.description || ''}`.toLowerCase();

  for (const keyword of ALL_KEYWORDS) {
    if (text.includes(keyword)) {
      return true;
    }
  }

  return false;
}

/**
 * Retourne la liste des mots-clés trouvés dans un article (pour debug)
 *
 * @param {Object} article - Article RSS à analyser
 * @param {string} article.title - Titre
 * @param {string} [article.description] - Description
 * @returns {string[]} Liste des mots-clés matchés
 */
export function getMatchedKeywords(article) {
  const text = `${article.title} ${article.description || ''}`.toLowerCase();
  return ALL_KEYWORDS.filter((kw) => text.includes(kw));
}

export default { isRelevant, getMatchedKeywords };
