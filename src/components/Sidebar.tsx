import { useMemo } from 'react';
import { BookOpen, Check, FileText, HelpCircle, Layers, ShieldCheck } from 'lucide-react';
import { IRODORI_BOOKS } from '../data/irodoriBooks';
import { IRODORI_CHAPTER_NUMBERS } from '../data/irodoriShared';
import { KANJI, LEVEL_KEYS, LEVELS } from '../data/kanjiData';
import type { UserRole } from '../types/admin';
import type {
  AppDatasetMode,
  AppTab,
  IrodoriBookConfig,
  IrodoriChapterNumber,
  IrodoriKanjiScope,
  LevelFilter,
} from '../types/kanji';
import {
  type IrodoriBookChaptersMap,
  formatCrossBookSelectionLabel,
  getTotalSelectedChaptersCount,
  isCrossBookSelection,
} from '../utils/irodoriChapterSelection';
import {
  IRODORI_KANJI_SCOPE_META,
  matchesIrodoriKanjiScope,
} from '../utils/irodoriKanjiFilter';
import { ROLE_META, isAdminOrAbove } from '../utils/rbac';

interface SidebarProps {
  datasetMode: AppDatasetMode;
  irodoriBook?: IrodoriBookConfig;
  activeTab: AppTab;
  userRole?: UserRole;
  levelFilter: LevelFilter;
  bookChapters: IrodoriBookChaptersMap;
  irodoriKanjiScope?: IrodoriKanjiScope;
  totalMatchingKotoba?: number;
  onSelectTab: (tab: AppTab) => void;
  onSelectLevel: (level: LevelFilter) => void;
  onToggleChapter: (bookId: IrodoriBookConfig['id'], chapter: IrodoriChapterNumber) => void;
  onSelectAllBookChapters: (bookId: IrodoriBookConfig['id']) => void;
}

