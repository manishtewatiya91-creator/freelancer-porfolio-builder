import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError, requestWritingAssist, saveWorkspaceProfile } from '../api';
import type { ContactLink, WorkspacePortfolio, WorkspaceStateResponse } from '../types';

interface ProfileEditorProps {
  profile: WorkspacePortfolio | null;
  defaultName: string;
  aiMode: 'gemini' | 'mock';
  onSaved: (state: WorkspaceStateResponse) => void;
}

function slugifyName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function ProfileEditor({
  profile,
  defaultName,
  aiMode,
  onSaved,
}: ProfileEditorProps) {
  const [name, setName] = useState(profile?.name ?? defaultName);
  const [slug, setSlug] = useState(profile?.slug ?? slugifyName(defaultName));
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [skills, setSkills] = useState<string[]>(profile?.skills ?? []);
  const [newSkill, setNewSkill] = useState('');
  const [contactLinks, setContactLinks] = useState<ContactLink[]>(
    profile?.contactLinks ?? []
  );

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [assisting, setAssisting] = useState(false);
  const [assistNotice, setAssistNotice] = useState<string | null>(null);
  const [assistError, setAssistError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setSlug(profile.slug);
      setBio(profile.bio);
      setSkills(profile.skills);
      setContactLinks(profile.contactLinks);
    }
  }, [profile]);

  function handleAddSkill() {
    const cleaned = newSkill.trim();
    if (!cleaned) return;
    if (cleaned.length > 40) {
      setFieldErrors((prev) => ({
        ...prev,
        skills: 'Skill name must be 40 characters or fewer.',
      }));
      return;
    }
    if (skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setNewSkill('');
      return;
    }
    if (skills.length >= 20) {
      setFieldErrors((prev) => ({
        ...prev,
        skills: 'You can add up to 20 skills.',
      }));
      return;
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.skills;
      return next;
    });
    setSkills((prev) => [...prev, cleaned]);
    setNewSkill('');
  }

  function handleRemoveSkill(skillToRemove: string) {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  }

  function handleAddContactLink() {
    if (contactLinks.length >= 8) return;
    setContactLinks((prev) => [...prev, { label: '', url: '' }]);
  }

  function handleContactChange(idx: number, field: 'label' | 'url', value: string) {
    setContactLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function handleRemoveContact(idx: number) {
    setContactLinks((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSuggestBio() {
    setAssistError(null);
    setAssistNotice(null);
    setAssisting(true);
    try {
      const result = await requestWritingAssist({
        task: 'suggest_bio',
        name,
        currentBio: bio,
        skills,
        projectTitles: profile?.projects.map((p) => p.title) ?? [],
      });
      setBio(result.suggestion);
      setAssistNotice(result.notice);
    } catch (err) {
      setAssistError(
        err instanceof Error ? err.message : 'Unable to generate bio suggestion.'
      );
    } finally {
      setAssisting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedBanner(null);

    const localErrors: Record<string, string> = {};
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();
    const trimmedBio = bio.trim();

    if (trimmedName.length < 2) {
      localErrors.name = 'Full name is required (at least 2 characters).';
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedSlug) || trimmedSlug.length < 3) {
      localErrors.slug =
        'Slug must be 3–48 characters using lowercase letters, numbers, and hyphens.';
    }
    if (trimmedBio.length < 10) {
      localErrors.bio = 'Bio must be at least 10 characters.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setError(Object.values(localErrors)[0]);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const updated = await saveWorkspaceProfile({
        name: trimmedName,
        slug: trimmedSlug,
        bio: trimmedBio,
        skills,
        contactLinks: contactLinks.filter((l) => l.label.trim() || l.url.trim()),
      });
      onSaved(updated);
      setSavedBanner('Draft profile saved. Review your changes in Preview before publishing.');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to save profile right now.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-950">
              Profile Identity &amp; Slug
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Set your display name, unique public URL slug, and concise bio.
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500">
            /u/{slug.trim().toLowerCase() || 'your-slug'}
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {savedBanner && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{savedBanner}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-zinc-800 mb-1.5"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Maya Lin"
              aria-invalid={Boolean(fieldErrors.name)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600"
            />
            {fieldErrors.name && (
              <p className="mt-1.5 text-xs text-red-700">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="profile-slug"
                className="block text-sm font-medium text-zinc-800"
              >
                Portfolio URL Slug <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => setSlug(slugifyName(name))}
                className="text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                Generate from name
              </button>
            </div>
            <div className="flex items-center rounded-lg border border-zinc-300 bg-white focus-within:border-blue-600 overflow-hidden">
              <span className="px-3 py-2.5 bg-zinc-50 border-r border-zinc-200 font-mono text-xs text-zinc-500 shrink-0">
                /u/
              </span>
              <input
                id="profile-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="maya-lin"
                aria-invalid={Boolean(fieldErrors.slug)}
                className="w-full px-3 py-2.5 font-mono text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">
              Lowercase letters, numbers, and hyphens only (3–48 characters). Must be unique.
            </p>
            {fieldErrors.slug && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                {fieldErrors.slug}
              </p>
            )}
          </div>
        </div>

        {/* Bio + Grounded AI Writing Assistant */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-1.5">
            <label htmlFor="profile-bio" className="block text-sm font-medium text-zinc-800">
              Short Bio <span className="text-red-600">*</span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-zinc-500">
                Assistant mode:{' '}
                <strong className="font-medium text-zinc-700">
                  {aiMode === 'gemini'
                    ? 'Gemini API (gemini-4-hydrogen)'
                    : 'Labelled Mock (No API Key)'}
                </strong>
              </span>
              <button
                type="button"
                disabled={assisting}
                onClick={handleSuggestBio}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-900 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                <span>{assisting ? 'Drafting...' : 'Suggest Bio from My Info'}</span>
              </button>
            </div>
          </div>

          <textarea
            id="profile-bio"
            rows={4}
            required
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe what you study or build, your core craft, and the kinds of freelance work you take on."
            aria-invalid={Boolean(fieldErrors.bio)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 leading-relaxed"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>Only uses the skills and projects you enter—never invents claims.</span>
            <span className="font-mono tabular-nums">{bio.length} / 1200</span>
          </div>
          {fieldErrors.bio && (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.bio}</p>
          )}
          {assistNotice && (
            <p className="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs text-blue-900">
              {assistNotice}
            </p>
          )}
          {assistError && (
            <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800">
              {assistError}
            </p>
          )}
        </div>
      </div>

      {/* Skills Section */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-950">Skills</h2>
            <p className="mt-1 text-sm text-zinc-600">
              List verified tools, languages, or design disciplines you actually practice.
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500 tabular-nums">
            {skills.length} / 20
          </span>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <label htmlFor="new-skill-input" className="sr-only">
            Add a skill
          </label>
          <input
            id="new-skill-input"
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSkill();
              }
            }}
            placeholder="e.g., TypeScript, Figma, Accessibility"
            className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600"
          />
          <button
            type="button"
            onClick={handleAddSkill}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-sm font-medium text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Skill</span>
          </button>
        </div>

        {fieldErrors.skills && (
          <p className="text-xs text-red-700">{fieldErrors.skills}</p>
        )}

        {skills.length === 0 ? (
          <p className="text-sm text-zinc-500 py-2">
            No skills added yet. Add your first skill above.
          </p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {skills.map((skill, idx) => (
              <li
                key={`${skill}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900"
              >
                <span className="truncate font-medium">{skill}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(skill)}
                  aria-label={`Remove skill ${skill}`}
                  className="p-1.5 rounded-md text-zinc-500 hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Contact Links Section */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-950">
              Contact Links
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Add GitHub, LinkedIn, personal site, or mailto links for potential clients.
            </p>
          </div>
          <button
            type="button"
            disabled={contactLinks.length >= 8}
            onClick={handleAddContactLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-sm font-medium text-zinc-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Link</span>
          </button>
        </div>

        {fieldErrors.contactLinks && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {fieldErrors.contactLinks}
          </p>
        )}

        {contactLinks.length === 0 ? (
          <p className="text-sm text-zinc-500 py-2">
            No contact links added yet. Click &ldquo;Add Link&rdquo; to share how clients can reach
            you.
          </p>
        ) : (
          <div className="space-y-4">
            {contactLinks.map((link, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pb-4 border-b border-zinc-100 last:border-b-0 last:pb-0"
              >
                <div className="sm:col-span-4">
                  <label
                    htmlFor={`contact-label-${idx}`}
                    className="block text-xs font-medium text-zinc-700 mb-1"
                  >
                    Label
                  </label>
                  <input
                    id={`contact-label-${idx}`}
                    type="text"
                    value={link.label}
                    onChange={(e) => handleContactChange(idx, 'label', e.target.value)}
                    placeholder="e.g., GitHub"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-950 focus:border-blue-600"
                  />
                </div>
                <div className="sm:col-span-7">
                  <label
                    htmlFor={`contact-url-${idx}`}
                    className="block text-xs font-medium text-zinc-700 mb-1"
                  >
                    URL (https:// or mailto:)
                  </label>
                  <input
                    id="contact-url-${idx}"
                    type="url"
                    value={link.url}
                    onChange={(e) => handleContactChange(idx, 'url', e.target.value)}
                    placeholder="https://github.com/username"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-950 focus:border-blue-600"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveContact(idx)}
                    aria-label={`Remove contact link ${idx + 1}`}
                    className="p-2.5 rounded-lg border border-zinc-200 text-zinc-600 hover:text-red-700 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-4">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving Draft...' : 'Save Profile Draft'}</span>
        </button>
      </div>
    </form>
  );
}
