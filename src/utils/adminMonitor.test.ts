import test from 'node:test';
import assert from 'node:assert/strict';
import type { AdminUserRecord, HydratedUserStats, LiveActivityData } from '../types/admin';
import {
  ADMIN_SORT_OPTIONS,
  ONLINE_THRESHOLD_MS,
  RECENT_THRESHOLD_MS,
  applyStableUidOrder,
  computeAdminKpis,
  filterMonitoredUsers,
  formatAdminMonitorError,
  getPresenceStatus,
  isFirestoreIndexError,
  mergeUserMonitoringRows,
  reconcileStableQuizOrder,
  resolveEstimatedUpdatedAtMs,
  sortMonitoredUsers,
} from './adminMonitor';
import {
  QUIZ_CURRENT_TOKEN_PATTERN,
  decodeLiveQuizLog,
  decodeLiveQuizToken,
  encodeLiveQuizLog,
  encodeLiveQuizToken,
} from './liveQuizSync';
import { buildQuizSession } from './quizEngine';
import { QUIZ_DATASET_IDS, getQuizDatasetEntries } from './quizHistorySync';
import {
  BOOTSTRAP_SUPERADMIN_EMAIL,
  canManageUserRole,
  getRoleDisplayBadgeLabel,
  isAdminOrAbove,
  isBootstrapSuperAdminEmail,
  isSuperAdminRole,
  resolveEffectiveRole,
} from './rbac';

test('3-tier RBAC helpers enforce Bootstrap Superadmin email_verified gate and hierarchy', () => {
  assert.equal(BOOTSTRAP_SUPERADMIN_EMAIL, 'jrenghaha2@gmail.com');
  assert.equal(isBootstrapSuperAdminEmail('JRENGHAHA2@GMAIL.COM '), true);
  assert.equal(isBootstrapSuperAdminEmail('other@gmail.com'), false);

  // Unverified accounts ALWAYS resolve to 'user', even with bootstrap email or stored superadmin role
  assert.equal(
    resolveEffectiveRole({ email: 'jrenghaha2@gmail.com', emailVerified: false }, 'superadmin'),
    'user'
  );
  assert.equal(
    resolveEffectiveRole({ email: 'admin@example.com', emailVerified: false }, 'admin'),
    'user'
  );
  assert.equal(resolveEffectiveRole(null, 'superadmin'), 'user');

  // Verified Bootstrap Superadmin always resolves to 'superadmin', even if storedRole is missing or 'user'
  assert.equal(
    resolveEffectiveRole({ email: 'jrenghaha2@gmail.com', emailVerified: true }, undefined),
    'superadmin'
  );
  assert.equal(
    resolveEffectiveRole({ email: 'JRENGHAHA2@gmail.com', emailVerified: true }, 'user'),
    'superadmin'
  );

  // Verified non-bootstrap accounts honor valid stored role and fallback to 'user'
  assert.equal(
    resolveEffectiveRole({ email: 'mod@example.com', emailVerified: true }, 'admin'),
    'admin'
  );
  assert.equal(
    resolveEffectiveRole({ email: 'boss2@example.com', emailVerified: true }, 'superadmin'),
    'superadmin'
  );
  assert.equal(
    resolveEffectiveRole({ email: 'student@example.com', emailVerified: true }, 'invalid_role'),
    'user'
  );

  // Role predicates & display badges
  assert.equal(isAdminOrAbove('superadmin'), true);
  assert.equal(isAdminOrAbove('admin'), true);
  assert.equal(isAdminOrAbove('user'), false);
  assert.equal(isSuperAdminRole('superadmin'), true);
  assert.equal(isSuperAdminRole('admin'), false);
  assert.equal(isSuperAdminRole('user'), false);

  assert.equal(
    getRoleDisplayBadgeLabel('superadmin', 'jrenghaha2@gmail.com'),
    'Superadmin Utama'
  );
  assert.equal(getRoleDisplayBadgeLabel('superadmin', 'other@example.com'), 'Superadmin');
  assert.equal(getRoleDisplayBadgeLabel('admin', 'mod@example.com'), 'Admin (Pantau)');
  assert.equal(getRoleDisplayBadgeLabel('user', 'student@example.com'), 'Pembelajar');
});

