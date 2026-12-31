import { bandaFromScore } from '../contracts/slopornot';

export const CRIBA_DAILY_LIMIT = 120;
export const CRIBA_EXCERPT_MAX = 240;
export const CRIBA_SLOP_SCORE = 2;
export const CRIBA_NOT_SCORE = 8;

export type CribaSource = 'agora' | 'enlace' | 'slopornot';

export interface CribaVoteRow {
  id?: string;
  user_id: string;
  source: CribaSource;
  item_key: string;
  target_id: string | null;
  url: string | null;
  author_label: string | null;
  excerpt: string | null;
  tema: string;
  score: number;
  banda: number;
  comentario: string | null;
  project_id: string | null;
  created_at?: string;
}

export const excerptOf = (value: string): string => value.replace(/\s+/g, ' ').trim().slice(0, CRIBA_EXCERPT_MAX);

export const temaOf = (tags: string[] | null | undefined, fallback: string): string => {
  const first = (tags || []).map((tag) => String(tag).trim()).find(Boolean);
  return (first || fallback).slice(0, 48);
};

export const votesOwnedBy = <T extends { user_id: string }>(rows: T[], userId: string): T[] =>
  rows.filter((row) => row.user_id === userId);

export const canReadVote = (row: { user_id: string }, viewerId: string | null): boolean =>
  Boolean(viewerId && row.user_id === viewerId);

export const scoreFromGesture = (gesture: 'slop' | 'not' | number): number | null => {
  if (gesture === 'slop') return CRIBA_SLOP_SCORE;
  if (gesture === 'not') return CRIBA_NOT_SCORE;
  return bandaFromScore(gesture) ? gesture : null;
};

export const votesTodayCount = (rows: Array<{ created_at?: string }>, now = new Date()): number => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return rows.filter((row) => row.created_at && new Date(row.created_at) >= start).length;
};

export const remainingToday = (used: number): number => Math.max(0, CRIBA_DAILY_LIMIT - used);
