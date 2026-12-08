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

test('cross-book Irodori selection combines Dasar 1 Bab 7-18 and Dasar 2 Bab 1-2 cleanly', async () => {
  const {
    buildCombinedIrodoriEntries,
    clearBookInMap,
    countKotobaPerChapterAllBooks,
    createSingleBookChaptersMap,
    formatCrossBookSelectionLabel,
    getActiveIrodoriBookIds,
    getIrodoriBookIdFromEntryId,
    getTotalSelectedChaptersCount,
    isCrossBookSelection,
    partitionIrodoriProgressByBook,
    setBookChaptersInMap,
    toggleChapterInBookMap,
    unionIrodoriProgress,
  } = await import('./irodoriChapterSelection');
  const { buildQuizSession } = await import('./quizEngine');

  // Start with default Dasar 1 (all 18 chapters), then set Dasar 1 -> Bab 7-18 and Dasar 2 -> Bab 1-2
  const initial = createSingleBookChaptersMap('dasar1');
  assert.equal(isCrossBookSelection(initial), false);
  assert.equal(getTotalSelectedChaptersCount(initial), 18);

  const dasar1Tail: IrodoriChapterNumber[] = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  const step1 = setBookChaptersInMap(initial, 'dasar1', dasar1Tail);
  const step2 = toggleChapterInBookMap(toggleChapterInBookMap(step1, 'dasar2', 1), 'dasar2', 2);

  assert.equal(isCrossBookSelection(step2), true);
  assert.deepEqual(getActiveIrodoriBookIds(step2), ['dasar1', 'dasar2']);
  assert.equal(getTotalSelectedChaptersCount(step2), 14);
  assert.equal(
    formatCrossBookSelectionLabel(step2, true),
    'Dasar 1: Bab 7–18 + Dasar 2: Bab 1–2'
  );

  // Combined entries match exact per-book chapter counts
  const countsAll = countKotobaPerChapterAllBooks('all');
  const expectedDasar1 = dasar1Tail.reduce((acc, ch) => acc + countsAll.dasar1[ch], 0);
  const expectedDasar2 = countsAll.dasar2[1] + countsAll.dasar2[2];
  const combined = buildCombinedIrodoriEntries(step2, 'all');
  assert.equal(combined.length, expectedDasar1 + expectedDasar2);

  // Every entry belongs strictly to Dasar 1 Bab 7-18 or Dasar 2 Bab 1-2
  for (const entry of combined) {
    const bId = getIrodoriBookIdFromEntryId(entry.id);
    assert.ok(bId === 'dasar1' || bId === 'dasar2');
    assert.ok(entry.chapter !== undefined && step2[bId].includes(entry.chapter));
  }

  // Progress union & partition round-trips losslessly across all 3 books
  const perBookProgress = {
    pemula: { mastered: new Set([IRODORI_BOOKS.pemula.data[0].id]), hard: new Set<string>() },
    dasar1: {
      mastered: new Set([combined[0].id]),
      hard: new Set([combined[1].id]),
    },
    dasar2: {
      mastered: new Set<string>(),
      hard: new Set([combined[combined.length - 1].id]),
    },
  };
  const unioned = unionIrodoriProgress(perBookProgress);
  assert.equal(unioned.mastered.size, 2);
  assert.equal(unioned.hard.size, 2);

  const partitioned = partitionIrodoriProgressByBook(unioned.mastered, unioned.hard);
  assert.deepEqual([...partitioned.pemula.mastered], [...perBookProgress.pemula.mastered]);
  assert.deepEqual([...partitioned.dasar1.mastered], [...perBookProgress.dasar1.mastered]);
  assert.deepEqual([...partitioned.dasar1.hard], [...perBookProgress.dasar1.hard]);
  assert.deepEqual([...partitioned.dasar2.hard], [...perBookProgress.dasar2.hard]);

  // Clearing Dasar 2 reverts cleanly to single-book Dasar 1 selection
  const cleared = clearBookInMap(step2, 'dasar2');
  assert.equal(isCrossBookSelection(cleared), false);
  assert.deepEqual(getActiveIrodoriBookIds(cleared), ['dasar1']);

  // Cross-book quiz session generates questions strictly from selected chapters across both books
  const allIrodori = [
    ...IRODORI_BOOKS.pemula.data,
    ...IRODORI_BOOKS.dasar1.data,
    ...IRODORI_BOOKS.dasar2.data,
  ];
  const session = buildQuizSession(
    'all',
    'k2r',
    40,
    allIrodori,
    () => 0.42,
    'all',
    item => {
      const bId = getIrodoriBookIdFromEntryId(item.id);
      return Boolean(bId && item.chapter !== undefined && step2[bId].includes(item.chapter));
    }
  );
  assert.equal(session.length, 40);
  const seenBooks = new Set(session.map(q => getIrodoriBookIdFromEntryId(q.item.id)));
  assert.ok(seenBooks.has('dasar1') && seenBooks.has('dasar2'));
  for (const q of session) {
    const bId = getIrodoriBookIdFromEntryId(q.item.id);
    assert.ok(bId && q.item.chapter !== undefined && step2[bId].includes(q.item.chapter));
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map(o => o.label)).size, 4);
  }
});