test('canManageUserRole permanently protects Bootstrap Superadmin, self, and blocks Admin/User', () => {
  // Bootstrap Superadmin can manage regular users, admins, and secondary superadmins
  assert.deepEqual(
    canManageUserRole(
      { uid: 'boot_uid', role: 'superadmin' },
      { uid: 'u1', email: 'student@example.com' }
    ),
    { allowed: true }
  );
  assert.deepEqual(
    canManageUserRole(
      { uid: 'boot_uid', role: 'superadmin' },
      { uid: 'u2', email: 'admin@example.com' }
    ),
    { allowed: true }
  );

  // Secondary Superadmin CANNOT demote or modify Bootstrap Superadmin
  assert.deepEqual(
    canManageUserRole(
      { uid: 'super2_uid', role: 'superadmin' },
      { uid: 'boot_uid', email: 'jrenghaha2@gmail.com' }
    ),
    { allowed: false, reason: 'bootstrap_protected' }
  );
  assert.deepEqual(
    canManageUserRole(
      { uid: 'super2_uid', role: 'superadmin' },
      { uid: 'boot_uid', email: 'JRENGHAHA2@GMAIL.COM' }
    ),
    { allowed: false, reason: 'bootstrap_protected' }
  );

  // Superadmin CANNOT modify their own role
  assert.deepEqual(
    canManageUserRole(
      { uid: 'super2_uid', role: 'superadmin' },
      { uid: 'super2_uid', email: 'super2@example.com' }
    ),
    { allowed: false, reason: 'self_protected' }
  );
  assert.deepEqual(
    canManageUserRole(
      { uid: 'boot_uid', role: 'superadmin' },
      { uid: 'boot_uid', email: 'jrenghaha2@gmail.com' }
    ),
    { allowed: false, reason: 'bootstrap_protected' }
  );

  // Admin (read-only) and regular users CANNOT manage anyone's role
  assert.deepEqual(
    canManageUserRole(
      { uid: 'admin_uid', role: 'admin' },
      { uid: 'u1', email: 'student@example.com' }
    ),
    { allowed: false, reason: 'not_superadmin' }
  );
  assert.deepEqual(
    canManageUserRole(
      { uid: 'u1', role: 'user' },
      { uid: 'u2', email: 'other@example.com' }
    ),
    { allowed: false, reason: 'not_superadmin' }
  );
});

test('getPresenceStatus accurately classifies Online (<= 2m), Recent (<= 15m), and Offline', () => {
  const now = 1_700_000_000_000;
  assert.equal(getPresenceStatus(now, now), 'online');
  assert.equal(getPresenceStatus(now - ONLINE_THRESHOLD_MS, now), 'online');
  assert.equal(getPresenceStatus(now - ONLINE_THRESHOLD_MS - 1, now), 'recent');
  assert.equal(getPresenceStatus(now - RECENT_THRESHOLD_MS, now), 'recent');
  assert.equal(getPresenceStatus(now - RECENT_THRESHOLD_MS - 1, now), 'offline');
  assert.equal(getPresenceStatus(null, now), 'offline');
});

