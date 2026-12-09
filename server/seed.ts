import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';

export interface SeedUserSpec {
  id: string;
  email: string;
  name: string;
  password: string;
  profile: {
    id: string;
    slug: string;
    name: string;
    bio: string;
    published: boolean;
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
  };
}

export const DEMO_USERS: SeedUserSpec[] = [
  {
    id: 'user-maya',
    email: 'maya@student.edu',
    name: 'Maya Lin',
    password: 'PortfolioDemo2026!',
    profile: {
      id: 'profile-maya',
      slug: 'maya-lin',
      name: 'Maya Lin',
      bio: 'Final-year HCI and frontend engineering student turning campus research into accessible web applications, interactive transit maps, and calm productivity tools.',
      published: true,
      skills: [
        'TypeScript',
        'React',
        'Accessibility (WCAG AA)',
        'Figma',
        'Tailwind CSS',
        'Node.js',
      ],
      projects: [
        {
          id: 'proj-maya-1',
          title: 'UniRoute Campus Transit',
          summary:
            'Interactive shuttle and step-free walkway finder built with campus facilities data to help students plan wheelchair-accessible routes between lecture halls.',
          demoUrl: 'https://uniroute-demo.example.edu',
          imagePath: '/src/assets/images/project_campus_transit_1796804634487.jpg',
        },
        {
          id: 'proj-maya-2',
          title: 'TermFlow Study Planner',
          summary:
            'Minimalist semester deadline planner and weekly study scheduler designed during an HCI studio critique for balancing lab reports and group projects.',
          demoUrl: 'https://termflow-demo.example.edu',
          imagePath: '/src/assets/images/project_study_planner_1796804636412.jpg',
        },
      ],
      contactLinks: [
        { label: 'GitHub', url: 'https://github.com/mayalin-dev' },
        { label: 'LinkedIn', url: 'https://linkedin.com/in/mayalin-hci' },
        { label: 'Email', url: 'mailto:maya@student.edu' },
      ],
    },
  },
  {
    id: 'user-tomas',
    email: 'tomas@design.edu',
    name: 'Tomas Rivera',
    password: 'PortfolioDemo2026!',
    profile: {
      id: 'profile-tomas',
      slug: 'tomas-rivera',
      name: 'Tomas Rivera',
      bio: 'Communication design graduate crafting tactile packaging systems, editorial print layouts, and interactive Web Audio interfaces for independent studios.',
      published: true,
      skills: [
        'Brand Identity',
        'Packaging Design',
        'Editorial Typography',
        'Web Audio API',
        'Design Systems',
      ],
      projects: [
        {
          id: 'proj-tomas-1',
          title: 'Bloom & Infuse Botanical Tea',
          summary:
            'Complete packaging, recycled paper stationery, and tasting card system created for a student-founded botanical tea collective.',
          demoUrl: 'https://bloom-infuse.example.com',
          imagePath: '/src/assets/images/project_brand_identity_1796804635991.jpg',
        },
        {
          id: 'proj-tomas-2',
          title: 'Harmonic Lab Acoustic Analyzer',
          summary:
            'Browser-based dual-oscillator synthesizer and FFT spectrum visualizer built in collaboration with undergraduate acoustics researchers.',
          demoUrl: 'https://harmonic-lab.example.com',
          imagePath: '/src/assets/images/project_audio_analyzer_1796804636020.jpg',
        },
      ],
      contactLinks: [
        { label: 'Dribbble', url: 'https://dribbble.com/tomasrivera' },
        { label: 'Email', url: 'mailto:tomas@design.edu' },
      ],
    },
  },
  {
    id: 'user-leo',
    email: 'leo@cs.edu',
    name: 'Leo Patel',
    password: 'PortfolioDemo2026!',
    profile: {
      id: 'profile-leo',
      slug: 'leo-patel',
      name: 'Leo Patel',
      bio: 'Second-year computer science student building small developer utilities and documenting coursework builds before publishing a first freelance portfolio.',
      published: false,
      skills: ['Python', 'SQLite', 'React', 'REST APIs'],
      projects: [
        {
          id: 'proj-leo-1',
          title: 'LabNote CLI Formatter',
          summary:
            'Lightweight command-line helper that converts lab experiment logs into structured markdown tables for submission.',
          demoUrl: 'https://labnote-cli.example.org',
          imagePath: '/src/assets/images/project_study_planner_1796804636412.jpg',
        },
      ],
      contactLinks: [
        { label: 'GitHub', url: 'https://github.com/leopatel-cs' },
      ],
    },
  },
];

export function seedDatabase(db: DatabaseSync, forceReset = false): void {
  if (!forceReset) {
    const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
    if (existing.cnt > 0) return;
  } else {
    db.exec('DELETE FROM contact_links; DELETE FROM portfolio_projects; DELETE FROM skills; DELETE FROM profiles; DELETE FROM sessions; DELETE FROM users;');
  }

  const insertUser = db.prepare(
    'INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)'
  );
  const insertProfile = db.prepare(
    `INSERT INTO profiles (id, owner_id, slug, name, bio, published, published_slug, published_snapshot, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertSkill = db.prepare(
    'INSERT INTO skills (id, profile_id, name, sort_order) VALUES (?, ?, ?, ?)'
  );
  const insertProject = db.prepare(
    'INSERT INTO portfolio_projects (id, profile_id, title, summary, demo_url, image_path, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertContact = db.prepare(
    'INSERT INTO contact_links (id, profile_id, label, url, sort_order) VALUES (?, ?, ?, ?, ?)'
  );

  for (const spec of DEMO_USERS) {
    insertUser.run(spec.id, spec.email, spec.name, hashPassword(spec.password));

    const snapshot = spec.profile.published
      ? JSON.stringify({
          id: spec.profile.id,
          slug: spec.profile.slug,
          name: spec.profile.name,
          bio: spec.profile.bio,
          skills: spec.profile.skills,
          projects: spec.profile.projects.map((p) => ({
            id: p.id,
            title: p.title,
            summary: p.summary,
            demoUrl: p.demoUrl,
            imagePath: p.imagePath,
          })),
          contactLinks: spec.profile.contactLinks,
          publishedAt: new Date().toISOString(),
        })
      : null;

    insertProfile.run(
      spec.profile.id,
      spec.id,
      spec.profile.slug,
      spec.profile.name,
      spec.profile.bio,
      spec.profile.published ? 1 : 0,
      spec.profile.published ? spec.profile.slug : null,
      snapshot,
      spec.profile.published ? new Date().toISOString() : null
    );

    spec.profile.skills.forEach((skillName, index) => {
      insertSkill.run(crypto.randomUUID(), spec.profile.id, skillName, index);
    });

    spec.profile.projects.forEach((proj, index) => {
      insertProject.run(
        proj.id,
        spec.profile.id,
        proj.title,
        proj.summary,
        proj.demoUrl,
        proj.imagePath,
        index
      );
    });

    spec.profile.contactLinks.forEach((link, index) => {
      insertContact.run(crypto.randomUUID(), spec.profile.id, link.label, link.url, index);
    });
  }
}