export function Sidebar({
  datasetMode,
  irodoriBook = IRODORI_BOOKS.dasar1,
  activeTab,
  userRole = 'user',
  levelFilter,
  bookChapters,
  irodoriKanjiScope = 'all',
  totalMatchingKotoba,
  onSelectTab,
  onSelectLevel,
  onToggleChapter,
  onSelectAllBookChapters,
}: SidebarProps) {
  const levelKeys: LevelFilter[] = ['all', ...LEVEL_KEYS];
  const counts: Record<LevelFilter, number> = useMemo(
    () => ({
      all: KANJI.length,
      easy: KANJI.filter(it => it.dif === 'easy').length,
      medium: KANJI.filter(it => it.dif === 'medium').length,
      hard: KANJI.filter(it => it.dif === 'hard').length,
    }),
    []
  );

  const { chapterCounts, filteredIrodoriTotal } = useMemo(() => {
    const map = new Map<IrodoriChapterNumber, number>();
    for (const ch of IRODORI_CHAPTER_NUMBERS) map.set(ch, 0);
    let total = 0;
    for (const it of irodoriBook.data) {
      if (!matchesIrodoriKanjiScope(it, irodoriKanjiScope)) continue;
      total++;
      if (it.chapter) {
        map.set(it.chapter, (map.get(it.chapter) ?? 0) + 1);
      }
    }
    return { chapterCounts: map, filteredIrodoriTotal: total };
  }, [irodoriBook.data, irodoriKanjiScope]);

  const topicGroups = useMemo(() => {
    const groups: { topicJp: string; topicId: string; chapters: IrodoriChapterNumber[] }[] = [];
    for (const ch of IRODORI_CHAPTER_NUMBERS) {
      const meta = irodoriBook.chapters[ch];
      const existing = groups.find(g => g.topicId === meta.topicId);
      if (existing) {
        existing.chapters.push(ch);
      } else {
        groups.push({ topicJp: meta.topicJp, topicId: meta.topicId, chapters: [ch] });
      }
    }
    return groups;
  }, [irodoriBook.chapters]);

  const canAccessAdmin = isAdminOrAbove(userRole);
  const tabs: { key: AppTab; label: string; icon: typeof Layers }[] = [
    { key: 'card', label: 'Kartu', icon: Layers },
    { key: 'list', label: 'Daftar', icon: BookOpen },
    { key: 'quiz', label: 'Kuis', icon: HelpCircle },
    ...(canAccessAdmin
      ? [
          {
            key: 'admin' as const,
            label: ROLE_META[userRole].panelTitle || 'Panel Admin',
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  const selectedChapters = bookChapters[irodoriBook.id];
  const isAllBookChapters = selectedChapters.length === IRODORI_CHAPTER_NUMBERS.length;
  const crossBook = isCrossBookSelection(bookChapters);
  const totalSelectedChapters = getTotalSelectedChaptersCount(bookChapters);
  const crossBookSummaryLabel = formatCrossBookSelectionLabel(bookChapters, crossBook);
  const singleChapterMeta =
    !crossBook && selectedChapters.length === 1 ? irodoriBook.chapters[selectedChapters[0]] : null;
  const selectedChaptersTotal = useMemo(() => {
    if (totalMatchingKotoba !== undefined) return totalMatchingKotoba;
    return selectedChapters.reduce((sum, ch) => sum + (chapterCounts.get(ch) ?? 0), 0);
  }, [totalMatchingKotoba, selectedChapters, chapterCounts]);
  const hasIrodoriData = irodoriBook.data.length > 0;

  return (
    <aside className="lg:sticky lg:top-22 lg:self-start space-y-4">
      <nav
        aria-label="Tampilan utama"
        role="tablist"
        className={`grid ${canAccessAdmin ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} lg:grid-cols-1 gap-1.5 bg-white/58 dark:bg-slate-900/58 backdrop-blur-md border border-white/70 dark:border-slate-700/60 p-1.5 rounded-xl shadow-xs`}
      >
        {tabs.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTab(key)}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center lg:justify-start gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                active
                  ? 'bg-white/95 dark:bg-slate-800/95 text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-slate-50 hover:bg-white/65 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === 'admin' ? (
        <div className="hidden lg:block rounded-xl border border-white/70 dark:border-slate-700/60 bg-white/75 dark:bg-slate-900/72 backdrop-blur-md p-3.5 space-y-1.5">
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {ROLE_META[userRole].panelTitle}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {ROLE_META[userRole].description}
          </p>
        </div>
      ) : datasetMode === 'n4' ? (
        <div>
          <div
            role="tablist"
            aria-label="Level kesulitan"
            className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0"
          >
            {levelKeys.map(key => {
              const active = levelFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectLevel(key)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-between gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    active
                      ? 'bg-slate-900/95 border-slate-900 text-white dark:bg-indigo-600/95 dark:border-indigo-500 dark:text-white shadow-xs'
                      : 'bg-white/75 dark:bg-slate-900/68 backdrop-blur-md border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {key !== 'all' ? (
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: LEVELS[key].dotColor }}
                      />
                    ) : null}
                    <span>{LEVELS[key].label}</span>
                  </span>
                  <span
                    className={`text-xs font-mono-num ${
                      active ? 'text-slate-300 dark:text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {counts[key]}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed px-1">
            {LEVELS[levelFilter].desc}
          </p>
        </div>
      ) : !hasIrodoriData ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1">
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {irodoriBook.label} ({irodoriBook.cefrLevel})
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Belum ada data bab atau kosakata untuk buku ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Mobile: compact multi-select chapter strip only on Daftar (Kartu & Kuis have full inline chapter pickers) */}
          {activeTab === 'list' ? (
            <div className="lg:hidden space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                  Filter Bab ({crossBookSummaryLabel})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {irodoriBook.shortLabel}
                </span>
              </div>

              <div
                role="group"
                aria-label={`Filter Bab ${irodoriBook.label}`}
                className="flex gap-1.5 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  aria-pressed={isAllBookChapters}
                  onClick={() => onSelectAllBookChapters(irodoriBook.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isAllBookChapters
                      ? 'bg-teal-600 border-teal-600 text-white'
                      : 'bg-white/80 dark:bg-slate-900/75 backdrop-blur-md border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span>Semua {irodoriBook.shortLabel}</span>
                  <span className="font-mono-num opacity-80">{filteredIrodoriTotal}</span>
                </button>
                {IRODORI_CHAPTER_NUMBERS.map(ch => {
                  const active = selectedChapters.includes(ch);
                  const meta = irodoriBook.chapters[ch];
                  return (
                    <button
                      key={ch}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onToggleChapter(irodoriBook.id, ch)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-teal-600 border-teal-600 text-white'
                          : 'bg-white/80 dark:bg-slate-900/75 backdrop-blur-md border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {active ? (
                        <Check className="w-3 h-3 stroke-[3] shrink-0" aria-hidden="true" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: meta.dotColor }}
                        />
                      )}
                      <span>{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Desktop: grouped multi-select chapter list per topic */}
          <div className="hidden lg:block space-y-2.5">
            <button
              type="button"
              id="btnIrodoriAllChapters"
              aria-pressed={isAllBookChapters}
              onClick={() => onSelectAllBookChapters(irodoriBook.id)}
              className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-sm font-semibold inline-flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500 ${
                isAllBookChapters
                  ? 'bg-slate-900/95 border-slate-900 text-white dark:bg-teal-600/95 dark:border-teal-500 dark:text-white'
                  : 'bg-white/75 dark:bg-slate-900/68 backdrop-blur-md border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800/80'
              }`}
            >
              <span>Semua Bab {irodoriBook.shortLabel}</span>
              <span
                className={`text-xs font-mono-num ${
                  isAllBookChapters ? 'text-slate-300 dark:text-teal-100' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {filteredIrodoriTotal}
              </span>
            </button>

            <div className="flex items-center justify-between px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>{irodoriBook.shortLabel} · pilih bab</span>
              <span className="font-bold text-teal-700 dark:text-teal-300 font-mono-num">
                {selectedChapters.length}/18
              </span>
            </div>

            <div
              role="group"
              aria-label={`Daftar Bab ${irodoriBook.label}`}
              className="max-h-[calc(100vh-23rem)] overflow-y-auto pr-1 space-y-3"
            >
              {topicGroups.map(group => (
                <div key={group.topicId} className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {group.topicId} · <span className="font-jp">{group.topicJp}</span>
                  </div>
                  {group.chapters.map(ch => {
                    const active = selectedChapters.includes(ch);
                    const meta = irodoriBook.chapters[ch];
                    return (
                      <button
                        key={ch}
                        type="button"
                        id={`btnSidebarIrodoriChapter-${ch}`}
                        aria-pressed={active}
                        onClick={() => onToggleChapter(irodoriBook.id, ch)}
                        className={`w-full px-3 py-2 rounded-xl border text-left transition-colors flex items-start justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-500 ${
                          active
                            ? 'bg-teal-600/95 border-teal-600 text-white shadow-xs'
                            : 'bg-white/75 dark:bg-slate-900/68 backdrop-blur-md border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <span className="flex items-start gap-2 min-w-0">
                          {active ? (
                            <span
                              aria-hidden="true"
                              className="w-4 h-4 rounded-md bg-white/25 text-white inline-flex items-center justify-center shrink-0 mt-0.5"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5"
                              style={{ backgroundColor: meta.dotColor }}
                            />
                          )}
                          <span className="min-w-0">
                            <span className="block text-xs font-bold">
                              {meta.label} · {meta.idTitle}
                            </span>
                            <span
                              className={`block text-[11px] font-jp truncate ${
                                active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {meta.jpTitle}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`text-xs font-mono-num shrink-0 mt-0.5 ${
                            active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {chapterCounts.get(ch) ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="hidden lg:block rounded-xl border border-white/75 dark:border-slate-700/70 bg-white/75 dark:bg-slate-900/70 backdrop-blur-md p-3 space-y-1.5">
            {singleChapterMeta ? (
              <>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {irodoriBook.shortLabel} · {singleChapterMeta.label}: {singleChapterMeta.idTitle}
                </div>
                <div className="text-xs font-jp text-teal-700 dark:text-teal-300 font-semibold">
                  {singleChapterMeta.jpTitle}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Topik: {singleChapterMeta.topicId} ({singleChapterMeta.topicJp})
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {crossBookSummaryLabel}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {totalSelectedChapters > 0
                    ? `Menggabungkan ${totalSelectedChapters} bab (${selectedChaptersTotal} kosakata${
                        irodoriKanjiScope !== 'all'
                          ? ` · ${IRODORI_KANJI_SCOPE_META[irodoriKanjiScope].label}`
                          : ''
                      }).`
                    : 'Pilih minimal 1 bab untuk menampilkan kosakata.'}
                </p>
              </>
            )}
            {irodoriBook.pdfPath ? (
              <a
                href={irodoriBook.pdfPath}
                target="_blank"
                rel="noopener noreferrer"
                className="pt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:text-teal-800 dark:hover:text-teal-200 hover:underline"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Buka Daftar Kosakata {irodoriBook.shortLabel} (PDF)</span>
              </a>
            ) : null}
          </div>
        </div>
      )}
    </aside>
  );
}
