/**
 * @module sources
 * @description Liste des sources RSS surveillées par le pipeline MKD
 * Priorité : 1 = haute, 2 = moyenne, 3 = basse
 */

/**
 * @typedef {Object} RSSSource
 * @property {string} name - Nom affiché de la source
 * @property {string} url - URL du flux RSS
 * @property {'fr'|'en'} language - Langue principale du flux
 * @property {1|2|3} priority - Priorité de traitement
 */

/** @type {RSSSource[]} */
export const SOURCES = [
  {
    name: 'BBC World',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    language: 'en',
    priority: 1,
  },
  {
    name: 'France 24',
    url: 'https://www.france24.com/fr/rss',
    language: 'fr',
    priority: 1,
  },
  {
    name: 'Al Jazeera FR',
    url: 'https://www.aljazeera.com/xml/rss/all-fr.xml',
    language: 'fr',
    priority: 1,
  },
  {
    name: 'RFI Afrique',
    url: 'https://www.rfi.fr/fr/afrique/rss',
    language: 'fr',
    priority: 1,
  },
  {
    name: 'Jeune Afrique',
    url: 'https://www.jeuneafrique.com/feed/',
    language: 'fr',
    priority: 1,
  },
  {
    name: 'Reuters World',
    url: 'https://feeds.reuters.com/reuters/worldNews',
    language: 'en',
    priority: 1,
  },
  {
    name: 'Africa 24',
    url: 'https://africa24.com/feed/',
    language: 'fr',
    priority: 2,
  },
  {
    name: 'Espace Guinée',
    url: 'https://espaceguinee.com/feed/',
    language: 'fr',
    priority: 2,
  },
  {
    name: 'Le Monde',
    url: 'https://www.lemonde.fr/rss/une.xml',
    language: 'fr',
    priority: 2,
  },
  {
    name: 'Bellingcat',
    url: 'https://www.bellingcat.com/feed/',
    language: 'en',
    priority: 1,
  },
  {
    name: 'Foreign Policy',
    url: 'https://foreignpolicy.com/feed/',
    language: 'en',
    priority: 2,
  },
  {
    name: 'The Intercept',
    url: 'https://theintercept.com/feed/?rss=1',
    language: 'en',
    priority: 2,
  },
  {
    name: 'Orient XXI',
    url: 'https://orientxxi.info/feed',
    language: 'fr',
    priority: 2,
  },
  {
    name: 'Africanews',
    url: 'https://www.africanews.com/feed/rss',
    language: 'en',
    priority: 2,
  },
  {
    name: 'The Africa Report',
    url: 'https://www.theafricareport.com/feed/',
    language: 'en',
    priority: 2,
  },
];

export default SOURCES;
