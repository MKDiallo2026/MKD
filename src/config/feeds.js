/**
 * Sources RSS — Veille géopolitique africaine et mondiale
 * Priorité : Afrique de l'Ouest, Guinée, France-Afrique, géopolitique globale
 */

export const RSS_FEEDS = [
  // ── Afrique de l'Ouest & Guinée ──────────────────────────────────────
  {
    name: 'RFI Afrique',
    url: 'https://www.rfi.fr/fr/rss/afrique.xml',
    region: 'Afrique',
    priority: 10,
    tags: ['politique', 'société', 'sécurité'],
  },
  {
    name: 'Jeune Afrique',
    url: 'https://www.jeuneafrique.com/feed/',
    region: 'Afrique',
    priority: 10,
    tags: ['politique', 'économie', 'diplomatie'],
  },
  {
    name: 'Africa Intelligence',
    url: 'https://www.africaintelligence.fr/rss',
    region: 'Afrique',
    priority: 9,
    tags: ['pouvoir', 'économie', 'secret'],
  },
  {
    name: 'Le Monde Afrique',
    url: 'https://www.lemonde.fr/afrique/rss_full.xml',
    region: 'Afrique',
    priority: 9,
    tags: ['politique', 'humanitaire'],
  },
  {
    name: 'Africanews FR',
    url: 'https://fr.africanews.com/feed/rss',
    region: 'Afrique',
    priority: 8,
    tags: ['actualité', 'économie'],
  },
  {
    name: 'The Africa Report',
    url: 'https://www.theafricareport.com/feed/',
    region: 'Afrique',
    priority: 8,
    tags: ['business', 'politique'],
  },
  {
    name: 'Guinée Matin',
    url: 'https://guineematin.com/feed/',
    region: 'Guinée',
    priority: 10,
    tags: ['guinée', 'politique locale'],
  },
  {
    name: 'Mosaique Guinée',
    url: 'https://mosaiqueguinee.com/feed/',
    region: 'Guinée',
    priority: 10,
    tags: ['guinée', 'société'],
  },

  // ── Géopolitique mondiale ─────────────────────────────────────────────
  {
    name: 'Le Monde Diplomatique',
    url: 'https://www.monde-diplomatique.fr/rss/recents',
    region: 'Monde',
    priority: 9,
    tags: ['géopolitique', 'analyse', 'néocolonialisme'],
  },
  {
    name: 'Orient XXI',
    url: 'https://orientxxi.info/spip.php?page=backend',
    region: 'Monde',
    priority: 7,
    tags: ['moyen-orient', 'géopolitique'],
  },
  {
    name: 'Courrier International',
    url: 'https://www.courrierinternational.com/feed/all/rss.xml',
    region: 'Monde',
    priority: 7,
    tags: ['international', 'presse étrangère'],
  },
  {
    name: 'Al Jazeera FR',
    url: 'https://www.aljazeera.com/xml/rss/all.xml',
    region: 'Monde',
    priority: 8,
    tags: ['géopolitique', 'Afrique', 'Moyen-Orient'],
  },

  // ── Économie & Ressources naturelles ─────────────────────────────────
  {
    name: 'Agence Ecofin',
    url: 'https://www.agenceecofin.com/rss/news',
    region: 'Afrique',
    priority: 8,
    tags: ['économie', 'mines', 'énergie', 'ressources'],
  },
  {
    name: 'Mining.com',
    url: 'https://www.mining.com/feed/',
    region: 'Monde',
    priority: 6,
    tags: ['mines', 'ressources', 'investissement'],
  },
];

/**
 * Mots-clés de pertinence pour filtrer les articles
 * Score +10 par mot-clé trouvé dans titre/description
 */
export const RELEVANCE_KEYWORDS = {
  critical: [
    'guinée', 'guinea', 'conakry', 'mamadi doumbouya', 'cnrd',
    'sahel', 'mali', 'burkina faso', 'niger', 'sénégal', 'côte d\'ivoire',
    'coup d\'état', 'putsch', 'junte', 'transition',
    'france-afrique', 'françafrique', 'néocolonialisme',
    'wagner', 'mercenaires', 'russie afrique',
    'pétrole', 'bauxite', 'or', 'uranium', 'lithium', 'cobalt',
  ],
  important: [
    'afrique de l\'ouest', 'ecowas', 'cedeao', 'union africaine',
    'sanctions', 'embargo', 'aide humanitaire',
    'élections', 'démocratie', 'droits de l\'homme',
    'chine afrique', 'états-unis afrique', 'ue afrique',
    'immigration', 'diaspora', 'migrations',
    'jihadistes', 'terrorisme', 'al-qaïda', 'daesh',
  ],
  contextual: [
    'afrique', 'géopolitique', 'diplomatie', 'souveraineté',
    'développement', 'investissement', 'dette', 'fmi', 'banque mondiale',
    'corruption', 'justice', 'liberté de presse',
    'manipulation', 'propagande', 'désinformation',
  ],
};

export default RSS_FEEDS;