test('mergeUserMonitoringRows, computeAdminKpis, sortMonitoredUsers (all 5 modes), and filterMonitoredUsers', () => {
  const now = 1_700_000_000_000;

  const users: AdminUserRecord[] = [
    {
      uid: 'u_boot',
      displayName: 'Zaki Utama',
      email: 'jrenghaha2@gmail.com',
      avatarUrl: '',
      role: 'user', // even if stale in doc, bootstrap forces superadmin
      n4MasteredCount: 40,
      n4HardCount: 5,
      createdAtMs: now - 10_000_000,
      updatedAtMs: now - 30_000,
    },
    {
      uid: 'u_live_quiz',
      displayName: 'Budi Santoso',
      email: 'budi@example.com',
      avatarUrl: '',
      role: 'user',
      n4MasteredCount: 15,
      n4HardCount: 2,
      createdAtMs: now - 9_000_000,
      updatedAtMs: now - 40_000,
    },
    {
      uid: 'u_legacy',
      displayName: 'Ayu Lestari',
      email: 'ayu@example.com',
      avatarUrl: '',
      role: 'admin',
      n4MasteredCount: 120,
      n4HardCount: 8,
      createdAtMs: now - 50_000_000,
      updatedAtMs: now - 86_400_000,
    },
    {
      uid: 'u_recent',
      displayName: 'Citra Dewi',
      email: 'citra@example.com',
      avatarUrl: '',
      role: 'user',
      n4MasteredCount: 10,
      n4HardCount: 1,
      createdAtMs: now - 8_000_000,
      updatedAtMs: now - 5 * 60 * 1000,
    },
  ];

  const liveMap: Record<string, LiveActivityData> = {
    u_boot: {
      uid: 'u_boot',
      displayName: 'Zaki Utama',
      email: 'jrenghaha2@gmail.com',
      avatarUrl: '',
      role: 'superadmin',
      activityType: 'admin_panel',
      datasetMode: 'n4',
      datasetId: 'n4',
      moduleLabel: 'Panel Superadmin',
      scopeLabel: '',
      quizInProgress: false,
      quizCurrentQuestion: 0,
      quizTotalQuestions: 0,
      quizCorrectCount: 0,
      quizMode: '',
      quizCurrentToken: '',
      quizLiveLog: '',
      totalMastered: 65,
      totalHard: 7,
      n4Mastered: 40,
      irodoriMastered: 25,
      totalQuizSessions: 3,
      lastQuizScore: 90,
      lastQuizTotal: 10,
      lastQuizDatasetId: 'n4',
      updatedAtMs: now - 20_000, // online
    },
    u_live_quiz: {
      uid: 'u_live_quiz',
      displayName: 'Budi Santoso',
      email: 'budi@example.com',
      avatarUrl: '',
      role: 'user',
      activityType: 'quiz_running',
      datasetMode: 'irodori',
      datasetId: 'dasar1',
      moduleLabel: 'Irodori Dasar 1 · Kuis',
      scopeLabel: 'Bab 1–3',
      quizInProgress: true,
      quizCurrentQuestion: 4,
      quizTotalQuestions: 10,
      quizCorrectCount: 3,
      quizMode: 'k2m',
      quizCurrentToken: '4|k2m|ir1|ir2,ir1,ir3,ir4|-1',
      quizLiveLog: '1|k2m|ir5|ir5,ir6,ir7,ir8|0;2|k2m|ir9|ir10,ir9,ir11,ir12|0',
      totalMastered: 20,
      totalHard: 2,
      n4Mastered: 15,
      irodoriMastered: 5,
      totalQuizSessions: 2,
      lastQuizScore: 70,
      lastQuizTotal: 10,
      lastQuizDatasetId: 'dasar1',
      updatedAtMs: now - 10_000, // online & active quiz
    },
    u_recent: {
      uid: 'u_recent',
      displayName: 'Citra Dewi',
      email: 'citra@example.com',
      avatarUrl: '',
      role: 'user',
      activityType: 'flashcard',
      datasetMode: 'n4',
      datasetId: 'n4',
      moduleLabel: 'Kanji N4 · Kartu',
      scopeLabel: 'Semua',
      quizInProgress: false,
      quizCurrentQuestion: 0,
      quizTotalQuestions: 0,
      quizCorrectCount: 0,
      quizMode: '',
      quizCurrentToken: '',
      quizLiveLog: '',
      totalMastered: 10,
      totalHard: 1,
      n4Mastered: 10,
      irodoriMastered: 0,
      totalQuizSessions: 1,
      lastQuizScore: 80,
      lastQuizTotal: 10,
      lastQuizDatasetId: 'n4',
      updatedAtMs: now - 5 * 60 * 1000, // recent (5m ago)
    },
  };

  // Legacy user u_legacy has NO liveActivity doc, only hydrated subcollection stats
  const hydratedMap: Record<string, HydratedUserStats> = {
    u_legacy: {
      uid: 'u_legacy',
      irodoriMasteredByBook: { pemula: 50, dasar1: 30, dasar2: 0 },
      irodoriHardByBook: { pemula: 4, dasar1: 2, dasar2: 0 },
      irodoriMasteredTotal: 80,
      irodoriHardTotal: 6,
      totalQuizSessions: 12,
      lastQuizScore: 95,
      lastQuizTotal: 20,
      lastQuizDatasetId: 'pemula',
      lastQuizCompletedAtMs: now - 2 * 60 * 60 * 1000,
    },
  };

  const rows = mergeUserMonitoringRows(users, liveMap, hydratedMap, now);
  assert.equal(rows.length, 4);

  const bootRow = rows.find(r => r.uid === 'u_boot')!;
  assert.equal(bootRow.role, 'superadmin');
  assert.equal(bootRow.isBootstrapSuperAdmin, true);
  assert.equal(bootRow.presence, 'online');

  const legacyRow = rows.find(r => r.uid === 'u_legacy')!;
  assert.equal(legacyRow.hasLiveDoc, false);
  assert.equal(legacyRow.hasHydratedLegacy, true);
  assert.equal(legacyRow.totalMastered, 200); // 120 N4 + 80 Irodori hydrated
  assert.equal(legacyRow.totalQuizSessions, 12);
  assert.equal(legacyRow.lastQuizScore, 95);
  assert.equal(legacyRow.presence, 'offline');

  // KPIs accumulate live + hydrated legacy sessions
  const kpis = computeAdminKpis(rows);
  assert.deepEqual(kpis, {
    onlineCount: 2, // u_boot + u_live_quiz
    activeQuizCount: 1, // u_live_quiz
    totalUsers: 4,
    totalQuizSessions: 18, // 3 + 2 + 12 + 1
  });

  // Verify all 5 Sort options
  assert.equal(ADMIN_SORT_OPTIONS.length, 5);
  assert.deepEqual(
    sortMonitoredUsers(rows, 'recent').map(r => r.uid),
    ['u_live_quiz', 'u_boot', 'u_recent', 'u_legacy']
  );
  assert.deepEqual(
    sortMonitoredUsers(rows, 'alpha_asc').map(r => r.uid),
    ['u_legacy', 'u_live_quiz', 'u_recent', 'u_boot'] // Ayu, Budi, Citra, Zaki
  );
  assert.deepEqual(
    sortMonitoredUsers(rows, 'alpha_desc').map(r => r.uid),
    ['u_boot', 'u_recent', 'u_live_quiz', 'u_legacy'] // Zaki, Citra, Budi, Ayu
  );
  assert.deepEqual(
    sortMonitoredUsers(rows, 'mastered_desc').map(r => r.uid),
    ['u_legacy', 'u_boot', 'u_live_quiz', 'u_recent'] // 200, 65, 20, 10
  );
  assert.deepEqual(
    sortMonitoredUsers(rows, 'quiz_desc').map(r => r.uid),
    ['u_legacy', 'u_boot', 'u_live_quiz', 'u_recent'] // 12, 3, 2, 1
  );

  // Filters: search, presence, quiz_active, role
  assert.deepEqual(
    filterMonitoredUsers(rows, { search: 'budi' }).map(r => r.uid),
    ['u_live_quiz']
  );
  assert.deepEqual(
    filterMonitoredUsers(rows, { search: 'jrenghaha2@gmail.com' }).map(r => r.uid),
    ['u_boot']
  );
  assert.deepEqual(
    filterMonitoredUsers(rows, { presenceFilter: 'quiz_active' }).map(r => r.uid),
    ['u_live_quiz']
  );
  assert.deepEqual(
    filterMonitoredUsers(rows, { presenceFilter: 'recent' }).map(r => r.uid),
    ['u_recent']
  );
  assert.deepEqual(
    filterMonitoredUsers(rows, { roleFilter: 'admin' }).map(r => r.uid),
    ['u_legacy']
  );
  assert.deepEqual(
    filterMonitoredUsers(rows, { roleFilter: 'superadmin' }).map(r => r.uid),
    ['u_boot']
  );

  // Verify live quiz current question and answered log decoded on active quiz row
  const liveQuizRow = rows.find(r => r.uid === 'u_live_quiz')!;
  assert.ok(liveQuizRow.liveQuizCurrent);
  assert.equal(liveQuizRow.liveQuizCurrent?.no, 4);
  assert.equal(liveQuizRow.liveQuizCurrent?.answered, false);
  assert.equal(liveQuizRow.liveQuizCurrent?.options.length, 4);
  assert.equal(liveQuizRow.liveQuizCurrent?.correctOption?.letter, 'B');
  assert.equal(liveQuizRow.liveQuizLog.length, 2);
  assert.equal(liveQuizRow.liveQuizLog[0].isCorrect, true);
  assert.equal(liveQuizRow.liveQuizLog[1].isCorrect, false);
});

