import test from 'node:test';
import assert from 'node:assert/strict';
import { KANJI } from '../data/kanjiData';
import { IRODORI_BOOKS } from '../data/irodoriBooks';
import {
  areTightVisualKanji,
  computeReadingConfusability,
  computeVisualKanjiConfusability,
  getConfusableKanjiFor,
  normalizeCompactPhoneticCore,
  normalizeLongSokuonYoon,
  stripDakuten,
} from './kanjiSimilarity';
import { makeQuestion } from './quizEngine';
import { getWordMeta } from './morphology';

function createDeterministicRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('100% of unique Kanji across N4 and all 3 Irodori books have visual similarity neighbors', () => {
  const allKanji = new Set<string>();
  const datasets = [
    KANJI,
    IRODORI_BOOKS.pemula.data,
    IRODORI_BOOKS.dasar1.data,
    IRODORI_BOOKS.dasar2.data,
  ];
  for (const ds of datasets) {
    for (const item of ds) {
      for (const ch of item.k) {
        if (/[一-龯]/.test(ch)) allKanji.add(ch);
      }
    }
  }

  const uncovered: string[] = [];
  for (const ch of allKanji) {
    if (getConfusableKanjiFor(ch).length === 0) uncovered.push(ch);
  }
  assert.ok(allKanji.size >= 1000, `Expected >= 1000 unique kanji, got ${allKanji.size}`);
  assert.deepEqual(uncovered, [], `Uncovered kanji found: ${uncovered.join('')}`);
});

test('visual similarity detects classic JLPT/Irodori look-alike pairs', () => {
  const pairs: readonly [string, string][] = [
    ['牛', '年'],
    ['牛', '午'],
    ['鳥', '島'],
    ['木', '本'],
    ['右', '左'],
    ['右', '石'],
    ['妹', '味'],
    ['待', '持'],
    ['特', '持'],
    ['買', '売'],
    ['読', '続'],
    ['聞', '開'],
    ['飲', '飯'],
    ['晴', '静'],
    ['犬', '太'],
    ['大', '犬'],
    ['花', '草'],
    ['雪', '雨'],
    ['海', '梅'],
    ['緑', '縁'],
  ];
  for (const [a, b] of pairs) {
    assert.equal(areTightVisualKanji(a, b), true, `${a} and ${b} must be tight visual twins`);
    assert.equal(areTightVisualKanji(b, a), true, `${b} and ${a} must be symmetric tight visual twins`);
  }

  // Unrelated kanji should score 0
  assert.equal(computeVisualKanjiConfusability('牛', '駅').score, 0);
  // Multi-kanji compound alignment: 牛乳 vs 午前 (aligned 牛↔午) > 牛乳 vs 病院
  assert.ok(
    computeVisualKanjiConfusability('牛乳', '午前').score >
      computeVisualKanjiConfusability('牛乳', '病院').score
  );
  // 奈大太 and 茶祭察示 must not conflate 大 with 茶/祭
  assert.equal(areTightVisualKanji('大', '茶'), false);
  assert.equal(areTightVisualKanji('大', '祭'), false);
});

test('phonetic reading confusability detects dakuten, long-vowel/sokuon, and single-mora rhymes', () => {
  assert.equal(stripDakuten('でんき'), 'てんき');
  assert.equal(normalizeCompactPhoneticCore('じゅうしょ'), normalizeCompactPhoneticCore('じしょ'));
  assert.equal(normalizeCompactPhoneticCore('むりょう'), normalizeCompactPhoneticCore('むり'));
  assert.equal(normalizeLongSokuonYoon('おばあさん'), normalizeLongSokuonYoon('おばさん'));
  assert.equal(normalizeLongSokuonYoon('びょういん'), normalizeLongSokuonYoon('びよういん'));
  assert.equal(normalizeLongSokuonYoon('ろっく'), normalizeLongSokuonYoon('ろく'));

  const tenkiDenki = computeReadingConfusability('てんき', 'でんき');
  assert.equal(tenkiDenki.isDakutenMinimalPair, true);
  assert.ok(tenkiDenki.score >= 14);

  const jishoJusho = computeReadingConfusability('じしょ', 'じゅうしょ');
  assert.equal(jishoJusho.isLengthOrSokuonPair, true);
  assert.ok(jishoJusho.score >= 11);

  // Single-mora rhyme うし ↔ とし must beat unrelated まえ
  const ushiToshi = computeReadingConfusability('うし', 'とし');
  const ushiMae = computeReadingConfusability('うし', 'まえ');
  assert.equal(ushiToshi.moraDistance, 1);
  assert.ok(ushiToshi.score > ushiMae.score + 7);
});

