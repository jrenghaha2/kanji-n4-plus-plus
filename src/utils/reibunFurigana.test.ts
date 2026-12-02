import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { KANJI } from '../data/kanjiData';
import { IRODORI_BOOKS } from '../data/irodoriBooks';
import {
  buildFuriganaIndex,
  maskRubySegmentsForEx2k,
  parseFuriganaMarkup,
  stripFuriganaMarkup,
} from './reibunFurigana';

const KANJI_RE = /[\u4E00-\u9FFF\u3400-\u4DBF々ヶ]/;
const HIRA_RE = /^[ぁ-んー]+$/;

const rawEntries = JSON.parse(
  fs.readFileSync(new URL('../data/reibunFurigana.json', import.meta.url), 'utf8')
) as string[];
const index = buildFuriganaIndex(rawEntries);

test('reibunFurigana covers 100% of kanji-containing reibun across N4 Kanji and all 3 Irodori books', () => {
  const allDatasets = [
    ...KANJI,
    ...IRODORI_BOOKS.pemula.data,
    ...IRODORI_BOOKS.dasar1.data,
    ...IRODORI_BOOKS.dasar2.data,
  ];

  const missing: string[] = [];
  for (const item of allDatasets) {
    if (!KANJI_RE.test(item.ex)) continue;
    if (!index.has(item.ex)) {
      missing.push(`${item.id}: ${item.ex}`);
    }
  }
  assert.deepEqual(missing, [], `Missing reibun furigana entries: ${missing.slice(0, 10).join('; ')}`);
});

test('every annotated reibun is 100% lossless, annotates every kanji, and uses pure hiragana readings', () => {
  for (const [plain, annotated] of index) {
    assert.equal(stripFuriganaMarkup(annotated), plain, `Round-trip failed for: ${plain}`);
    const segments = parseFuriganaMarkup(annotated);
    assert.equal(segments.map(s => s.text).join(''), plain);

    for (const seg of segments) {
      if (seg.ruby !== undefined) {
        assert.match(seg.ruby, HIRA_RE, `Non-hiragana ruby "${seg.ruby}" in "${plain}"`);
      } else {
        assert.equal(
          KANJI_RE.test(seg.text),
          false,
          `Unannotated kanji "${seg.text}" left in "${annotated}"`
        );
      }
    }
  }
});

test('contextual Japanese reading overrides are accurate for tricky reibun', () => {
  assert.equal(
    index.get('午後から会議があります。'),
    '{午後|ごご}から{会議|かいぎ}があります。'
  );
  assert.equal(
    index.get('地下鉄の方が速いです。'),
    '{地下鉄|ちかてつ}の{方|ほう}が{速|はや}いです。'
  );
  assert.equal(
    index.get('女性の方はこちらの質問にもお答えください。'),
    '{女性|じょせい}の{方|かた}はこちらの{質問|しつもん}にもお{答|こた}えください。'
  );
  assert.equal(
    index.get('4月1日に入社しました。'),
    '4{月|がつ}{1日|ついたち}に{入社|にゅうしゃ}しました。'
  );
  assert.equal(
    index.get('今日は1日家でゆっくり休みます。'),
    '{今日|きょう}は{1日|いちにち}{家|いえ}でゆっくり{休|やす}みます。'
  );
  assert.equal(
    index.get('インドの辛いカレーを食べました。'),
    'インドの{辛|から}いカレーを{食|た}べました。'
  );
  assert.equal(
    index.get('明日は何曜日ですか。'),
    '{明日|あした}は{何曜日|なんようび}ですか。'
  );
  assert.equal(
    index.get('1人で行っても楽しめますか。'),
    '{1人|ひとり}で{行|い}っても{楽|たの}しめますか。'
  );
  assert.equal(
    index.get('空のペットボトルは資源ごみに出します。'),
    '{空|から}のペットボトルは{資源|しげん}ごみに{出|だ}します。'
  );
});

test('maskRubySegmentsForEx2k preserves surrounding furigana without leaking the blanked target word or reading', () => {
  const original = '午後から会議があります。';
  const masked = '午後から（　　）があります。';
  const annotated = index.get(original)!;
  const segments = parseFuriganaMarkup(annotated);
  const maskedSegs = maskRubySegmentsForEx2k(segments, original, '会議', masked);

  assert.equal(maskedSegs.map(s => s.text).join(''), masked);
  assert.deepEqual(maskedSegs, [
    { text: '午後', ruby: 'ごご' },
    { text: 'から' },
    { text: '（　　）' },
    { text: 'があります。' },
  ]);
  // Ensure neither target kanji nor target reading appears anywhere
  assert.equal(
    maskedSegs.some(s => s.text.includes('会議') || s.ruby?.includes('かいぎ')),
    false
  );
});
