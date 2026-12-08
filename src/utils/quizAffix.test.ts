import test from 'node:test';
import assert from 'node:assert/strict';
import { KANJI } from '../data/kanjiData';
import { IRODORI_BOOK_ORDER, getIrodoriBook } from '../data/irodoriBooks';
import type { KanjiEntry } from '../types/kanji';
import { decodeLiveQuizToken, encodeLiveQuizToken } from './liveQuizSync';
import {
  extractVisibleKanaSkeleton,
  matchesK2RSkeleton,
  matchesR2KSkeleton,
} from './quizAffix';
import {
  HAS_KANJI_RE,
  isEntryEligibleForQuizModel,
  makeQuestion,
  normalizeTermText,
} from './quizEngine';

function createDeterministicRng(seed = 2029): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('extractVisibleKanaSkeleton parses leading, internal, trailing kana, and katakana compounds accurately', () => {
  const warui = extractVisibleKanaSkeleton('悪い', 'わるい');
  assert.equal(warui.hasVisibleKana, true);
  assert.equal(warui.leadReading, '');
  assert.equal(warui.trailReading, 'い');
  assert.deepEqual(warui.cores, ['悪']);
  assert.deepEqual(warui.coreReadings, ['わる']);

  const tabemono = extractVisibleKanaSkeleton('食べ物', 'たべもの');
  assert.equal(tabemono.hasVisibleKana, true);
  assert.deepEqual(tabemono.innerReadings, ['べ']);
  assert.deepEqual(tabemono.cores, ['食', '物']);
  assert.deepEqual(tabemono.coreReadings, ['た', 'もの']);

  const osaki = extractVisibleKanaSkeleton('お先に失礼します', 'おさきにしつれいします');
  assert.equal(osaki.leadReading, 'お');
  assert.deepEqual(osaki.innerReadings, ['に']);
  assert.equal(osaki.trailReading, 'します');

  const zairyu = extractVisibleKanaSkeleton('在留カード', 'ざいりゅうかーど');
  assert.equal(zairyu.trailRaw, 'カード');
  assert.equal(zairyu.trailReading, 'かーど');

  const indo = extractVisibleKanaSkeleton('インド料理', 'いんどりょうり');
  assert.equal(indo.leadRaw, 'インド');
  assert.equal(indo.leadReading, 'いんど');

  const gakusei = extractVisibleKanaSkeleton('学生', 'がくせい');
  assert.equal(gakusei.hasVisibleKana, false);
});

test('regression: 悪い in N4 and Irodori always produces 4 deceptive *い options with zero giveaways', () => {
  const rng = createDeterministicRng(101);
  const datasets: { name: string; data: readonly KanjiEntry[] }[] = [
    { name: 'n4', data: KANJI },
    ...IRODORI_BOOK_ORDER.map(id => ({ name: id, data: getIrodoriBook(id).data })),
  ];

  let foundCount = 0;
  for (const ds of datasets) {
    const warui = ds.data.find(e => e.k === '悪い');
    if (!warui) continue;
    foundCount++;

    for (let trial = 0; trial < 15; trial++) {
      const q = makeQuestion(
        warui,
        'k2r',
        ds.name === 'n4' ? warui.dif : 'all',
        ds.data,
        rng,
        ds.name === 'n4' ? undefined : warui.chapter
      );
      assert.equal(q.options.length, 4);
      const labels = q.options.map(o => o.label);
      assert.equal(new Set(labels).size, 4, `${ds.name} 悪い duplicate labels`);
      for (const label of labels) {
        assert.ok(
          label.endsWith('い'),
          `${ds.name} 悪い k2r option "${label}" leaked non-い ending in ${JSON.stringify(labels)}`
        );
      }
    }
  }

  assert.ok(foundCount >= 1, 'Expected to find 悪い in at least one dataset');
});

