import type { KanjiEntry, QuizModelKey } from '../types/kanji';
import { getConfusableKanjiFor } from './kanjiSimilarity';

const CORE_CHAR_RE = /[一-龯々ヶヵ0-9０-９A-Za-zＡ-Ｚａ-ｚ]/;
const KANJI_CHAR_RE = /[一-龯々ヶヵ]/;
const PURE_DIGIT_RE = /^[0-9０-９]+$/;
const WRAPPER_PUNCT_RE = /[～〜~()（）\s・]/g;
const LEADING_INVALID_MORA_RE = /^[んっゃゅょぁぃぅぇぉー]+/;
const SMALL_KANA_OR_LONG_RE = /[ゃゅょぁぃぅぇぉー]/;
const SOKUON_FORBIDDEN_NEXT_RE = /^[あいうえおなにぬねのまみむめもやゆよらりるれろわをんーっゃゅょぁぃぅぇぉ]/;

/**
 * Curated banks of authentic Japanese kanji-reading stems grouped by character length.
 * Used as deterministic fallback stems only when a dataset/level lacks 3 real words
 * sharing an uncommon okurigana/prefix/internal-kana skeleton.
 */
const STEM_BANK_1: readonly string[] = [
  'あ', 'い', 'う', 'え', 'お',
  'か', 'き', 'く', 'け', 'こ',
  'さ', 'し', 'す', 'せ', 'そ',
  'た', 'ち', 'つ', 'て', 'と',
  'な', 'に', 'ぬ', 'ね', 'の',
  'は', 'ひ', 'ふ', 'へ', 'ほ',
  'ま', 'み', 'む', 'め', 'も',
  'や', 'ゆ', 'よ', 'ら', 'り', 'れ', 'ろ', 'わ',
];

const STEM_BANK_2: readonly string[] = [
  'あき', 'あさ', 'いし', 'いと', 'うみ', 'おと', 'かぜ', 'かわ', 'きく', 'くさ',
  'くも', 'こえ', 'さか', 'さき', 'しま', 'しろ', 'すき', 'そら', 'たか', 'たけ',
  'たに', 'ちか', 'つき', 'つち', 'てら', 'とき', 'とり', 'なか', 'なつ', 'なみ',
  'にし', 'にわ', 'のき', 'はし', 'はな', 'はる', 'ひく', 'ひろ', 'ふね', 'ふゆ',
  'ほし', 'まち', 'まど', 'みち', 'みず', 'みみ', 'むし', 'むら', 'もり', 'やま',
  'ゆき', 'ゆめ', 'よる', 'わき', 'おも', 'やす', 'はや', 'おそ', 'かる', 'あま',
  'から', 'いた', 'あつ', 'さむ', 'ぬる', 'かた', 'やわ', 'きよ', 'あわ', 'くろ',
];

const STEM_BANK_3: readonly string[] = [
  'あかる', 'あたら', 'いそが', 'うごか', 'おおき', 'おどろ', 'かなら', 'かわら',
  'きこえ', 'くらし', 'こころ', 'ことば', 'さびし', 'しずか', 'すずし', 'たしか',
  'たのし', 'ちいさ', 'つづき', 'つめた', 'てがみ', 'となり', 'ながれ', 'なまえ',
  'にほん', 'のぼり', 'はじま', 'はたら', 'ひかり', 'ひだり', 'ふつう', 'べんり',
  'まいにち', 'みどり', 'むかし', 'めずら', 'もどり', 'やすみ', 'よろこ', 'わすれ',
  'あつめ', 'うけと', 'おぼえ', 'かぞえ', 'きめら', 'こたえ', 'さがし', 'しらべ',
];

const STEM_BANK_4: readonly string[] = [
  'あたたか', 'あんしん', 'いっしょ', 'うんてん', 'おんがく', 'かいしゃ', 'かんたん',
  'けいけん', 'こうつう', 'こくさい', 'さいきん', 'しつもん', 'じゅんび', 'しんぱい',
  'せいかつ', 'せつめい', 'せんもん', 'そうだん', 'たいせつ', 'ちゅうい', 'つうきん',
  'てつだい', 'でんしゃ', 'どうぶつ', 'とくべつ', 'ないよう', 'にゅうい', 'ねっしん',
  'ふくしゅ', 'ぶんぽう', 'ほうほう', 'もんだい', 'やくそく', 'れんらく', 'しょうち',
  'しゅっぱ', 'ていねい', 'にんきな', 'へいじつ', 'りょこう', 'あんない', 'かいてき',
];

