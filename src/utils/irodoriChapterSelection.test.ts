import test from 'node:test';
import assert from 'node:assert/strict';
import { IRODORI_BOOKS } from '../data/irodoriBooks';
import { IRODORI_CHAPTER_NUMBERS } from '../data/irodoriShared';
import type { IrodoriChapterNumber } from '../types/kanji';
import {
  countCardStatuses,
  filterCardIndices,
  shuffleItems,
} from './cardFilter';
import {
  IRODORI_FIRST_HALF_CHAPTERS,
  IRODORI_SECOND_HALF_CHAPTERS,
  countKotobaPerChapter,
  formatIrodoriChapterScopeLabel,
  isAllIrodoriChapters,
  isSameIrodoriChapterSelection,
  matchesIrodoriChapters,
  normalizeIrodoriChapterSelection,
  toIrodoriChapterSelectionFilter,
  toggleIrodoriChapterSelection,
} from './irodoriChapterSelection';
import { matchesIrodoriKanjiScope } from './irodoriKanjiFilter';
import { getPoolIndices } from './quizEngine';

test('toggleIrodoriChapterSelection transitions cleanly from all -> single -> multi -> all', () => {
  // From [] ("Semua Bab"), clicking Bab 3 selects only [3]
  const step1 = toggleIrodoriChapterSelection([], 3);
  assert.deepEqual(step1, [3]);

  // Adding Bab 1 keeps selection sorted ascending
  const step2 = toggleIrodoriChapterSelection(step1, 1);
  assert.deepEqual(step2, [1, 3]);

  // Adding Bab 5 produces [1, 3, 5]
  const step3 = toggleIrodoriChapterSelection(step2, 5);
  assert.deepEqual(step3, [1, 3, 5]);

  // Clicking Bab 3 again removes it -> [1, 5]
  const step4 = toggleIrodoriChapterSelection(step3, 3);
  assert.deepEqual(step4, [1, 5]);

  // Removing last remaining chapters normalizes back to [] ("Semua Bab")
  const step5 = toggleIrodoriChapterSelection([5], 5);
  assert.deepEqual(step5, []);
  assert.equal(isAllIrodoriChapters(step5), true);
});

test('selecting all 18 chapters normalizes back to [] ("Semua Bab")', () => {
  const first17 = IRODORI_CHAPTER_NUMBERS.slice(0, 17);
  const allSelected = toggleIrodoriChapterSelection(first17, 18);
  assert.deepEqual(allSelected, []);
  assert.equal(toIrodoriChapterSelectionFilter(allSelected), 'all');
  assert.equal(formatIrodoriChapterScopeLabel(allSelected), 'Semua Bab (1–18)');
});

test('normalizeIrodoriChapterSelection deduplicates, sorts, and compares selections', () => {
  assert.deepEqual(normalizeIrodoriChapterSelection([5, 2, 5, 1]), [1, 2, 5]);
  assert.equal(isSameIrodoriChapterSelection([3, 1], [1, 3]), true);
  assert.equal(isSameIrodoriChapterSelection([...IRODORI_CHAPTER_NUMBERS], []), true);
  assert.equal(isSameIrodoriChapterSelection([1, 2], [1, 3]), false);
});

test('formatIrodoriChapterScopeLabel formats ranges and single chapters clearly', () => {
  assert.equal(formatIrodoriChapterScopeLabel([]), 'Semua Bab (1–18)');
  assert.equal(formatIrodoriChapterScopeLabel([4]), 'Bab 4');
  assert.equal(formatIrodoriChapterScopeLabel([1, 2, 3, 5]), 'Bab 1–3, 5');
  assert.equal(formatIrodoriChapterScopeLabel(IRODORI_FIRST_HALF_CHAPTERS), 'Bab 1–9');
  assert.equal(formatIrodoriChapterScopeLabel(IRODORI_SECOND_HALF_CHAPTERS), 'Bab 10–18');
});

test('multi-chapter Irodori flashcard pool combines cleanly with status filters (unmarked, mastered, hard) and shuffle', () => {
  const dasar1 = IRODORI_BOOKS.dasar1.data;
  const counts = countKotobaPerChapter(dasar1, 'all');
  const pickedChapters: IrodoriChapterNumber[] = [1, 3, 7];

  const pool = getPoolIndices(
    'all',
    dasar1,
    toIrodoriChapterSelectionFilter(pickedChapters)
  );
  const expectedTotal = counts[1] + counts[3] + counts[7];
  assert.equal(pool.length, expectedTotal);
  assert.ok(pool.length > 0);
  assert.ok(
    pool.every(idx => matchesIrodoriChapters(dasar1[idx].chapter, pickedChapters)),
    'every entry in multi-chapter pool must belong to selected chapters'
  );

  // Mark 2 entries mastered and 3 entries hard within the selected chapters
  const mastered = new Set<string>([dasar1[pool[0]].id, dasar1[pool[1]].id]);
  const hard = new Set<string>([
    dasar1[pool[2]].id,
    dasar1[pool[3]].id,
    dasar1[pool[4]].id,
  ]);

  const statusCounts = countCardStatuses(pool, dasar1, mastered, hard);
  assert.equal(statusCounts.all, expectedTotal);
  assert.equal(statusCounts.mastered, 2);
  assert.equal(statusCounts.hard, 3);
  assert.equal(statusCounts.unmarked, expectedTotal - 5);
  assert.equal(
    statusCounts.unmarked + statusCounts.mastered + statusCounts.hard,
    statusCounts.all
  );

  const onlyUnmarked = filterCardIndices(pool, dasar1, ['unmarked'], mastered, hard);
  assert.equal(onlyUnmarked.length, expectedTotal - 5);

  const onlyMastered = filterCardIndices(pool, dasar1, ['mastered'], mastered, hard);
  assert.equal(onlyMastered.length, 2);

  const onlyHard = filterCardIndices(pool, dasar1, ['hard'], mastered, hard);
  assert.equal(onlyHard.length, 3);

  const masteredAndHard = filterCardIndices(pool, dasar1, ['mastered', 'hard'], mastered, hard);
  assert.equal(masteredAndHard.length, 5);

  // Shuffling preserves exact set of items
  const shuffled = shuffleItems(masteredAndHard, () => 0.37);
  assert.deepEqual(
    [...shuffled].sort((a, b) => a - b),
    [...masteredAndHard].sort((a, b) => a - b)
  );
});

test('multi-chapter selection combines accurately with Irodori Kanji scope filter', () => {
  const dasar2 = IRODORI_BOOKS.dasar2.data;
  const picked: IrodoriChapterNumber[] = [2, 4, 6];
  const jftCounts = countKotobaPerChapter(dasar2, 'jft');
  const pool = getPoolIndices(
    'all',
    dasar2,
    toIrodoriChapterSelectionFilter(picked),
    item => matchesIrodoriKanjiScope(item, 'jft')
  );
  assert.equal(pool.length, jftCounts[2] + jftCounts[4] + jftCounts[6]);
  assert.ok(pool.every(idx => matchesIrodoriKanjiScope(dasar2[idx], 'jft')));
  assert.ok(pool.every(idx => matchesIrodoriChapters(dasar2[idx].chapter, picked)));
});