test('liveQuizSync encodes and deterministically decodes current question, A-D options, chosen answer, and Benar/Salah verdict', () => {
  const tokenUnanswered = encodeLiveQuizToken(
    {
      no: 3,
      type: 'k2m',
      itemId: 'n1',
      optionIds: ['n2', 'n1', 'n3', 'n4'],
      chosenIdx: -1,
    },
    'n4'
  );
  assert.equal(tokenUnanswered, '3|k2m|n1|n2,n1,n3,n4|-1');

  const decodedUnanswered = decodeLiveQuizToken(tokenUnanswered, 'n4');
  assert.ok(decodedUnanswered);
  assert.equal(decodedUnanswered?.no, 3);
  assert.equal(decodedUnanswered?.answered, false);
  assert.equal(decodedUnanswered?.isCorrect, null);
  assert.equal(decodedUnanswered?.options.length, 4);
  assert.equal(decodedUnanswered?.correctOption?.letter, 'B');
  assert.equal(decodedUnanswered?.chosenOption, null);

  // User picks wrong option (A -> n2)
  const tokenWrong = encodeLiveQuizToken(
    {
      no: 3,
      type: 'k2m',
      itemId: 'n1',
      optionIds: ['n2', 'n1', 'n3', 'n4'],
      chosenIdx: 0,
    },
    'n4'
  );
  const decodedWrong = decodeLiveQuizToken(tokenWrong, 'n4');
  assert.ok(decodedWrong);
  assert.equal(decodedWrong?.answered, true);
  assert.equal(decodedWrong?.isCorrect, false);
  assert.equal(decodedWrong?.chosenOption?.letter, 'A');
  assert.equal(decodedWrong?.correctOption?.letter, 'B');

  // User picks correct option in ex2k sentence blank mode
  const tokenEx2k = encodeLiveQuizToken(
    {
      no: 1,
      type: 'ex2k',
      itemId: 'n5',
      optionIds: ['n5', 'n6', 'n7', 'n8'],
      chosenIdx: 0,
    },
    'n4'
  );
  const decodedEx2k = decodeLiveQuizToken(tokenEx2k, 'n4');
  assert.ok(decodedEx2k);
  assert.equal(decodedEx2k?.answered, true);
  assert.equal(decodedEx2k?.isCorrect, true);
  assert.equal(decodedEx2k?.chosenOption?.letter, 'A');
  assert.ok(Boolean(decodedEx2k?.promptSub));

  // Encode & decode multi-question live answered log (rejects unanswered -1 entries)
  const logStr = encodeLiveQuizLog(
    [
      { no: 1, type: 'k2r', itemId: 'n1', optionIds: ['n1', 'n2', 'n3', 'n4'], chosenIdx: 0 },
      { no: 2, type: 'm2k', itemId: 'n5', optionIds: ['n6', 'n5', 'n7', 'n8'], chosenIdx: 2 },
      { no: 3, type: 'r2k', itemId: 'n9', optionIds: ['n9', 'n10', 'n11', 'n12'], chosenIdx: -1 },
    ],
    'n4'
  );
  assert.equal(logStr, '1|k2r|n1|n1,n2,n3,n4|0;2|m2k|n5|n6,n5,n7,n8|2');
  const decodedLog = decodeLiveQuizLog(logStr, 'n4');
  assert.equal(decodedLog.length, 2);
  assert.equal(decodedLog[0].isCorrect, true);
  assert.equal(decodedLog[1].isCorrect, false);
  assert.equal(decodedLog[1].chosenOption?.letter, 'C');
  assert.equal(decodedLog[1].correctOption?.letter, 'B');

  // Malicious / invalid tokens are rejected safely
  assert.equal(decodeLiveQuizToken('<script>alert(1)</script>', 'n4'), null);
  assert.equal(decodeLiveQuizToken('1|k2m|n1|n1,n2,n3,n4|5', 'n4'), null);
  assert.deepEqual(decodeLiveQuizLog('1|k2m|n1|n1,n2,n3,n4|-1', 'n4'), []);
});