test('N4 quiz reliably generates visual & phonetic distractors (including 牛↔年 across k2r, r2k, m2k, k2m)', () => {
  const rng = createDeterministicRng(2026);
  const byK = (k: string) => {
    const found = KANJI.find(item => item.k === k);
    assert.ok(found, `Missing N4 item ${k}`);
    return found;
  };

  // User's headline example: 牛 (うし) must include 年 (とし) across k2r, r2k, m2k, k2m
  const ushi = byK('牛');
  for (const model of ['k2r', 'r2k', 'm2k', 'k2m'] as const) {
    const q = makeQuestion(ushi, model, 'all', KANJI, rng);
    const optKs = q.options.map(o => o.item.k);
    assert.ok(
      optKs.includes('年'),
      `牛 (${model}) expected 年 as confusable distractor, got: ${optKs.join(', ')}`
    );
  }

  // 鳥 ↔ 島 visual twin
  const tori = byK('鳥');
  for (const model of ['k2r', 'r2k', 'm2k', 'k2m'] as const) {
    const q = makeQuestion(tori, model, 'all', KANJI, rng);
    assert.ok(
      q.options.some(o => o.item.k === '島'),
      `鳥 (${model}) expected 島 as distractor, got: ${q.options.map(o => o.item.k).join(', ')}`
    );
  }

  // 天気 ↔ 電気 dakuten minimal pair
  const tenki = byK('天気');
  for (const model of ['k2r', 'r2k', 'm2k', 'k2m'] as const) {
    const q = makeQuestion(tenki, model, 'all', KANJI, rng);
    assert.ok(
      q.options.some(o => o.item.k === '電気'),
      `天気 (${model}) expected 電気 as phonetic distractor, got: ${q.options.map(o => o.item.k).join(', ')}`
    );
  }

  // 右 ↔ 左 & 石 visual twins
  const migi = byK('右');
  const qMigi = makeQuestion(migi, 'r2k', 'all', KANJI, rng);
  assert.ok(qMigi.options.some(o => o.item.k === '左'));
  assert.ok(qMigi.options.some(o => o.item.k === '石'));

  // 聞く ↔ 開く visual twins with matching okurigana
  const kiku = byK('聞く');
  const qKiku = makeQuestion(kiku, 'k2r', 'all', KANJI, rng);
  assert.ok(qKiku.options.some(o => o.item.k === '開く'));

  // 本 ↔ 木 visual twins
  const hon = byK('本');
  const qHon = makeQuestion(hon, 'r2k', 'all', KANJI, rng);
  assert.ok(qHon.options.some(o => o.item.k === '木'));

  // POS cleanliness in m2k: noun 犬/右/島/妹 must not pull i-adj or verb distractors
  for (const nounK of ['犬', '右', '島', '妹']) {
    const q = makeQuestion(byK(nounK), 'm2k', 'all', KANJI, rng);
    for (const opt of q.options) {
      const pos = getWordMeta(opt.item).subPos;
      assert.ok(
        pos === 'noun' || pos === 'suru',
        `Noun ${nounK} (m2k) pulled non-noun ${opt.item.k} (${pos})`
      );
    }
  }
});

test('Irodori Pemula, Dasar 1, and Dasar 2 generate visual and phonetic distractors accurately', () => {
  const rng = createDeterministicRng(909);

  // Pemula: 半(はん) gets パン/～番/年
  const pemula = IRODORI_BOOKS.pemula.data;
  const han = pemula.find(x => x.k === '半')!;
  const qHan = makeQuestion(han, 'k2r', 'all', pemula, rng, 'all');
  assert.ok(qHan.options.some(o => o.item.k === '年'), `Pemula 半 k2r should include 年`);

  // Dasar 1: 用紙(ようし) ↔ 用事(ようじ), 原稿(げんこう) ↔ 健康(けんこう)
  const dasar1 = IRODORI_BOOKS.dasar1.data;
  const youshi = dasar1.find(x => x.k === '用紙')!;
  const qYoushi = makeQuestion(youshi, 'k2r', 'all', dasar1, rng, 'all');
  assert.ok(qYoushi.options.some(o => o.item.k === '用事'), `Dasar 1 用紙 k2r should include 用事`);

  const genkou = dasar1.find(x => x.k === '原稿')!;
  const qGenkou = makeQuestion(genkou, 'k2r', 'all', dasar1, rng, 'all');
  assert.ok(qGenkou.options.some(o => o.item.k === '健康'), `Dasar 1 原稿 k2r should include 健康`);

  // Dasar 2: 草原(そうげん) ↔ 高原(こうげん), 公共(こうきょう) ↔ 工業(こうぎょう), 葬式(そうしき) ↔ 掃除機(そうじき)
  const dasar2 = IRODORI_BOOKS.dasar2.data;
  const sougen = dasar2.find(x => x.k === '草原')!;
  const qSougen = makeQuestion(sougen, 'r2k', 'all', dasar2, rng, 'all');
  assert.ok(qSougen.options.some(o => o.item.k === '高原'), `Dasar 2 草原 r2k should include 高原`);

  const koukyou = dasar2.find(x => x.k === '公共')!;
  const qKoukyou = makeQuestion(koukyou, 'k2r', 'all', dasar2, rng, 'all');
  assert.ok(qKoukyou.options.some(o => o.item.k === '工業'), `Dasar 2 公共 k2r should include 工業`);

  const soushiki = dasar2.find(x => x.k === '葬式')!;
  const qSoushiki = makeQuestion(soushiki, 'k2r', 'all', dasar2, rng, 'all');
  assert.ok(qSoushiki.options.some(o => o.item.k === '掃除機'), `Dasar 2 葬式 k2r should include 掃除機`);
});
