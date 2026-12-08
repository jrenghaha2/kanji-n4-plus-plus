import type { ReactNode, RefObject } from 'react';
import { HelpCircle } from 'lucide-react';
import type {
  AppDatasetMode,
  IrodoriBookConfig,
  IrodoriBookId,
  IrodoriChapterNumber,
  IrodoriKanjiScope,
  QuizTypeChoice,
} from '../../types/kanji';
import {
  type IrodoriBookChaptersMap,
  getTotalSelectedChaptersCount,
  isCrossBookSelection,
} from '../../utils/irodoriChapterSelection';
import { IRODORI_KANJI_SCOPE_META } from '../../utils/irodoriKanjiFilter';
import { IrodoriChapterPicker } from '../IrodoriChapterPicker';
import { PRESET_COUNTS, QUIZ_TYPE_OPTIONS } from './quizHelpers';

interface QuizSetupViewProps {
  datasetMode: AppDatasetMode;
  irodoriBook: IrodoriBookConfig;
  irodoriKanjiScope?: IrodoriKanjiScope;
  bookChapters: IrodoriBookChaptersMap;
  chapterCountsByBook: Record<IrodoriBookId, Record<IrodoriChapterNumber, number>>;
  quizTypeChoice: QuizTypeChoice;
  showFurigana: boolean;
  activeScopeLabel: string;
  kanjiCount: number;
  modelCount: number;
  totalBank: number;
  hasKanaFilteredModels: boolean;
  disabledPresets: readonly number[];
  customCount: string;
  customInputRef: RefObject<HTMLInputElement | null>;
  onFocusBook: (bookId: IrodoriBookId) => void;
  onToggleChapter: (bookId: IrodoriBookId, ch: IrodoriChapterNumber) => void;
  onSetBookChapters: (
    bookId: IrodoriBookId,
    chapters: readonly IrodoriChapterNumber[]
  ) => void;
  onClearBook: (bookId: IrodoriBookId) => void;
  onResetToFocusedBookAll: () => void;
  onSelectQuizType: (choice: QuizTypeChoice) => void;
  onToggleFurigana: () => void;
  onCustomCountChange: (value: string) => void;
  onStartQuiz: (requested: number | 'all') => void;
  performancePanel: ReactNode;
}

