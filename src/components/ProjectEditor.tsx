import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FolderPlus,
  Pencil,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ApiError,
  createProject,
  deleteProject,
  requestWritingAssist,
  updateProject,
  uploadProjectImage,
} from '../api';
import {
  CURATED_SAMPLE_IMAGES,
  type PortfolioProject,
  type WorkspacePortfolio,
  type WorkspaceStateResponse,
} from '../types';
import { PortfolioImage } from './PortfolioImage';

interface ProjectEditorProps {
  profile: WorkspacePortfolio | null;
  aiMode: 'gemini' | 'mock';
  onUpdated: (state: WorkspaceStateResponse) => void;
  onGoToProfile: () => void;
}

export function ProjectEditor({
  profile,
  aiMode,
  onUpdated,
  onGoToProfile,
}: ProjectEditorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [imagePath, setImagePath] = useState(CURATED_SAMPLE_IMAGES[0].path);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [assisting, setAssisting] = useState(false);
  const [assistNotice, setAssistNotice] = useState<string | null>(null);
  const [assistError, setAssistError] = useState<string | null>(null);

  if (!profile) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-8 sm:p-10 text-center max-w-xl mx-auto">
        <h2 className="font-display text-xl font-semibold text-zinc-950">
          Save your profile first
        </h2>
        <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
          Before adding project evidence, fill in your name, portfolio slug, and short bio in the
          Profile Editor.
        </p>
        <button
          type="button"
          onClick={onGoToProfile}
          className="mt-6 px-5 py-2.5 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          Go to Profile Editor
        </button>
      </div>
    );
  }

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setSummary('');
    setDemoUrl('');
    setImagePath(CURATED_SAMPLE_IMAGES[0].path);
    setFieldErrors({});
    setError(null);
    setAssistNotice(null);
    setAssistError(null);
  }

  function startEditing(project: PortfolioProject) {
    setEditingId(project.id);
    setTitle(project.title);
    setSummary(project.summary);
    setDemoUrl(project.demoUrl);
    setImagePath(project.imagePath);
    setFieldErrors({});
    setError(null);
    setStatusMessage(null);
    setAssistNotice(null);
    setAssistError(null);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 2 * 1024 * 1024) {
      setError('Image file must be 2 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Could not read selected file.'));
        reader.readAsDataURL(file);
      });
      const res = await uploadProjectImage(file.name, base64);
      setImagePath(res.imagePath);
      setStatusMessage('Image uploaded safely to your workspace.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleImproveSummary() {
    setAssistError(null);
    setAssistNotice(null);
    setAssisting(true);
    try {
      const result = await requestWritingAssist({
        task: 'improve_summary',
        projectTitle: title,
        currentSummary: summary,
        skills: profile?.skills ?? [],
      });
      setSummary(result.suggestion);
      setAssistNotice(result.notice);
    } catch (err) {
      setAssistError(
        err instanceof Error ? err.message : 'Unable to generate summary suggestion.'
      );
    } finally {
      setAssisting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const localErrors: Record<string, string> = {};
    if (title.trim().length < 2) {
      localErrors.title = 'Project title is required (at least 2 characters).';
    }
    if (summary.trim().length < 10) {
      localErrors.summary = 'Project summary must be at least 10 characters.';
    }
    try {
      const parsed = new URL(demoUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        localErrors.demoUrl = 'Demo URL must start with https:// or http://.';
      }
    } catch {
      localErrors.demoUrl = 'Enter a valid Demo URL starting with https:// or http://.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setError(Object.values(localErrors)[0]);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        summary: summary.trim(),
        demoUrl: demoUrl.trim(),
        imagePath: imagePath.trim(),
      };
      const updated = editingId
        ? await updateProject(editingId, payload)
        : await createProject(payload);
      onUpdated(updated);
      setStatusMessage(editingId ? 'Project updated in draft.' : 'Project added to draft.');
      resetForm();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to save project right now.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(projectId: string) {
    setError(null);
    setStatusMessage(null);
    setDeletingId(projectId);
    try {
      const updated = await deleteProject(projectId);
      onUpdated(updated);
      if (editingId === projectId) resetForm();
      setStatusMessage('Project removed from draft.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete project.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Project Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-5"
        noValidate
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 pb-4">
          <h2 className="font-display text-xl font-semibold text-zinc-950">
            {editingId ? 'Edit Project' : 'Add Project Evidence'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-950 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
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

        {statusMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="project-title" className="block text-sm font-medium text-zinc-800 mb-1.5">
            Project Title <span className="text-red-600">*</span>
          </label>
          <input
            id="project-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Campus Shuttle Accessibility Map"
            aria-invalid={Boolean(fieldErrors.title)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 focus:border-blue-600"
          />
          {fieldErrors.title && (
            <p className="mt-1.5 text-xs text-red-700">{fieldErrors.title}</p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label htmlFor="project-summary" className="block text-sm font-medium text-zinc-800">
              Project Summary <span className="text-red-600">*</span>
            </label>
            <button
              type="button"
              disabled={assisting}
              onClick={handleImproveSummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-900 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>
                {assisting
                  ? 'Refining...'
                  : `Polish Summary (${aiMode === 'gemini' ? 'Gemini' : 'Mock'})`}
              </span>
            </button>
          </div>
          <textarea
            id="project-summary"
            rows={4}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Explain what you built, your role, and what problem it solves."
            aria-invalid={Boolean(fieldErrors.summary)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 focus:border-blue-600 leading-relaxed"
          />
          {fieldErrors.summary && (
            <p className="mt-1.5 text-xs text-red-700">{fieldErrors.summary}</p>
          )}
          {assistNotice && (
            <p className="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
              {assistNotice}
            </p>
          )}
          {assistError && (
            <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {assistError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="project-demo-url" className="block text-sm font-medium text-zinc-800 mb-1.5">
            Live Demo or Repository URL <span className="text-red-600">*</span>
          </label>
          <input
            id="project-demo-url"
            type="url"
            required
            value={demoUrl}
            onChange={(e) => setDemoUrl(e.target.value)}
            placeholder="https://my-project-demo.example.com"
            aria-invalid={Boolean(fieldErrors.demoUrl)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 focus:border-blue-600"
          />
          {fieldErrors.demoUrl && (
            <p className="mt-1.5 text-xs text-red-700">{fieldErrors.demoUrl}</p>
          )}
        </div>

        {/* Image Upload / Sample / URL */}
        <div className="space-y-3 pt-2 border-t border-zinc-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="project-image-path" className="block text-sm font-medium text-zinc-800">
              Project Cover Image
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-900 cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uploading ? 'Uploading...' : 'Upload PNG/JPG/WebP'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileUpload}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          </div>

          <input
            id="project-image-path"
            type="text"
            value={imagePath}
            onChange={(e) => setImagePath(e.target.value)}
            placeholder="https://... or choose a sample below"
            aria-invalid={Boolean(fieldErrors.imagePath)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-mono text-zinc-800 focus:border-blue-600"
          />
          {fieldErrors.imagePath && (
            <p className="text-xs text-red-700">{fieldErrors.imagePath}</p>
          )}

          <div>
            <p className="text-xs text-zinc-500 mb-2">Or pick a studio sample image:</p>
            <div className="grid grid-cols-2 gap-2">
              {CURATED_SAMPLE_IMAGES.map((sample) => (
                <button
                  key={sample.path}
                  type="button"
                  onClick={() => setImagePath(sample.path)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    imagePath === sample.path
                      ? 'border-blue-600 bg-blue-50 text-blue-950 font-medium'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div className="aspect-[4/3] w-full max-w-xs rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100">
            <PortfolioImage
              src={imagePath}
              alt="Selected project cover preview"
              title={title || 'Cover preview'}
              className="w-full h-full"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" aria-hidden="true" />
          <span>
            {saving ? 'Saving...' : editingId ? 'Update Project' : 'Add Project to Portfolio'}
          </span>
        </button>
      </form>

      {/* Project List */}
      <section aria-labelledby="saved-projects-heading" className="lg:col-span-6 space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="saved-projects-heading"
            className="font-display text-xl font-semibold text-zinc-950"
          >
            Your Projects
          </h2>
          <span className="font-mono text-xs text-zinc-500 tabular-nums">
            {profile.projects.length} {profile.projects.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {profile.projects.length === 0 ? (
          <div className="bg-white border border-dashed border-zinc-300 rounded-xl p-10 text-center">
            <p className="font-display text-base font-medium text-zinc-900">
              No projects added yet
            </p>
            <p className="mt-1.5 text-sm text-zinc-600 max-w-sm mx-auto">
              Add at least one project with a summary, demo URL, and screenshot so visitors see
              real evidence of your skills.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {profile.projects.map((project) => (
              <article
                key={project.id}
                className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0 border-b sm:border-b-0 sm:border-r border-zinc-200 bg-zinc-100">
                  <PortfolioImage
                    src={project.imagePath}
                    alt={`${project.title} thumbnail`}
                    title={project.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-zinc-950 truncate">
                      {project.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-600 line-clamp-3 leading-relaxed">
                      {project.summary}
                    </p>
                    <a
                      href={project.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 break-all"
                    >
                      <span>{project.demoUrl}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => startEditing(project)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-800 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === project.id}
                      onClick={() => handleDelete(project.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-800 disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{deletingId === project.id ? 'Removing...' : 'Delete'}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