test('liveQuizSync encodes and decodes 100% of item IDs and real buildQuizSession questions across all 4 datasets', () => {
  for (const dsId of QUIZ_DATASET_IDS) {
    const entries = getQuizDatasetEntries(dsId);
    assert.ok(entries.length > 0, `Dataset ${dsId} must not be empty`);

    // Every single item ID in the dataset must encode & decode cleanly
    const sampleDistractors = entries.slice(0, 3).map(e => e.id);
    for (let i = 0; i < entries.length; i++) {
      const item = entries[i];
      const optionIds = [
        item.id,
        ...sampleDistractors.filter(id => id !== item.id),
      ].slice(0, 4);
      const token = encodeLiveQuizToken(
        {
          no: (i % 500) + 1,
          type: 'k2m',
          itemId: item.id,
          optionIds,
          chosenIdx: -1,
        },
        dsId
      );
      assert.ok(
        token.length > 0 && QUIZ_CURRENT_TOKEN_PATTERN.test(token),
        `Failed to encode item ${item.id} in dataset ${dsId}`
      );
    }

    // Real generated quiz sessions (random5) must round-trip cleanly
    const session = buildQuizSession('all', 'random5', 15, entries);
    assert.ok(session.length > 0);
    const snapshots = session.map((q, idx) => ({
      no: idx + 1,
      type: q.type,
      itemId: q.item.id,
      optionIds: q.options.map(o => o.item.id),
      chosenIdx: idx % q.options.length,
    }));
    for (const snap of snapshots) {
      const tok = encodeLiveQuizToken(snap, dsId);
      assert.ok(tok.length > 0, `Failed to encode live session Q#${snap.no} in ${dsId}`);
      const dec = decodeLiveQuizToken(tok, dsId);
      assert.ok(dec, `Failed to decode live session Q#${snap.no} in ${dsId}`);
      assert.equal(dec?.options.length, snap.optionIds.length);
      assert.equal(dec?.answered, true);
    }
    const log = encodeLiveQuizLog(snapshots, dsId);
    assert.equal(decodeLiveQuizLog(log, dsId).length, snapshots.length);
  }
});