const FALLBACK_KANJI_POOL: readonly string[] = [
  ...'安重近低高広深軽強弱速遅新古明暗狭長短多少早晩寒暑温冷甘辛苦痛眠忙正変動働止歩走泳飛立座開閉始終作使持待送届洗切焼煮飲食見聞話読書売買貸借教習考思知忘覚決選直治助守集並替移渡通着出入上下乗降先後内外左右東西南北大小中多半全高遠近新旧美良正悪白黒赤青緑黄茶金銀鉄木火水土風雨雪雲空海山川田森林花草竹石星月日光音色声心体手足目耳口鼻頭顔首肩背腹歯毛血骨力気命生病薬医院店駅道橋町村市国都県区所場室家屋門窓壁床庭机椅子本紙筆文文字語話言問答名数番回度時分秒日週月年春秋冬夏朝昼夕夜今昨明毎',
];

export interface VisibleKanaSkeleton {
  /** Whether the surface form exposes any visible kana/affix aligned with the reading. */
  hasVisibleKana: boolean;
  /** Leading visible kana normalized to hiragana (matches reading prefix). */
  leadReading: string;
  /** Leading visible segment as written in surface (for r2k). */
  leadRaw: string;
  /** Trailing visible kana normalized to hiragana (matches reading suffix). */
  trailReading: string;
  /** Trailing visible segment as written in surface (for r2k). */
  trailRaw: string;
  /** Internal visible kana segments normalized to hiragana (aligned between cores). */
  innerReadings: string[];
  /** Internal visible segments as written in surface (for r2k). */
  innerRaws: string[];
  /** Kanji/alphanumeric core chunks in surface (length === innerReadings.length + 1). */
  cores: string[];
  /** Aligned reading chunks corresponding to each core chunk. */
  coreReadings: string[];
  /** Total visible kana characters (lead + inner + trail). */
  visibleKanaLength: number;
}

/**
 * Converts Katakana characters (ァ–ヶ) to Hiragana while keeping ー and other chars intact.
 */
export function kataToHira(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += text[i];
    }
  }
  return out;
}

