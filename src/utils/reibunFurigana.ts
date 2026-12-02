export const REIBUN_FURIGANA_STORAGE_KEY = 'n4kanji_reibun_furigana_v1';

export interface RubySegment {
  text: string;
  ruby?: string;
}

const RUBY_MARKUP_RE = /\{([^|{}]+)\|([^|{}]+)\}/g;

export function loadReibunFuriganaPreference(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(REIBUN_FURIGANA_STORAGE_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function saveReibunFuriganaPreference(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(REIBUN_FURIGANA_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Non-fatal if storage is blocked
  }
}

export function stripFuriganaMarkup(annotated: string): string {
  return annotated.replace(RUBY_MARKUP_RE, '$1');
}

export function parseFuriganaMarkup(annotated: string): RubySegment[] {
  const segments: RubySegment[] = [];
  let lastIndex = 0;
  RUBY_MARKUP_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = RUBY_MARKUP_RE.exec(annotated)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: annotated.slice(lastIndex, match.index) });
    }
    segments.push({ text: match[1], ruby: match[2] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < annotated.length) {
    segments.push({ text: annotated.slice(lastIndex) });
  }

  return segments;
}

export function buildFuriganaIndex(entries: readonly string[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const annotated of entries) {
    const plain = stripFuriganaMarkup(annotated);
    if (!index.has(plain)) {
      index.set(plain, annotated);
    }
  }
  return index;
}

/**
 * Safely masks the target answer span inside a parsed ruby sentence for `ex2k`
 * quizzes so surrounding kanji get furigana while NEVER leaking the blanked word
 * or its reading.
 */
export function maskRubySegmentsForEx2k(
  segments: readonly RubySegment[],
  originalSentence: string,
  targetSurface: string,
  maskedSentence: string
): RubySegment[] {
  if (!targetSurface) return [{ text: maskedSentence }];
  const start = originalSentence.indexOf(targetSurface);
  if (start < 0) return [{ text: maskedSentence }];
  const end = start + targetSurface.length;

  const blankMarker = maskedSentence.slice(
    start,
    maskedSentence.length - (originalSentence.length - end)
  );
  if (!blankMarker) return [{ text: maskedSentence }];

  const result: RubySegment[] = [];
  let cursor = 0;
  let blankInserted = false;

  for (const seg of segments) {
    const segStart = cursor;
    const segEnd = cursor + seg.text.length;
    cursor = segEnd;

    // Completely before or after the blank span
    if (segEnd <= start || segStart >= end) {
      result.push(seg);
      continue;
    }

    // Partially overlaps before start
    if (segStart < start) {
      const before = seg.text.slice(0, start - segStart);
      if (before) {
        // Drop ruby on a split ruby segment so we never leak partial readings
        result.push({ text: before });
      }
    }

    if (!blankInserted) {
      result.push({ text: blankMarker });
      blankInserted = true;
    }

    // Partially overlaps after end
    if (segEnd > end) {
      const after = seg.text.slice(end - segStart);
      if (after) {
        result.push({ text: after });
      }
    }
  }

  if (!blankInserted) return [{ text: maskedSentence }];

  const rebuilt = result.map(s => s.text).join('');
  if (rebuilt !== maskedSentence) {
    return [{ text: maskedSentence }];
  }
  return result;
}

let cachedIndex: Map<string, string> | null = null;
let loadingPromise: Promise<Map<string, string>> | null = null;

export function getLoadedReibunFuriganaIndex(): Map<string, string> | null {
  return cachedIndex;
}

export function loadReibunFuriganaIndex(): Promise<Map<string, string>> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (!loadingPromise) {
    loadingPromise = import('../data/reibunFurigana.json').then(mod => {
      const entries = (mod.default ?? mod) as string[];
      cachedIndex = buildFuriganaIndex(entries);
      return cachedIndex;
    });
  }
  return loadingPromise;
}
