# Freelancer Portfolio Builder

A full-stack portfolio creation and publishing web application built for student freelancers and early-career designers and developers. Owners sign in to a private workspace to edit their profile, skills, project evidence, and contact links, compare draft changes against their live portfolio, polish copy with a grounded writing assistant, and publish to a clean `/u/:slug` URL with one-click PDF export.

---

## Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons
- **Backend:** Node.js (v22+), Express, `node:sqlite` (built-in SQLite engine with foreign keys & `UNIQUE` constraints)
- **AI Assistant:** `@google/genai` SDK (`gemini-4-hydrogen`) when `GEMINI_API_KEY` is configured, with an explicitly labelled grounded mock fallback when unconfigured

### Why this stack?
Express + Vite + SQLite runs as a single full-stack Node process (`server.ts`) with zero external database setup required locally, strict server-side enforcement of ownership and slug uniqueness, and straightforward deployment to any Node hosting platform.

---

## Data Model & Storage

All records are stored in SQLite (`data/portfolio.db` by default, configurable via `DB_PATH`) with foreign-key cascading enabled (`PRAGMA foreign_keys = ON`):

- **`users`** `(id, email, name, password_hash, created_at)` — salted `scrypt` password hashes
- **`sessions`** `(id, user_id, token_hash, expires_at, created_at)` — SHA-256 hashed session tokens
- **`profiles`** `(id, owner_id, slug, name, bio, published, published_slug, published_snapshot, created_at, updated_at, published_at)`
- **`skills`** `(id, profile_id, name, sort_order)`
- **`portfolio_projects`** `(id, profile_id, title, summary, demo_url, image_path, sort_order, created_at, updated_at)`
- **`contact_links`** `(id, profile_id, label, url, sort_order)`

### How Draft vs. Published State Works
- Saving edits in the **Profile Editor** or **Project Editor** updates the owner's draft tables (`profiles`, `skills`, `portfolio_projects`, `contact_links`).
- Clicking **Publish Portfolio** (or **Publish Draft Updates**) sets `published = 1` and freezes a validated `published_snapshot` at `published_slug`.
- The **Preview** tab compares the current draft against `published_snapshot` and lists exact unpublished changes (`Bio`, `Skills list`, `Projects`, etc.).

---

## Ownership, Access Control & Validation Rules (Enforced on Backend)

1. **Owner-Only Mutations:** Every `/api/workspace/*` endpoint requires a verified session (`Authorization: Bearer` or `HttpOnly` cookie). Updates by ID (`PUT /api/workspace/profiles/:id`, `PUT /api/workspace/projects/:id`, `DELETE /api/workspace/projects/:id`) verify `profile.owner_id === authenticatedUser.id` on the server and return `403 Forbidden` otherwise.
2. **Public Access Restriction:** `GET /api/public/portfolios` and `GET /api/public/portfolios/:slug` only return profiles where `published = 1`. Unpublished drafts return `404 Not Found`.
3. **Unique Portfolio Slugs:** Slugs are validated for format (`^[a-z0-9]+(?:-[a-z0-9]+)*$`, 3–48 chars, reserved routes blocked) and checked against all other profiles' `slug` and `published_slug` values, returning `409 Conflict` on duplicates.
4. **Input, URL & Image Validation:**
   - Demo URLs and contact links are parsed with `new URL()` and restricted to `http:`, `https:` (and `mailto:` for contact links). `javascript:`, `data:`, and `file:` URLs are rejected.
   - Uploaded project images (`POST /api/workspace/uploads`) are verified via binary magic bytes for PNG, JPEG, or WebP (max 2 MB) and saved under `uploads/` with UUID filenames.

---

## AI-Assisted Feature (API vs. Labelled Mock)

The workspace includes a grounded writing assistant in both the **Profile Editor** ("Suggest Bio from My Info") and **Project Editor** ("Polish Summary").

- **Strict Grounding:** The assistant only uses the freelancer's supplied name, skills, project titles, and draft notes. It is instructed never to invent skills, degrees, employers, or project metrics.
- **Mode Selection:**
  - **When `GEMINI_API_KEY` is configured** (and not set to the placeholder `"MY_GEMINI_API_KEY"`), `/api/workspace/assist` calls the Gemini API (`gemini-4-hydrogen`) via the server-side `@google/genai` SDK and displays `Assistant mode: Gemini API (gemini-4-hydrogen)`.
  - **When `GEMINI_API_KEY` is not configured**, `/api/workspace/assist` runs a deterministic template formatter strictly from your entered fields and clearly labels the output `Labelled Mock (No API Key)` in the UI.

### Configuring Gemini API
Set `GEMINI_API_KEY` in your environment or `.env` file (or via the hosting provider's Secrets panel):
```env
GEMINI_API_KEY="your-real-gemini-api-key"
```

---

## Setup & Seed Data Instructions

### Prerequisites
- Node.js `>= 22.12` (uses built-in `node:sqlite`)
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize & Seed Sample Portfolios
The server automatically seeds sample data if the database is empty. You can also seed or reset the database explicitly:
```bash
npm run seed
# Or reset back to clean seed state:
npx tsx server/seed-cli.ts --reset
```

Seeded student accounts (password for all demo accounts: `PortfolioDemo2026!`):
- `maya@student.edu` — **Maya Lin** (Published at `/u/maya-lin`)
- `tomas@design.edu` — **Tomas Rivera** (Published at `/u/tomas-rivera`)
- `leo@cs.edu` — **Leo Patel** (Unpublished draft at `/u/leo-patel` — returns 404 publicly until published)

### 3. Run in Development
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Run Tests & Production Build
```bash
npm test
npm run lint
npm run build
npm start
```

---

## Deployment Instructions

You can deploy this application to any Node.js hosting platform (Cloud Run, Render, Railway, Fly.io):

1. **Build command:** `npm install && npm run build`
2. **Start command:** `npm start` (runs `NODE_ENV=production node server.ts` on `process.env.PORT || 3000`)
3. **Environment variables:**
   - `PORT=3000` (or platform-assigned port)
   - `DB_PATH=/var/data/portfolio.db` (mount a persistent disk so SQLite data and `UPLOADS_DIR=/var/data/uploads` survive redeploys)
   - `GEMINI_API_KEY` (optional; enables live Gemini writing suggestions instead of the labelled mock)
4. **Health check:** `GET /api/health` returns `{ "ok": true, "aiMode": "gemini" | "mock" }`.