export function QuizSetupView({
  datasetMode,
  irodoriBook,
  irodoriKanjiScope = 'all',
  bookChapters,
  chapterCountsByBook,
  quizTypeChoice,
  showFurigana,
  activeScopeLabel,
  kanjiCount,
  modelCount,
  totalBank,
  hasKanaFilteredModels,
  disabledPresets,
  customCount,
  customInputRef,
  onFocusBook,
  onToggleChapter,
  onSetBookChapters,
  onClearBook,
  onResetToFocusedBookAll,
  onSelectQuizType,
  onToggleFurigana,
  onCustomCountChange,
  onStartQuiz,
  performancePanel,
}: QuizSetupViewProps) {
  const crossBook = datasetMode === 'irodori' && isCrossBookSelection(bookChapters);
  const totalSelectedChapters =
    datasetMode === 'irodori' ? getTotalSelectedChaptersCount(bookChapters) : 0;

  return (
    <section aria-label="Pengaturan Kuis Pilihan Ganda" className="max-w-3xl space-y-6">
      <div className="bg-white/80 dark:bg-slate-900/74 backdrop-blur-xl rounded-2xl border border-white/85 dark:border-slate-700/75 p-6 sm:p-7 space-y-5 shadow-md shadow-rose-950/[0.04] dark:shadow-black/25">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            <span>
              {datasetMode === 'irodori'
                ? crossBook
                  ? 'Kuis Kotoba & Kanji Irodori (Lintas Buku)'
                  : `Kuis Kotoba & Kanji ${irodoriBook.label}`
                : 'Kuis Pilihan Ganda Multi-Model'}
            </span>
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Setiap {datasetMode === 'irodori' ? 'kosakata' : 'kanji'} memiliki hingga 5 variasi
            soal otomatis. Pilihan pengecoh disesuaikan agar{' '}
            <strong className="text-slate-900 dark:text-slate-100">akhiran, pola kana, dan konjugasi</strong>{' '}
            tidak mudah ditebak.
          </p>
        </div>

        {datasetMode === 'irodori' ? (
          <IrodoriChapterPicker
            idPrefix="quiz"
            title="Pilih Bab Materi Kuis"
            accent="indigo"
            collapsible={false}
            defaultExpanded={true}
            focusedBookId={irodoriBook.id}
            bookChapters={bookChapters}
            chapterCountsByBook={chapterCountsByBook}
            irodoriKanjiScope={irodoriKanjiScope}
            totalMatchingKotoba={kanjiCount}
            onFocusBook={onFocusBook}
            onToggleChapter={onToggleChapter}
            onSetBookChapters={onSetBookChapters}
            onClearBook={onClearBook}
            onResetToFocusedBookAll={onResetToFocusedBookAll}
          />
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" id="quizTypeGrid">
          {QUIZ_TYPE_OPTIONS.map(opt => {
            const active = quizTypeChoice === opt.key;
            const optionLabel =
              datasetMode === 'irodori'
                ? opt.key === 'k2m'
                  ? 'Kosakata → Arti'
                  : opt.key === 'm2k'
                    ? 'Arti → Kosakata'
                    : opt.key === 'ex2k'
                      ? 'Contoh Kalimat → Kosakata (Sesuai Konjugasi)'
                      : opt.label
                : opt.label;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSelectQuizType(opt.key)}
                className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  opt.fullWidth ? 'sm:col-span-2' : ''
                } ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-800 dark:text-indigo-200'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="font-jp text-xs font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
                  {opt.short}
                </span>
                <span>{optionLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Bantuan Furigana{' '}
              <span className="font-jp font-semibold text-indigo-700 dark:text-indigo-300">(ふりがな)</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
              Opsional — tampilkan cara baca hiragana di atas kanji pada soal{' '}
              <strong className="text-slate-800 dark:text-slate-100">{datasetMode === 'irodori' ? 'Arti ↔ Kosakata' : 'Arti ↔ Kanji'}</strong>{' '}
              (漢→ID &amp; ID→漢).
            </p>
          </div>
          <button
            type="button"
            id="btnToggleQuizFurigana"
            aria-pressed={showFurigana}
            onClick={onToggleFurigana}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-500 ${
              showFurigana
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {showFurigana ? 'Furigana: Aktif' : 'Furigana: Mati'}
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300">
          Bank soal aktif:{' '}
          <strong className="text-slate-900 dark:text-slate-50 font-mono-num">
            {hasKanaFilteredModels
              ? `${activeScopeLabel} (${totalBank.toLocaleString('id-ID')} soal unik)`
              : `${activeScopeLabel} (${kanjiCount} ${datasetMode === 'irodori' ? 'kosakata' : 'kanji'} × ${modelCount} model = ${totalBank.toLocaleString('id-ID')} soal unik)`}
          </strong>
          {hasKanaFilteredModels
            ? ' · kosakata tanpa kanji & kalimat penuh otomatis dilewati pada model 漢↔あ agar soal selalu relevan.'
            : '.'}
        </p>

        <div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2.5">Pilih jumlah soal:</div>
          <div className="grid grid-cols-3 gap-2.5">
            {PRESET_COUNTS.map(cnt => (
              <button
                key={cnt}
                type="button"
                disabled={cnt > totalBank}
                onClick={() => onStartQuiz(cnt)}
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold font-mono-num transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                {cnt} soal
              </button>
            ))}
            <button
              type="button"
              id="btnQuizAllBank"
              disabled={totalBank === 0}
              onClick={() => onStartQuiz('all')}
              className="min-h-[46px] px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold font-mono-num transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              Semua ({totalBank})
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              ref={customInputRef}
              type="number"
              id="quizCustomCount"
              min={1}
              max={totalBank}
              value={customCount}
              onChange={e => onCustomCountChange(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const parsed = parseInt(customCount, 10);
                  if (parsed >= 1) onStartQuiz(parsed);
                }
              }}
              placeholder={`Atau ketik jumlah soal (1–${totalBank})…`}
              aria-label="Jumlah soal kuis kustom"
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              id="btnStartCustomQuiz"
              disabled={totalBank === 0}
              onClick={() => {
                const parsed = parseInt(customCount, 10);
                if (!parsed || parsed < 1) {
                  customInputRef.current?.focus();
                  return;
                }
                onStartQuiz(parsed);
              }}
              className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              Mulai
            </button>
          </div>

          {totalBank === 0 ? (
            <p className="mt-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
              {datasetMode === 'irodori' && totalSelectedChapters === 0
                ? 'Pilih minimal 1 bab di atas (boleh dari 1 atau beberapa buku) untuk memulai kuis.'
                : irodoriKanjiScope !== 'all'
                  ? `Tidak ada soal untuk filter ${IRODORI_KANJI_SCOPE_META[irodoriKanjiScope].label} pada bab yang dipilih.`
                  : 'Belum ada data kosakata pada pilihan ini untuk dijadikan kuis.'}
            </p>
          ) : disabledPresets.length > 0 ? (
            <p className="mt-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
              Total bank soal pada filter ini adalah {totalBank} soal, sehingga opsi{' '}
              {disabledPresets.join(', ')} dinonaktifkan.
            </p>
          ) : null}
        </div>
      </div>

      {performancePanel}
    </section>
  );
}
