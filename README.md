# DaarLabs

The site of DaarLabs, the studio of Aaditya Rana. Live at [daar-labs.vercel.app](https://daar-labs.vercel.app).

One place runs through every page: a storm at night, half a ring of light, and a trident drawn live in
WebGL from one piece of artwork. The pointer is a light that shows up its carving, and the lightning
goes to whatever is about to be pressed.

## Run it

```bash
npm install
cp .env.example .env   # only needed for the contact form
npm run dev            # http://localhost:8080
```

| Script                             | What it does                                                             |
| ---------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                      | Dev server                                                               |
| `npm run build`                    | Production build                                                         |
| `npm run preview`                  | Serve the build                                                          |
| `npm run lint`                     | ESLint                                                                   |
| `node scripts/make-stills.mjs`     | Photographs the working products for previews; run it after changing one |
| `python3 scripts/make-pictures.py` | Light copies of those photographs; run it next (needs Pillow)            |
| `python3 scripts/make-ground.py`   | Draws the red ground and its torn edges                                  |
| `npx tsc --noEmit`                 | Types                                                                    |

## Built with

TanStack Start (React 19, server rendering, file routes), TypeScript, Vite, three.js with hand-written
GLSL, plain CSS. Messages go out through Resend. Hosted on Vercel.

## The products on the pages

Each product runs on the site as a small working copy, in `src/components/live`, with made-up data and
nothing saved. A page loads one only when it is about to come into view; until then a still stands in.

## Pages

| Address                       | What it is                                                        |
| ----------------------------- | ----------------------------------------------------------------- |
| `/`                           | The name, the person, the way into the work, contact              |
| `/projects`                   | All the products: one live scene, then each in full, with filters |
| `/projects/:slug`             | A case study: facts first, then screens and how it works          |
| `/founders`                   | About Aaditya                                                     |
| `/contact`                    | The contact form                                                  |
| `/privacy`                    | Privacy policy                                                    |
| `/sitemap.xml`, `/robots.txt` | Written by the server from the project data                       |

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
      home-scene.ts      home and contact: the trident in the storm
      work-scene.ts      the work page
      bolts.ts sky.ts    lightning, rain, the half ring
  styles/                site.css holds the tokens; the rest is one file per page
public/trident/          the artwork in three sizes, with maps of its form and its lightning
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
