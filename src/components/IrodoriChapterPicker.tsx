import { useEffect, useState } from 'react';
import { BookOpen, Check, ChevronDown, X } from 'lucide-react';
import { IRODORI_BOOKS, IRODORI_BOOK_ORDER } from '../data/irodoriBooks';
import { IRODORI_CHAPTER_NUMBERS } from '../data/irodoriShared';
import type {
  IrodoriBookId,
  IrodoriChapterNumber,
  IrodoriKanjiScope,
} from '../types/kanji';
import {
  IRODORI_FIRST_HALF_CHAPTERS,
  IRODORI_SECOND_HALF_CHAPTERS,
  type IrodoriBookChaptersMap,
  getBookSelectionSummaries,
  getTotalSelectedChaptersCount,
  isCrossBookSelection,
} from '../utils/irodoriChapterSelection';
import { IRODORI_KANJI_SCOPE_META } from '../utils/irodoriKanjiFilter';

interface IrodoriChapterPickerProps {
  idPrefix?: string;
  title?: string;
  accent?: 'teal' | 'indigo';
  collapsible?: boolean;
  defaultExpanded?: boolean;
  focusedBookId: IrodoriBookId;
  bookChapters: IrodoriBookChaptersMap;
  chapterCountsByBook: Record<IrodoriBookId, Record<IrodoriChapterNumber, number>>;
  irodoriKanjiScope: IrodoriKanjiScope;
  totalMatchingKotoba: number;
  onFocusBook?: (bookId: IrodoriBookId) => void;
  onToggleChapter: (bookId: IrodoriBookId, chapter: IrodoriChapterNumber) => void;
  onSetBookChapters: (
    bookId: IrodoriBookId,
    chapters: readonly IrodoriChapterNumber[]
  ) => void;
  onClearBook: (bookId: IrodoriBookId) => void;
  onResetToFocusedBookAll?: () => void;
}

function isExactChapterSet(
  selected: readonly IrodoriChapterNumber[],
  target: readonly IrodoriChapterNumber[]
): boolean {
  if (selected.length !== target.length) return false;
  for (let i = 0; i < target.length; i++) {
    if (selected[i] !== target[i]) return false;
  }
  return true;
}

