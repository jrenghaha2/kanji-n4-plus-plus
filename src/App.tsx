import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanel } from './components/admin/AdminPanel';
import { AppHeader } from './components/AppHeader';
import { AuthModal } from './components/AuthModal';
import { FlashcardPanel } from './components/FlashcardPanel';
import { IrodoriBookMenu } from './components/IrodoriBookMenu';
import { IrodoriEmptyState } from './components/IrodoriEmptyState';
import { JapaneseBackdrop } from './components/JapaneseBackdrop';
import { KanjiListPanel } from './components/KanjiListPanel';
import { ProfileModal } from './components/ProfileModal';
import {
  QuizPanel,
  type QuizStartedEventInput,
  type RecordQuizSessionInput,
} from './components/QuizPanel';
import { RestoreModal } from './components/RestoreModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Sidebar } from './components/Sidebar';
import { ToastBanner } from './components/ToastBanner';
import { IRODORI_BOOKS } from './data/irodoriBooks';
import { IRODORI_CHAPTER_NUMBERS } from './data/irodoriShared';
import { KANJI, VALID_KANJI_IDS } from './data/kanjiData';
import { useAdminMonitor } from './hooks/useAdminMonitor';
import { useAuthActions } from './hooks/useAuthActions';
import { useBackupRestore } from './hooks/useBackupRestore';
import { useCloudProgressSync } from './hooks/useCloudProgressSync';
import { useLiveActivityReporter } from './hooks/useLiveActivityReporter';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import type { QuizLiveState } from './types/admin';
import type {
  AppDatasetMode,
  AppTab,
  CardStatusCategory,
  CardStatusSelection,
  IrodoriBookId,
  IrodoriChapterNumber,
  IrodoriKanjiScope,
  KanjiEntry,
  LevelFilter,
  QuizDatasetId,
} from './types/kanji';
import { DATASET_SHORT_LABELS } from './utils/adminMonitor';
import {
  countCardStatuses,
  filterCardIndices,
  reshuffleDifferent,
  shuffleItems,
  toggleCardStatusSelection,
} from './utils/cardFilter';
import {
  type IrodoriBookChaptersMap,
  buildCombinedIrodoriEntries,
  clearBookInMap,
  countKotobaPerChapterAllBooks,
  createSingleBookChaptersMap,
  formatCrossBookSelectionLabel,
  getActiveIrodoriBookIds,
  getIrodoriBookIdFromEntryId,
  isCrossBookSelection,
  isSameBookChaptersMap,
  isSingleBookFullSelection,
  setBookChaptersInMap,
  toggleChapterInBookMap,
  unionIrodoriProgress,
} from './utils/irodoriChapterSelection';
import {
  IRODORI_KANJI_SCOPE_META,
  countIrodoriKanjiScopes,
} from './utils/irodoriKanjiFilter';
import { markKanjiHard, markKanjiMastered } from './utils/progressSync';
import { calculateQuizScore, getPoolIndices } from './utils/quizEngine';
import { isAdminOrAbove } from './utils/rbac';
import {
  loadReibunFuriganaPreference,
  saveReibunFuriganaPreference,
} from './utils/reibunFurigana';
import { speakJP } from './utils/tts';

