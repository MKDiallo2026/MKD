# MKD Media Intelligence Pipeline

Système d'automatisation de contenu vidéo géopolitique multi-plateforme.
Surveille 15 sources d'actualité mondiales, génère des scripts vidéo en français,
crée les vidéos et les publie automatiquement sur YouTube, Facebook et TikTok.

---

## Installation

```bash
cd mkd-media-pipeline
npm install
cp .env.example .env
# Remplir les clés API dans .env
```

---

## Configuration (.env)

### 1. Claude API (Anthropic)
1. Aller sur [console.anthropic.com](https://console.anthropic.com)
2. API Keys → Create Key
3. Copier dans `ANTHROPIC_API_KEY`

### 2. ElevenLabs (voix off)
1. Aller sur [elevenlabs.io](https://elevenlabs.io)
2. Profile → API Key
3. Copier dans `ELEVENLABS_API_KEY`
4. Voices → choisir une voix → copier l'ID dans `ELEVENLABS_VOICE_ID`

### 3. OpenAI DALL-E (images miniatures)
1. Aller sur [platform.openai.com](https://platform.openai.com)
2. API Keys → Create new secret key
3. Copier dans `OPENAI_API_KEY`

### 4. InVideo (création vidéo)
1. Aller sur [invideo.io](https://invideo.io)
2. Settings → API → Generate Key
3. Copier dans `INVIDEO_API_KEY`

### 5. Bannerbear (miniatures YouTube)
1. Aller sur [bannerbear.com](https://bannerbear.com)
2. API Keys → Copy
3. Templates → créer un template avec les layers : `titre`, `image_fond`, `source_label`, `date_label`
4. Copier la clé dans `BANNERBEAR_API_KEY` et l'ID template dans `BANNERBEAR_TEMPLATE_ID`

### 6. YouTube OAuth2
1. Aller sur [Google Cloud Console](https://console.cloud.google.com)
2. Créer un projet → Activer YouTube Data API v3
3. OAuth 2.0 → Create Credentials → OAuth client ID (Desktop app)
4. Copier `client_id` et `client_secret`
5. Pour obtenir le `refresh_token` :
   ```
   # Utiliser oauth2l ou google-auth-library
   # Scopes requis: https://www.googleapis.com/auth/youtube.upload
   ```
6. Copier votre `YOUTUBE_CHANNEL_ID` depuis YouTube Studio → Settings → Channel → Advanced

### 7. Facebook Page
1. Aller sur [developers.facebook.com](https://developers.facebook.com)
2. My Apps → Create App → Business
3. Graph API Explorer → générer un Page Access Token avec scopes : `pages_manage_posts`, `pages_read_engagement`
4. Convertir en long-lived token (60 jours)
5. `FACEBOOK_PAGE_ID` : visible dans les paramètres de votre Page Facebook

### 8. Buffer (TikTok)
1. Aller sur [buffer.com](https://buffer.com) → connecter votre compte TikTok et Facebook
2. [buffer.com/developers](https://buffer.com/developers) → Create App → Access Token
3. `BUFFER_TIKTOK_PROFILE_ID` et `BUFFER_FACEBOOK_PROFILE_ID` : visibles dans l'API Buffer

### 9. DeepL (optionnel — traduction EN→FR)
1. Aller sur [deepl.com/pro-api](https://www.deepl.com/pro-api)
2. Account → Authentication Key
3. Copier dans `DEEPL_API_KEY`

### 10. Telegram (notifications)
1. Parler à [@BotFather](https://t.me/botfather) → `/newbot`
2. Copier le token dans `TELEGRAM_BOT_TOKEN`
3. Obtenir votre `TELEGRAM_CHAT_ID` en parlant à [@userinfobot](https://t.me/userinfobot)

---

## Commandes

```bash
# Démarrer le scheduler (cron toutes les 15 minutes)
npm start

# Lancer le pipeline une seule fois immédiatement
npm run run-once

# Tester uniquement la récupération RSS
npm run test-rss

# Tester uniquement la génération Claude
npm run test-claude
```

---

## Structure des logs

```
[2026-03-31 12:00:01] 🚀 MKD MEDIA INTELLIGENCE PIPELINE — DÉMARRAGE
[2026-03-31 12:00:02] ✅ [rss] BBC World — 42 articles récupérés
[2026-03-31 12:00:03] ⏭  [pipeline] Doublon ignoré: "..."
[2026-03-31 12:00:04] ⏭  [pipeline] Hors sujet: "..."
[2026-03-31 12:00:05] ✅ [claude] Script généré — score: 8/10 — "Le Mali rompt..."
[2026-03-31 12:00:06] ℹ️  [pipeline] ✅ Article accepté : "TITRE YOUTUBE" | Score: 8/10
[2026-03-31 12:00:07] ✅ [elevenlabs] Audio généré: /tmp/audio_123.mp3 (2048 KB)
[2026-03-31 12:00:08] ✅ [dalle] Image générée: https://...
[2026-03-31 12:00:09] ✅ [bannerbear] Miniature prête: https://...
[2026-03-31 12:00:10] 🎬 [invideo] Job créé: abc123 (youtube)
[2026-03-31 12:00:20] ✅ [invideo] Vidéo prête: https://...
[2026-03-31 12:00:21] 📢 [youtube] Publié: https://www.youtube.com/watch?v=xxx
[2026-03-31 12:00:22] 📢 [facebook] Publié: https://www.facebook.com/.../videos/xxx
[2026-03-31 12:00:23] 📢 [buffer:tiktok] Post créé: ID xxx
[2026-03-31 12:00:24] 🔔 [telegram] Notification envoyée
```

---

## Tester chaque module séparément

```bash
# Test RSS (récupère tous les articles)
node src/rss/fetcher.js

# Test filtre mots-clés
node -e "
import('./src/filters/keywords.js').then(({isRelevant}) => {
  console.log(isRelevant({ title: 'Coup d état au Niger', description: '' })); // true
  console.log(isRelevant({ title: 'Recette de cuisine', description: '' })); // false
})
"

# Test Claude (nécessite ANTHROPIC_API_KEY)
node src/ai/claude.js

# Test complet du pipeline (nécessite toutes les clés)
npm run run-once
```

---

## Architecture

```
RSS Sources (15)
      │
      ▼
  fetcher.js ──→ dedup.js (anti-doublon)
                      │
                      ▼
               keywords.js (filtre géo)
                      │
                      ▼
               deepl.js (EN→FR, optionnel)
                      │
                      ▼
               claude.js (script JSON)
                   ╱      ╲
           ╱               ╲
  elevenlabs.js          dalle.js
  (narration MP3)     (image fond)
          │                │
          └───────┬─────────┘
                  │
            bannerbear.js
            (miniature YT)
                  │
            invideo.js x3
         (YT + FB + TikTok)
                  │
         ┌────────┼────────┐
         ▼        ▼        ▼
    youtube.js  facebook.js  buffer.js
         │        │        │
         └────────┴────────┘
                  │
          Telegram + Sheets
```

---

## Notes importantes

- Le pipeline ne s'arrête jamais à cause d'une erreur sur un article
- Les articles déjà traités sont ignorés pendant 30 jours (processed_urls.json)
- Le scheduler empêche deux exécutions simultanées (flag isRunning)
- Les clés API non configurées désactivent silencieusement les modules optionnels (DeepL, Sheets, Telegram)
- Logs de debug activables avec `DEBUG=true` dans .env