export function IrodoriChapterPicker({
  idPrefix = 'flashcard',
  title = 'Pilih Bab Kotoba',
  accent = 'teal',
  collapsible = true,
  defaultExpanded = true,
  focusedBookId,
  bookChapters,
  chapterCountsByBook,
  irodoriKanjiScope,
  totalMatchingKotoba,
  onFocusBook,
  onToggleChapter,
  onSetBookChapters,
  onClearBook,
  onResetToFocusedBookAll,
}: IrodoriChapterPickerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [editingBookId, setEditingBookId] = useState<IrodoriBookId>(focusedBookId);

  useEffect(() => {
    setEditingBookId(focusedBookId);
  }, [focusedBookId]);

  const handleSelectEditingBook = (bookId: IrodoriBookId) => {
    setEditingBookId(bookId);
    onFocusBook?.(bookId);
  };

  const editingBook = IRODORI_BOOKS[editingBookId];
  const editingSelected = bookChapters[editingBookId];
  const editingCounts = chapterCountsByBook[editingBookId];
  const summaries = getBookSelectionSummaries(bookChapters);
  const totalSelectedChapters = getTotalSelectedChaptersCount(bookChapters);
  const crossBook = isCrossBookSelection(bookChapters);

  const isEditingAll = editingSelected.length === IRODORI_CHAPTER_NUMBERS.length;
  const isEditingFirstHalf = isExactChapterSet(editingSelected, IRODORI_FIRST_HALF_CHAPTERS);
  const isEditingSecondHalf = isExactChapterSet(editingSelected, IRODORI_SECOND_HALF_CHAPTERS);
  const isEditingEmpty = editingSelected.length === 0;

  const isIndigo = accent === 'indigo';
  const activeBtnClass = isIndigo
    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
    : 'bg-teal-600 border-teal-600 text-white shadow-xs';
  const activeSubTextClass = isIndigo ? 'text-indigo-100' : 'text-teal-100';
  const iconColorClass = isIndigo
    ? 'text-indigo-600 dark:text-indigo-400'
    : 'text-teal-700 dark:text-teal-400';
  const focusRingClass = isIndigo
    ? 'focus-visible:outline-indigo-500'
    : 'focus-visible:outline-teal-500';
  const chipClass = isIndigo
    ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-200'
    : 'border-teal-300 dark:border-teal-700 bg-teal-50/90 dark:bg-teal-950/70 text-teal-800 dark:text-teal-200';

  const isPanelVisible = !collapsible || expanded;

  return (
    <div
      id={`${idPrefix}ChapterPicker`}
      className="rounded-2xl border border-white/80 dark:border-slate-700/70 bg-white/76 dark:bg-slate-900/68 backdrop-blur-md p-3 sm:p-4 shadow-xs space-y-2.5"
    >
      {/* Top header + active cross-book summary */}
      <div className="flex items-start sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <BookOpen className={`w-4 h-4 shrink-0 ${iconColorClass}`} aria-hidden="true" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              {title}
            </span>
          </span>

          {crossBook ? (
            <span
              id={`${idPrefix}CrossBookBadge`}
              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold whitespace-nowrap ${chipClass}`}
            >
              Lintas Buku · {summaries.length} buku
            </span>
          ) : null}

          <span
            id={`${idPrefix}ChapterTotalCount`}
            className="text-[11px] sm:text-xs font-mono-num font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
          >
            {totalSelectedChapters} bab · {totalMatchingKotoba.toLocaleString('id-ID')} kata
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
          {collapsible ? (
            <button
              type="button"
              id={`btnToggle${idPrefix}ChapterPicker`}
              aria-expanded={expanded}
              aria-controls={`${idPrefix}ChapterGridPanel`}
              onClick={() => setExpanded(prev => !prev)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 ${focusRingClass}`}
            >
              <span>{expanded ? 'Sembunyikan' : 'Pilih Bab'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>
      </div>

      {/* Active per-book summary chips */}
      <div
        id={`${idPrefix}ChapterSummary`}
        className="flex flex-wrap items-center gap-1.5"
      >
        {summaries.length === 0 ? (
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <span>Belum ada bab dipilih.</span>
            {onResetToFocusedBookAll ? (
              <button
                type="button"
                onClick={onResetToFocusedBookAll}
                className="underline hover:no-underline cursor-pointer"
              >
                Pilih semua {editingBook.shortLabel}
              </button>
            ) : null}
          </span>
        ) : (
          summaries.map(summary => (
            <span
              key={summary.bookId}
              className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-lg text-[11px] sm:text-xs font-semibold border whitespace-nowrap ${chipClass}`}
            >
              <button
                type="button"
                onClick={() => handleSelectEditingBook(summary.bookId)}
                className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                title={`Lihat pilihan bab ${summary.label}`}
              >
                <span className="font-bold">{summary.shortLabel}:</span>
                <span>{summary.rangeLabel}</span>
              </button>
              <button
                type="button"
                aria-label={`Hapus semua bab terpilih dari ${summary.label}`}
                onClick={() => onClearBook(summary.bookId)}
                className="w-4 h-4 rounded-md inline-flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/15 cursor-pointer transition-colors"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          ))
        )}
      </div>

      {isPanelVisible ? (
        <div
          id={`${idPrefix}ChapterGridPanel`}
          className="space-y-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/70"
        >
          {/* Compact 3-book tabs inside the picker so users can combine chapters across books effortlessly */}
          <div
            role="tablist"
            aria-label="Pilih buku Irodori untuk mengatur bab (bisa gabung lintas buku)"
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 p-1"
          >
            {IRODORI_BOOK_ORDER.map(bookId => {
              const book = IRODORI_BOOKS[bookId];
              const isTabActive = editingBookId === bookId;
              const selectedCount = bookChapters[bookId].length;
              return (
                <button
                  key={bookId}
                  type="button"
                  id={`btn${idPrefix}BookTab-${bookId}`}
                  role="tab"
                  aria-selected={isTabActive}
                  onClick={() => handleSelectEditingBook(bookId)}
                  className={`min-h-[36px] px-2 py-1 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 ${focusRingClass} ${
                    isTabActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <span>{book.shortLabel}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-num leading-none ${
                      selectedCount > 0
                        ? isIndigo
                          ? 'bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-200'
                          : 'bg-teal-100 dark:bg-teal-900/70 text-teal-800 dark:text-teal-200'
                        : 'bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {selectedCount}/18
                  </span>
                </button>
              );
            })}
          </div>

          {/* Per-book quick actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                id={`btn${idPrefix}AllChapters`}
                aria-pressed={isEditingAll}
                onClick={() => onSetBookChapters(editingBookId, IRODORI_CHAPTER_NUMBERS)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 ${focusRingClass} ${
                  isEditingAll
                    ? activeBtnClass
                    : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Semua ({editingBook.shortLabel})
              </button>
              <button
                type="button"
                id={`btn${idPrefix}FirstHalf`}
                aria-pressed={isEditingFirstHalf}
                onClick={() => onSetBookChapters(editingBookId, IRODORI_FIRST_HALF_CHAPTERS)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 ${focusRingClass} ${
                  isEditingFirstHalf
                    ? activeBtnClass
                    : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Bab 1–9
              </button>
              <button
                type="button"
                id={`btn${idPrefix}SecondHalf`}
                aria-pressed={isEditingSecondHalf}
                onClick={() => onSetBookChapters(editingBookId, IRODORI_SECOND_HALF_CHAPTERS)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 ${focusRingClass} ${
                  isEditingSecondHalf
                    ? activeBtnClass
                    : 'bg-white/85 dark:bg-slate-900/75 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Bab 10–18
              </button>
              <button
                type="button"
                id={`btn${idPrefix}ClearBook`}
                disabled={isEditingEmpty}
                onClick={() => onClearBook(editingBookId)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900/75 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-700 dark:hover:text-rose-300 hover:border-rose-200 dark:hover:border-rose-800 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Kosongkan
              </button>
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Pindah tab buku di atas untuk gabung bab lintas buku
            </span>
          </div>

          {/* Bab 1-18 grid for the currently viewed book tab */}
          <div
            id={`${idPrefix}ChapterGrid`}
            role="group"
            aria-label={`Pilihan bab ${editingBook.label}`}
            className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
          >
            {IRODORI_CHAPTER_NUMBERS.map(ch => {
              const isSelected = editingSelected.includes(ch);
              const meta = editingBook.chapters[ch];
              const count = editingCounts[ch] ?? 0;

              return (
                <button
                  key={`${editingBookId}-${ch}`}
                  type="button"
                  id={`btn${idPrefix}Chapter-${editingBookId}-${ch}`}
                  aria-pressed={isSelected}
                  title={`${editingBook.shortLabel} · ${meta.label}: ${meta.jpTitle} — ${meta.idTitle} (${count} kosakata)`}
                  onClick={() => onToggleChapter(editingBookId, ch)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 ${focusRingClass} ${
                    isSelected
                      ? activeBtnClass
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
                      isSelected ? activeSubTextClass : 'text-slate-400 dark:text-slate-400'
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
