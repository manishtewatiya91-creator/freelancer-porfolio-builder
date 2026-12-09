import { GoogleGenAI } from '@google/genai';
import { sanitizeText } from './validation.ts';

export type AssistTask = 'suggest_bio' | 'improve_summary';

export interface AssistRequest {
  task: AssistTask;
  name?: string;
  currentBio?: string;
  skills?: string[];
  projectTitle?: string;
  currentSummary?: string;
  projectTitles?: string[];
}

export interface AssistResponse {
  suggestion: string;
  mode: 'gemini' | 'mock';
  model: string;
  notice: string;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function buildMockBio(input: AssistRequest): string {
  const name = sanitizeText(input.name) || 'This freelancer';
  const skills = (input.skills ?? []).map(sanitizeText).filter(Boolean);
  const projectTitles = (input.projectTitles ?? []).map(sanitizeText).filter(Boolean);
  const currentBio = sanitizeText(input.currentBio);

  const skillPhrase =
    skills.length > 0
      ? `focusing on ${skills.slice(0, 4).join(', ')}`
      : 'turning coursework and self-directed builds into clear digital work';

  const projectPhrase =
    projectTitles.length > 0
      ? ` Recent portfolio pieces include ${projectTitles.slice(0, 2).join(' and ')}.`
      : '';

  if (currentBio.length >= 15) {
    return `${name} is an early-career builder ${skillPhrase}. ${currentBio.replace(/\.+$/, '')}.${projectPhrase}`;
  }

  return `${name} is an emerging freelancer ${skillPhrase}.${projectPhrase} Open to collaborative client projects and internships.`;
}

function buildMockSummary(input: AssistRequest): string {
  const title = sanitizeText(input.projectTitle) || 'This project';
  const currentSummary = sanitizeText(input.currentSummary);
  const skills = (input.skills ?? []).map(sanitizeText).filter(Boolean);
  const skillTail =
    skills.length > 0 ? ` Built using ${skills.slice(0, 3).join(', ')}.` : '';

  if (currentSummary.length >= 12) {
    const clean = currentSummary.replace(/\.+$/, '');
    return `${title} — ${clean}.${skillTail}`;
  }

  return `${title} is a portfolio case study demonstrating practical execution from concept to working demo.${skillTail}`;
}

export async function generatePortfolioSuggestion(input: AssistRequest): Promise<AssistResponse> {
  const name = sanitizeText(input.name);
  const currentBio = sanitizeText(input.currentBio);
  const projectTitle = sanitizeText(input.projectTitle);
  const currentSummary = sanitizeText(input.currentSummary);
  const skills = (input.skills ?? []).map(sanitizeText).filter(Boolean).slice(0, 12);
  const projectTitles = (input.projectTitles ?? []).map(sanitizeText).filter(Boolean).slice(0, 8);

  if (!isGeminiConfigured()) {
    const suggestion =
      input.task === 'suggest_bio'
        ? buildMockBio({ ...input, name, currentBio, skills, projectTitles })
        : buildMockSummary({ ...input, projectTitle, currentSummary, skills });

    return {
      suggestion,
      mode: 'mock',
      model: 'mock-grounded-template',
      notice:
        'Mock Assistant active (GEMINI_API_KEY is not configured). Text is assembled strictly from your entered fields without inventing experience.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction =
    'You are a careful writing editor helping a student freelancer or early-career creative refine their portfolio copy. ' +
    'CRITICAL RULE: Use ONLY the facts, skills, project titles, and draft notes supplied by the user. ' +
    'NEVER invent new skills, tools, job titles, companies, degrees, awards, client names, or numeric results/metrics. ' +
    'Return plain text only (2 to 3 crisp sentences, max 420 characters), with no markdown formatting, no quotation marks, and no bullet points.';

  const prompt =
    input.task === 'suggest_bio'
      ? [
          'Task: Write or refine a clear, natural 2-3 sentence freelancer bio grounded strictly in these inputs:',
          `Name: ${name || '(not provided)'}`,
          `Skills: ${skills.length > 0 ? skills.join(', ') : '(none provided yet)'}`,
          `Project titles: ${projectTitles.length > 0 ? projectTitles.join(', ') : '(none provided yet)'}`,
          `Current bio draft: ${currentBio || '(empty)'}`,
        ].join('\n')
      : [
          'Task: Polish this project summary into 2-3 clear, concrete sentences grounded strictly in these inputs:',
          `Project title: ${projectTitle || '(untitled)'}`,
          `Draft summary / notes: ${currentSummary || '(empty)'}`,
          `Freelancer skills for context (only reference if relevant to the notes): ${skills.length > 0 ? skills.join(', ') : '(none)'}`,
        ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
    },
  });

  const text = sanitizeText(response.text);
  if (!text) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  return {
    suggestion: text,
    mode: 'gemini',
    model: 'gemini-4-hydrogen',
    notice: 'Generated via Gemini API (gemini-4-hydrogen) strictly from your supplied fields.',
  };
}
