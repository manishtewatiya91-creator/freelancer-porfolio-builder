export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const RESERVED_SLUGS = new Set([
  'api',
  'auth',
  'workspace',
  'editor',
  'preview',
  'login',
  'register',
  'signup',
  'uploads',
  'assets',
  'public',
  'admin',
  'u',
]);

const CURATED_IMAGE_REGEX = /^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
const UPLOADED_IMAGE_REGEX = /^\/uploads\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function sanitizeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function validateEmail(raw: unknown): ValidationResult<string> {
  const email = sanitizeText(raw).toLowerCase();
  if (!email) return { ok: false, error: 'Email is required.' };
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  return { ok: true, value: email };
}

export function validatePassword(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string' || raw.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters.' };
  }
  if (raw.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  return { ok: true, value: raw };
}

export function validateSlug(raw: unknown): ValidationResult<string> {
  const slug = sanitizeText(raw).toLowerCase();
  if (!slug) {
    return { ok: false, error: 'Portfolio slug is required.' };
  }
  if (slug.length < 3 || slug.length > 48) {
    return { ok: false, error: 'Portfolio slug must be between 3 and 48 characters.' };
  }
  if (!SLUG_REGEX.test(slug)) {
    return {
      ok: false,
      error: 'Slug may only contain lowercase letters, numbers, and single hyphens between words.',
    };
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { ok: false, error: `The slug "${slug}" is reserved. Please choose another.` };
  }
  return { ok: true, value: slug };
}

export function validateUrl(
  raw: unknown,
  options: { allowEmpty?: boolean; allowMailto?: boolean; fieldLabel?: string } = {}
): ValidationResult<string> {
  const label = options.fieldLabel ?? 'URL';
  const trimmed = sanitizeText(raw);

  if (!trimmed) {
    if (options.allowEmpty) return { ok: true, value: '' };
    return { ok: false, error: `${label} is required.` };
  }

  if (trimmed.length > 500) {
    return { ok: false, error: `${label} must be 500 characters or fewer.` };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return { ok: false, error: `${label} uses an unsupported or unsafe URL scheme.` };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: `${label} must be a valid URL starting with https:// or http://${options.allowMailto ? ' (or mailto:)' : ''}.`,
    };
  }

  if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      // Allow localhost only in explicit local demos, otherwise require a domain dot
      if (parsed.hostname !== 'localhost') {
        return { ok: false, error: `${label} must include a valid domain name.` };
      }
    }
    return { ok: true, value: parsed.toString() };
  }

  if (options.allowMailto && parsed.protocol === 'mailto:') {
    const emailPart = parsed.pathname.trim();
    const emailCheck = validateEmail(emailPart);
    if (!emailCheck.ok) {
      return { ok: false, error: `${label} must contain a valid email address after mailto:.` };
    }
    return { ok: true, value: `mailto:${emailCheck.value}` };
  }

  return {
    ok: false,
    error: `${label} must use https://, http://${options.allowMailto ? ', or mailto:' : '.'}`,
  };
}

export function validateImagePath(raw: unknown): ValidationResult<string> {
  const value = sanitizeText(raw);
  if (!value) {
    return { ok: true, value: '' };
  }
  if (value.includes('..') || value.includes('\\')) {
    return { ok: false, error: 'Image path contains invalid traversal characters.' };
  }
  if (CURATED_IMAGE_REGEX.test(value) || UPLOADED_IMAGE_REGEX.test(value)) {
    return { ok: true, value };
  }
  const urlCheck = validateUrl(value, { allowEmpty: false, fieldLabel: 'Image URL' });
  if (!urlCheck.ok) {
    return {
      ok: false,
      error: 'Image must be an uploaded PNG/JPG/WebP file, a studio sample, or a valid https:// image URL.',
    };
  }
  return { ok: true, value: urlCheck.value };
}

export interface ValidatedProfileInput {
  name: string;
  slug: string;
  bio: string;
  skills: string[];
  contactLinks: Array<{ label: string; url: string }>;
}