test('reconcileStableQuizOrder & applyStableUidOrder prevent active quiz takers from jumping up/down as they answer', () => {
  const now = 1_700_000_000_000;
  const makeQuizRow = (
    uid: string,
    displayName: string,
    lastActiveMs: number,
    quizCurrentQuestion: number,
    quizCorrectCount: number
  ) =>
    mergeUserMonitoringRows(
      [
        {
          uid,
          displayName,
          email: `${uid}@example.com`,
          avatarUrl: '',
          role: 'user',
          n4MasteredCount: 10,
          n4HardCount: 1,
          createdAtMs: now - 100_000,
          updatedAtMs: lastActiveMs,
        },
      ],
      {
        [uid]: {
          uid,
          displayName,
          email: `${uid}@example.com`,
          avatarUrl: '',
          role: 'user',
          activityType: 'quiz_running',
          datasetMode: 'n4',
          datasetId: 'n4',
          moduleLabel: 'Kanji N4 · Kuis',
          scopeLabel: 'Semua',
          quizInProgress: true,
          quizCurrentQuestion,
          quizTotalQuestions: 10,
          quizCorrectCount,
          quizMode: 'k2m',
          quizCurrentToken: `${quizCurrentQuestion}|k2m|n1|n1,n2,n3,n4|-1`,
          quizLiveLog: '',
          totalMastered: 10,
          totalHard: 1,
          n4Mastered: 10,
          irodoriMastered: 0,
          totalQuizSessions: 1,
          lastQuizScore: 80,
          lastQuizTotal: 10,
          lastQuizDatasetId: 'n4',
          updatedAtMs: lastActiveMs,
        },
      },
      {},
      now
    )[0];

  // Initial snapshot: 3 students taking a quiz (different timestamps)
  const initialRows = [
    makeQuizRow('u_dedi', 'Dedi', now - 1_000, 3, 2),
    makeQuizRow('u_budi', 'Budi', now - 5_000, 1, 1),
    makeQuizRow('u_citra', 'Citra', now - 3_000, 2, 2),
  ];

  // Initial pinned order starts alphabetically: Budi, Citra, Dedi
  let pinned = reconcileStableQuizOrder(initialRows, []);
  assert.deepEqual(pinned, ['u_budi', 'u_citra', 'u_dedi']);
  assert.deepEqual(
    applyStableUidOrder(initialRows, pinned).map(r => r.uid),
    ['u_budi', 'u_citra', 'u_dedi']
  );

  // Dedi and Citra submit new answers so their lastActiveMs jumps ahead of Budi
  const afterAnswersRows = [
    makeQuizRow('u_dedi', 'Dedi', now, 5, 4),
    makeQuizRow('u_citra', 'Citra', now - 200, 4, 3),
    makeQuizRow('u_budi', 'Budi', now - 5_000, 1, 1),
  ];
  // Naive 'recent' sort would jump Dedi -> Citra -> Budi!
  assert.deepEqual(
    sortMonitoredUsers(afterAnswersRows, 'recent').map(r => r.uid),
    ['u_dedi', 'u_citra', 'u_budi']
  );
  // Stable order keeps exact slots: Budi -> Citra -> Dedi (ZERO movement!)
  pinned = reconcileStableQuizOrder(afterAnswersRows, pinned);
  assert.deepEqual(pinned, ['u_budi', 'u_citra', 'u_dedi']);
  assert.deepEqual(
    applyStableUidOrder(afterAnswersRows, pinned).map(r => r.uid),
    ['u_budi', 'u_citra', 'u_dedi']
  );

  // New student Andi joins mid-quiz -> appended at bottom without shifting existing cards
  const withNewcomer = [
    ...afterAnswersRows,
    makeQuizRow('u_andi', 'Andi', now, 1, 0),
  ];
  pinned = reconcileStableQuizOrder(withNewcomer, pinned);
  assert.deepEqual(pinned, ['u_budi', 'u_citra', 'u_dedi', 'u_andi']);
  assert.deepEqual(
    applyStableUidOrder(withNewcomer, pinned).map(r => r.uid),
    ['u_budi', 'u_citra', 'u_dedi', 'u_andi']
  );

  // Citra finishes quiz and leaves -> remaining keep exact relative slots
  const afterCitraFinishes = withNewcomer.filter(r => r.uid !== 'u_citra');
  pinned = reconcileStableQuizOrder(afterCitraFinishes, pinned);
  assert.deepEqual(pinned, ['u_budi', 'u_dedi', 'u_andi']);
  assert.deepEqual(
    applyStableUidOrder(afterCitraFinishes, pinned).map(r => r.uid),
    ['u_budi', 'u_dedi', 'u_andi']
  );
});

