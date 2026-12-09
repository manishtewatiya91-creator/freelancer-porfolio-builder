import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  authenticateRequest,
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  hashPassword,
  setSessionCookie,
  verifyPassword,
  type AuthContext,
} from './auth.ts';
import { generatePortfolioSuggestion, isGeminiConfigured, type AssistTask } from './ai.ts';
import type { ContactLinkRow, ProfileRow, ProjectRow, SkillRow, UserRow } from './db.ts';
import {
  detectImageMimeFromBuffer,
  sanitizeText,
  validateEmail,
  validatePassword,
  validateProfileInput,
  validateProjectInput,
} from './validation.ts';

export interface PublishedPortfolioData {
  id: string;
  slug: string;
  name: string;
  bio: string;
  skills: string[];
  projects: Array<{
    id: string;
    title: string;
    summary: string;
    demoUrl: string;
    imagePath: string;
  }>;
  contactLinks: Array<{
    label: string;
    url: string;
  }>;
  publishedAt: string | null;
}

export interface WorkspacePortfolioData extends PublishedPortfolioData {
  ownerId: string;
  published: boolean;
  publishedSlug: string | null;
  updatedAt: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function loadFullWorkspaceProfile(
  db: DatabaseSync,
  profileRow: ProfileRow
): WorkspacePortfolioData {
  const skillRows = db
    .prepare('SELECT * FROM skills WHERE profile_id = ? ORDER BY sort_order ASC, name ASC')
    .all(profileRow.id) as unknown as SkillRow[];

  const projectRows = db
    .prepare(
      'SELECT * FROM portfolio_projects WHERE profile_id = ? ORDER BY sort_order ASC, created_at ASC'
    )
    .all(profileRow.id) as unknown as ProjectRow[];

  const contactRows = db
    .prepare('SELECT * FROM contact_links WHERE profile_id = ? ORDER BY sort_order ASC')
    .all(profileRow.id) as unknown as ContactLinkRow[];

  return {
    id: profileRow.id,
    ownerId: profileRow.owner_id,
    slug: profileRow.slug,
    name: profileRow.name,
    bio: profileRow.bio,
    published: profileRow.published === 1,
    publishedSlug: profileRow.published_slug,
    skills: skillRows.map((s) => s.name),
    projects: projectRows.map((p) => ({
      id: p.id,
      title: p.title,
      summary: p.summary,
      demoUrl: p.demo_url,
      imagePath: p.image_path,
    })),
    contactLinks: contactRows.map((c) => ({
      label: c.label,
      url: c.url,
    })),
    updatedAt: profileRow.updated_at,
    publishedAt: profileRow.published_at,
  };
}

function computeDraftDiff(
  draft: WorkspacePortfolioData,
  publishedSnapshot: PublishedPortfolioData | null
): { hasUnpublishedChanges: boolean; changedFields: string[] } {
  if (!draft.published || !publishedSnapshot) {
    return {
      hasUnpublishedChanges: true,
      changedFields: ['Not yet published publicly'],
    };
  }

  const changed: string[] = [];
  if (draft.name !== publishedSnapshot.name) changed.push('Display name');
  if (draft.slug !== publishedSnapshot.slug) changed.push('Portfolio URL slug');
  if (draft.bio !== publishedSnapshot.bio) changed.push('Bio');
  if (JSON.stringify(draft.skills) !== JSON.stringify(publishedSnapshot.skills)) {
    changed.push('Skills list');
  }
  if (JSON.stringify(draft.projects) !== JSON.stringify(publishedSnapshot.projects)) {
    changed.push('Projects');
  }
  if (JSON.stringify(draft.contactLinks) !== JSON.stringify(publishedSnapshot.contactLinks)) {
    changed.push('Contact links');
  }

  return {
    hasUnpublishedChanges: changed.length > 0,
    changedFields: changed,
  };
}

function parseSnapshot(raw: string | null): PublishedPortfolioData | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublishedPortfolioData;
  } catch {
    return null;
  }
}

