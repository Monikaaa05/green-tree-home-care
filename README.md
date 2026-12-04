# Green Tree Home Care

A premium, bilingual (English / Tamil) home healthcare website with a secure
Express + SQLite backend and a separate admin dashboard.

- **Website:** `/`
- **Admin:** `/admin/login`
- **Health check:** `/api/health`

The site is served by Express, so the frontend and API share an origin. No
customer data is stored in the frontend, and no secrets are shipped to the
browser.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | Semantic HTML, CSS design tokens, vanilla JavaScript |
| Backend | Express 5 |
| Database | SQLite (`node:sqlite`) |
| Sessions | SQLite-backed session store (`express-session`) |
| Tests | Playwright |

---

## Quick start

Requires **Node.js 22.5 or newer** (24+ recommended).

```bash
npm install

# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
# cp .env.example .env
```

Edit `.env` and set at least:

```
ADMIN_USERNAME=admin
ADMIN_PASSWORD=choose-a-strong-password
SESSION_SECRET=<64 random hex characters>
```

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the server:

```bash
npm start
```

Then open:

- Website — <http://localhost:5000/>
- Admin — <http://localhost:5000/admin/login>

For development with auto-reload:

```bash
npm run dev
```

> **Windows PowerShell note:** if `npm.ps1` is blocked by your execution
> policy, run the same command through `cmd /c "npm start"`, or use Command
> Prompt. This is a local PowerShell setting, not a project issue.

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no | HTTP port (default `5000`) |
| `NODE_ENV` | no | `development` or `production` |
| `ADMIN_USERNAME` | yes | Admin login name |
| `ADMIN_PASSWORD` | one of | Plain admin password (development convenience) |
| `ADMIN_PASSWORD_HASH` | one of | Preferred: scrypt hash from `npm run hash-password` |
| `SESSION_SECRET` | production | 32+ character signing secret |
| `SESSION_TTL_MINUTES` | no | Session lifetime (default `120`) |
| `COOKIE_SECURE` | no | `true` when served over HTTPS |
| `TRUST_PROXY` | no | Set `1` behind a trusted reverse proxy |
| `ALLOWED_ORIGINS` | no | Extra comma-separated CORS origins |
| `DATABASE_PATH` | no | Override the SQLite file location |

Use a hash instead of a plain password for production:

```bash
npm run hash-password -- "your strong password"
# Add the printed ADMIN_PASSWORD_HASH to .env
# and remove ADMIN_PASSWORD
```

In production the server refuses to start if the admin password or
`SESSION_SECRET` is missing. There is **no default credential**. In
development a short `SESSION_SECRET` only prints a warning; use 32+ random
characters anyway.

---

## Features

### Website

- Sticky navigation with scroll state and accessible mobile menu
- Split hero, trust strip, about, caregiver and service sections
- Five services; every **Enquire now** button preselects that service in the
  request form and scrolls the visitor to it
- Pincode / service-area checker for Coimbatore (641001–641699)
- Testimonials, clearly labelled as sample content
- Care finder that recommends a service
- Three-step "How it works" and four reasons to choose Green Tree
- Accessible FAQ accordion (`aria-expanded`, `aria-controls`)
- Rule-based care assistant with **predefined answers only** and a medical
  disclaimer — it is not an AI diagnostic tool
- Contact cards, an embedded Google Map, directions link and a floating
  WhatsApp button (a call button is also shown on desktop)
- Request form with inline validation, loading, success and error states;
  saves to SQLite and offers a pre-filled WhatsApp follow-up
- Full English / Tamil translation, persisted in `localStorage`
- Responsive at 1440, 1024, 768, 430 and 375 px
- Respects `prefers-reduced-motion`
- SEO: title, description, Open Graph/Twitter tags with a 1200×630 share
  image, canonical, alt text, `robots.txt` and `sitemap.xml`

### Admin

- Separate single-page app at `/admin`
- Login, session-based auth, logout
- Totals for total / pending / contacted / completed
- Search by name, patient, phone or email; filter by status
- Detail dialog with full request information
- Status update and delete with confirmation
- No mock data — the dashboard uses the same SQLite table as the website

### Security

- Security headers and a strict Content Security Policy
- `X-Powered-By` disabled; framing disabled
- Admin APIs require an authenticated session
- Sessions stored in SQLite, `httpOnly` + `SameSite=Lax`, `secure` in production
- Login and public form rate limiting (in-memory, per IP)
- scrypt password hashing with `timingSafeEqual` comparison
- Server-side validation and normalisation of every field
- Explicit CORS allowlist instead of reflecting any origin
- Hidden honeypot field on the request form
- Static allowlist — `.env`, the database, backend source and `node_modules`
  cannot be downloaded