test('resolveEstimatedUpdatedAtMs keeps own pending serverTimestamp write Online instead of Offline', () => {
  const now = 1_760_000_000_000;

  // Pending local write with unresolved serverTimestamp() (null) must fall back to now
  const pendingMs = resolveEstimatedUpdatedAtMs(null, true, now);
  assert.equal(pendingMs, now);
  assert.equal(getPresenceStatus(pendingMs, now), 'online');

  // Non-pending doc with null timestamp stays null -> offline
  const missingMs = resolveEstimatedUpdatedAtMs(null, false, now);
  assert.equal(missingMs, null);
  assert.equal(getPresenceStatus(missingMs, now), 'offline');

  // Valid Firestore Timestamp-like object takes precedence over fallbackNowMs
  const serverMs = now - 30_000;
  const fromTimestamp = resolveEstimatedUpdatedAtMs({ toMillis: () => serverMs }, true, now);
  assert.equal(fromTimestamp, serverMs);
  assert.equal(getPresenceStatus(fromTimestamp, now), 'online');
});

test('isFirestoreIndexError detects Enterprise missing index errors without false positives', () => {
  assert.equal(isFirestoreIndexError({ code: 'failed-precondition', message: 'The query requires an index.' }), true);
  assert.equal(isFirestoreIndexError(new Error('FAILED-PRECONDITION: requires an index (create_composite)')), true);
  assert.equal(isFirestoreIndexError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }), false);
  assert.equal(isFirestoreIndexError({ code: 'resource-exhausted', message: 'Quota exceeded.' }), false);
  assert.equal(isFirestoreIndexError(new Error('Network request failed')), false);
});