export default function App() {
  const [datasetMode, setDatasetMode] = useState<AppDatasetMode>('n4');
  const [irodoriBookId, setIrodoriBookId] = useState<IrodoriBookId>('dasar1');
  const [activeTab, setActiveTab] = useState<AppTab>('card');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [irodoriBookChapters, setIrodoriBookChapters] = useState<IrodoriBookChaptersMap>(() =>
    createSingleBookChaptersMap('dasar1')
  );
  const [irodoriKanjiScope, setIrodoriKanjiScope] = useState<IrodoriKanjiScope>('all');

  const [selectedStatuses, setSelectedStatuses] = useState<CardStatusCategory[]>([]);
  const [shuffleOn, setShuffleOn] = useState(false);

  const [order, setOrder] = useState<number[]>(() => getPoolIndices('all', KANJI));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionHard, setSessionHard] = useState<Set<number>>(() => new Set());
  const [sessionNewMaster, setSessionNewMaster] = useState(0);
  const [quizLiveState, setQuizLiveState] = useState<QuizLiveState | null>(null);
  const lastMilestoneLoggedRef = useRef<number>(0);

  const { toast, showToast, dismissToast } = useToast();
  const { isDark, toggleTheme } = useTheme();
  const [showReibunFurigana, setShowReibunFurigana] = useState<boolean>(() =>
    loadReibunFuriganaPreference()
  );

  const handleToggleReibunFurigana = useCallback(() => {
    setShowReibunFurigana(prev => {
      const next = !prev;
      saveReibunFuriganaPreference(next);
      return next;
    });
  }, []);

  const {
    user,
    authVersion,
    authReady,
    authBusy,
    authModalOpen,
    setAuthModalOpen,
    authSwitchMode,
    authErrorText,
    authInfoText,
    authConsoleHint,
    justSignedInRef,
    bumpAuthVersion,
    clearAuthNotices,
    handleOpenAuthModal,
    handleGoogleLogin,
    handleGithubLogin,
    handleEmailSignIn,
    handleEmailSignUp,
    handleEmailReset,
    handleResendVerification,
    handleRefreshVerification,
    executeSignOut,
  } = useAuthActions({ showToast });

  const {
    mastered,
    hardSet,
    irodoriProgress,
    quizHistories,
    activeQuizDatasetId,
    cloudReadyUid,
    userRole,
    roleResolved,
    syncing,
    quizHistorySyncing,
    fatalError,
    customDisplayName,
    customAvatarUrl,
    profileModalOpen,
    setProfileModalOpen,
    profileSaving,
    applyProgressChange,
    handleRecordQuizSession,
    handleClearQuizHistory,
    handleManualSync,
    handleSaveProfile,
    resetCloudAndLocalProgress,
  } = useCloudProgressSync({
    user,
    authReady,
    authVersion,
    justSignedInRef,
    activeTab,
    datasetMode,
    irodoriBookId,
    bumpAuthVersion,
    showToast,
  });

  if (fatalError) {
    throw fatalError;
  }

  const activeIrodoriBook = IRODORI_BOOKS[irodoriBookId];
  const activeIrodoriProgress = irodoriProgress[irodoriBookId];
  const isIrodoriCrossBook = useMemo(
    () => isCrossBookSelection(irodoriBookChapters),
    [irodoriBookChapters]
  );
  const combinedIrodoriEntries = useMemo(
    () => buildCombinedIrodoriEntries(irodoriBookChapters, irodoriKanjiScope),
    [irodoriBookChapters, irodoriKanjiScope]
  );
  const combinedIrodoriProgress = useMemo(
    () => unionIrodoriProgress(irodoriProgress),
    [irodoriProgress]
  );

  const activeDataset: readonly KanjiEntry[] =
    datasetMode === 'irodori' ? combinedIrodoriEntries : KANJI;
  const activeMastered =
    datasetMode === 'irodori' ? combinedIrodoriProgress.mastered : mastered;
  const activeHardSet =
    datasetMode === 'irodori' ? combinedIrodoriProgress.hard : hardSet;

  // Backup/Restore stays strictly scoped to the focused single Irodori book (or N4)
  const backupMastered =
    datasetMode === 'irodori' ? activeIrodoriProgress.mastered : mastered;
  const backupHardSet =
    datasetMode === 'irodori' ? activeIrodoriProgress.hard : hardSet;
  const backupValidIds =
    datasetMode === 'irodori' ? activeIrodoriBook.validIds : VALID_KANJI_IDS;

  const activeIrodoriChapterLabel = useMemo(
    () => formatCrossBookSelectionLabel(irodoriBookChapters, isIrodoriCrossBook),
    [irodoriBookChapters, isIrodoriCrossBook]
  );
  const activeScopeLabel =
    datasetMode === 'irodori'
      ? `${activeIrodoriChapterLabel}${
          irodoriKanjiScope !== 'all'
            ? ` · ${IRODORI_KANJI_SCOPE_META[irodoriKanjiScope].label}`
            : ''
        }`
      : levelFilter;

  const effectiveQuizDatasetId: QuizDatasetId = useMemo(() => {
    if (datasetMode !== 'irodori') return activeQuizDatasetId;
    const activeBooks = getActiveIrodoriBookIds(irodoriBookChapters);
    if (activeBooks.length === 1) return activeBooks[0];
    if (activeBooks.includes(irodoriBookId)) return irodoriBookId;
    return activeBooks[0] ?? irodoriBookId;
  }, [datasetMode, activeQuizDatasetId, irodoriBookChapters, irodoriBookId]);

  const effectiveDisplayName =
    customDisplayName || user?.displayName || user?.email?.split('@')[0] || '';
  const effectiveAvatarUrl = customAvatarUrl || user?.photoURL || '';
  const canAccessAdminPanel = Boolean(user && user.emailVerified && isAdminOrAbove(userRole));

  // Route guard: redirect out of Panel Admin/Superadmin immediately if role is revoked or user signs out
  useEffect(() => {
    if (activeTab !== 'admin') return;
    if (!authReady) return;
    if (!user || !user.emailVerified || (roleResolved && !isAdminOrAbove(userRole))) {
      setActiveTab('card');
      showToast(
        'warning',
        'Akses Panel Dibatasi',
        'Peran akun Anda tidak memiliki izin membuka Panel Pemantauan.'
      );
    }
  }, [activeTab, authReady, user, roleResolved, userRole, showToast]);

  const { logActivityEvent, totalMasteredCount, liveWriteError, refreshPresenceNow } =
    useLiveActivityReporter({
      user,
      cloudReadyUid,
      userRole,
      displayName: effectiveDisplayName,
      avatarUrl: effectiveAvatarUrl,
      activeTab,
      datasetMode,
      irodoriBookId,
      activeScopeLabel,
      mastered,
      hardSet,
      irodoriProgress,
      quizHistories,
      quizLiveState,
    });

  const adminMonitor = useAdminMonitor({
    enabled: canAccessAdminPanel && activeTab === 'admin',
    actorUid: user?.uid ?? null,
    actorRole: userRole,
    showToast,
  });

  const handleQuizStartedEvent = useCallback(
    (input: QuizStartedEventInput) => {
      const dsLabel = DATASET_SHORT_LABELS[input.datasetId];
      void logActivityEvent({
        eventType: 'quiz_started',
        datasetId: input.datasetId,
        moduleLabel: `${dsLabel} · Kuis`,
        scopeLabel: input.scopeLabel,
        quizMode: input.mode,
        total: input.totalQuestions,
        summary: `Memulai tes ${dsLabel} (${input.totalQuestions} soal · ${input.scopeLabel})`,
      });
    },
    [logActivityEvent]
  );

  const handleRecordQuizSessionWithEvent = useCallback(
    (datasetId: QuizDatasetId, input: RecordQuizSessionInput) => {
      handleRecordQuizSession(datasetId, input);
      const score = calculateQuizScore(input.correct, input.total);
      const dsLabel = DATASET_SHORT_LABELS[datasetId];
      const scope = input.scopeLabel || `Level ${input.level}`;
      void logActivityEvent({
        eventType: 'quiz_completed',
        datasetId,
        moduleLabel: `${dsLabel} · Kuis`,
        scopeLabel: scope,
        quizMode: input.mode,
        score,
        correct: input.correct,
        total: input.total,
        summary: `Menyelesaikan tes ${dsLabel} dengan skor ${score}% (${input.correct}/${input.total})`,
      });
    },
    [handleRecordQuizSession, logActivityEvent]
  );

  const computeCardPoolFor = useCallback(
    (
      mode: AppDatasetMode,
      lv: LevelFilter,
      bookChapters: IrodoriBookChaptersMap,
      kanjiScope: IrodoriKanjiScope,
      stSelection: CardStatusSelection,
      mSet: Set<string>,
      hSet: Set<string>
    ) => {
      if (mode === 'irodori') {
        const ds = buildCombinedIrodoriEntries(bookChapters, kanjiScope);
        const pool = ds.map((_, idx) => idx);
        return filterCardIndices(pool, ds, stSelection, mSet, hSet);
      }
      const pool = getPoolIndices(lv, KANJI);
      return filterCardIndices(pool, KANJI, stSelection, mSet, hSet);
    },
    []
  );

  const computeCardPool = useCallback(
    (
      lv: LevelFilter,
      stSelection: CardStatusSelection,
      mSet: Set<string>,
      hSet: Set<string>
    ) =>
      computeCardPoolFor(
        datasetMode,
        lv,
        irodoriBookChapters,
        irodoriKanjiScope,
        stSelection,
        mSet,
        hSet
      ),
    [computeCardPoolFor, datasetMode, irodoriBookChapters, irodoriKanjiScope]
  );

  const rebuildOrder = useCallback(
    (indices: number[], shouldShuffle: boolean, previousOrder?: readonly number[]) => {
      setOrder(
        shouldShuffle
          ? previousOrder
            ? reshuffleDifferent(indices, previousOrder)
            : shuffleItems(indices)
          : indices.slice()
      );
      setPos(0);
      setFlipped(false);
      setSessionHard(new Set());
      setSessionNewMaster(0);
    },
    []
  );

  const applyBackupProgressChange = useCallback(
    (nextMastered: Set<string>, nextHard: Set<string>) =>
      applyProgressChange(
        nextMastered,
        nextHard,
        datasetMode === 'irodori' ? irodoriBookId : undefined
      ),
    [applyProgressChange, datasetMode, irodoriBookId]
  );

  const onRestoreCommitted = useCallback(
    (nextMastered: Set<string>, nextHard: Set<string>) => {
      if (datasetMode === 'irodori') {
        const mergedMap = {
          ...irodoriProgress,
          [irodoriBookId]: { mastered: nextMastered, hard: nextHard },
        };
        const unioned = unionIrodoriProgress(mergedMap);
        const nextPool = computeCardPool(
          levelFilter,
          selectedStatuses,
          unioned.mastered,
          unioned.hard
        );
        rebuildOrder(nextPool, shuffleOn);
        return;
      }
      const nextPool = computeCardPool(levelFilter, selectedStatuses, nextMastered, nextHard);
      rebuildOrder(nextPool, shuffleOn);
    },
    [
      datasetMode,
      irodoriProgress,
      irodoriBookId,
      computeCardPool,
      levelFilter,
      selectedStatuses,
      rebuildOrder,
      shuffleOn,
    ]
  );

  const {
    pendingRestore,
    clearPendingRestore,
    restoreBtnRef,
    fileInputRef,
    restorePreviews,
    handleExport,
    handleTriggerImport,
    handleFileSelected,
    handleCloseRestoreModal,
    handleConfirmRestore,
  } = useBackupRestore({
    datasetMode,
    irodoriBookId,
    activeMastered: backupMastered,
    activeHardSet: backupHardSet,
    activeValidIds: backupValidIds,
    applyProgressChange: applyBackupProgressChange,
    onRestoreCommitted,
    showToast,
    dismissToast,
  });

  useEffect(() => {
    if (user) {
      clearPendingRestore();
    }
  }, [user, clearPendingRestore]);

  const irodoriChapterCountsByBook = useMemo(
    () => countKotobaPerChapterAllBooks(irodoriKanjiScope),
    [irodoriKanjiScope]
  );

  const irodoriKanjiScopeCounts = useMemo(() => {
    const scopeEntries = buildCombinedIrodoriEntries(irodoriBookChapters, 'all');
    return countIrodoriKanjiScopes(scopeEntries);
  }, [irodoriBookChapters]);

  const irodoriKanjiContextLabel = useMemo(() => {
    if (isSingleBookFullSelection(irodoriBookChapters, irodoriBookId)) return undefined;
    return activeIrodoriChapterLabel;
  }, [irodoriBookChapters, irodoriBookId, activeIrodoriChapterLabel]);

  const levelIndices = useMemo(() => {
    if (datasetMode === 'irodori') {
      return combinedIrodoriEntries.map((_, idx) => idx);
    }
    return getPoolIndices(levelFilter, KANJI);
  }, [datasetMode, combinedIrodoriEntries, levelFilter]);

  const cardStatusCounts = useMemo(
    () => countCardStatuses(levelIndices, activeDataset, activeMastered, activeHardSet),
    [levelIndices, activeDataset, activeMastered, activeHardSet]
  );
  const levelMasteredCount = cardStatusCounts.mastered;
  const levelHardCount = cardStatusCounts.hard;

  const handleSignOut = useCallback(() => {
    void executeSignOut(() => {
      const { emptyM, emptyH } = resetCloudAndLocalProgress();
      const nextPool = computeCardPool(levelFilter, selectedStatuses, emptyM, emptyH);
      rebuildOrder(nextPool, shuffleOn);
    });
  }, [
    executeSignOut,
    resetCloudAndLocalProgress,
    computeCardPool,
    levelFilter,
    selectedStatuses,
    rebuildOrder,
    shuffleOn,
  ]);

  const handleToggleDatasetMode = useCallback(() => {
    const nextMode: AppDatasetMode = datasetMode === 'n4' ? 'irodori' : 'n4';
    setDatasetMode(nextMode);
    const nextM = nextMode === 'irodori' ? combinedIrodoriProgress.mastered : mastered;
    const nextH = nextMode === 'irodori' ? combinedIrodoriProgress.hard : hardSet;
    const nextPool = computeCardPoolFor(
      nextMode,
      levelFilter,
      irodoriBookChapters,
      irodoriKanjiScope,
      selectedStatuses,
      nextM,
      nextH
    );
    rebuildOrder(nextPool, shuffleOn);
  }, [
    datasetMode,
    combinedIrodoriProgress,
    mastered,
    hardSet,
    computeCardPoolFor,
    levelFilter,
    irodoriBookChapters,
    irodoriKanjiScope,
    selectedStatuses,
    rebuildOrder,
    shuffleOn,
  ]);

  const applyIrodoriBookChapters = useCallback(
    (nextMap: IrodoriBookChaptersMap) => {
      if (isSameBookChaptersMap(nextMap, irodoriBookChapters)) return;
      setIrodoriBookChapters(nextMap);
      const nextPool = computeCardPoolFor(
        'irodori',
        levelFilter,
        nextMap,
        irodoriKanjiScope,
        selectedStatuses,
        combinedIrodoriProgress.mastered,
        combinedIrodoriProgress.hard
      );
      rebuildOrder(nextPool, shuffleOn);
    },
    [
      irodoriBookChapters,
      computeCardPoolFor,
      levelFilter,
      irodoriKanjiScope,
      selectedStatuses,
      combinedIrodoriProgress,
      rebuildOrder,
      shuffleOn,
    ]
  );

  const handleFocusIrodoriBook = useCallback((bookId: IrodoriBookId) => {
    setIrodoriBookId(bookId);
  }, []);

  const handleSelectIrodoriBook = useCallback(
    (nextBookId: IrodoriBookId) => {
      if (nextBookId === irodoriBookId && datasetMode === 'irodori') return;
      const inDefaultSingleBookMode = isSingleBookFullSelection(
        irodoriBookChapters,
        irodoriBookId
      );
      setIrodoriBookId(nextBookId);
      if (inDefaultSingleBookMode) {
        const nextMap = createSingleBookChaptersMap(nextBookId);
        setIrodoriBookChapters(nextMap);
        const nextPool = computeCardPoolFor(
          'irodori',
          levelFilter,
          nextMap,
          irodoriKanjiScope,
          selectedStatuses,
          combinedIrodoriProgress.mastered,
          combinedIrodoriProgress.hard
        );
        rebuildOrder(nextPool, shuffleOn);
      }
    },
    [
      irodoriBookId,
      datasetMode,
      irodoriBookChapters,
      computeCardPoolFor,
      levelFilter,
      irodoriKanjiScope,
      selectedStatuses,
      combinedIrodoriProgress,
      rebuildOrder,
      shuffleOn,
    ]
  );

  const handleSelectLevel = useCallback(
    (nextLevel: LevelFilter) => {
      if (nextLevel === levelFilter) return;
      setLevelFilter(nextLevel);
      const nextPool = computeCardPoolFor(
        'n4',
        nextLevel,
        irodoriBookChapters,
        irodoriKanjiScope,
        selectedStatuses,
        mastered,
        hardSet
      );
      rebuildOrder(nextPool, shuffleOn);
    },
    [
      levelFilter,
      computeCardPoolFor,
      irodoriBookChapters,
      irodoriKanjiScope,
      selectedStatuses,
      mastered,
      hardSet,
      rebuildOrder,
      shuffleOn,
    ]
  );

  const handleToggleIrodoriChapter = useCallback(
    (bookId: IrodoriBookId, chapter: IrodoriChapterNumber) => {
      applyIrodoriBookChapters(toggleChapterInBookMap(irodoriBookChapters, bookId, chapter));
    },
    [irodoriBookChapters, applyIrodoriBookChapters]
  );

  const handleSetIrodoriBookChapters = useCallback(
    (bookId: IrodoriBookId, chapters: readonly IrodoriChapterNumber[]) => {
      applyIrodoriBookChapters(setBookChaptersInMap(irodoriBookChapters, bookId, chapters));
    },
    [irodoriBookChapters, applyIrodoriBookChapters]
  );

  const handleClearIrodoriBook = useCallback(
    (bookId: IrodoriBookId) => {
      applyIrodoriBookChapters(clearBookInMap(irodoriBookChapters, bookId));
    },
    [irodoriBookChapters, applyIrodoriBookChapters]
  );

  const handleSelectAllBookChapters = useCallback(
    (bookId: IrodoriBookId) => {
      applyIrodoriBookChapters(
        setBookChaptersInMap(irodoriBookChapters, bookId, IRODORI_CHAPTER_NUMBERS)
      );
    },
    [irodoriBookChapters, applyIrodoriBookChapters]
  );

  const handleResetToFocusedBookAll = useCallback(() => {
    applyIrodoriBookChapters(createSingleBookChaptersMap(irodoriBookId));
  }, [irodoriBookId, applyIrodoriBookChapters]);

  const handleSelectIrodoriKanjiScope = useCallback(
    (nextScope: IrodoriKanjiScope) => {
      if (nextScope === irodoriKanjiScope) return;
      setIrodoriKanjiScope(nextScope);
      const nextPool = computeCardPoolFor(
        'irodori',
        levelFilter,
        irodoriBookChapters,
        nextScope,
        selectedStatuses,
        combinedIrodoriProgress.mastered,
        combinedIrodoriProgress.hard
      );
      rebuildOrder(nextPool, shuffleOn);
    },
    [
      irodoriKanjiScope,
      computeCardPoolFor,
      levelFilter,
      irodoriBookChapters,
      selectedStatuses,
      combinedIrodoriProgress,
      rebuildOrder,
      shuffleOn,
    ]
  );

  const handleMarkMastered = useCallback(() => {
    const idx = order[pos];
    if (idx === undefined) return;
    const item = activeDataset[idx];
    const { nextMastered, nextHard, isNewMastered } = markKanjiMastered(
      activeMastered,
      activeHardSet,
      item.id
    );

    if (!applyProgressChange(nextMastered, nextHard)) return;
    if (isNewMastered) {
      setSessionNewMaster(v => v + 1);
      const nextTotalMastered = totalMasteredCount + 1;
      const shouldLogMilestone =
        nextTotalMastered === 1 ||
        nextTotalMastered % 5 === 0 ||
        nextTotalMastered - lastMilestoneLoggedRef.current >= 5;
      if (shouldLogMilestone) {
        lastMilestoneLoggedRef.current = nextTotalMastered;
        const dsId: QuizDatasetId =
          datasetMode === 'irodori'
            ? getIrodoriBookIdFromEntryId(item.id) ?? irodoriBookId
            : 'n4';
        const dsLabel = DATASET_SHORT_LABELS[dsId];
        void logActivityEvent({
          eventType: 'progress_milestone',
          datasetId: dsId,
          moduleLabel: `${dsLabel} · Kartu`,
          scopeLabel: activeScopeLabel,
          totalMastered: nextTotalMastered,
          summary: `Mencapai ${nextTotalMastered} total kosakata/kanji hafal (${dsLabel})`,
        });
      }
    }
    setPos(p => p + 1);
    setFlipped(false);
  }, [
    order,
    pos,
    activeDataset,
    activeMastered,
    activeHardSet,
    applyProgressChange,
    totalMasteredCount,
    datasetMode,
    irodoriBookId,
    activeScopeLabel,
    logActivityEvent,
  ]);

  const handleMarkHard = useCallback(() => {
    const idx = order[pos];
    if (idx === undefined) return;
    const item = activeDataset[idx];
    const { nextMastered, nextHard } = markKanjiHard(activeMastered, activeHardSet, item.id);

    if (!applyProgressChange(nextMastered, nextHard)) return;
    setSessionHard(prev => {
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
    setPos(p => p + 1);
    setFlipped(false);
  }, [order, pos, activeDataset, activeMastered, activeHardSet, applyProgressChange]);

  const handleForgetCurrent = useCallback(() => {
    const idx = order[pos];
    if (idx === undefined) return;
    const item = activeDataset[idx];
    if (!activeMastered.has(item.id)) return;
    const nextM = new Set(activeMastered);
    nextM.delete(item.id);
    applyProgressChange(nextM, new Set(activeHardSet));
  }, [order, pos, activeDataset, activeMastered, activeHardSet, applyProgressChange]);

  const handleResetAllLevelMastered = useCallback(() => {
    const nextM = new Set(activeMastered);
    levelIndices.forEach(i => nextM.delete(activeDataset[i].id));
    if (applyProgressChange(nextM, new Set(activeHardSet))) {
      if (selectedStatuses.length > 0) {
        const nextPool = computeCardPool(levelFilter, selectedStatuses, nextM, activeHardSet);
        rebuildOrder(nextPool, shuffleOn);
      }
      showToast(
        'info',
        'Hafalan Direset',
        `Data hafalan untuk ${activeScopeLabel} telah dihapus.`
      );
    }
  }, [
    activeMastered,
    activeHardSet,
    levelIndices,
    activeDataset,
    applyProgressChange,
    selectedStatuses,
    computeCardPool,
    levelFilter,
    rebuildOrder,
    shuffleOn,
    showToast,
    activeScopeLabel,
  ]);

  const handleUnhardCurrent = useCallback(() => {
    const idx = order[pos];
    if (idx === undefined) return;
    const item = activeDataset[idx];
    if (!activeHardSet.has(item.id)) return;
    const nextH = new Set(activeHardSet);
    nextH.delete(item.id);
    if (!applyProgressChange(new Set(activeMastered), nextH)) return;
    setSessionHard(prev => {
      const next = new Set(prev);
      next.delete(idx);
      return next;
    });
  }, [order, pos, activeDataset, activeMastered, activeHardSet, applyProgressChange]);

  const handleClearLevelHard = useCallback(() => {
    const nextH = new Set(activeHardSet);
    levelIndices.forEach(i => nextH.delete(activeDataset[i].id));
    if (applyProgressChange(new Set(activeMastered), nextH)) {
      setSessionHard(new Set());
      if (selectedStatuses.length > 0) {
        const nextPool = computeCardPool(levelFilter, selectedStatuses, activeMastered, nextH);
        rebuildOrder(nextPool, shuffleOn);
      }
      showToast(
        'info',
        'Daftar Sulit Dihapus',
        `Daftar sulit untuk ${activeScopeLabel} telah dikosongkan.`
      );
    }
  }, [
    activeHardSet,
    activeMastered,
    levelIndices,
    activeDataset,
    applyProgressChange,
    selectedStatuses,
    computeCardPool,
    levelFilter,
    rebuildOrder,
    shuffleOn,
    showToast,
    activeScopeLabel,
  ]);

  const handleSelectAllStatuses = useCallback(() => {
    if (selectedStatuses.length === 0) return;
    setSelectedStatuses([]);
    const nextPool = computeCardPool(levelFilter, [], activeMastered, activeHardSet);
    rebuildOrder(nextPool, shuffleOn);
  }, [
    selectedStatuses.length,
    computeCardPool,
    levelFilter,
    activeMastered,
    activeHardSet,
    rebuildOrder,
    shuffleOn,
  ]);

  const handleToggleStatusCategory = useCallback(
    (category: CardStatusCategory) => {
      const nextSelection = toggleCardStatusSelection(selectedStatuses, category);
      setSelectedStatuses(nextSelection);
      const nextPool = computeCardPool(levelFilter, nextSelection, activeMastered, activeHardSet);
      rebuildOrder(nextPool, shuffleOn);
    },
    [
      selectedStatuses,
      computeCardPool,
      levelFilter,
      activeMastered,
      activeHardSet,
      rebuildOrder,
      shuffleOn,
    ]
  );

  const handleToggleShuffle = useCallback(() => {
    const nextShuffle = !shuffleOn;
    setShuffleOn(nextShuffle);
    const nextPool = computeCardPool(levelFilter, selectedStatuses, activeMastered, activeHardSet);
    rebuildOrder(nextPool, nextShuffle, nextShuffle ? order : undefined);
  }, [
    shuffleOn,
    computeCardPool,
    levelFilter,
    selectedStatuses,
    activeMastered,
    activeHardSet,
    rebuildOrder,
    order,
  ]);

  const handleReshuffle = useCallback(() => {
    const nextPool = computeCardPool(levelFilter, selectedStatuses, activeMastered, activeHardSet);
    if (!shuffleOn) {
      setShuffleOn(true);
    }
    rebuildOrder(nextPool, true, order);
  }, [
    computeCardPool,
    levelFilter,
    selectedStatuses,
    activeMastered,
    activeHardSet,
    shuffleOn,
    rebuildOrder,
    order,
  ]);

  const handleRestartSession = useCallback(() => {
    const nextPool = computeCardPool(levelFilter, selectedStatuses, activeMastered, activeHardSet);
    rebuildOrder(nextPool, shuffleOn);
  }, [
    computeCardPool,
    levelFilter,
    selectedStatuses,
    activeMastered,
    activeHardSet,
    rebuildOrder,
    shuffleOn,
  ]);

  const handleRepeatSessionHard = useCallback(() => {
    rebuildOrder([...sessionHard], shuffleOn);
  }, [sessionHard, rebuildOrder, shuffleOn]);

  const anyModalOpen = pendingRestore !== null || authModalOpen || profileModalOpen;

  // Global keyboard shortcuts for Flashcard mode (disabled when any modal is open)
  useEffect(() => {
    if (activeTab !== 'card' || anyModalOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (pos >= order.length) return;

      if (e.key === ' ') {
        if (target?.closest('#flashcard') || target?.tagName === 'BUTTON') return;
        e.preventDefault();
        setFlipped(f => !f);
      } else if (e.key === 'ArrowLeft') {
        if (pos > 0) {
          e.preventDefault();
          setPos(p => p - 1);
          setFlipped(false);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPos(p => p + 1);
        setFlipped(false);
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleMarkMastered();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleMarkHard();
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        const item = activeDataset[order[pos]];
        if (item) speakJP(item.r);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeTab, anyModalOpen, pos, order, activeDataset, handleMarkMastered, handleMarkHard]);

  const isIrodoriEmptyBook =
    datasetMode === 'irodori' && activeIrodoriBook.data.length === 0;

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900 dark:text-slate-100 transition-colors">
      <JapaneseBackdrop isDark={isDark} />
      <div aria-hidden={anyModalOpen} className="relative z-10 flex-1 flex flex-col">
        <AppHeader
          datasetMode={datasetMode}
          irodoriBookTitle={isIrodoriCrossBook ? 'Irodori Lintas Buku' : activeIrodoriBook.label}
          onToggleDatasetMode={handleToggleDatasetMode}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          showReibunFurigana={showReibunFurigana}
          onToggleReibunFurigana={handleToggleReibunFurigana}
          masteredCount={levelMasteredCount}
          totalCount={levelIndices.length}
          restoreBtnRef={restoreBtnRef}
          fileInputRef={fileInputRef}
          user={user}
          userRole={userRole}
          displayName={effectiveDisplayName}
          avatarUrl={effectiveAvatarUrl}
          authReady={authReady}
          authBusy={authBusy}
          syncing={syncing}
          onOpenAuthModal={handleOpenAuthModal}
          onOpenProfileModal={() => setProfileModalOpen(true)}
          onOpenAdminPanel={() => {
            if (canAccessAdminPanel) setActiveTab('admin');
          }}
          onManualSync={() => void handleManualSync()}
          onResendVerification={() => void handleResendVerification()}
          onRefreshVerification={() => void handleRefreshVerification()}
          onSignOut={handleSignOut}
          onExport={handleExport}
          onTriggerImport={handleTriggerImport}
          onFileSelected={handleFileSelected}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {datasetMode === 'irodori' && activeTab !== 'admin' ? (
            <IrodoriBookMenu
              selectedBookId={irodoriBookId}
              bookChapters={irodoriBookChapters}
              onSelectBook={handleSelectIrodoriBook}
              kanjiScope={irodoriKanjiScope}
              kanjiScopeCounts={irodoriKanjiScopeCounts}
              kanjiScopeContextLabel={irodoriKanjiContextLabel}
              onSelectKanjiScope={handleSelectIrodoriKanjiScope}
            />
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
            <Sidebar
              datasetMode={datasetMode}
              irodoriBook={activeIrodoriBook}
              activeTab={activeTab}
              userRole={canAccessAdminPanel ? userRole : 'user'}
              levelFilter={levelFilter}
              bookChapters={irodoriBookChapters}
              irodoriKanjiScope={irodoriKanjiScope}
              totalMatchingKotoba={combinedIrodoriEntries.length}
              onSelectTab={setActiveTab}
              onSelectLevel={handleSelectLevel}
              onToggleChapter={handleToggleIrodoriChapter}
              onSelectAllBookChapters={handleSelectAllBookChapters}
            />

            <div className="min-w-0">
              {activeTab === 'admin' && canAccessAdminPanel && user ? (
                <AdminPanel
                  actorUid={user.uid}
                  actorRole={userRole}
                  rows={adminMonitor.rows}
                  events={adminMonitor.events}
                  kpis={adminMonitor.kpis}
                  loading={adminMonitor.loading}
                  errorMessage={adminMonitor.errorMessage}
                  liveWriteError={liveWriteError}
                  isQuotaBlocked={adminMonitor.isQuotaBlocked}
                  hydratingLegacy={adminMonitor.hydratingLegacy}
                  hydratedCount={adminMonitor.hydratedCount}
                  legacyTotalCount={adminMonitor.legacyTotalCount}
                  nowMs={adminMonitor.nowMs}
                  roleSavingUid={adminMonitor.roleSavingUid}
                  selectedDetailRow={adminMonitor.selectedDetailRow}
                  detailData={adminMonitor.detailData}
                  detailLoading={adminMonitor.detailLoading}
                  detailError={adminMonitor.detailError}
                  onOpenUserDetail={adminMonitor.openUserDetail}
                  onCloseUserDetail={adminMonitor.closeUserDetail}
                  onUpdateRole={adminMonitor.updateUserRole}
                  onRetry={() => {
                    adminMonitor.retry();
                    void refreshPresenceNow();
                  }}
                />
              ) : null}

              {activeTab !== 'admin' && isIrodoriEmptyBook ? (
                <IrodoriEmptyState
                  book={activeIrodoriBook}
                  onSwitchToDasar1={() => handleSelectIrodoriBook('dasar1')}
                />
              ) : null}

              {!isIrodoriEmptyBook && activeTab === 'card' ? (
                <FlashcardPanel
                  datasetMode={datasetMode}
                  dataset={activeDataset}
                  irodoriBook={datasetMode === 'irodori' ? activeIrodoriBook : undefined}
                  bookChapters={irodoriBookChapters}
                  chapterCountsByBook={irodoriChapterCountsByBook}
                  irodoriKanjiScope={irodoriKanjiScope}
                  scopeLabel={activeScopeLabel}
                  levelFilter={levelFilter}
                  order={order}
                  pos={pos}
                  flipped={flipped}
                  selectedStatuses={selectedStatuses}
                  statusCounts={cardStatusCounts}
                  shuffleOn={shuffleOn}
                  showReibunFurigana={showReibunFurigana}
                  mastered={activeMastered}
                  hardSet={activeHardSet}
                  levelHardCount={levelHardCount}
                  levelMasteredCount={levelMasteredCount}
                  sessionHardCount={sessionHard.size}
                  sessionNewMaster={sessionNewMaster}
                  onFocusBook={handleFocusIrodoriBook}
                  onToggleChapter={handleToggleIrodoriChapter}
                  onSetBookChapters={handleSetIrodoriBookChapters}
                  onClearBook={handleClearIrodoriBook}
                  onResetToFocusedBookAll={handleResetToFocusedBookAll}
                  onFlip={() => setFlipped(f => !f)}
                  onPrev={() => {
                    if (pos > 0) {
                      setPos(p => p - 1);
                      setFlipped(false);
                    }
                  }}
                  onNext={() => {
                    setPos(p => p + 1);
                    setFlipped(false);
                  }}
                  onMarkMastered={handleMarkMastered}
                  onMarkHard={handleMarkHard}
                  onForgetCurrent={handleForgetCurrent}
                  onResetAllLevelMastered={handleResetAllLevelMastered}
                  onUnhardCurrent={handleUnhardCurrent}
                  onClearLevelHard={handleClearLevelHard}
                  onSelectAllStatuses={handleSelectAllStatuses}
                  onToggleStatusCategory={handleToggleStatusCategory}
                  onToggleShuffle={handleToggleShuffle}
                  onReshuffle={handleReshuffle}
                  onRestartSession={handleRestartSession}
                  onRepeatSessionHard={handleRepeatSessionHard}
                />
              ) : null}

              {!isIrodoriEmptyBook && activeTab === 'list' ? (
                <KanjiListPanel
                  datasetMode={datasetMode}
                  irodoriBook={activeIrodoriBook}
                  bookChapters={irodoriBookChapters}
                  levelFilter={levelFilter}
                  irodoriKanjiScope={irodoriKanjiScope}
                  mastered={activeMastered}
                  hardSet={activeHardSet}
                  showReibunFurigana={showReibunFurigana}
                />
              ) : null}

              {!isIrodoriEmptyBook && activeTab === 'quiz' ? (
                <QuizPanel
                  datasetMode={datasetMode}
                  irodoriBook={activeIrodoriBook}
                  bookChapters={irodoriBookChapters}
                  chapterCountsByBook={irodoriChapterCountsByBook}
                  levelFilter={levelFilter}
                  irodoriKanjiScope={irodoriKanjiScope}
                  modalOpen={anyModalOpen}
                  showReibunFurigana={showReibunFurigana}
                  quizHistory={quizHistories[effectiveQuizDatasetId]}
                  cloudSyncEnabled={Boolean(user && user.emailVerified)}
                  quizHistorySyncing={quizHistorySyncing}
                  onFocusBook={handleFocusIrodoriBook}
                  onToggleChapter={handleToggleIrodoriChapter}
                  onSetBookChapters={handleSetIrodoriBookChapters}
                  onClearBook={handleClearIrodoriBook}
                  onResetToFocusedBookAll={handleResetToFocusedBookAll}
                  onRecordQuizSession={handleRecordQuizSessionWithEvent}
                  onClearQuizHistory={handleClearQuizHistory}
                  onQuizLiveStateChange={setQuizLiveState}
                  onQuizStarted={handleQuizStartedEvent}
                />
              ) : null}
            </div>
          </div>
        </main>

        <footer className="border-t border-rose-200/50 dark:border-slate-800/70 bg-white/65 dark:bg-slate-950/65 backdrop-blur-md py-5 px-4 text-center text-xs text-slate-600 dark:text-slate-400">
          {datasetMode === 'irodori'
            ? activeIrodoriBook.data.length > 0
              ? user
                ? `${combinedIrodoriEntries.length} kosakata aktif (${activeIrodoriChapterLabel}) · akun ${effectiveDisplayName || user.email || 'terhubung'}${user.emailVerified ? ' (cloud aktif)' : ' (menunggu verifikasi email)'}`
                : `${combinedIrodoriEntries.length} kosakata aktif (${activeIrodoriChapterLabel}) · tersimpan lokal (masuk untuk sinkronisasi cloud)`
              : `${activeIrodoriBook.label} · belum ada data materi`
            : user
              ? `${KANJI.length} kosakata kanji JLPT N5–N4 · hingga ${(KANJI.length * 5).toLocaleString('id-ID')} variasi soal kuis · akun ${effectiveDisplayName || user.email || 'terhubung'}${user.emailVerified ? ' (cloud aktif)' : ' (menunggu verifikasi email)'}`
              : `${KANJI.length} kosakata kanji JLPT N5–N4 · hingga ${(KANJI.length * 5).toLocaleString('id-ID')} variasi soal kuis · tersimpan lokal (masuk untuk sinkronisasi cloud)`}
        </footer>
      </div>

      <AuthModal
        open={authModalOpen}
        isSwitchingAccount={authSwitchMode}
        busy={authBusy}
        errorText={authErrorText}
        infoText={authInfoText}
        showConsoleHint={authConsoleHint}
        onClearNotice={clearAuthNotices}
        onGoogleLogin={forceSelect => void handleGoogleLogin(forceSelect)}
        onGithubLogin={() => void handleGithubLogin()}
        onEmailSignIn={(em, pw) => void handleEmailSignIn(em, pw)}
        onEmailSignUp={(nm, em, pw) => void handleEmailSignUp(nm, em, pw)}
        onEmailReset={em => void handleEmailReset(em)}
        onClose={() => setAuthModalOpen(false)}
      />

      <ProfileModal
        open={profileModalOpen}
        initialName={effectiveDisplayName}
        initialAvatarUrl={customAvatarUrl}
        fallbackAuthPhoto={user?.photoURL || ''}
        saving={profileSaving}
        onSave={handleSaveProfile}
        onClose={() => setProfileModalOpen(false)}
      />

      <RestoreModal
        pending={pendingRestore}
        currentMasteredCount={backupMastered.size}
        currentHardCount={backupHardSet.size}
        mergedMasteredCount={restorePreviews.mergedMastered}
        mergedHardCount={restorePreviews.mergedHard}
        cleanBackupHardCount={restorePreviews.cleanImpHard}
        onConfirm={handleConfirmRestore}
        onClose={handleCloseRestoreModal}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
      <OfflineIndicator />
    </div>
  );
}
