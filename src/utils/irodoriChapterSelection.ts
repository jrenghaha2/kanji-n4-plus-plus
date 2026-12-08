import { IRODORI_CHAPTER_NUMBERS } from '../data/irodoriShared';
import type {
  IrodoriChapterNumber,
  IrodoriChapterSelection,
  IrodoriKanjiScope,
  KanjiEntry,
} from '../types/kanji';
import { matchesIrodoriKanjiScope } from './irodoriKanjiFilter';
import { formatChapterSelectionLabel } from './quizEngine';

export const IRODORI_FIRST_HALF_CHAPTERS: readonly IrodoriChapterNumber[] =
  IRODORI_CHAPTER_NUMBERS.filter(ch => ch <= 9);

export const IRODORI_SECOND_HALF_CHAPTERS: readonly IrodoriChapterNumber[] =
  IRODORI_CHAPTER_NUMBERS.filter(ch => ch >= 10);

const TOTAL_CHAPTERS = IRODORI_CHAPTER_NUMBERS.length;

/**
 * Normalizes a multi-chapter selection into a sorted unique list.
 * Empty array `[]` represents "Semua Bab (1–18)".
 * Selecting all 18 chapters also normalizes to `[]` so there is a single canonical
 * representation for "all chapters".
 */
export function normalizeIrodoriChapterSelection(
  chapters: readonly IrodoriChapterNumber[]
): IrodoriChapterNumber[] {
  const unique = new Set<IrodoriChapterNumber>();
  for (const ch of chapters) {
    if (Number.isInteger(ch) && ch >= 1 && ch <= TOTAL_CHAPTERS) {
      unique.add(ch);
    }
  }
  if (unique.size === 0 || unique.size >= TOTAL_CHAPTERS) {
    return [];
  }
  return Array.from(unique).sort((a, b) => a - b);
}

/**
 * Toggles a chapter in the multi-select chapter state:
 * - From `[]` ("Semua Bab"): selects only `[chapter]`.
 * - From a non-empty selection: adds or removes `chapter`, normalizing back to `[]`
 *   when empty or when all 18 chapters are selected.
 */
export function toggleIrodoriChapterSelection(
  current: readonly IrodoriChapterNumber[],
  chapter: IrodoriChapterNumber
): IrodoriChapterNumber[] {
  if (current.length === 0) {
    return [chapter];
  }
  const next = new Set<IrodoriChapterNumber>(current);
  if (next.has(chapter)) {
    next.delete(chapter);
  } else {
    next.add(chapter);
  }
  return normalizeIrodoriChapterSelection(Array.from(next));
}

export function isAllIrodoriChapters(
  selected: readonly IrodoriChapterNumber[]
): boolean {
  return selected.length === 0 || selected.length >= TOTAL_CHAPTERS;
}

export function isSameIrodoriChapterSelection(
  a: readonly IrodoriChapterNumber[],
  b: readonly IrodoriChapterNumber[]
): boolean {
  const normA = normalizeIrodoriChapterSelection(a);
  const normB = normalizeIrodoriChapterSelection(b);
  if (normA.length !== normB.length) return false;
  for (let i = 0; i < normA.length; i++) {
    if (normA[i] !== normB[i]) return false;
  }
  return true;
}

export function matchesIrodoriChapters(
  chapter: IrodoriChapterNumber | undefined,
  selected: readonly IrodoriChapterNumber[]
): boolean {
  if (isAllIrodoriChapters(selected)) return true;
  return chapter !== undefined && selected.includes(chapter);
}

/**
 * Converts our canonical `selectedChapters` (`[]` = all) into the `IrodoriChapterSelection`
 * format accepted by `getPoolIndices`, `buildQuizBank`, `KanjiListPanel`, and `QuizPanel`.
 */
export function toIrodoriChapterSelectionFilter(
  selected: readonly IrodoriChapterNumber[]
): IrodoriChapterSelection {
  const norm = normalizeIrodoriChapterSelection(selected);
  return norm.length === 0 ? 'all' : norm;
}

export function formatIrodoriChapterScopeLabel(
  selected: readonly IrodoriChapterNumber[]
): string {
  const norm = normalizeIrodoriChapterSelection(selected);
  if (norm.length === 0) return `Semua Bab (1–${TOTAL_CHAPTERS})`;
  return formatChapterSelectionLabel(norm, TOTAL_CHAPTERS);
}

export function countKotobaPerChapter(
  data: readonly KanjiEntry[],
  kanjiScope: IrodoriKanjiScope = 'all'
): Record<IrodoriChapterNumber, number> {
  const counts = {} as Record<IrodoriChapterNumber, number>;
  for (const ch of IRODORI_CHAPTER_NUMBERS) {
    counts[ch] = 0;
  }
  for (const item of data) {
    if (!matchesIrodoriKanjiScope(item, kanjiScope)) continue;
    if (item.chapter !== undefined) {
      counts[item.chapter] = (counts[item.chapter] ?? 0) + 1;
    }
  }
  return counts;
}
