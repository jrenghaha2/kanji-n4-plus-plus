import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IRODORI_BOOKS, IRODORI_BOOK_ORDER } from '../data/irodoriBooks';
import { KANJI, LEVELS } from '../data/kanjiData';
import type { LiveQuizQuestionSnapshot, QuizLiveState } from '../types/admin';
import type {
  AppDatasetMode,
  IrodoriBookConfig,
  IrodoriBookId,
  IrodoriChapterNumber,
  IrodoriKanjiScope,
  KanjiEntry,
  LevelFilter,
  QuizAnswerSnapshot,
  QuizDatasetId,
  QuizOption,
  QuizQuestion,
  QuizRecord,
  QuizSessionHistoryEntry,
  QuizTypeChoice,
} from '../types/kanji';
import {
  type IrodoriBookChaptersMap,
  clearBookInMap,
  countKotobaPerChapterAllBooks,
  createSingleBookChaptersMap,
  formatCrossBookSelectionLabel,
  getActiveIrodoriBookIds,
  getIrodoriBookIdFromEntryId,
  isCrossBookSelection,
  isSameBookChaptersMap,
  setBookChaptersInMap,
  toggleChapterInBookMap,
} from '../utils/irodoriChapterSelection';
import {
  IRODORI_KANJI_SCOPE_META,
  matchesIrodoriKanjiScope,
} from '../utils/irodoriKanjiFilter';
import {
  buildQuizBank,
  buildQuizSession,
  getActiveTypeKeys,
  getPoolIndices,
} from '../utils/quizEngine';
import {
  QUIZ_HISTORY_KEY,
  buildQuizAnswerSnapshots,
  clearQuizHistory,
  computeQuizPerformanceStats,
  loadQuizHistory,
  recordQuizSession,
} from '../utils/quizStats';
import { QuizResultView } from './quiz/QuizResultView';
import { QuizRunView } from './quiz/QuizRunView';
import { QuizSetupView } from './quiz/QuizSetupView';
import { QuizStatsPanel } from './quiz/QuizStatsPanel';
import {
  PRESET_COUNTS,
  loadFuriganaPreference,
  saveFuriganaPreference,
} from './quiz/quizHelpers';

const ALL_IRODORI_DATASET_ENTRIES: readonly KanjiEntry[] = IRODORI_BOOK_ORDER.flatMap(
  id => IRODORI_BOOKS[id].data
);

export interface RecordQuizSessionInput {
  level: LevelFilter;
  scopeLabel?: string;
  chapters?: IrodoriChapterNumber[];
  mode: QuizTypeChoice;
  correct: number;
  total: number;
  answers?: QuizAnswerSnapshot[];
}

export interface QuizStartedEventInput {
  datasetId: QuizDatasetId;
  scopeLabel: string;
  mode: QuizTypeChoice;
  totalQuestions: number;
}

interface QuizPanelProps {
  datasetMode?: AppDatasetMode;
  irodoriBook?: IrodoriBookConfig;
  bookChapters?: IrodoriBookChaptersMap;
  chapterCountsByBook?: Record<IrodoriBookId, Record<IrodoriChapterNumber, number>>;
  levelFilter: LevelFilter;
  irodoriKanjiScope?: IrodoriKanjiScope;
  modalOpen: boolean;
  showReibunFurigana?: boolean;
  quizHistory?: QuizSessionHistoryEntry[];
  cloudSyncEnabled?: boolean;
  quizHistorySyncing?: boolean;
  onFocusBook?: (bookId: IrodoriBookId) => void;
  onToggleChapter?: (bookId: IrodoriBookId, chapter: IrodoriChapterNumber) => void;
  onSetBookChapters?: (
    bookId: IrodoriBookId,
    chapters: readonly IrodoriChapterNumber[]
  ) => void;
  onClearBook?: (bookId: IrodoriBookId) => void;
  onResetToFocusedBookAll?: () => void;
  onRecordQuizSession?: (datasetId: QuizDatasetId, input: RecordQuizSessionInput) => void;
  onClearQuizHistory?: (datasetId: QuizDatasetId) => void;
  onQuizLiveStateChange?: (state: QuizLiveState | null) => void;
  onQuizStarted?: (input: QuizStartedEventInput) => void;
}