- `.env` is excluded from Git

> Rate limiting is per-process and in-memory. For a multi-instance deployment,
> move it to a shared store such as Redis.

---

## Project structure

```
.
├── admin/                 Admin SPA (HTML, CSS, JS)
├── backend/
│   ├── config.js          Environment loading and validation
│   ├── db.js              SQLite schema, indexes, session store
│   ├── security.js        Headers, validation, hashing, rate limits
│   └── server.js          Express app and routes
├── data/                  SQLite database (git-ignored)
├── images/                Optimised site imagery and logo
├── scripts/
│   ├── crop-images.ps1    Builds the photo-only image crops (Windows)
│   └── hash-password.js   Generates ADMIN_PASSWORD_HASH
├── tests/
│   ├── site.spec.js       Public website journeys
│   ├── admin.spec.js      Admin login and request management
│   └── zz-cleanup.spec.js Removes E2E fixture rows
├── playwright.config.js
├── i18n.js                Single EN/TA dictionary and applier
├── index.html             Website
├── script.js              Website behaviour
├── style.css              Design system
├── sitemap.xml
├── robots.txt
└── .env.example
```

---

## Testing

```bash
npm install
npx playwright install chromium
npm run test:e2e
```

The suite starts the server itself and runs 13 checks: navigation, English /
Tamil switching, every core section, service preselect, form validation and a
real database submission, pincode checker, FAQ accordion, care finder, care
assistant, horizontal overflow at 1440/1024/768/430/375 px, admin login,
search, status update, delete and logout.

The admin test needs `ADMIN_PASSWORD` in `.env`; with a hash-only setup it is
skipped. Fixture requests are named with an `E2E ` prefix and are removed by
the final cleanup test, so your existing records are never touched.

To explore interactively:

```bash
npm run test:e2e:ui
```

---

## Deployment

1. Provision a host with Node.js 22.5+ and persistent disk for `data/`.
2. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `TRUST_PROXY=1` when
   behind a reverse proxy, and a strong `ADMIN_PASSWORD_HASH` +
   `SESSION_SECRET`.
3. Install with `npm ci --omit=dev`.
4. Run `npm start` under a process manager (systemd, PM2, Docker, etc.).
5. Put a TLS-terminating reverse proxy (nginx, Caddy, a PaaS router) in front.
6. Back up `data/greentree.db` regularly. It contains personal enquiry data.

Health probe: `GET /api/health` returns `200` with `database: "connected"`,
or `503` if the database cannot be reached.

---

## Notes and deliberate choices

- **Phone numbers.** The brief listed `88257 52836` / `63803 77810`, but every
  existing asset — the supplied `Green.docx`, the site copy and the previous
  backend — uses the established business numbers **93849 30070** and
  **93849 30071**. Those were kept to avoid publishing unverified contact
  details. Change them in `index.html`, `script.js` and the footer if the
  newer numbers are authoritative.
- **Domain.** `sitemap.xml`, `robots.txt`, the canonical link and the absolute
  Open Graph URLs use `https://greentreehomecare.in/` as a placeholder.
  Replace it with the real production domain before launch.
- **Testimonials.** The three quotes are sample content and are labelled as
  such on the page. Replace them with verified customer reviews.
- **Care assistant.** Answers come from a fixed rule set covering services,
  location, contact details and booking. It does not call an external model
  and must not be presented as medical advice.
- **Images.** The original banner PNGs remain in `images/` as source assets.
  The site loads photo-only crops (`hero-care.jpg`, `about-care.jpg`,
  `caregiver-care.jpg`) so marketing copy baked into the banners is not
  duplicated or clipped, plus a 1200×630 `og-image.jpg` for social sharing.
  `scripts/crop-images.ps1` documents how they were produced.
- **Map.** The embedded map is loaded lazily from Google Maps and needs
  internet access. If it is blocked, the “Get directions” link still opens the
  location in Google Maps.
- **Tamil content.** All interface strings live in `i18n.js`, and dynamic
  content (care finder, assistant, area checker, form messages) is handled in
  `script.js`, so switching language updates the whole page without a reload.

---

## License

ISC. Website content and brand assets belong to Green Tree Home Care.
