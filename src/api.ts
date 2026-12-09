import type {
  AssistSuggestionResponse,
  AuthUser,
  PublishedPortfolio,
  WorkspaceStateResponse,
} from './types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status})`;
    const fieldErrors =
      data.fieldErrors && typeof data.fieldErrors === 'object'
        ? (data.fieldErrors as Record<string, string>)
        : {};
    throw new ApiError(message, res.status, fieldErrors);
  }

  return data as T;
}

export async function fetchHealth(): Promise<{
  ok: boolean;
  aiMode: 'gemini' | 'mock';
  aiModel: string;
}> {
  return apiFetch('/api/health');
}

export async function fetchCurrentUser(): Promise<{
  user: AuthUser;
  token: string;
  aiMode: 'gemini' | 'mock';
} | null> {
  try {
    const res = await apiFetch<{
      user: AuthUser;
      token: string;
      aiMode: 'gemini' | 'mock';
    }>('/api/auth/me');
    if (res.token) setAuthToken(res.token);
    return res;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      setAuthToken(null);
      return null;
    }
    throw err;
  }
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ user: AuthUser; token: string }> {
  const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res;
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<{ user: AuthUser; token: string }> {
  const res = await apiFetch<{ user: AuthUser; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  setAuthToken(res.token);
  return res;
}

export async function logoutUser(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken(null);
  }
}

export async function fetchPublishedPortfolios(): Promise<PublishedPortfolio[]> {
  const res = await apiFetch<{ portfolios: PublishedPortfolio[] }>('/api/public/portfolios');
  return res.portfolios;
}

export async function fetchPublicPortfolioBySlug(slug: string): Promise<PublishedPortfolio> {
  const res = await apiFetch<{ portfolio: PublishedPortfolio }>(
    `/api/public/portfolios/${encodeURIComponent(slug)}`
  );
  return res.portfolio;
}

export async function fetchWorkspaceState(): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>('/api/workspace/profile');
}

export async function saveWorkspaceProfile(payload: {
  name: string;
  slug: string;
  bio: string;
  skills: string[];
  contactLinks: Array<{ label: string; url: string }>;
}): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>('/api/workspace/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function publishWorkspacePortfolio(): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>('/api/workspace/publish', {
    method: 'POST',
  });
}

export async function unpublishWorkspacePortfolio(): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>('/api/workspace/unpublish', {
    method: 'POST',
  });
}

export async function createProject(payload: {
  title: string;
  summary: string;
  demoUrl: string;
  imagePath: string;
}): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>('/api/workspace/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProject(
  projectId: string,
  payload: {
    title: string;
    summary: string;
    demoUrl: string;
    imagePath: string;
  }
): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>(`/api/workspace/projects/${encodeURIComponent(projectId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteProject(projectId: string): Promise<WorkspaceStateResponse> {
  return apiFetch<WorkspaceStateResponse>(`/api/workspace/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
  });
}

export async function uploadProjectImage(
  filename: string,
  contentBase64: string
): Promise<{ imagePath: string; mime: string; bytes: number }> {
  return apiFetch('/api/workspace/uploads', {
    method: 'POST',
    body: JSON.stringify({ filename, contentBase64 }),
  });
}

export async function requestWritingAssist(payload: {
  task: 'suggest_bio' | 'improve_summary';
  name?: string;
  currentBio?: string;
  skills?: string[];
  projectTitle?: string;
  currentSummary?: string;
  projectTitles?: string[];
}): Promise<AssistSuggestionResponse> {
  return apiFetch<AssistSuggestionResponse>('/api/workspace/assist', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
