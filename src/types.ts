export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  summary: string;
  demoUrl: string;
  imagePath: string;
}

export interface ContactLink {
  label: string;
  url: string;
}

export interface PublishedPortfolio {
  id: string;
  slug: string;
  name: string;
  bio: string;
  skills: string[];
  projects: PortfolioProject[];
  contactLinks: ContactLink[];
  publishedAt: string | null;
}

export interface WorkspacePortfolio extends PublishedPortfolio {
  ownerId: string;
  published: boolean;
  publishedSlug: string | null;
  updatedAt: string;
}

export interface WorkspaceStateResponse {
  profile: WorkspacePortfolio | null;
  publishedSnapshot: PublishedPortfolio | null;
  hasUnpublishedChanges: boolean;
  changedFields: string[];
  aiMode: 'gemini' | 'mock';
}

export interface AssistSuggestionResponse {
  suggestion: string;
  mode: 'gemini' | 'mock';
  model: string;
  notice: string;
}

export const CURATED_SAMPLE_IMAGES: Array<{ label: string; path: string }> = [
  {
    label: 'Campus Transit Map UI',
    path: '/src/assets/images/project_campus_transit_1796804634487.jpg',
  },
  {
    label: 'Botanical Packaging Identity',
    path: '/src/assets/images/project_brand_identity_1796804635991.jpg',
  },
  {
    label: 'Web Audio Synthesizer',
    path: '/src/assets/images/project_audio_analyzer_1796804636020.jpg',
  },
  {
    label: 'Course & Study Planner',
    path: '/src/assets/images/project_study_planner_1796804636412.jpg',
  },
];

export const HERO_STUDIO_IMAGE = '/src/assets/images/hero_studio_desk_1796804635371.jpg';