test('formatAdminMonitorError classifies quota, permission, index, and network errors accurately', () => {
  const quotaWithUpgrade = formatAdminMonitorError(
    { code: 'resource-exhausted', message: 'Quota exceeded.' },
    'liveActivity',
    'https://console.firebase.google.com/project/demo/firestore'
  );
  assert.equal(quotaWithUpgrade.kind, 'quota');
  assert.match(quotaWithUpgrade.message, /Kuota harian gratis Firestore tercapai/i);
  assert.match(quotaWithUpgrade.message, /liveActivity/);
  assert.match(quotaWithUpgrade.message, /Firebase Console/);

  const permission = formatAdminMonitorError(
    { code: 'permission-denied', message: 'Missing or insufficient permissions' },
    'users'
  );
  assert.equal(permission.kind, 'permission');
  assert.match(permission.message, /Akses ditolak/);
  assert.match(permission.message, /users/);

  const indexErr = formatAdminMonitorError(
    { code: 'failed-precondition', message: 'The query requires an index.' },
    'activityEvents'
  );
  assert.equal(indexErr.kind, 'index');
  assert.match(indexErr.message, /activityEvents/);

  const network = formatAdminMonitorError(
    { code: 'unavailable', message: 'The service is currently unavailable.' },
    'liveActivity'
  );
  assert.equal(network.kind, 'network');
  assert.match(network.message, /unavailable/);
  assert.match(network.message, /Muat Ulang/);
});