type QuizStage = 'setup' | 'run' | 'result';

export function QuizPanel({
  datasetMode = 'n4',
  irodoriBook = IRODORI_BOOKS.dasar1,
  bookChapters: controlledBookChapters,
  chapterCountsByBook: providedChapterCountsByBook,
  levelFilter,
  irodoriKanjiScope = 'all',
  modalOpen,
  showReibunFurigana = false,
  quizHistory: controlledQuizHistory,
  cloudSyncEnabled = false,
  quizHistorySyncing = false,
  onFocusBook,
  onToggleChapter,
  onSetBookChapters,
  onClearBook,
  onResetToFocusedBookAll,
  onRecordQuizSession,
  onClearQuizHistory,
  onQuizLiveStateChange,
  onQuizStarted,
}: QuizPanelProps) {
  const [localBookChapters, setLocalBookChapters] = useState<IrodoriBookChaptersMap>(() =>
    controlledBookChapters ?? createSingleBookChaptersMap(irodoriBook.id)
  );
  const effectiveBookChapters = controlledBookChapters ?? localBookChapters;

  const isCrossBook =
    datasetMode === 'irodori' && isCrossBookSelection(effectiveBookChapters);
  const activeBookIds = useMemo(
    () => (datasetMode === 'irodori' ? getActiveIrodoriBookIds(effectiveBookChapters) : []),
    [datasetMode, effectiveBookChapters]
  );

  const primaryBookId: IrodoriBookId = useMemo(() => {
    if (activeBookIds.length === 1) return activeBookIds[0];
    if (activeBookIds.includes(irodoriBook.id)) return irodoriBook.id;
    return activeBookIds[0] ?? irodoriBook.id;
  }, [activeBookIds, irodoriBook.id]);

  const activeDataset: readonly KanjiEntry[] = useMemo(() => {
    if (datasetMode !== 'irodori') return KANJI;
    return isCrossBook ? ALL_IRODORI_DATASET_ENTRIES : IRODORI_BOOKS[primaryBookId].data;
  }, [datasetMode, isCrossBook, primaryBookId]);

  const activeDatasetId: QuizDatasetId =
    datasetMode === 'irodori' ? primaryBookId : 'n4';
  const historyStorageKey =
    datasetMode === 'irodori' ? IRODORI_BOOKS[primaryBookId].quizHistoryKey : QUIZ_HISTORY_KEY;

  const chapterCountsByBook = useMemo(
    () => providedChapterCountsByBook ?? countKotobaPerChapterAllBooks(irodoriKanjiScope),
    [providedChapterCountsByBook, irodoriKanjiScope]
  );

  const quizEntryFilter = useMemo<((item: KanjiEntry) => boolean) | undefined>(() => {
    if (datasetMode !== 'irodori') return undefined;
    const chapterSets: Record<IrodoriBookId, Set<IrodoriChapterNumber>> = {
      pemula: new Set(effectiveBookChapters.pemula),
      dasar1: new Set(effectiveBookChapters.dasar1),
      dasar2: new Set(effectiveBookChapters.dasar2),
    };
    return (item: KanjiEntry) => {
      if (irodoriKanjiScope !== 'all' && !matchesIrodoriKanjiScope(item, irodoriKanjiScope)) {
        return false;
      }
      if (item.chapter === undefined) return false;
      const bId = getIrodoriBookIdFromEntryId(item.id);
      if (!bId) return false;
      return chapterSets[bId].has(item.chapter);
    };
  }, [datasetMode, effectiveBookChapters, irodoriKanjiScope]);

  const activeChapterFilter: 'all' | undefined =
    datasetMode === 'irodori' ? 'all' : undefined;

  const activeScopeLabel =
    datasetMode === 'irodori'
      ? `${formatCrossBookSelectionLabel(effectiveBookChapters, isCrossBook)}${
          irodoriKanjiScope !== 'all'
            ? ` · ${IRODORI_KANJI_SCOPE_META[irodoriKanjiScope].label}`
            : ''
        }`
      : `Level ${LEVELS[levelFilter].label}`;

  const [stage, setStage] = useState<QuizStage>('setup');
  const [quizTypeChoice, setQuizTypeChoice] = useState<QuizTypeChoice>('random');
  const [customCount, setCustomCount] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [pos, setPos] = useState(0);
  const [wrongList, setWrongList] = useState<QuizRecord[]>([]);
  const [rightList, setRightList] = useState<QuizRecord[]>([]);
  const [locked, setLocked] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [wrongFeedback, setWrongFeedback] = useState<QuizRecord | null>(null);
  const [liveAnsweredLog, setLiveAnsweredLog] = useState<LiveQuizQuestionSnapshot[]>([]);
  const [showFurigana, setShowFurigana] = useState<boolean>(() => loadFuriganaPreference());

  const [localQuizHistory, setLocalQuizHistory] = useState<QuizSessionHistoryEntry[]>(
    () => controlledQuizHistory ?? loadQuizHistory(undefined, historyStorageKey)
  );
  const quizHistory = controlledQuizHistory ?? localQuizHistory;
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [historyModalSessionId, setHistoryModalSessionId] = useState<string | null>(null);
  const [historyAnswerFilter, setHistoryAnswerFilter] = useState<'all' | 'wrong' | 'right'>('all');

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const customInputRef = useRef<HTMLInputElement>(null);
  const sessionSavedRef = useRef(false);
  const prevChaptersRef = useRef<IrodoriBookChaptersMap>(effectiveBookChapters);
  const activeSessionMetaRef = useRef<{
    datasetId: QuizDatasetId;
    level: LevelFilter;
    scopeLabel: string;
    chapters?: IrodoriChapterNumber[];
    mode: QuizTypeChoice;
    storageKey: string;
  }>({
    datasetId: activeDatasetId,
    level: levelFilter,
    scopeLabel: activeScopeLabel,
    chapters:
      datasetMode === 'irodori' && !isCrossBook
        ? [...effectiveBookChapters[primaryBookId]]
        : undefined,
    mode: quizTypeChoice,
    storageKey: historyStorageKey,
  });

  useEffect(() => {
    if (controlledQuizHistory === undefined) {
      setLocalQuizHistory(loadQuizHistory(undefined, historyStorageKey));
    }
    setConfirmClearHistory(false);
    setHistoryModalSessionId(null);
  }, [historyStorageKey, controlledQuizHistory]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Reset running quiz back to setup when dataset mode, level filter, or kanji scope changes
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStage('setup');
    setLocked(false);
    setSelectedIdx(null);
    setWrongFeedback(null);
    setLiveAnsweredLog([]);
  }, [datasetMode, levelFilter, irodoriKanjiScope]);

  // If bookChapters changes while a quiz is already running/finished, reset cleanly to setup
  useEffect(() => {
    if (!isSameBookChaptersMap(prevChaptersRef.current, effectiveBookChapters)) {
      prevChaptersRef.current = effectiveBookChapters;
      if (stage !== 'setup') {
        if (timerRef.current) clearTimeout(timerRef.current);
        setStage('setup');
        setLocked(false);
        setSelectedIdx(null);
        setWrongFeedback(null);
        setLiveAnsweredLog([]);
      }
    }
  }, [effectiveBookChapters, stage]);

  const toggleFurigana = useCallback(() => {
    setShowFurigana(prev => {
      const next = !prev;
      saveFuriganaPreference(next);
      return next;
    });
  }, []);

  const handleToggleChapter = useCallback(
    (bookId: IrodoriBookId, ch: IrodoriChapterNumber) => {
      if (onToggleChapter) {
        onToggleChapter(bookId, ch);
      } else {
        setLocalBookChapters(prev => toggleChapterInBookMap(prev, bookId, ch));
      }
    },
    [onToggleChapter]
  );

  const handleSetBookChapters = useCallback(
    (bookId: IrodoriBookId, chapters: readonly IrodoriChapterNumber[]) => {
      if (onSetBookChapters) {
        onSetBookChapters(bookId, chapters);
      } else {
        setLocalBookChapters(prev => setBookChaptersInMap(prev, bookId, chapters));
      }
    },
    [onSetBookChapters]
  );

  const handleClearBook = useCallback(
    (bookId: IrodoriBookId) => {
      if (onClearBook) {
        onClearBook(bookId);
      } else {
        setLocalBookChapters(prev => clearBookInMap(prev, bookId));
      }
    },
    [onClearBook]
  );

  const handleResetToFocusedBookAll = useCallback(() => {
    if (onResetToFocusedBookAll) {
      onResetToFocusedBookAll();
    } else {
      setLocalBookChapters(createSingleBookChaptersMap(irodoriBook.id));
    }
  }, [onResetToFocusedBookAll, irodoriBook.id]);

  const handleFocusBook = useCallback(
    (bookId: IrodoriBookId) => {
      onFocusBook?.(bookId);
    },
    [onFocusBook]
  );

  // Persist completed quiz session once when transitioning to result stage
  useEffect(() => {
    if (stage !== 'result' || sessionSavedRef.current) return;
    const answered = rightList.length + wrongList.length;
    if (answered <= 0) return;
    sessionSavedRef.current = true;
    const { datasetId, level, scopeLabel, chapters, mode, storageKey } =
      activeSessionMetaRef.current;
    const answers = buildQuizAnswerSnapshots(rightList, wrongList);
    const input: RecordQuizSessionInput = {
      level,
      scopeLabel,
      ...(chapters ? { chapters } : {}),
      mode,
      correct: rightList.length,
      total: answered,
      answers,
    };
    if (onRecordQuizSession) {
      onRecordQuizSession(datasetId, input);
    } else {
      setLocalQuizHistory(prev => recordQuizSession(prev, input, undefined, storageKey));
    }
  }, [stage, rightList, wrongList, onRecordQuizSession]);

  // Report live quiz progress (including current question, choices A-D, chosen answer, and answered log)
  useEffect(() => {
    if (!onQuizLiveStateChange) return;
    const currentQ = stage === 'run' ? questions[pos] : undefined;
    const currentQuestionSnapshot: LiveQuizQuestionSnapshot | null = currentQ
      ? {
          no: pos + 1,
          type: currentQ.type,
          itemId: currentQ.item.id,
          optionIds: currentQ.options.map(o => o.item.id),
          chosenIdx: selectedIdx !== null ? selectedIdx : -1,
        }
      : null;

    onQuizLiveStateChange({
      inProgress: stage === 'run',
      stage,
      currentQuestion: stage === 'run' ? Math.min(pos + 1, questions.length) : 0,
      totalQuestions: stage === 'run' ? questions.length : 0,
      correctCount: stage === 'run' ? rightList.length : 0,
      mode: stage === 'run' ? activeSessionMetaRef.current.mode : '',
      datasetId: activeDatasetId,
      scopeLabel:
        stage === 'run' || stage === 'result'
          ? activeSessionMetaRef.current.scopeLabel
          : activeScopeLabel,
      currentQuestionSnapshot,
      answeredLog: stage === 'run' || stage === 'result' ? liveAnsweredLog : [],
    });
  }, [
    onQuizLiveStateChange,
    stage,
    pos,
    questions,
    selectedIdx,
    rightList.length,
    liveAnsweredLog,
    activeDatasetId,
    activeScopeLabel,
  ]);

  useEffect(() => {
    return () => {
      onQuizLiveStateChange?.(null);
    };
  }, [onQuizLiveStateChange]);

  const performanceStats = useMemo(
    () => computeQuizPerformanceStats(quizHistory),
    [quizHistory]
  );

  const kanjiCount = useMemo(
    () => getPoolIndices(levelFilter, activeDataset, activeChapterFilter, quizEntryFilter).length,
    [levelFilter, activeDataset, activeChapterFilter, quizEntryFilter]
  );
  const modelCount = getActiveTypeKeys(quizTypeChoice).length;
  const totalBank = useMemo(
    () =>
      buildQuizBank(
        levelFilter,
        quizTypeChoice,
        activeDataset,
        activeChapterFilter,
        quizEntryFilter
      ).length,
    [levelFilter, quizTypeChoice, activeDataset, activeChapterFilter, quizEntryFilter]
  );
  const hasKanaFilteredModels = totalBank < kanjiCount * modelCount;
  const disabledPresets = PRESET_COUNTS.filter(c => c > totalBank);

  const startQuiz = useCallback(
    (requested: number | 'all') => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const session = buildQuizSession(
        levelFilter,
        quizTypeChoice,
        requested,
        activeDataset,
        Math.random,
        activeChapterFilter,
        quizEntryFilter
      );
      if (!session.length) return;
      sessionSavedRef.current = false;
      activeSessionMetaRef.current = {
        datasetId: activeDatasetId,
        level: levelFilter,
        scopeLabel: activeScopeLabel,
        chapters:
          datasetMode === 'irodori' && !isCrossBook
            ? [...effectiveBookChapters[primaryBookId]]
            : undefined,
        mode: quizTypeChoice,
        storageKey: historyStorageKey,
      };
      setConfirmClearHistory(false);
      setQuestions(session);
      setPos(0);
      setWrongList([]);
      setRightList([]);
      setLocked(false);
      setSelectedIdx(null);
      setWrongFeedback(null);
      setLiveAnsweredLog([]);
      setStage('run');
      onQuizStarted?.({
        datasetId: activeDatasetId,
        scopeLabel: activeScopeLabel,
        mode: quizTypeChoice,
        totalQuestions: session.length,
      });
    },
    [
      activeDatasetId,
      datasetMode,
      isCrossBook,
      effectiveBookChapters,
      primaryBookId,
      levelFilter,
      quizTypeChoice,
      activeDataset,
      activeChapterFilter,
      quizEntryFilter,
      activeScopeLabel,
      historyStorageKey,
      onQuizStarted,
    ]
  );

  const advanceToNextQuestion = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setLocked(false);
    setSelectedIdx(null);
    setWrongFeedback(null);
    if (pos + 1 < questions.length) {
      setPos(p => p + 1);
    } else {
      setStage('result');
    }
  }, [pos, questions.length]);

  const handleAnswer = useCallback(
    (optObj: QuizOption, optIdx: number) => {
      if (locked) return;
      const q = questions[pos];
      if (!q) return;

      setLocked(true);
      setSelectedIdx(optIdx);

      const liveSnap: LiveQuizQuestionSnapshot = {
        no: pos + 1,
        type: q.type,
        itemId: q.item.id,
        optionIds: q.options.map(o => o.item.id),
        chosenIdx: optIdx,
      };
      setLiveAnsweredLog(prev => [...prev, liveSnap]);

      const isCorrect = optObj.item.id === q.item.id;
      const rec: QuizRecord = {
        no: pos + 1,
        item: q.item,
        type: q.type,
        exMeta: q.exMeta,
        chosen: optObj.item,
        chosenLabel: optObj.label,
      };

      if (isCorrect) {
        setRightList(prev => [...prev, rec]);
        setWrongFeedback(null);
        timerRef.current = setTimeout(() => {
          setLocked(false);
          setSelectedIdx(null);
          if (pos + 1 < questions.length) {
            setPos(p => p + 1);
          } else {
            setStage('result');
          }
        }, 420);
      } else {
        setWrongList(prev => [...prev, rec]);
        setWrongFeedback(rec);
      }
    },
    [locked, pos, questions]
  );

  // Keyboard shortcuts A-D or 1-4 while quiz is running, plus Enter/Space to continue after wrong feedback
  useEffect(() => {
    if (stage !== 'run' || modalOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (wrongFeedback && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceToNextQuestion();
        return;
      }

      let optIdx = -1;
      if (/^[1-4]$/.test(e.key)) {
        optIdx = Number(e.key) - 1;
      } else if (/^[a-dA-D]$/.test(e.key)) {
        optIdx = e.key.toUpperCase().charCodeAt(0) - 65;
      }

      if (optIdx >= 0 && !locked) {
        const q = questions[pos];
        const opt = q?.options[optIdx];
        if (opt) {
          e.preventDefault();
          handleAnswer(opt, optIdx);
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [stage, modalOpen, locked, wrongFeedback, questions, pos, handleAnswer, advanceToNextQuestion]);

  const openAnswerHistoryModal = useCallback(
    (sessionId?: string) => {
      const targetId = sessionId ?? quizHistory[0]?.id ?? null;
      if (!targetId) return;
      setHistoryAnswerFilter('all');
      setHistoryModalSessionId(targetId);
    },
    [quizHistory]
  );

  const handleConfirmClearHistory = useCallback(() => {
    if (onClearQuizHistory) {
      onClearQuizHistory(activeDatasetId);
    } else {
      setLocalQuizHistory(clearQuizHistory(undefined, historyStorageKey));
    }
    setConfirmClearHistory(false);
    setHistoryModalSessionId(null);
  }, [onClearQuizHistory, activeDatasetId, historyStorageKey]);

  const handleFinishEarly = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setWrongFeedback(null);
    if (rightList.length + wrongList.length === 0) {
      setStage('setup');
    } else {
      setStage('result');
    }
  }, [rightList.length, wrongList.length]);

  const performancePanel = (
    <QuizStatsPanel
      datasetMode={datasetMode}
      irodoriBook={IRODORI_BOOKS[primaryBookId]}
      quizHistory={quizHistory}
      performanceStats={performanceStats}
      cloudSyncEnabled={cloudSyncEnabled}
      quizHistorySyncing={quizHistorySyncing}
      showReibunFurigana={showReibunFurigana}
      confirmClearHistory={confirmClearHistory}
      historyModalSessionId={historyModalSessionId}
      historyAnswerFilter={historyAnswerFilter}
      onRequestClearHistory={setConfirmClearHistory}
      onConfirmClearHistory={handleConfirmClearHistory}
      onOpenAnswerHistory={openAnswerHistoryModal}
      onSelectHistorySession={id => {
        setHistoryModalSessionId(id);
        setHistoryAnswerFilter('all');
      }}
      onSelectHistoryFilter={setHistoryAnswerFilter}
      onCloseAnswerHistory={() => setHistoryModalSessionId(null)}
    />
  );

  if (stage === 'setup') {
    return (
      <QuizSetupView
        datasetMode={datasetMode}
        irodoriBook={irodoriBook}
        irodoriKanjiScope={irodoriKanjiScope}
        bookChapters={effectiveBookChapters}
        chapterCountsByBook={chapterCountsByBook}
        quizTypeChoice={quizTypeChoice}
        showFurigana={showFurigana}
        activeScopeLabel={activeScopeLabel}
        kanjiCount={kanjiCount}
        modelCount={modelCount}
        totalBank={totalBank}
        hasKanaFilteredModels={hasKanaFilteredModels}
        disabledPresets={disabledPresets}
        customCount={customCount}
        customInputRef={customInputRef}
        onFocusBook={handleFocusBook}
        onToggleChapter={handleToggleChapter}
        onSetBookChapters={handleSetBookChapters}
        onClearBook={handleClearBook}
        onResetToFocusedBookAll={handleResetToFocusedBookAll}
        onSelectQuizType={setQuizTypeChoice}
        onToggleFurigana={toggleFurigana}
        onCustomCountChange={setCustomCount}
        onStartQuiz={startQuiz}
        performancePanel={performancePanel}
      />
    );
  }

  if (stage === 'run') {
    const q = questions[pos];
    if (!q) return null;
    return (
      <QuizRunView
        datasetMode={datasetMode}
        question={q}
        pos={pos}
        totalQuestions={questions.length}
        locked={locked}
        selectedIdx={selectedIdx}
        wrongFeedback={wrongFeedback}
        showFurigana={showFurigana}
        showReibunFurigana={showReibunFurigana}
        onToggleFurigana={toggleFurigana}
        onFinishEarly={handleFinishEarly}
        onAnswer={handleAnswer}
        onAdvanceAfterWrong={advanceToNextQuestion}
      />
    );
  }

  return (
    <QuizResultView
      datasetMode={datasetMode}
      quizTypeChoice={quizTypeChoice}
      rightList={rightList}
      wrongList={wrongList}
      showReibunFurigana={showReibunFurigana}
      onPlayAgain={() => {
        setLiveAnsweredLog([]);
        setStage('setup');
      }}
      performancePanel={performancePanel}
    />
  );
}
