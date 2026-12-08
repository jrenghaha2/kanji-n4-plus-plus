import { IRODORI_BOOKS, IRODORI_BOOK_ORDER } from '../data/irodoriBooks';
import { IRODORI_CHAPTER_NUMBERS } from '../data/irodoriShared';
import type {
  IrodoriBookId,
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
 * Multi-book, multi-chapter selection map for JF Irodori.
 * Each book holds an explicit sorted array of selected chapters (`[]` = 0 chapters from that book,
 * `[1..18]` = all chapters of that book).
 */
export type IrodoriBookChaptersMap = Record<IrodoriBookId, IrodoriChapterNumber[]>;

export interface IrodoriBookSelectionSummary {
  bookId: IrodoriBookId;
  shortLabel: string;
  label: string;
  chapters: IrodoriChapterNumber[];
  rangeLabel: string;
  count: number;
}

/**
 * Resolves which Irodori book owns an entry ID based on its unique non-overlapping prefix:
 * - `ir2_*` -> `dasar2`
 * - `irp*`  -> `pemula`
 * - `ir*`   -> `dasar1`
 */
export function getIrodoriBookIdFromEntryId(id: string): IrodoriBookId | null {
  if (id.startsWith('ir2_')) return 'dasar2';
  if (id.startsWith('irp')) return 'pemula';
  if (id.startsWith('ir')) return 'dasar1';
  return null;
}

function sanitizeChapterList(chapters: readonly IrodoriChapterNumber[]): IrodoriChapterNumber[] {
  const unique = new Set<IrodoriChapterNumber>();
  for (const ch of chapters) {
    if (Number.isInteger(ch) && ch >= 1 && ch <= TOTAL_CHAPTERS) {
      unique.add(ch);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function createEmptyBookChaptersMap(): IrodoriBookChaptersMap {
  return { pemula: [], dasar1: [], dasar2: [] };
}

export function createSingleBookChaptersMap(
  bookId: IrodoriBookId,
  chapters: readonly IrodoriChapterNumber[] = IRODORI_CHAPTER_NUMBERS
): IrodoriBookChaptersMap {
  const map = createEmptyBookChaptersMap();
  map[bookId] = sanitizeChapterList(chapters);
  return map;
}

export function normalizeBookChaptersMap(
  map: IrodoriBookChaptersMap
): IrodoriBookChaptersMap {
  return {
    pemula: sanitizeChapterList(map.pemula),
    dasar1: sanitizeChapterList(map.dasar1),
    dasar2: sanitizeChapterList(map.dasar2),
  };
}

export function isSameBookChaptersMap(
  a: IrodoriBookChaptersMap,
  b: IrodoriBookChaptersMap
): boolean {
  for (const bookId of IRODORI_BOOK_ORDER) {
    const arrA = a[bookId];
    const arrB = b[bookId];
    if (arrA.length !== arrB.length) return false;
    for (let i = 0; i < arrA.length; i++) {
      if (arrA[i] !== arrB[i]) return false;
    }
  }
  return true;
}

/**
 * Toggles a single chapter inside a specific book while preserving every other book's selection.
 */
export function toggleChapterInBookMap(
  current: IrodoriBookChaptersMap,
  bookId: IrodoriBookId,
  chapter: IrodoriChapterNumber
): IrodoriBookChaptersMap {
  const existing = current[bookId];
  const nextBookChapters = existing.includes(chapter)
    ? existing.filter(ch => ch !== chapter)
    : sanitizeChapterList([...existing, chapter]);
  return {
    ...current,
    [bookId]: nextBookChapters,
  };
}

/**
 * Replaces the selected chapters for a single book while preserving every other book's selection.
 */
export function setBookChaptersInMap(
  current: IrodoriBookChaptersMap,
  bookId: IrodoriBookId,
  chapters: readonly IrodoriChapterNumber[]
): IrodoriBookChaptersMap {
  return {
    ...current,
    [bookId]: sanitizeChapterList(chapters),
  };
}

export function clearBookInMap(
  current: IrodoriBookChaptersMap,
  bookId: IrodoriBookId
): IrodoriBookChaptersMap {
  return {
    ...current,
    [bookId]: [],
  };
}

export function getActiveIrodoriBookIds(map: IrodoriBookChaptersMap): IrodoriBookId[] {
  return IRODORI_BOOK_ORDER.filter(bookId => map[bookId].length > 0);
}

export function isCrossBookSelection(map: IrodoriBookChaptersMap): boolean {
  return getActiveIrodoriBookIds(map).length > 1;
}

export function isSingleBookFullSelection(
  map: IrodoriBookChaptersMap,
  bookId: IrodoriBookId
): boolean {
  const active = getActiveIrodoriBookIds(map);
  return active.length === 1 && active[0] === bookId && map[bookId].length >= TOTAL_CHAPTERS;
}

export function getTotalSelectedChaptersCount(map: IrodoriBookChaptersMap): number {
  return IRODORI_BOOK_ORDER.reduce((sum, bookId) => sum + map[bookId].length, 0);
}

export function getBookSelectionSummaries(
  map: IrodoriBookChaptersMap
): IrodoriBookSelectionSummary[] {
  const summaries: IrodoriBookSelectionSummary[] = [];
  for (const bookId of IRODORI_BOOK_ORDER) {
    const chapters = sanitizeChapterList(map[bookId]);
    if (chapters.length === 0) continue;
    const book = IRODORI_BOOKS[bookId];
    summaries.push({
      bookId,
      shortLabel: book.shortLabel,
      label: book.label,
      chapters,
      rangeLabel: formatChapterSelectionLabel(chapters, TOTAL_CHAPTERS),
      count: chapters.length,
    });
  }
  return summaries;
}

/**
 * Formats a multi-book, multi-chapter selection into a concise Indonesian label:
 * - 0 chapters -> `Belum ada bab dipilih`
 * - 1 book (`dasar1`, all 18) -> `Semua Bab (1–18)` (or `Dasar 1: Semua Bab (1–18)` when `includeSingleBookName` is true)
 * - 2+ books -> `Dasar 1: Bab 7–18 + Dasar 2: Bab 1–2`
 */
export function formatCrossBookSelectionLabel(
  map: IrodoriBookChaptersMap,
  includeSingleBookName = false
): string {
  const summaries = getBookSelectionSummaries(map);
  if (summaries.length === 0) return 'Belum ada bab dipilih';
  if (summaries.length === 1) {
    const only = summaries[0];
    return includeSingleBookName ? `${only.shortLabel}: ${only.rangeLabel}` : only.rangeLabel;
  }
  return summaries.map(s => `${s.shortLabel}: ${s.rangeLabel}`).join(' + ');
}

/**
 * Collects all Irodori entries matching the cross-book chapter selection and optional Kanji scope,
 * ordered consistently by book (`pemula` -> `dasar1` -> `dasar2`) and chapter (`1..18`).
 */
export function buildCombinedIrodoriEntries(
  map: IrodoriBookChaptersMap,
  kanjiScope: IrodoriKanjiScope = 'all'
): KanjiEntry[] {
  const combined: KanjiEntry[] = [];
  for (const bookId of IRODORI_BOOK_ORDER) {
    const chapters = map[bookId];
    if (chapters.length === 0) continue;
    const chapterSet = new Set<IrodoriChapterNumber>(chapters);
    const bookData = IRODORI_BOOKS[bookId].data;
    for (const item of bookData) {
      if (item.chapter === undefined || !chapterSet.has(item.chapter)) continue;
      if (!matchesIrodoriKanjiScope(item, kanjiScope)) continue;
      combined.push(item);
    }
  }
  return combined;
}

/**
 * Unions mastered and hard sets across all 3 Irodori books (zero collisions due to disjoint ID prefixes).
 */
export function unionIrodoriProgress(
  irodoriProgress: Record<IrodoriBookId, { mastered: Set<string>; hard: Set<string> }>
): { mastered: Set<string>; hard: Set<string> } {
  const mastered = new Set<string>();
  const hard = new Set<string>();
  for (const bookId of IRODORI_BOOK_ORDER) {
    const bookState = irodoriProgress[bookId];
    bookState.mastered.forEach(id => mastered.add(id));
    bookState.hard.forEach(id => {
      if (!mastered.has(id)) hard.add(id);
    });
  }
  return { mastered, hard };
}

/**
 * Partitions combined cross-book mastered/hard sets back into per-book sets by ID prefix.
 */
export function partitionIrodoriProgressByBook(
  mastered: ReadonlySet<string>,
  hard: ReadonlySet<string>
): Record<IrodoriBookId, { mastered: Set<string>; hard: Set<string> }> {
  const partitioned: Record<IrodoriBookId, { mastered: Set<string>; hard: Set<string> }> = {
    pemula: { mastered: new Set<string>(), hard: new Set<string>() },
    dasar1: { mastered: new Set<string>(), hard: new Set<string>() },
    dasar2: { mastered: new Set<string>(), hard: new Set<string>() },
  };
  mastered.forEach(id => {
    const bookId = getIrodoriBookIdFromEntryId(id);
    if (bookId) partitioned[bookId].mastered.add(id);
  });
  hard.forEach(id => {
    const bookId = getIrodoriBookIdFromEntryId(id);
    if (bookId && !partitioned[bookId].mastered.has(id)) {
      partitioned[bookId].hard.add(id);
    }
  });
  return partitioned;
}

export function countKotobaPerChapterAllBooks(
  kanjiScope: IrodoriKanjiScope = 'all'
): Record<IrodoriBookId, Record<IrodoriChapterNumber, number>> {
  return {
    pemula: countKotobaPerChapter(IRODORI_BOOKS.pemula.data, kanjiScope),
    dasar1: countKotobaPerChapter(IRODORI_BOOKS.dasar1.data, kanjiScope),
    dasar2: countKotobaPerChapter(IRODORI_BOOKS.dasar2.data, kanjiScope),
  };
}

// --- Legacy single-book helpers preserved for backwards compatibility & existing unit tests ---

export function normalizeIrodoriChapterSelection(
  chapters: readonly IrodoriChapterNumber[]
): IrodoriChapterNumber[] {
  const unique = sanitizeChapterList(chapters);
  if (unique.length === 0 || unique.length >= TOTAL_CHAPTERS) {
    return [];
  }
  return unique;
}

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
