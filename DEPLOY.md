# Deploying DaarLabs

The repo is on GitHub and Vercel deploys from it. Steps 2 onward are only for setting it up again.

---

## 1. The repo

The code lives at <https://github.com/aarana-ctrl/DaarLabs>. Vercel deploys `main` to production, and
gives every other branch and pull request a preview address of its own.

---

## 2. Deploy on Vercel

1. Go to <https://vercel.com/new> and sign in with GitHub
2. **Import** the `DaarLabs` repository
3. Set the project settings to:

   | Setting | Value |
   |---|---|
   | Framework Preset | **Other** |
   | Build Command | `npm run build` |
   | Install Command | `npm install` |
   | Output Directory | **leave empty** |
   | Node.js Version | 22.x (default) |

   Do **not** pick the "Vite" preset. It forces the output directory to `dist`,
   which this project never produces. During the build Nitro detects Vercel and
   writes `.vercel/output` (Build Output API v3) — static files, the SSR function,
   and the routing config — which Vercel picks up automatically.
4. Add the contact-form environment variables (Settings → Environment Variables):

   | Name | Value |
   |---|---|
   | `RESEND_API_KEY` | your key from <https://resend.com/api-keys> |
   | `CONTACT_FROM` | `DaarLabs <onboarding@resend.dev>` to start |
   | `VITE_SITE_URL` | the site's own domain, once it has one |

5. Click **Deploy**

### Contact form

Messages submitted on `/contact` are forwarded to **Labs.daar@gmail.com** by a
server-side function (`src/lib/contact.ts`), with the sender's address set as
`reply_to` so you can reply straight from Gmail.

Setup: create a free Resend account, generate an API key, and set the two variables
above (locally, copy `.env.example` to `.env`). Until a domain is verified you can send
from `onboarding@resend.dev`; once `daarlabs.com` DNS is verified in Resend, switch
`CONTACT_FROM` to something like `DaarLabs <hello@daarlabs.com>`.

Without a key the form shows a clear error rather than silently dropping messages,
and the key stays server-side — it's never included in the browser bundle.

Every push to `main` redeploys automatically, and pull requests get their own preview URLs.

### Custom domain

Project → **Settings** → **Domains** → add `daarlabs.com`. Vercel shows the DNS records to
create at your registrar — usually an `A` record for the apex and a `CNAME` for `www`.
HTTPS is provisioned automatically once DNS resolves.

---

## Build details

`npm run build` regenerates the Tailwind safelist, then produces a Nitro bundle.
The layout depends on where it runs:

- **Locally** → `.output/public` (static assets) and `.output/server` (SSR handler)
- **On Vercel** (`VERCEL=1` is set during the build) → `.vercel/output` containing
  `static/`, `functions/__server.func/`, and `config.json`

No `vercel.json` is needed — the generated `config.json` already caches `/assets/*`
immutably, serves static files first, and routes everything else to the SSR function.
To pin the target from your own CI, set `nitro: { preset: "vercel" }` in `vite.config.ts`.

## Pre-deploy checklist

```bash
npm run lint        # eslint
npx tsc --noEmit    # types
npm run build       # full production build
npm run preview     # serve the build locally
```
