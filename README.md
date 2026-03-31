# MKD Media Intelligence — Automation Complète

Pipeline automatisé : **Veille RSS → Scoring géopolitique → Script vidéo JSON via Claude**

---

## Installation

```bash
git clone <repo>
cd MKD
npm install
cp .env.example .env
nano .env   # Ajouter votre ANTHROPIC_API_KEY
```

---

## Utilisation rapide

```bash
# Pipeline complet (fetch toutes les sources + génère 5 scripts)
npm run generate

# Voir les articles pertinents sans générer
npm run fetch

# Scheduler automatique (7h00 chaque matin)
node src/cli/index.js schedule -p matin

# Générer manuellement sur un sujet précis
node src/cli/index.js script
```

---

## Commandes CLI

| Commande | Alias | Description |
|---|---|---|
| `mkd generate` | `mkd g` | Pipeline complet |
| `mkd generate -f court` | | Scripts 60-90s (Reels) |
| `mkd generate -f moyen` | | Scripts 3-5min (YouTube) |
| `mkd generate -f long` | | Analyses 8-15min |
| `mkd generate --dry-run` | | Teste sans appeler Claude |
| `mkd fetch` | `mkd f` | Affiche les articles filtrés |
| `mkd list` | `mkd l` | Liste les scripts générés |
| `mkd view` | `mkd v` | Lit le dernier script |
| `mkd script` | `mkd s` | Génération manuelle interactive |
| `mkd schedule -p matin` | | Scheduler 7h00 chaque jour |
| `mkd schedule --list` | | Liste les présets cron |

---

## Structure des scripts générés

Tous les scripts sont sauvegardés dans `output/scripts/` au format JSON :

```
output/scripts/
  2026-03-31_moyen_la-guinee-et-les-mines-de-bauxite.json
  2026-03-31_court_sahel-wagner-retrait.json
  ...
```

### Format JSON de sortie (moyen)

```json
{
  "meta": {
    "titre": "Titre YouTube accrocheur",
    "format": "moyen",
    "duree_estimee": "4 minutes",
    "tags": ["Guinée", "Géopolitique", "Afrique"],
    "angle": "Intérêts miniers français en Guinée",
    "urgence": "fort",
    "sources": ["RFI", "Jeune Afrique"]
  },
  "hook": {
    "texte": "Bombe informationnelle 15 secondes...",
    "duree": "15s"
  },
  "corps": [
    { "segment": 1, "titre_segment": "Les faits bruts", "texte": "...", "duree": "70s" },
    { "segment": 2, "titre_segment": "Ce qu'on ne vous dit pas", "texte": "...", "duree": "90s" },
    { "segment": 3, "titre_segment": "Le contexte historique", "texte": "...", "duree": "70s" },
    { "segment": 4, "titre_segment": "Les vrais intérêts", "texte": "...", "duree": "70s" }
  ],
  "conclusion": { "texte": "...", "duree": "30s" },
  "appel_commentaires": { "question": "Et vous, que pensez-vous ?", "duree": "10s" },
  "description_youtube": "Description SEO...",
  "hashtags": ["#MKD", "#Afrique", "#Géopolitique"],
  "_generation": {
    "article_id": "...",
    "source": "RFI Afrique",
    "format": "moyen",
    "modele": "claude-sonnet-4-6",
    "genere_le": "2026-03-31T07:00:00.000Z"
  }
}
```

---

## Sources surveillées

- **Afrique de l'Ouest** : RFI, Jeune Afrique, Le Monde Afrique, Africanews
- **Guinée** : Guinée Matin, Mosaïque Guinée
- **Géopolitique** : Le Monde Diplomatique, Al Jazeera, Courrier International
- **Économie/Mines** : Agence Ecofin, Mining.com

---

## Configuration `.env`

```env
ANTHROPIC_API_KEY=sk-ant-xxxxx   # Obligatoire
CLAUDE_MODEL=claude-sonnet-4-6   # Modèle utilisé
CRON_SCHEDULE=0 7 * * *          # 7h00 chaque matin
MAX_ARTICLES_PER_RUN=10          # Articles max par run
DEFAULT_SCRIPT_FORMAT=moyen      # court | moyen | long
RELEVANCE_THRESHOLD=60           # Seuil de pertinence (0-100)
TELEGRAM_BOT_TOKEN=              # Optionnel: notifications Telegram
TELEGRAM_CHAT_ID=                # Optionnel: chat ID Telegram
```

---

## Architecture

```
src/
├── config/
│   ├── config.js       # Configuration centrale (.env)
│   ├── feeds.js        # Sources RSS + mots-clés
│   └── prompts.js      # Prompts système Claude
├── fetcher/
│   ├── rss.js          # Fetch et normalisation RSS
│   └── ranker.js       # Scoring de pertinence
├── generator/
│   └── claude.js       # Génération via Anthropic API
├── pipeline/
│   ├── pipeline.js     # Orchestrateur principal
│   └── notify.js       # Webhook / Telegram
├── scheduler/
│   └── scheduler.js    # Cron automation
├── storage/
│   ├── store.js        # Sauvegarde JSON
│   └── logger.js       # Logs Winston
└── cli/
    ├── index.js        # CLI Commander
    └── dashboard.js    # Dashboard terminal
```