export function validateProfileInput(body: unknown): ValidationResult<ValidatedProfileInput> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid profile payload.' };
  }
  const data = body as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const name = sanitizeText(data.name);
  if (!name) {
    fieldErrors.name = 'Full name is required.';
  } else if (name.length < 2 || name.length > 80) {
    fieldErrors.name = 'Name must be between 2 and 80 characters.';
  }

  const slugCheck = validateSlug(data.slug);
  if (!slugCheck.ok) {
    fieldErrors.slug = slugCheck.error ?? 'Invalid portfolio slug.';
  }

  const bio = sanitizeText(data.bio);
  if (!bio) {
    fieldErrors.bio = 'Bio is required.';
  } else if (bio.length < 10 || bio.length > 1200) {
    fieldErrors.bio = 'Bio must be between 10 and 1,200 characters.';
  }

  const rawSkills = Array.isArray(data.skills) ? data.skills : [];
  const skills: string[] = [];
  const seenSkills = new Set<string>();
  for (const item of rawSkills) {
    const cleaned = sanitizeText(item);
    if (!cleaned) continue;
    if (cleaned.length > 40) {
      fieldErrors.skills = 'Each skill must be 40 characters or fewer.';
      break;
    }
    const key = cleaned.toLowerCase();
    if (!seenSkills.has(key)) {
      seenSkills.add(key);
      skills.push(cleaned);
    }
  }
  if (skills.length > 20) {
    fieldErrors.skills = 'You can list up to 20 skills.';
  }

  const rawLinks = Array.isArray(data.contactLinks) ? data.contactLinks : [];
  const contactLinks: Array<{ label: string; url: string }> = [];
  if (rawLinks.length > 8) {
    fieldErrors.contactLinks = 'You can add up to 8 contact links.';
  } else {
    for (let i = 0; i < rawLinks.length; i++) {
      const entry = rawLinks[i] as Record<string, unknown> | null;
      if (!entry || typeof entry !== 'object') continue;
      const label = sanitizeText(entry.label);
      const urlRaw = sanitizeText(entry.url);
      if (!label && !urlRaw) continue;
      if (!label || label.length > 40) {
        fieldErrors.contactLinks = `Contact link #${i + 1} needs a label (1–40 characters).`;
        break;
      }
      const urlCheck = validateUrl(urlRaw, {
        allowEmpty: false,
        allowMailto: true,
        fieldLabel: `Contact link "${label}" URL`,
      });
      if (!urlCheck.ok) {
        fieldErrors.contactLinks = urlCheck.error ?? `Contact link #${i + 1} has an invalid URL.`;
        break;
      }
      contactLinks.push({ label, url: urlCheck.value! });
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    value: {
      name,
      slug: slugCheck.value!,
      bio,
      skills,
      contactLinks,
    },
  };
}

export interface ValidatedProjectInput {
  title: string;
  summary: string;
  demoUrl: string;
  imagePath: string;
}

export function validateProjectInput(body: unknown): ValidationResult<ValidatedProjectInput> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid project payload.' };
  }
  const data = body as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const title = sanitizeText(data.title);
  if (!title) {
    fieldErrors.title = 'Project title is required.';
  } else if (title.length < 2 || title.length > 100) {
    fieldErrors.title = 'Project title must be between 2 and 100 characters.';
  }

  const summary = sanitizeText(data.summary);
  if (!summary) {
    fieldErrors.summary = 'Project summary is required.';
  } else if (summary.length < 10 || summary.length > 1000) {
    fieldErrors.summary = 'Project summary must be between 10 and 1,000 characters.';
  }

  const demoCheck = validateUrl(data.demoUrl ?? data.demo_url, {
    allowEmpty: false,
    allowMailto: false,
    fieldLabel: 'Demo URL',
  });
  if (!demoCheck.ok) {
    fieldErrors.demoUrl = demoCheck.error ?? 'Demo URL is invalid.';
  }

  const imageCheck = validateImagePath(data.imagePath ?? data.image_path ?? '');
  if (!imageCheck.ok) {
    fieldErrors.imagePath = imageCheck.error ?? 'Image path is invalid.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  return {
    ok: true,
    value: {
      title,
      summary,
      demoUrl: demoCheck.value!,
      imagePath: imageCheck.value ?? '',
    },
  };
}

export function detectImageMimeFromBuffer(
  buf: Buffer
): { ext: '.png' | '.jpg' | '.webp'; mime: string } | null {
  if (buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }

  return null;
}