test('100% of eligible k2r and r2k questions across ALL 4 datasets (N4 + Pemula + Dasar 1 + Dasar 2) have zero prefix/internal/suffix kana giveaways', () => {
  const rng = createDeterministicRng(4242);
  const datasets: { name: string; data: readonly KanjiEntry[]; chapterScoped: boolean }[] = [
    { name: 'n4', data: KANJI, chapterScoped: false },
    ...IRODORI_BOOK_ORDER.map(id => ({
      name: id,
      data: getIrodoriBook(id).data,
      chapterScoped: true,
    })),
  ];

  const violations: string[] = [];
  let totalChecked = 0;

  for (const ds of datasets) {
    const sameKReadings = new Map<string, Set<string>>();
    const sameRKs = new Map<string, Set<string>>();
    for (const e of ds.data) {
      const nk = normalizeTermText(e.k);
      const nr = normalizeTermText(e.r);
      const rSet = sameKReadings.get(nk) ?? new Set<string>();
      rSet.add(nr);
      sameKReadings.set(nk, rSet);
      const kSet = sameRKs.get(nr) ?? new Set<string>();
      kSet.add(nk);
      sameRKs.set(nr, kSet);
    }

    for (const item of ds.data) {
      if (!isEntryEligibleForQuizModel(item, 'k2r')) continue;
      const skel = extractVisibleKanaSkeleton(item.k, item.r);
      const chFilter = ds.chapterScoped ? item.chapter : undefined;

      // Check k2r
      const qK2R = makeQuestion(item, 'k2r', 'all', ds.data, rng, chFilter);
      totalChecked++;
      const k2rLabels = qK2R.options.map(o => o.label);
      if (new Set(k2rLabels).size !== 4) {
        violations.push(`${ds.name}/${item.id}/k2r (${item.k}): duplicate labels ${JSON.stringify(k2rLabels)}`);
      }
      const validReadings = sameKReadings.get(normalizeTermText(item.k)) ?? new Set();
      for (const opt of qK2R.options) {
        if (skel.hasVisibleKana && !matchesK2RSkeleton(opt.label, skel)) {
          violations.push(
            `${ds.name}/${item.id}/k2r (${item.k}/${item.r}): option "${opt.label}" broke visible kana skeleton (lead="${skel.leadReading}", inner=${JSON.stringify(skel.innerReadings)}, trail="${skel.trailReading}")`
          );
        }
        if (opt.item.id !== item.id && validReadings.has(normalizeTermText(opt.label))) {
          violations.push(
            `${ds.name}/${item.id}/k2r (${item.k}): distractor label "${opt.label}" collided with valid reading`
          );
        }
      }

      // Check r2k
      const qR2K = makeQuestion(item, 'r2k', 'all', ds.data, rng, chFilter);
      totalChecked++;
      const r2kLabels = qR2K.options.map(o => o.label);
      if (new Set(r2kLabels).size !== 4) {
        violations.push(`${ds.name}/${item.id}/r2k (${item.k}): duplicate labels ${JSON.stringify(r2kLabels)}`);
      }
      const validKs = sameRKs.get(normalizeTermText(item.r)) ?? new Set();
      for (const opt of qR2K.options) {
        if (!HAS_KANJI_RE.test(opt.label)) {
          violations.push(`${ds.name}/${item.id}/r2k: option "${opt.label}" missing Kanji`);
        }
        if (skel.hasVisibleKana && !matchesR2KSkeleton(opt.label, skel)) {
          violations.push(
            `${ds.name}/${item.id}/r2k (${item.k}/${item.r}): option "${opt.label}" broke visible kana skeleton (lead="${skel.leadRaw}", inner=${JSON.stringify(skel.innerRaws)}, trail="${skel.trailRaw}")`
          );
        }
        if (opt.item.id !== item.id && validKs.has(normalizeTermText(opt.label))) {
          violations.push(
            `${ds.name}/${item.id}/r2k (${item.r}): distractor label "${opt.label}" collided with valid Kanji`
          );
        }
      }
    }
  }

  assert.ok(totalChecked >= 5000, `Expected >=5000 k2r/r2k questions audited, got ${totalChecked}`);
  assert.deepEqual(violations.slice(0, 20), []);
});

test('liveQuizSync round-trip decodes identical adapted labels for student and admin monitoring', () => {
  const rng = createDeterministicRng(707);
  const pemula = getIrodoriBook('pemula').data;
  const osaki = pemula.find(d => d.k === 'お先に失礼します')!;
  assert.ok(osaki);

  const q = makeQuestion(osaki, 'k2r', 'all', pemula, rng, 1);
  const token = encodeLiveQuizToken(
    {
      no: 1,
      type: 'k2r',
      itemId: osaki.id,
      optionIds: q.options.map(o => o.item.id),
      chosenIdx: 0,
    },
    'pemula'
  );
  assert.ok(token.length > 0);

  const decoded = decodeLiveQuizToken(token, 'pemula');
  assert.ok(decoded);
  assert.deepEqual(
    decoded.options.map(o => o.label),
    q.options.map(o => o.label)
  );
});
