# Global AI OS — deployable starter

**Tagline:** When one AI stops, your work continues.

This is a working first-stage starter for the Global AI OS vision. It includes an installable Progressive Web App (PWA), local project/conversation storage, offline prompt queueing, and a server-side AI router that tries configured OpenAI-compatible providers in order.

## What works in this version

- Responsive interface for mobile, tablet and desktop.
- PWA manifest and service worker for installability and cached app shell.
- Projects and conversation history stored in the browser using IndexedDB.
- Offline access to projects already saved on this device.
- Prompts written offline are queued locally and can be sent after reconnecting.
- Server-side AI calls; provider secrets are never sent to the browser.
- Provider fallback: OpenAI first, then OpenRouter if both are configured.

## Honest limitations

- This is an MVP foundation, not the complete multi-agent/global platform.
- Cloud AI requires internet and at least one valid provider API key.
- The current fallback order is configured on the server, not yet a smart router that scores dozens of models.
- Browser-local projects are not yet synced between devices. Clearing browser data can erase local-only work; export/backup and account-based cloud sync should be added before relying on it for important records.
- Offline queue sending is user-triggered with the **Send queued** control after reconnecting. Background sync is not guaranteed by every browser.
- Chat responses are plain text in this starter; streaming, file uploads, voice, agents, Git workspaces, teams, billing and marketplace features are future phases.
- The default app shell is cached; external font loading may require an internet connection.

## 1. Run locally

Install Node.js 20 or newer, then in this folder run:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open the local URL printed by Vite. To test the AI API locally, use Vercel's local development command (`npx vercel dev`) after linking a Vercel project and setting environment variables, or deploy to Vercel. The `api/` folder is a Vercel serverless function and is not served by the Vite development server alone.

## 2. Upload to GitHub

1. Create a new empty repository on GitHub named `global-ai-os`.
2. Extract this ZIP on your computer, or upload its files using GitHub's web interface.
3. Do **not** upload `.env.local` or any real API keys.
4. Commit the source files to the repository's main branch.

If you have Git installed:

```bash
git init
git add .
git commit -m "Initial Global AI OS starter"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/global-ai-os.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username.

## 3. Deploy on Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import your GitHub repository.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
4. Add environment variables in **Project → Settings → Environment Variables**:

| Name | Required | Example |
|---|---|---|
| `OPENAI_API_KEY` | One provider key required | Your private OpenAI API key |
| `OPENAI_BASE_URL` | No | `https://api.openai.com/v1` |
| `OPENAI_MODEL` | No | `gpt-4o-mini` |
| `OPENROUTER_API_KEY` | Optional fallback | Your private OpenRouter API key |
| `OPENROUTER_BASE_URL` | No | `https://openrouter.ai/api/v1` |
| `OPENROUTER_MODEL` | No | A model available to your account |

5. Deploy. If you add or change environment variables later, redeploy for the changes to take effect.
6. Open the deployed HTTPS URL. Use your browser's **Install app** or **Add to Home screen** option where available.

Provider API usage may cost money and is separate from Vercel hosting. Check provider pricing and account limits before enabling paid APIs. A free Vercel plan does not make third-party AI API usage free, and free-tier limits can change.

## 4. Security notes

- Never put API keys in `src/`, `VITE_*` variables, screenshots, or GitHub commits.
- Configure keys only as server-side Vercel Environment Variables.
- Do not share your Vercel account credentials or provider keys.
- This starter does not include user accounts or multi-user authorization. Treat the deployed URL as a personal prototype until authentication, rate limiting, abuse protection and per-user data isolation are implemented.
- The API currently validates request shape and tries providers in sequence. Add rate limiting and stronger request limits before public launch.

## 5. Suggested next build phases

1. Authentication, cloud database, encrypted backups and cross-device sync.
2. Real model catalogue, per-task model routing, cost controls and user-configurable fallback order.
3. Streaming chat, file attachments, research with citations and context handoff.
4. Agent builder with sandboxed tools, permissions, approvals and audit log.
5. Coding workspace, Git integration, workflow builder and team collaboration.
6. Billing, developer API, integrations marketplace and enterprise controls.

## Project structure

```text
api/chat.ts              Vercel serverless AI endpoint and provider fallback
public/                  PWA icon assets
src/App.tsx              Main workspace UI
src/lib/db.ts            IndexedDB project and offline queue storage
src/main.tsx             React entry point
src/styles.css           Responsive UI styling
vite.config.ts           Vite + PWA configuration
vercel.json              Vercel SPA routing
.env.example             Safe environment variable template
```