function normalizeForAffixCompare(text: string): string {
  return kataToHira(text)
    .replace(/[()（）～〜~▲。、！？!?…\s・,./／]/g, '')
    .trim()
    .toLowerCase();
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Extracts the exact visible kana skeleton (leading, internal, trailing kana) shared
 * between a Japanese surface form (`item.k`) and its hiragana reading (`item.r`).
 *
 * Examples:
 * - `悪い` / `わるい` -> lead='', trail='い', cores=['悪'], coreReadings=['わる']
 * - `食べ物` / `たべもの` -> lead='', inner=['べ'], trail='', cores=['食','物'], coreReadings=['た','もの']
 * - `お先に失礼します` / `おさきにしつれいします` -> lead='お', inner=['に'], trail='します'
 * - `在留カード` / `ざいりゅうかーど` -> trailRaw='カード', trailReading='かーど'
 * - `インド料理` / `いんどりょうり` -> leadRaw='インド', leadReading='いんど'
 */
export function extractVisibleKanaSkeleton(
  surface: string,
  reading: string
): VisibleKanaSkeleton {
  const s = surface.trim();
  const r = reading.trim();

  if (!s || !r || !KANJI_CHAR_RE.test(s)) {
    return {
      hasVisibleKana: false,
      leadReading: '',
      leadRaw: '',
      trailReading: '',
      trailRaw: '',
      innerReadings: [],
      innerRaws: [],
      cores: [s],
      coreReadings: [r],
      visibleKanaLength: 0,
    };
  }

  // Split surface into alternating non-core (kana/punct) and core (kanji/alphanumeric) segments.
  const rawKanas: string[] = [];
  const rawCores: string[] = [];
  let buf = '';
  let inCore = false;
  let started = false;

  for (const ch of s) {
    const chIsCore = CORE_CHAR_RE.test(ch);
    if (!started) {
      started = true;
      if (chIsCore) {
        rawKanas.push('');
        inCore = true;
        buf = ch;
      } else {
        inCore = false;
        buf = ch;
      }
      continue;
    }

    if (chIsCore === inCore) {
      buf += ch;
    } else {
      if (inCore) {
        rawCores.push(buf);
      } else {
        rawKanas.push(buf);
      }
      inCore = chIsCore;
      buf = ch;
    }
  }

  if (inCore) {
    rawCores.push(buf);
    rawKanas.push('');
  } else {
    rawKanas.push(buf);
  }

  if (rawCores.length === 0) {
    return {
      hasVisibleKana: false,
      leadReading: '',
      leadRaw: '',
      trailReading: '',
      trailRaw: '',
      innerReadings: [],
      innerRaws: [],
      cores: [s],
      coreReadings: [r],
      visibleKanaLength: 0,
    };
  }

  // 1. Align leading visible kana
  let leadReading = '';
  let leadRaw = '';
  let startPos = 0;
  const firstKanaRaw = rawKanas[0] ?? '';
  if (firstKanaRaw) {
    const hiraDirect = kataToHira(firstKanaRaw);
    const hiraStripped = hiraDirect.replace(WRAPPER_PUNCT_RE, '');
    if (hiraDirect && r.startsWith(hiraDirect) && hiraDirect.length < r.length) {
      leadReading = hiraDirect;
      leadRaw = firstKanaRaw;
      startPos = hiraDirect.length;
    } else if (hiraStripped && r.startsWith(hiraStripped) && hiraStripped.length < r.length) {
      leadReading = hiraStripped;
      leadRaw = firstKanaRaw;
      startPos = hiraStripped.length;
    }
  }

  // 2. Align trailing visible kana
  let trailReading = '';
  let trailRaw = '';
  let endPos = r.length;
  const lastKanaRaw = rawKanas[rawKanas.length - 1] ?? '';
  if (lastKanaRaw) {
    const hiraDirect = kataToHira(lastKanaRaw);
    const hiraStripped = hiraDirect.replace(WRAPPER_PUNCT_RE, '');
    if (
      hiraDirect &&
      r.endsWith(hiraDirect) &&
      startPos + hiraDirect.length < r.length
    ) {
      trailReading = hiraDirect;
      trailRaw = lastKanaRaw;
      endPos = r.length - hiraDirect.length;
    } else if (
      hiraStripped &&
      r.endsWith(hiraStripped) &&
      startPos + hiraStripped.length < r.length
    ) {
      trailReading = hiraStripped;
      trailRaw = lastKanaRaw;
      endPos = r.length - hiraStripped.length;
    }
  }

  // 3. Align internal visible kana segments between cores
  const innerReadings: string[] = [];
  const innerRaws: string[] = [];
  const cores: string[] = [];
  const coreReadings: string[] = [];

  if (rawCores.length === 1) {
    cores.push(rawCores[0]);
    coreReadings.push(r.slice(startPos, endPos));
  } else {
    let cursor = startPos;
    let pendingCore = rawCores[0];
    let pendingCoreStart = startPos;

    for (let i = 1; i < rawCores.length; i++) {
      const segRaw = rawKanas[i] ?? '';
      const segDirect = kataToHira(segRaw);
      const segStripped = segDirect.replace(WRAPPER_PUNCT_RE, '');
      const segMatch = segDirect && r.includes(segDirect) ? segDirect : segStripped;
      const remainingCores = rawCores.length - i;

      let foundIdx = -1;
      if (segMatch) {
        const minIdx = cursor + 1;
        const maxIdx = endPos - segMatch.length - remainingCores;
        if (minIdx <= maxIdx) {
          const idx = r.indexOf(segMatch, minIdx);
          if (idx !== -1 && idx <= maxIdx) {
            foundIdx = idx;
          }
        }
      }

      if (foundIdx !== -1) {
        cores.push(pendingCore);
        coreReadings.push(r.slice(pendingCoreStart, foundIdx));
        innerReadings.push(segMatch);
        innerRaws.push(segRaw);
        cursor = foundIdx + segMatch.length;
        pendingCore = rawCores[i];
        pendingCoreStart = cursor;
      } else {
        // Merge unaligned internal separator into the current core slot while preserving outer affixes
        pendingCore += segRaw + rawCores[i];
      }
    }

    cores.push(pendingCore);
    coreReadings.push(r.slice(pendingCoreStart, endPos));
  }

  const visibleKanaLength =
    leadReading.length +
    trailReading.length +
    innerReadings.reduce((sum, seg) => sum + seg.length, 0);

  return {
    hasVisibleKana: visibleKanaLength > 0,
    leadReading,
    leadRaw,
    trailReading,
    trailRaw,
    innerReadings,
    innerRaws,
    cores,
    coreReadings,
    visibleKanaLength,
  };
}

/**
 * Returns true if `candidateReading` preserves every visible kana segment
 * (prefix, internal segments in order, and trailing okurigana) of `targetSkel`
 * with at least 1 character occupying every kanji-reading core slot.
 */
export function matchesK2RSkeleton(
  candidateReading: string,
  targetSkel: VisibleKanaSkeleton
): boolean {
  if (!targetSkel.hasVisibleKana) return true;
  if (!candidateReading) return false;

  if (targetSkel.leadReading && !candidateReading.startsWith(targetSkel.leadReading)) {
    return false;
  }
  if (targetSkel.trailReading && !candidateReading.endsWith(targetSkel.trailReading)) {
    return false;
  }

  const start = targetSkel.leadReading.length;
  const end = candidateReading.length - targetSkel.trailReading.length;
  if (end <= start) return false;

  let cursor = start;
  for (let i = 0; i < targetSkel.innerReadings.length; i++) {
    const inner = targetSkel.innerReadings[i];
    const remainingSlots = targetSkel.innerReadings.length - i;
    const minIdx = cursor + 1;
    const maxIdx = end - inner.length - remainingSlots;
    if (minIdx > maxIdx) return false;
    const idx = candidateReading.indexOf(inner, minIdx);
    if (idx === -1 || idx > maxIdx) return false;
    cursor = idx + inner.length;
  }

  return cursor < end;
}

/**
 * Returns true if `candidateSurface` contains Kanji and preserves every visible kana segment
 * (prefix, internal segments in order, and trailing okurigana) of `targetSkel`.
 */
export function matchesR2KSkeleton(
  candidateSurface: string,
  targetSkel: VisibleKanaSkeleton
): boolean {
  if (!candidateSurface || !KANJI_CHAR_RE.test(candidateSurface)) return false;
  if (!targetSkel.hasVisibleKana) return true;

  if (targetSkel.leadRaw && !candidateSurface.startsWith(targetSkel.leadRaw)) {
    return false;
  }
  if (targetSkel.trailRaw && !candidateSurface.endsWith(targetSkel.trailRaw)) {
    return false;
  }

  const start = targetSkel.leadRaw.length;
  const end = candidateSurface.length - targetSkel.trailRaw.length;
  if (end <= start) return false;

  let cursor = start;
  for (let i = 0; i < targetSkel.innerRaws.length; i++) {
    const inner = targetSkel.innerRaws[i];
    const remainingSlots = targetSkel.innerRaws.length - i;
    const minIdx = cursor + 1;
    const maxIdx = end - inner.length - remainingSlots;
    if (minIdx > maxIdx) return false;
    const idx = candidateSurface.indexOf(inner, minIdx);
    if (idx === -1 || idx > maxIdx) return false;
    cursor = idx + inner.length;
  }

  return cursor < end;
}

/**
 * Computes a strong similarity bonus when a candidate shares the target's visible kana
 * structure (exact skeleton, trailing okurigana, leading prefix, or pure-kanji compound parity).
 */
export function computeAffixSimilarityBonus(
  candItem: KanjiEntry,
  key: QuizModelKey,
  targetSkel: VisibleKanaSkeleton,
  candSkel: VisibleKanaSkeleton
): number {
  let bonus = 0;

  if (key === 'k2r') {
    if (targetSkel.hasVisibleKana) {
      if (matchesK2RSkeleton(candItem.r, targetSkel)) {
        bonus += 32;
      } else {
        if (targetSkel.trailReading && candItem.r.endsWith(targetSkel.trailReading)) {
          bonus += 14 + Math.min(6, targetSkel.trailReading.length * 2);
        }
        if (targetSkel.leadReading && candItem.r.startsWith(targetSkel.leadReading)) {
          bonus += 10 + Math.min(4, targetSkel.leadReading.length * 2);
        }
      }
      if (candSkel.trailReading && candSkel.trailReading === targetSkel.trailReading) {
        bonus += 6;
      }
      if (candSkel.leadReading && candSkel.leadReading === targetSkel.leadReading) {
        bonus += 5;
      }
    } else if (!candSkel.hasVisibleKana) {
      // Pure-kanji target (e.g. 学生): strongly prefer pure-kanji distractors (先生, 会社, 大学)
      bonus += 10;
    }
  } else if (key === 'r2k') {
    if (targetSkel.hasVisibleKana) {
      if (matchesR2KSkeleton(candItem.k, targetSkel)) {
        bonus += 32;
      } else {
        if (targetSkel.trailRaw && candItem.k.endsWith(targetSkel.trailRaw)) {
          bonus += 14 + Math.min(6, targetSkel.trailRaw.length * 2);
        }
        if (targetSkel.leadRaw && candItem.k.startsWith(targetSkel.leadRaw)) {
          bonus += 10 + Math.min(4, targetSkel.leadRaw.length * 2);
        }
      }
    } else if (!candSkel.hasVisibleKana) {
      bonus += 10;
    }
  } else if (key === 'm2k') {
    if (targetSkel.trailRaw && candItem.k.endsWith(targetSkel.trailRaw)) {
      bonus += 6 + Math.min(4, targetSkel.trailRaw.length);
    }
    if (targetSkel.leadRaw && candItem.k.startsWith(targetSkel.leadRaw)) {
      bonus += 4;
    }
  }

  return bonus;
}

function getStemBankForLength(targetLen: number): readonly string[] {
  if (targetLen <= 1) return STEM_BANK_1;
  if (targetLen === 2) return STEM_BANK_2;
  if (targetLen === 3) return STEM_BANK_3;
  return STEM_BANK_4;
}

function sanitizeStemForSlot(raw: string, desiredLen: number, nextSegment: string): string {
  const cleaned = kataToHira(raw)
    .replace(/[^ぁ-ゖー]/g, '')
    .replace(LEADING_INVALID_MORA_RE, '');
  if (!cleaned) return '';

  const len = Math.max(1, desiredLen);
  let slice = cleaned.length > len ? cleaned.slice(0, len) : cleaned;

  // Never split a digraph like しゃ / きゅ / じょ right before a small kana or ー
  if (slice.length < cleaned.length && SMALL_KANA_OR_LONG_RE.test(cleaned[slice.length])) {
    if (slice.length + 1 <= len + 1) {
      slice = cleaned.slice(0, slice.length + 1);
    } else if (slice.length > 1) {
      slice = slice.slice(0, -1);
    }
  }

  // Strip invalid trailing っ before vowels / nasals / liquids / end-of-word
  if (slice.endsWith('っ') && (!nextSegment || SOKUON_FORBIDDEN_NEXT_RE.test(nextSegment))) {
    slice = slice.slice(0, -1);
  }

  // Strip leading invalid morae again in case trimming exposed one
  slice = slice.replace(LEADING_INVALID_MORA_RE, '');
  return slice;
}

function pickBankStem(
  desiredLen: number,
  seed: number,
  attempt: number,
  nextSegment: string,
  avoidCore: string
): string {
  if (desiredLen <= 4) {
    const bank = getStemBankForLength(desiredLen);
    for (let offset = 0; offset < bank.length; offset++) {
      const cand = bank[(seed + attempt * 7 + offset * 3) % bank.length];
      if (cand === avoidCore) continue;
      if (cand.endsWith('っ') && (!nextSegment || SOKUON_FORBIDDEN_NEXT_RE.test(nextSegment))) {
        continue;
      }
      return cand;
    }
    return bank[seed % bank.length];
  }

  // For long 5+ char kanji compounds, combine two natural 2-3 char stems
  const partA = pickBankStem(Math.ceil(desiredLen / 2), seed, attempt, '', '');
  const partB = pickBankStem(
    Math.max(1, desiredLen - partA.length),
    seed + 31,
    attempt + 5,
    nextSegment,
    ''
  );
  const combined = `${partA}${partB}`;
  if (combined !== avoidCore) return combined;
  return `${pickBankStem(2, seed + 17, attempt + 1, '', '')}${partB}`;
}

/**
 * Deterministically adapts a distractor's `k2r` reading label so it preserves 100% of
 * `targetItem`'s visible kana skeleton (prefix, internal kana, trailing okurigana).
 *
 * - If `optItem.r` already satisfies the skeleton (the common case thanks to Tier 0),
 *   returns `optItem.r` verbatim.
 * - Otherwise, grafts `optItem`'s own reading stem(s) (or natural Japanese stems from the
 *   stem bank) into the target's exact kana skeleton, ensuring uniqueness and zero collision
 *   with any valid reading of `targetItem.k`.
 */
export function adaptK2RLabel(
  optItem: KanjiEntry,
  targetItem: KanjiEntry,
  targetSkel: VisibleKanaSkeleton,
  usedLabels: ReadonlySet<string>,
  forbiddenNormReadings: ReadonlySet<string>
): string {
  const baseLabel = optItem.r;
  if (!targetSkel.hasVisibleKana) return baseLabel;

  if (
    matchesK2RSkeleton(baseLabel, targetSkel) &&
    !usedLabels.has(baseLabel) &&
    !forbiddenNormReadings.has(normalizeForAffixCompare(baseLabel))
  ) {
    return baseLabel;
  }

  const optSkel = extractVisibleKanaSkeleton(optItem.k, optItem.r);
  const seed = hashSeed(`${targetItem.id}|k2r|${optItem.id}`);

  // Attempt 0 tries deriving stems directly from optItem's own core reading(s);
  // subsequent attempts deterministically pull natural Japanese stems of matching mora length.
  for (let attempt = 0; attempt < 48; attempt++) {
    const pieces: string[] = [];
    if (targetSkel.leadReading) pieces.push(targetSkel.leadReading);

    for (let i = 0; i < targetSkel.coreReadings.length; i++) {
      const targetCore = targetSkel.coreReadings[i] || 'か';
      const desiredLen = Math.max(1, targetCore.length);
      const nextSeg =
        i < targetSkel.innerReadings.length
          ? targetSkel.innerReadings[i]
          : targetSkel.trailReading;

      let chosenCore = '';
      if (attempt === 0) {
        const rawSource = optSkel.coreReadings[i] ?? optSkel.coreReadings[0] ?? optItem.r;
        const candidate = sanitizeStemForSlot(rawSource, desiredLen, nextSeg);
        if (
          candidate &&
          candidate !== targetCore &&
          Math.abs(candidate.length - desiredLen) <= 1
        ) {
          chosenCore = candidate;
        }
      }

      if (!chosenCore) {
        chosenCore = pickBankStem(
          desiredLen,
          seed + i * 53,
          attempt,
          nextSeg,
          targetCore
        );
      }

      pieces.push(chosenCore);
      if (i < targetSkel.innerReadings.length) {
        pieces.push(targetSkel.innerReadings[i]);
      }
    }

    if (targetSkel.trailReading) pieces.push(targetSkel.trailReading);

    const candidateLabel = pieces.join('');
    if (
      candidateLabel !== targetItem.r &&
      !usedLabels.has(candidateLabel) &&
      !forbiddenNormReadings.has(normalizeForAffixCompare(candidateLabel)) &&
      matchesK2RSkeleton(candidateLabel, targetSkel)
    ) {
      return candidateLabel;
    }
  }

  return baseLabel;
}

/**
 * Deterministically adapts a distractor's `r2k` Kanji label so it preserves 100% of
 * `targetItem`'s visible kana skeleton (prefix, internal kana, trailing okurigana).
 *
 * - If `optItem.k` already satisfies the skeleton (the common case thanks to Tier 0),
 *   returns `optItem.k` verbatim.
 * - Otherwise, combines `optItem`'s real Kanji characters (and deterministic common N4/Irodori
 *   Kanji if needed) with `targetItem`'s exact visible kana segments.
 */
export function adaptR2KLabel(
  optItem: KanjiEntry,
  targetItem: KanjiEntry,
  targetSkel: VisibleKanaSkeleton,
  usedLabels: ReadonlySet<string>,
  forbiddenNormKs: ReadonlySet<string>
): string {
  const baseLabel = optItem.k;
  if (!targetSkel.hasVisibleKana) return baseLabel;

  if (
    matchesR2KSkeleton(baseLabel, targetSkel) &&
    !usedLabels.has(baseLabel) &&
    !forbiddenNormKs.has(normalizeForAffixCompare(baseLabel))
  ) {
    return baseLabel;
  }

  const optKanjis = [...optItem.k].filter(ch => /[一-龯]/.test(ch));
  const seed = hashSeed(`${targetItem.id}|r2k|${optItem.id}`);

  for (let attempt = 0; attempt < 48; attempt++) {
    const pieces: string[] = [];
    if (targetSkel.leadRaw) pieces.push(targetSkel.leadRaw);

    let kanjiCursor = 0;
    for (let i = 0; i < targetSkel.cores.length; i++) {
      const targetCore = targetSkel.cores[i];
      if (PURE_DIGIT_RE.test(targetCore)) {
        const origNum = Number.parseInt(targetCore, 10);
        const altNum = ((origNum + attempt + (seed % 7) + 1) % 9) + 1;
        pieces.push(String(altNum === origNum ? ((altNum % 9) + 1) : altNum));
      } else {
        const targetCoreKanjis = [...targetCore].filter(ch => /[一-龯]/.test(ch));
        const targetKanjiCount = Math.max(
          1,
          [...targetCore].filter(ch => KANJI_CHAR_RE.test(ch)).length || targetCore.length
        );
        let slot = '';
        for (let k = 0; k < targetKanjiCount; k++) {
          const origKanji = targetCoreKanjis[k] ?? targetCoreKanjis[0] ?? '';
          const confusables = origKanji ? getConfusableKanjiFor(origKanji) : [];
          let ch: string;
          if (attempt === 0 && kanjiCursor < optKanjis.length && optKanjis[kanjiCursor] !== origKanji) {
            // Prefer optItem's kanji only when it is itself visually confusable with target;
            // otherwise prefer a tight visual twin of the target kanji for maximum realism.
            const optCh = optKanjis[kanjiCursor++];
            if (confusables.length > 0 && !confusables.includes(optCh)) {
              ch = confusables[(seed + i * 17 + k * 7) % confusables.length];
            } else {
              ch = optCh;
            }
          } else if (confusables.length > 0 && attempt < Math.min(16, confusables.length + 2)) {
            ch = confusables[(seed + attempt * 3 + i * 13 + k * 5) % confusables.length];
          } else {
            const idx = (seed + attempt * 11 + i * 29 + k * 7) % FALLBACK_KANJI_POOL.length;
            ch = FALLBACK_KANJI_POOL[idx];
          }
          if (slot.length === 0 && targetKanjiCount === 1 && ch === targetCore) {
            if (confusables.length > 0) {
              ch = confusables[(seed + attempt + 1) % confusables.length];
            } else {
              const idx = (seed + attempt * 13 + 5) % FALLBACK_KANJI_POOL.length;
              ch = FALLBACK_KANJI_POOL[idx];
            }
          }
          slot += ch;
        }
        pieces.push(slot);
      }

      if (i < targetSkel.innerRaws.length) {
        pieces.push(targetSkel.innerRaws[i]);
      }
    }

    if (targetSkel.trailRaw) pieces.push(targetSkel.trailRaw);

    const candidateLabel = pieces.join('');
    if (
      KANJI_CHAR_RE.test(candidateLabel) &&
      candidateLabel !== targetItem.k &&
      !usedLabels.has(candidateLabel) &&
      !forbiddenNormKs.has(normalizeForAffixCompare(candidateLabel)) &&
      matchesR2KSkeleton(candidateLabel, targetSkel)
    ) {
      return candidateLabel;
    }
  }

  return baseLabel;
}