export function createApp(
  db: DatabaseSync,
  options: { uploadsDir?: string } = {}
): express.Express {
  const app = express();
  const uploadsDir = path.resolve(
    options.uploadsDir ?? process.env.UPLOADS_DIR ?? path.resolve(process.cwd(), 'uploads')
  );
  fs.mkdirSync(uploadsDir, { recursive: true });

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '3mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Safe uploaded image serving
  app.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp)$/i.test(filename)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };
    res.setHeader('Content-Type', mimeMap[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const auth = authenticateRequest(db, req);
    if (!auth) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (auth.viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const requestedWith = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      let sameOrigin = false;
      if (typeof origin === 'string' && typeof host === 'string') {
        try {
          sameOrigin = new URL(origin).host === host;
        } catch {
          sameOrigin = false;
        }
      }
      if (requestedWith !== 'XMLHttpRequest' && !sameOrigin) {
        res.status(403).json({ error: 'Missing required request verification header.' });
        return;
      }
    }
    req.auth = auth;
    next();
  };

  // Health & AI capability info
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiMode: isGeminiConfigured() ? 'gemini' : 'mock',
      aiModel: isGeminiConfigured() ? 'gemini-4-hydrogen' : 'mock-grounded-template',
    });
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const emailCheck = validateEmail(req.body?.email);
    if (!emailCheck.ok) {
      res.status(400).json({ error: emailCheck.error, fieldErrors: { email: emailCheck.error } });
      return;
    }

    const name = sanitizeText(req.body?.name);
    if (!name || name.length < 2 || name.length > 80) {
      res.status(400).json({
        error: 'Name must be between 2 and 80 characters.',
        fieldErrors: { name: 'Name must be between 2 and 80 characters.' },
      });
      return;
    }

    const pwCheck = validatePassword(req.body?.password);
    if (!pwCheck.ok) {
      res.status(400).json({ error: pwCheck.error, fieldErrors: { password: pwCheck.error } });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE lower(email) = lower(?)')
      .get(emailCheck.value!) as { id: string } | undefined;

    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists.',
        fieldErrors: { email: 'An account with this email already exists.' },
      });
      return;
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(pwCheck.value!);
    db.prepare('INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)').run(
      userId,
      emailCheck.value!,
      name,
      passwordHash
    );

    const { token } = createSession(db, userId);
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: {
        id: userId,
        email: emailCheck.value!,
        name,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const emailCheck = validateEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!emailCheck.ok || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE lower(email) = lower(?)')
      .get(emailCheck.value!) as UserRow | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { token } = createSession(db, user.id);
    setSessionCookie(req, res, token);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = authenticateRequest(db, req);
    if (auth) {
      deleteSessionByToken(db, auth.token);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const auth = authenticateRequest(db, req);
    if (!auth) {
      res.status(401).json({ error: 'Not signed in.' });
      return;
    }
    res.json({
      user: auth.user,
      token: auth.token,
      aiMode: isGeminiConfigured() ? 'gemini' : 'mock',
    });
  });

  // Public portfolio routes (published ONLY)
  app.get('/api/public/portfolios', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT published_snapshot, published_at, slug, name, bio
         FROM profiles
         WHERE published = 1 AND published_snapshot IS NOT NULL
         ORDER BY datetime(published_at) DESC, name ASC`
      )
      .all() as Array<{
      published_snapshot: string;
      published_at: string | null;
      slug: string;
      name: string;
      bio: string;
    }>;

    const portfolios = rows
      .map((row) => parseSnapshot(row.published_snapshot))
      .filter((item): item is PublishedPortfolioData => item !== null);

    res.json({ portfolios });
  });

  app.get('/api/public/portfolios/:slug', (req, res) => {
    const slug = sanitizeText(req.params.slug).toLowerCase();
    if (!slug) {
      res.status(404).json({ error: 'Portfolio not found.' });
      return;
    }

    const row = db
      .prepare(
        `SELECT * FROM profiles
         WHERE published = 1 AND lower(published_slug) = lower(?)`
      )
      .get(slug) as ProfileRow | undefined;

    if (!row || !row.published_snapshot) {
      res.status(404).json({ error: 'Portfolio not found or not published.' });
      return;
    }

    const portfolio = parseSnapshot(row.published_snapshot);
    if (!portfolio) {
      res.status(404).json({ error: 'Portfolio not found or not published.' });
      return;
    }

    res.json({ portfolio });
  });

  // Workspace routes (owner-only, protected)
  app.get('/api/workspace/profile', requireAuth, (req, res) => {
    const userId = req.auth!.user.id;
    const row = db
      .prepare('SELECT * FROM profiles WHERE owner_id = ?')
      .get(userId) as ProfileRow | undefined;

    if (!row) {
      res.json({
        profile: null,
        publishedSnapshot: null,
        hasUnpublishedChanges: false,
        changedFields: [],
        aiMode: isGeminiConfigured() ? 'gemini' : 'mock',
      });
      return;
    }

    const profile = loadFullWorkspaceProfile(db, row);
    const publishedSnapshot = parseSnapshot(row.published_snapshot);
    const diff = computeDraftDiff(profile, publishedSnapshot);

    res.json({
      profile,
      publishedSnapshot,
      hasUnpublishedChanges: diff.hasUnpublishedChanges,
      changedFields: diff.changedFields,
      aiMode: isGeminiConfigured() ? 'gemini' : 'mock',
    });
  });

  const upsertOwnerProfile = (req: Request, res: Response) => {
    const userId = req.auth!.user.id;
    const targetId = req.params.id;

    if (targetId) {
      const targetRow = db
        .prepare('SELECT * FROM profiles WHERE id = ?')
        .get(targetId) as ProfileRow | undefined;
      if (!targetRow) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      if (targetRow.owner_id !== userId) {
        res.status(403).json({ error: 'Forbidden: Only the profile owner can edit this profile.' });
        return;
      }
    }

    const validation = validateProfileInput(req.body);
    if (!validation.ok || !validation.value) {
      res.status(400).json({
        error: validation.error ?? 'Validation failed.',
        fieldErrors: validation.fieldErrors ?? {},
      });
      return;
    }

    const { name, slug, bio, skills, contactLinks } = validation.value;

    // Enforce unique slug across all other profiles (draft or published)
    const slugConflict = db
      .prepare(
        `SELECT id, owner_id FROM profiles
         WHERE (lower(slug) = lower(?) OR lower(published_slug) = lower(?))
           AND owner_id != ?`
      )
      .get(slug, slug, userId) as { id: string; owner_id: string } | undefined;

    if (slugConflict) {
      res.status(409).json({
        error: `The portfolio slug "${slug}" is already in use. Please choose a different slug.`,
        fieldErrors: {
          slug: `The slug "${slug}" is already taken.`,
        },
      });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM profiles WHERE owner_id = ?')
      .get(userId) as ProfileRow | undefined;

    const profileId = existing ? existing.id : crypto.randomUUID();

    db.exec('BEGIN IMMEDIATE');
    try {
      if (existing) {
        db.prepare(
          `UPDATE profiles
           SET slug = ?, name = ?, bio = ?, updated_at = datetime('now')
           WHERE id = ? AND owner_id = ?`
        ).run(slug, name, bio, profileId, userId);
      } else {
        db.prepare(
          `INSERT INTO profiles (id, owner_id, slug, name, bio, published)
           VALUES (?, ?, ?, ?, ?, 0)`
        ).run(profileId, userId, slug, name, bio);
      }

      db.prepare('DELETE FROM skills WHERE profile_id = ?').run(profileId);
      const insertSkill = db.prepare(
        'INSERT INTO skills (id, profile_id, name, sort_order) VALUES (?, ?, ?, ?)'
      );
      skills.forEach((skillName, index) => {
        insertSkill.run(crypto.randomUUID(), profileId, skillName, index);
      });

      db.prepare('DELETE FROM contact_links WHERE profile_id = ?').run(profileId);
      const insertContact = db.prepare(
        'INSERT INTO contact_links (id, profile_id, label, url, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      contactLinks.forEach((link, index) => {
        insertContact.run(crypto.randomUUID(), profileId, link.label, link.url, index);
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      const msg = err instanceof Error ? err.message : 'Database error';
      if (msg.includes('UNIQUE')) {
        res.status(409).json({
          error: `The portfolio slug "${slug}" is already in use.`,
          fieldErrors: { slug: `The slug "${slug}" is already taken.` },
        });
        return;
      }
      throw err;
    }

    const updatedRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as unknown as ProfileRow;
    const profile = loadFullWorkspaceProfile(db, updatedRow);
    const publishedSnapshot = parseSnapshot(updatedRow.published_snapshot);
    const diff = computeDraftDiff(profile, publishedSnapshot);

    res.status(existing ? 200 : 201).json({
      profile,
      publishedSnapshot,
      hasUnpublishedChanges: diff.hasUnpublishedChanges,
      changedFields: diff.changedFields,
    });
  };

  app.post('/api/workspace/profile', requireAuth, upsertOwnerProfile);
  app.put('/api/workspace/profile', requireAuth, upsertOwnerProfile);
  app.put('/api/workspace/profiles/:id', requireAuth, upsertOwnerProfile);

  // Publish / Unpublish
  app.post('/api/workspace/publish', requireAuth, (req, res) => {
    const userId = req.auth!.user.id;
    const row = db
      .prepare('SELECT * FROM profiles WHERE owner_id = ?')
      .get(userId) as ProfileRow | undefined;

    if (!row) {
      res.status(400).json({ error: 'Create and save your profile before publishing.' });
      return;
    }

    const slugConflict = db
      .prepare(
        `SELECT id FROM profiles
         WHERE (lower(slug) = lower(?) OR lower(published_slug) = lower(?))
           AND owner_id != ?`
      )
      .get(row.slug, row.slug, userId) as { id: string } | undefined;

    if (slugConflict) {
      res.status(409).json({
        error: `Cannot publish: the slug "${row.slug}" is already in use.`,
      });
      return;
    }

    const current = loadFullWorkspaceProfile(db, row);
    const publishedAt = new Date().toISOString();
    const snapshot: PublishedPortfolioData = {
      id: current.id,
      slug: current.slug,
      name: current.name,
      bio: current.bio,
      skills: current.skills,
      projects: current.projects,
      contactLinks: current.contactLinks,
      publishedAt,
    };

    db.prepare(
      `UPDATE profiles
       SET published = 1,
           published_slug = ?,
           published_snapshot = ?,
           published_at = ?,
           updated_at = datetime('now')
       WHERE id = ? AND owner_id = ?`
    ).run(current.slug, JSON.stringify(snapshot), publishedAt, current.id, userId);

    const updatedRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get(current.id) as unknown as ProfileRow;
    const updatedProfile = loadFullWorkspaceProfile(db, updatedRow);

    res.json({
      profile: updatedProfile,
      publishedSnapshot: snapshot,
      hasUnpublishedChanges: false,
      changedFields: [],
    });
  });

  app.post('/api/workspace/unpublish', requireAuth, (req, res) => {
    const userId = req.auth!.user.id;
    const row = db
      .prepare('SELECT * FROM profiles WHERE owner_id = ?')
      .get(userId) as ProfileRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    db.prepare(
      `UPDATE profiles
       SET published = 0,
           published_slug = NULL,
           published_snapshot = NULL,
           published_at = NULL,
           updated_at = datetime('now')
       WHERE id = ? AND owner_id = ?`
    ).run(row.id, userId);

    const updatedRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get(row.id) as unknown as ProfileRow;
    const updatedProfile = loadFullWorkspaceProfile(db, updatedRow);

    res.json({
      profile: updatedProfile,
      publishedSnapshot: null,
      hasUnpublishedChanges: true,
      changedFields: ['Not yet published publicly'],
    });
  });

  // Project CRUD
  app.post('/api/workspace/projects', requireAuth, (req, res) => {
    const userId = req.auth!.user.id;
    const profileRow = db
      .prepare('SELECT * FROM profiles WHERE owner_id = ?')
      .get(userId) as ProfileRow | undefined;

    if (!profileRow) {
      res.status(400).json({
        error: 'Please save your profile details before adding projects.',
      });
      return;
    }

    const validation = validateProjectInput(req.body);
    if (!validation.ok || !validation.value) {
      res.status(400).json({
        error: validation.error ?? 'Invalid project input.',
        fieldErrors: validation.fieldErrors ?? {},
      });
      return;
    }

    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as max_order FROM portfolio_projects WHERE profile_id = ?')
      .get(profileRow.id) as { max_order: number };

    const projectId = crypto.randomUUID();
    const { title, summary, demoUrl, imagePath } = validation.value;

    db.prepare(
      `INSERT INTO portfolio_projects (id, profile_id, title, summary, demo_url, image_path, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(projectId, profileRow.id, title, summary, demoUrl, imagePath, maxOrder.max_order + 1);

    db.prepare(`UPDATE profiles SET updated_at = datetime('now') WHERE id = ?`).run(profileRow.id);

    const updatedRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileRow.id) as unknown as ProfileRow;
    const profile = loadFullWorkspaceProfile(db, updatedRow);
    const publishedSnapshot = parseSnapshot(updatedRow.published_snapshot);
    const diff = computeDraftDiff(profile, publishedSnapshot);

    res.status(201).json({
      project: { id: projectId, title, summary, demoUrl, imagePath },
      profile,
      publishedSnapshot,
      hasUnpublishedChanges: diff.hasUnpublishedChanges,
      changedFields: diff.changedFields,
    });
  });

  app.put('/api/workspace/projects/:id', requireAuth, (req, res) => {
    const userId = req.auth!.user.id;
    const projectId = req.params.id;

    const existing = db
      .prepare(
        `SELECT p.*, pr.owner_id
         FROM portfolio_projects p
         JOIN profiles pr ON pr.id = p.profile_id
         WHERE p.id = ?`
      )
      .get(projectId) as (ProjectRow & { owner_id: string }) | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (existing.owner_id !== userId) {
      res.status(403).json({ error: 'Forbidden: Only the portfolio owner can edit this project.' });
      return;
    }

    const validation = validateProjectInput(req.body);
    if (!validation.ok || !validation.value) {
      res.status(400).json({
        error: validation.error ?? 'Invalid project input.',
        fieldErrors: validation.fieldErrors ?? {},
      });
      return;
    }

    const { title, summary, demoUrl, imagePath } = validation.value;
    db.prepare(
      `UPDATE portfolio_projects
       SET title = ?, summary = ?, demo_url = ?, image_path = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(title, summary, demoUrl, imagePath, projectId);

    db.prepare(`UPDATE profiles SET updated_at = datetime('now') WHERE id = ?`).run(
      existing.profile_id
    );

    const updatedRow = db
      .prepare('SELECT * FROM profiles WHERE id = ?')
      .get(existing.profile_id) as unknown as ProfileRow;
    const profile = loadFullWorkspaceProfile(db, updatedRow);
    const publishedSnapshot = parseSnapshot(updatedRow.published_snapshot);
    const diff = computeDraftDiff(profile, publishedSnapshot);

    res.json({
      project: { id: projectId, title, summary, demoUrl, imagePath },
      profile,
      publishedSnapshot,
      hasUnpublishedChanges: diff.hasUnpublishedChanges,
      changedFields: diff.changedFields,
    });
  });

  app.delete('/api/workspace/projects/:id', requireAuth, (req, res) => {
    const userId = req.auth!.user.id;
    const projectId = req.params.id;

    const existing = db
      .prepare(
        `SELECT p.*, pr.owner_id
         FROM portfolio_projects p
         JOIN profiles pr ON pr.id = p.profile_id
         WHERE p.id = ?`
      )
      .get(projectId) as (ProjectRow & { owner_id: string }) | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (existing.owner_id !== userId) {
      res.status(403).json({ error: 'Forbidden: Only the portfolio owner can delete this project.' });
      return;
    }

    db.prepare('DELETE FROM portfolio_projects WHERE id = ?').run(projectId);
    db.prepare(`UPDATE profiles SET updated_at = datetime('now') WHERE id = ?`).run(
      existing.profile_id
    );

    const updatedRow = db
      .prepare('SELECT * FROM profiles WHERE id = ?')
      .get(existing.profile_id) as unknown as ProfileRow;
    const profile = loadFullWorkspaceProfile(db, updatedRow);
    const publishedSnapshot = parseSnapshot(updatedRow.published_snapshot);
    const diff = computeDraftDiff(profile, publishedSnapshot);

    res.json({
      deletedId: projectId,
      profile,
      publishedSnapshot,
      hasUnpublishedChanges: diff.hasUnpublishedChanges,
      changedFields: diff.changedFields,
    });
  });

  // Image upload endpoint (PNG, JPEG, WebP up to 2MB)
  app.post('/api/workspace/uploads', requireAuth, (req, res) => {
    const contentBase64 = typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';
    if (!contentBase64) {
      res.status(400).json({ error: 'Missing image file payload.' });
      return;
    }

    const stripped = contentBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    let buffer: Buffer;
    try {
      buffer = Buffer.from(stripped, 'base64');
    } catch {
      res.status(400).json({ error: 'Invalid base64 image data.' });
      return;
    }

    const maxBytes = 2 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > maxBytes) {
      res.status(400).json({ error: 'Uploaded image must be between 1 byte and 2 MB.' });
      return;
    }

    const detected = detectImageMimeFromBuffer(buffer);
    if (!detected) {
      res.status(400).json({
        error: 'Unsupported image format. Please upload a PNG, JPEG, or WebP file.',
      });
      return;
    }

    const filename = `${crypto.randomUUID()}${detected.ext}`;
    const targetPath = path.resolve(uploadsDir, filename);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({
      imagePath: `/uploads/${filename}`,
      mime: detected.mime,
      bytes: buffer.length,
    });
  });

  // AI-assisted writing endpoint
  app.post('/api/workspace/assist', requireAuth, async (req, res) => {
    const task = req.body?.task as AssistTask;
    if (task !== 'suggest_bio' && task !== 'improve_summary') {
      res.status(400).json({ error: 'Unsupported assistant task.' });
      return;
    }

    try {
      const result = await generatePortfolioSuggestion({
        task,
        name: req.body?.name,
        currentBio: req.body?.currentBio,
        skills: Array.isArray(req.body?.skills) ? req.body.skills : [],
        projectTitle: req.body?.projectTitle,
        currentSummary: req.body?.currentSummary,
        projectTitles: Array.isArray(req.body?.projectTitles) ? req.body.projectTitles : [],
      });
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate suggestion right now.';
      res.status(502).json({ error: message });
    }
  });

  return app;
}
