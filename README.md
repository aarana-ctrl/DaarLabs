# DaarLabs

The site of DaarLabs, the studio of Aaditya Rana. Live at [daar-labs.vercel.app](https://daar-labs.vercel.app).

Two worlds share every page: a pale, quiet one for the person, and a storm for the work. The same
trident stands in both, drawn live in WebGL from one piece of artwork: black steel on the surface,
lightning underneath.

## Run it

```bash
npm install
cp .env.example .env   # only needed for the contact form
npm run dev            # http://localhost:8080
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run preview` | Serve the build |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Types |

## Built with

TanStack Start (React 19, server rendering, file routes), TypeScript, Vite, three.js with hand-written
GLSL, plain CSS. Messages go out through Resend. Hosted on Vercel.

## Pages

| Address | What it is |
|---|---|
| `/` | The name, the person, the way into the work, contact |
| `/projects` | All the products: one live scene, then each in full, with filters |
| `/projects/:slug` | A case study: facts first, then screens and how it works |
| `/founders` | About Aaditya |
| `/contact` | The contact form |
| `/privacy` | Privacy policy |
| `/sitemap.xml`, `/robots.txt` | Written by the server from the project data |

## Where things are

```
src/
  lib/
    projects-data.ts     every product; the pages, footer, counts and sitemap all read from it
    contact-shared.ts    the form's rules, used by the browser and the server
    send-message.ts      the server function the form calls
    contact.ts           delivery through Resend
    rate-limit.ts        a few messages per visitor every ten minutes
  routes/                one file per page
  components/
    site/                navigation, footer, lists, head tags, hooks
    three/               the live scenes
      trident-live.ts    raises the artwork into a lit, moving solid
      obsidian.ts        the black steel version
      home-scene.ts      home and contact: calm on top, storm under it
      work-scene.ts      the work page
      liquid.ts fluid.ts the liquid that opens one world onto the other
      bolts.ts sky.ts    lightning, rain, the half ring
  styles/                site.css holds the tokens; the rest is one file per page
public/trident/          the artwork, split into metal, relief and lightning
```

## Adding a product

Add an entry to `src/lib/projects-data.ts`. It appears on the work page, gets its own case study and
address, joins the footer and the sitemap, and every count in the copy updates.

## How it behaves

- **Without WebGL or scripts**, every page still has its words, pictures and links.
- **With reduced motion** set, the storm holds still and nothing moves by itself.
- **On a slow machine**, scenes drop pixels before they drop frames, and stop when off screen.

## Contact form

Set `RESEND_API_KEY` and `CONTACT_FROM` (see `.env.example`), locally in `.env` and on Vercel under
Settings, Environment Variables. The key stays on the server. If a message can't be sent, the visitor
is told so and can send the same text from their own email.

## Deploying

See [DEPLOY.md](DEPLOY.md). When the site gets its own domain, set `VITE_SITE_URL` so shared links and
the sitemap use it.

## Styles

The site is plain CSS. The unused shadcn/ui primitives in `src/components/ui` still use Tailwind, whose
classes are collected by `npm run safelist` (run automatically by `dev` and `build`).
