import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server/app.ts';
import { createDatabase } from '../server/db.ts';
import { seedDatabase } from '../server/seed.ts';

let baseUrl = '';
let closeServer: () => Promise<void>;
let tempDir = '';

async function apiJson<T>(
  route: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpb-test-'));
  const db = createDatabase(':memory:');
  seedDatabase(db, true);

  const app = createApp(db, { uploadsDir: path.join(tempDir, 'uploads') });
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
  closeServer = () =>
    new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

after(async () => {
  if (closeServer) await closeServer();
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

describe('Freelancer Portfolio Builder — Required Verification Suite', () => {
  let ownerToken = '';
  let ownerProfileId = '';
  let ownerProjectId = '';
  let otherUserToken = '';

  it('1. An owner can create or edit their own profile, skills, projects, and contact links', async () => {
    const reg = await apiJson<{ token: string; user: { id: string; email: string } }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: {
          name: 'Aria Chen',
          email: 'aria.chen@student.edu',
          password: 'SecurePassword2026!',
        },
      }
    );
    assert.equal(reg.status, 201);
    ownerToken = reg.data.token;

    // Create profile
    const created = await apiJson<{
      profile: {
        id: string;
        slug: string;
        name: string;
        bio: string;
        published: boolean;
        skills: string[];
        contactLinks: Array<{ label: string; url: string }>;
      };
    }>('/api/workspace/profile', {
      method: 'PUT',
      token: ownerToken,
      body: {
        name: 'Aria Chen',
        slug: 'aria-chen',
        bio: 'Industrial design and frontend prototyping student creating physical-digital interfaces.',
        skills: ['React', 'TypeScript', 'CAD Prototyping'],
        contactLinks: [
          { label: 'GitHub', url: 'https://github.com/ariachen' },
          { label: 'Email', url: 'mailto:aria.chen@student.edu' },
        ],
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.profile.slug, 'aria-chen');
    assert.equal(created.data.profile.published, false);
    assert.deepEqual(created.data.profile.skills, ['React', 'TypeScript', 'CAD Prototyping']);
    ownerProfileId = created.data.profile.id;

    // Add project
    const proj = await apiJson<{ project: { id: string; title: string } }>(
      '/api/workspace/projects',
      {
        method: 'POST',
        token: ownerToken,
        body: {
          title: 'Campus Wayfinding Kiosk',
          summary: 'Touchscreen directional prototype tested with 18 incoming first-year students.',
          demoUrl: 'https://wayfinding-demo.example.edu',
          imagePath: '/src/assets/images/project_campus_transit_1796804634487.jpg',
        },
      }
    );
    assert.equal(proj.status, 201);
    ownerProjectId = proj.data.project.id;

    // Edit existing profile
    const edited = await apiJson<{
      profile: { name: string; bio: string; skills: string[] };
    }>('/api/workspace/profile', {
      method: 'PUT',
      token: ownerToken,
      body: {
        name: 'Aria Chen',
        slug: 'aria-chen',
        bio: 'Updated bio: Industrial design & React student building accessible campus hardware and web tools.',
        skills: ['React', 'TypeScript', 'CAD Prototyping', 'Accessibility'],
        contactLinks: [
          { label: 'GitHub', url: 'https://github.com/ariachen' },
          { label: 'Email', url: 'mailto:aria.chen@student.edu' },
        ],
      },
    });
    assert.equal(edited.status, 200);
    assert.match(edited.data.profile.bio, /Updated bio/);
    assert.equal(edited.data.profile.skills.length, 4);
  });

  it('2. Another user cannot edit or delete the owner profile or projects', async () => {
    const otherLogin = await apiJson<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'leo@cs.edu',
        password: 'PortfolioDemo2026!',
      },
    });
    assert.equal(otherLogin.status, 200);
    otherUserToken = otherLogin.data.token;

    // Attempt to overwrite Aria's profile by ID
    const profileAttack = await apiJson<{ error: string }>(
      `/api/workspace/profiles/${ownerProfileId}`,
      {
        method: 'PUT',
        token: otherUserToken,
        body: {
          name: 'Hijacked Name',
          slug: 'aria-chen',
          bio: 'Attempted unauthorized overwrite of another user profile.',
          skills: ['Hacking'],
          contactLinks: [],
        },
      }
    );
    assert.equal(profileAttack.status, 403);
    assert.match(profileAttack.data.error, /owner/i);

    // Attempt to edit Aria's project
    const projectEditAttack = await apiJson<{ error: string }>(
      `/api/workspace/projects/${ownerProjectId}`,
      {
        method: 'PUT',
        token: otherUserToken,
        body: {
          title: 'Hijacked Project',
          summary: 'Attempted unauthorized edit of another user project.',
          demoUrl: 'https://evil.example.com',
          imagePath: '',
        },
      }
    );
    assert.equal(projectEditAttack.status, 403);

    // Attempt to delete Aria's project
    const projectDeleteAttack = await apiJson<{ error: string }>(
      `/api/workspace/projects/${ownerProjectId}`,
      {
        method: 'DELETE',
        token: otherUserToken,
      }
    );
    assert.equal(projectDeleteAttack.status, 403);
  });

  it('3. A duplicate portfolio slug is rejected with a clear conflict error', async () => {
    // Leo tries to claim "maya-lin" (already owned by Maya Lin) and "aria-chen" (owned by Aria)
    const dupSeeded = await apiJson<{
      error: string;
      fieldErrors?: Record<string, string>;
    }>('/api/workspace/profile', {
      method: 'PUT',
      token: otherUserToken,
      body: {
        name: 'Leo Patel',
        slug: 'maya-lin',
        bio: 'Testing duplicate slug rejection against seeded published profile.',
        skills: ['Python'],
        contactLinks: [],
      },
    });
    assert.equal(dupSeeded.status, 409);
    assert.match(dupSeeded.data.error, /already in use/i);
    assert.ok(dupSeeded.data.fieldErrors?.slug);

    const dupDraft = await apiJson<{ error: string }>('/api/workspace/profile', {
      method: 'PUT',
      token: otherUserToken,
      body: {
        name: 'Leo Patel',
        slug: 'aria-chen',
        bio: 'Testing duplicate slug rejection against another user draft profile.',
        skills: ['Python'],
        contactLinks: [],
      },
    });
    assert.equal(dupDraft.status, 409);
    assert.match(dupDraft.data.error, /already in use/i);
  });

  it('4. An unpublished portfolio is not publicly visible', async () => {
    // Seeded unpublished portfolio "leo-patel" must return 404
    const leoPublic = await apiJson<{ error: string }>('/api/public/portfolios/leo-patel');
    assert.equal(leoPublic.status, 404);

    // Aria's newly created draft "aria-chen" is unpublished and must return 404
    const ariaPublic = await apiJson<{ error: string }>('/api/public/portfolios/aria-chen');
    assert.equal(ariaPublic.status, 404);

    // Public directory must not include unpublished portfolios
    const dir = await apiJson<{ portfolios: Array<{ slug: string }> }>('/api/public/portfolios');
    assert.equal(dir.status, 200);
    const slugs = dir.data.portfolios.map((p) => p.slug);
    assert.equal(slugs.includes('leo-patel'), false);
    assert.equal(slugs.includes('aria-chen'), false);
    assert.equal(slugs.includes('maya-lin'), true);
  });

  it('5. A published portfolio shows its profile, skills, projects, and contact links', async () => {
    const pub = await apiJson<{ profile: { published: boolean } }>('/api/workspace/publish', {
      method: 'POST',
      token: ownerToken,
    });
    assert.equal(pub.status, 200);
    assert.equal(pub.data.profile.published, true);

    const live = await apiJson<{
      portfolio: {
        name: string;
        slug: string;
        bio: string;
        skills: string[];
        projects: Array<{ title: string; summary: string; demoUrl: string; imagePath: string }>;
        contactLinks: Array<{ label: string; url: string }>;
      };
    }>('/api/public/portfolios/aria-chen');

    assert.equal(live.status, 200);
    assert.equal(live.data.portfolio.name, 'Aria Chen');
    assert.equal(live.data.portfolio.slug, 'aria-chen');
    assert.match(live.data.portfolio.bio, /Industrial design & React student/);
    assert.deepEqual(live.data.portfolio.skills, [
      'React',
      'TypeScript',
      'CAD Prototyping',
      'Accessibility',
    ]);
    assert.equal(live.data.portfolio.projects.length, 1);
    assert.equal(live.data.portfolio.projects[0].title, 'Campus Wayfinding Kiosk');
    assert.equal(
      live.data.portfolio.projects[0].demoUrl,
      'https://wayfinding-demo.example.edu/'
    );
    assert.equal(live.data.portfolio.contactLinks.length, 2);
  });

  it('6. The PDF download / print flow stylesheet and public portfolio view produce a readable layout', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const publicPageTsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PublicPortfolioPage.tsx'),
      'utf8'
    );
    const docTsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PortfolioDocument.tsx'),
      'utf8'
    );

    assert.match(css, /@media print/);
    assert.match(css, /@page\s*\{[\s\S]*size:\s*A4/);
    assert.match(css, /\.no-print\s*\{[\s\S]*display:\s*none\s*!important/);
    assert.match(css, /\.print-avoid-break\s*\{[\s\S]*break-inside:\s*avoid/);
    assert.match(css, /a\[data-print-url\]::after/);

    assert.match(publicPageTsx, /Download as PDF/);
    assert.match(publicPageTsx, /window\.print\(\)/);
    assert.match(docTsx, /data-print-url="true"/);
    assert.match(docTsx, /print-avoid-break/);
  });

  it('Bonus: Rejects unsafe javascript: URLs and invalid uploaded non-image payloads', async () => {
    const badProject = await apiJson<{ error: string }>('/api/workspace/projects', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'XSS Test',
        summary: 'Should reject javascript URL scheme cleanly on backend.',
        demoUrl: 'javascript:alert(1)',
        imagePath: '',
      },
    });
    assert.equal(badProject.status, 400);
    assert.match(badProject.data.error, /unsupported|unsafe|valid/i);

    const badUpload = await apiJson<{ error: string }>('/api/workspace/uploads', {
      method: 'POST',
      token: ownerToken,
      body: {
        filename: 'evil.svg',
        contentBase64: Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64'),
      },
    });
    assert.equal(badUpload.status, 400);
    assert.match(badUpload.data.error, /PNG, JPEG, or WebP/i);
  });
});
