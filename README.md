# Elcics web

Website for **ELCICS Ltd.** (current site: <https://www.elcicsltdtt.com/>): the public pages, the quote request form, and a private page where ELCICS reads the requests.

## Run it

Needs Node 22.23 or newer.

```
npm install
npm run preview     # builds the site and runs everything at http://localhost:8787
npm test            # load calculations and form rules
npm run check       # types
```

To use `/admin` locally, put `ADMIN_PASSWORD=something-at-least-12-long` in a file named `.dev.vars`. It is ignored by git.

On Windows, a very long folder path stops the local database from opening. Clone to a short path such as `C:\sites\elcics-web`.

## How it fits together

| Part | Where |
| --- | --- |
| Pages (Astro) | `src/pages`, with shared parts in `src/components` and `src/layouts` |
| Phone numbers, hours, WhatsApp, social links | `src/data/site.ts` |
| Quote form | `src/pages/quote.astro`, `src/lib/quote-form.ts` |
| Form rules and load maths, used by both the form and the server | `src/lib/quote.ts`, `src/lib/loads.ts` |
| Server: receives requests, shows `/admin` | `worker/` |
| Database layout | `migrations/` |
| Text still needed from ELCICS | `docs/content-needed.md` |

One Cloudflare Worker, `elcics-web`, serves all of it. Requests are kept in a D1 database and uploaded bills in a private KV store. This repository is public: never commit customer details or passwords.

## Deploy

Cloudflare builds and deploys `main` on every push (`npm run elcics`, then `npx wrangler deploy`). If a change adds a file to `migrations/`, run `npx wrangler d1 migrations apply elcics-quotes --remote` first.

The admin password is the Worker secret `ADMIN_PASSWORD`, at least 12 characters. Changing it signs everyone out.

When the real domain moves to this Worker, turn on "Always Use HTTPS" for it in Cloudflare.

## Source material


| Folder | Contents |
| --- | --- |
| `docs/content-audit.md` | Full content audit and redesign plan: all site text by category, content weak points, missing pages, proposed sitemap, 9 project case studies + placeholders, client questions |
| `docs/proposed-sitemap.svg` / `.png` | Proposed sitemap diagram (6 menu sections, ~32 pages) |
| `docs/image-inventory.csv` | Every image on the current site: ID, page(s), section, current alt text, notes, original Wix URL |
| `docs/image-manifest.json` | Same inventory as JSON |
| `images/` | 89 original-resolution images from the current site, one folder per page (IDs match the inventory) |
| `brand/logo/` | Logo recreated as vector (SVG/PDF) in the exact 140 × 140 header framing, plus PNG exports up to 4480 px and an uncropped full-artwork version |
| `brand/colours/` | Brand colour palette: swatch sheet (PNG), CSS variables, JSON |
| `tools/` | Scripts used to trace the logo and build the palette sheet |

## Brand colours (summary)

| Role | Name | Hex |
| --- | --- | --- |
| Primary | ELCICS Green (from logo) | `#1D5F2F` |
| Primary | Forest Dark | `#144221` |
| Primary | Green Mist | `#DDE7E0` |
| Accent | Solar Gold (site theme) | `#F8BD26` |
| Neutral | Charcoal (site text) | `#33343F` |
| Neutral | Slate | `#5F6176` |
| Neutral | Off-White | `#F7F7F7` |

Full palette with usage and contrast notes: `brand/colours/` and `docs/content-audit.md`.

## Image folders

| Folder | Images |
| --- | --- |
| `images/01-site-wide` | Logo (original 140 px file) |
| `images/02-home` | Home page (10) |
| `images/03-products` | Products page (11) |
| `images/04-services` | Services page (5) |
| `images/05-services-project-gallery` | Services project gallery (52) |
| `images/06-certifications` | Certifications page (3) |
| `images/07-videos-thumbnails` | Video thumbnails (4) |
| `images/08-blog` | Blog (3, generic) |

Images marked `STOCK` or `GENERIC` in their file name are not ELCICS photos and should not be reused as project photos.

_Audit captured 17 Oct 2026._
