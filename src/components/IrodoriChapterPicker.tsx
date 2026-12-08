import { useState } from 'react';
import { BookOpen, Check, ChevronDown } from 'lucide-react';
import { IRODORI_CHAPTER_NUMBERS } from '../data/irodoriShared';
import type {
  IrodoriBookConfig,
  IrodoriChapterNumber,
  IrodoriKanjiScope,
} from '../types/kanji';
import {
  IRODORI_FIRST_HALF_CHAPTERS,
  IRODORI_SECOND_HALF_CHAPTERS,
  formatIrodoriChapterScopeLabel,
  isAllIrodoriChapters,
  isSameIrodoriChapterSelection,
} from '../utils/irodoriChapterSelection';
import { IRODORI_KANJI_SCOPE_META } from '../utils/irodoriKanjiFilter';

interface IrodoriChapterPickerProps {
  irodoriBook: IrodoriBookConfig;
  selectedChapters: readonly IrodoriChapterNumber[];
  chapterCounts: Record<IrodoriChapterNumber, number>;
  irodoriKanjiScope: IrodoriKanjiScope;
  totalMatchingKotoba: number;
  onToggleChapter: (chapter: IrodoriChapterNumber) => void;
  onSelectChapters: (chapters: readonly IrodoriChapterNumber[]) => void;
  onSelectAllChapters: () => void;
}

export function IrodoriChapterPicker({
  irodoriBook,
  selectedChapters,
  chapterCounts,
  irodoriKanjiScope,
  totalMatchingKotoba,
  onToggleChapter,
  onSelectChapters,
  onSelectAllChapters,
}: IrodoriChapterPickerProps) {
  const [expanded, setExpanded] = useState(true);

  const isAll = isAllIrodoriChapters(selectedChapters);
  const isFirstHalf = isSameIrodoriChapterSelection(
    selectedChapters,
    IRODORI_FIRST_HALF_CHAPTERS
  );
  const isSecondHalf = isSameIrodoriChapterSelection(
    selectedChapters,
    IRODORI_SECOND_HALF_CHAPTERS
  );
  const activeSummary = formatIrodoriChapterScopeLabel(selectedChapters);
  const activeChapterCount = isAll
    ? IRODORI_CHAPTER_NUMBERS.length
    : selectedChapters.length;

  return (
    <div
      id="flashcardChapterPicker"
      className="rounded-2xl border border-white/80 dark:border-slate-700/70 bg-white/76 dark:bg-slate-900/68 backdrop-blur-md p-3 sm:p-3.5 shadow-xs space-y-2.5"
    >
      <div className="flex items-start sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <BookOpen
              className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              Pilih Bab Kotoba
            </span>
          </span>
          <span
            id="flashcardChapterSummary"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] sm:text-xs font-semibold border whitespace-nowrap ${
              isAll
                ? 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                : 'border-teal-300 dark:border-teal-700 bg-teal-50/90 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200'
            }`}
          >
            <span>{activeSummary}</span>
            <span className="font-mono-num opacity-80">
              · {activeChapterCount}/{IRODORI_CHAPTER_NUMBERS.length}
            </span>
          </span>
          <span className="text-[11px] font-mono-num font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
            ({totalMatchingKotoba} kata)
          </span>
          {irodoriKanjiScope !== 'all' ? (
            <span
              className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold whitespace-nowrap ${
                irodoriKanjiScope === 'advanced'
                  ? 'border-violet-200 dark:border-violet-700/80 bg-violet-50 dark:bg-violet-950/80 text-violet-800 dark:text-violet-200'
                  : 'border-teal-200 dark:border-teal-700/80 bg-teal-50 dark:bg-teal-950/80 text-teal-800 dark:text-teal-200'
              }`}
            >
              {IRODORI_KANJI_SCOPE_META[irodoriKanjiScope].label}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isAll && !expanded ? (
            <button
              type="button"
              id="btnFlashcardResetChaptersInline"
              onClick={onSelectAllChapters}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500"
            >
              Semua Bab
            </button>
          ) : null}
          <button
            type="button"
            id="btnToggleFlashcardChapterPicker"
            aria-expanded={expanded}
            aria-controls="flashcardChapterGridPanel"
            onClick={() => setExpanded(prev => !prev)}
            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500"
          >
            <span>{expanded ? 'Sembunyikan' : 'Pilih Bab'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {expanded ? (
        <div id="flashcardChapterGridPanel" className="space-y-2.5 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                id="btnFlashcardAllChapters"
                aria-pressed={isAll}
                onClick={onSelectAllChapters}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500 ${
                  isAll
                    ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                    : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Semua Bab
              </button>
              <button
                type="button"
                id="btnFlashcardFirstHalf"
                aria-pressed={isFirstHalf}
                onClick={() => onSelectChapters(IRODORI_FIRST_HALF_CHAPTERS)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500 ${
                  isFirstHalf
                    ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                    : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Bab 1–9
              </button>
              <button
                type="button"
                id="btnFlashcardSecondHalf"
                aria-pressed={isSecondHalf}
                onClick={() => onSelectChapters(IRODORI_SECOND_HALF_CHAPTERS)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500 ${
                  isSecondHalf
                    ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                    : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Bab 10–18
              </button>
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Ketuk 1 atau beberapa bab untuk digabungkan
            </span>
          </div>

          <div
            id="flashcardChapterGrid"
            role="group"
            aria-label="Pilihan bab kotoba untuk flashcard Irodori"
            className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
          >
            {IRODORI_CHAPTER_NUMBERS.map(ch => {
              const isSelected = selectedChapters.includes(ch);
              const meta = irodoriBook.chapters[ch];
              const count = chapterCounts[ch] ?? 0;

              return (
                <button
                  key={ch}
                  type="button"
                  id={`btnFlashcardChapter-${ch}`}
                  aria-pressed={isSelected}
                  title={`${meta.label}: ${meta.jpTitle} — ${meta.idTitle} (${count} kosakata)`}
                  onClick={() => onToggleChapter(ch)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500 ${
                    isSelected
                      ? 'bg-teal-600 border-teal-600 text-white shadow-xs'
                      : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 hover:border-teal-300 dark:hover:border-teal-700'
                  } ${count === 0 && !isSelected ? 'opacity-60' : ''}`}
                >
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    {isSelected ? (
                      <Check className="w-3 h-3 stroke-[3] shrink-0" aria-hidden="true" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.dotColor }}
                      />
                    )}
                    <span>Bab {ch}</span>
                  </span>
                  <span
                    className={`text-[11px] font-mono-num shrink-0 ${
                      isSelected ? 'text-teal-100' : 'text-slate-400 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
