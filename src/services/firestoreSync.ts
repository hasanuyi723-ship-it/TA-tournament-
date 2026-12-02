import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User as FirebaseAuthUser } from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AdminConfig,
  AdminUserTransaction,
  LeaderboardData,
  LeaderboardEntry,
  MatchItem,
  MatchResult,
  NotificationItem,
  SmsTransactionRecord,
  Transaction,
  User,
  WinPoolDraftEntry,
} from '../types';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export function isFirebaseBootstrapAdmin(fbUser: FirebaseAuthUser | null = auth.currentUser): boolean {
  return Boolean(
    fbUser &&
      fbUser.emailVerified &&
      fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
  );
}

function mapFirestoreUser(docId: string, data: Record<string, unknown>): User {
  const email = String(data.email || '');
  const role = String(data.role || 'user');
  const deposited = Number(data.depositedBalance) || 0;
  const winning = Number(data.winningBalance) || 0;
  const today = todayIsoDate();
  const isNewDay = String(data.lastWithdrawDate || '') !== today;

  return {
    id: String(data.uid || docId),
    zvyId: String(data.zvyId || '#250000'),
    username: String(data.username || 'Player'),
    email,
    phone: String(data.phone || ''),
    depositedBalance: deposited,
    winningBalance: winning,
    balance: deposited + winning,
    matchesPlayed: Number(data.matchesPlayed) || 0,
    totalKills: Number(data.totalKills) || 0,
    totalWon: Number(data.totalWon) || 0,
    dailyWithdrawsUsed: isNewDay ? 0 : Number(data.dailyWithdrawsUsed) || 0,
    lastWithdrawDate: today,
    avatarUrl: typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined,
    isAdmin: role === 'admin' || email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
    banned: Boolean(data.banned),
    banReason: typeof data.banReason === 'string' && data.banReason ? data.banReason : undefined,
  };
}

function mapFirestoreMatch(docId: string, data: Record<string, unknown>): MatchItem {
  return {
    id: String(data.id || docId),
    matchNumber: String(data.matchNumber || '#000000'),
    category: (data.category as MatchItem['category']) || 'BR',
    subCategory: (data.subCategory as MatchItem['subCategory']) || 'br_solo',
    title: String(data.title || ''),
    scheduleLabel: String(data.scheduleLabel || ''),
    startsAtMs: Number(data.startsAtMs) || Date.now(),
    prizePool: Number(data.prizePool) || 0,
    perKill: Number(data.perKill) || 0,
    entryFee: Number(data.entryFee) || 0,
    entryType: (data.entryType as MatchItem['entryType']) || 'Solo',
    playersPerSlot: Number(data.playersPerSlot) || 1,
    map: String(data.map || 'Bermuda'),
    version: (data.version as MatchItem['version']) || 'TPP',
    deviceMode: (data.deviceMode as MatchItem['deviceMode']) || 'Mobile',
    totalSlots: Number(data.totalSlots) || 48,
    participants: Array.isArray(data.participants) ? (data.participants as MatchItem['participants']) : [],
    roomId: String(data.roomId || 'Pending'),
    roomPassword: String(data.roomPassword || 'Pending'),
    roomVisibleBeforeMin: Number(data.roomVisibleBeforeMin) || 4,
    rulesBn: Array.isArray(data.rulesBn) ? (data.rulesBn as string[]) : [],
    rulesEn: Array.isArray(data.rulesEn) ? (data.rulesEn as string[]) : [],
    prizeBreakdown: Array.isArray(data.prizeBreakdown)
      ? (data.prizeBreakdown as MatchItem['prizeBreakdown'])
      : [],
    status: (data.status as MatchItem['status']) || 'upcoming',
    winPoolDrafts: (data.winPoolDrafts as MatchItem['winPoolDrafts']) || undefined,
    resultDrafts: (data.resultDrafts as MatchItem['resultDrafts']) || undefined,
  };
}

export async function signInWithGoogleFirebase(): Promise<User> {
  const prevMode = localStorage.getItem('zvy_tour_auth_mode');
  localStorage.setItem('zvy_tour_auth_mode', 'firebase');
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    return await ensureFirebaseUserProfile(fbUser);
  } catch (err) {
    if (prevMode) {
      localStorage.setItem('zvy_tour_auth_mode', prevMode);
    } else {
      localStorage.removeItem('zvy_tour_auth_mode');
    }
    throw err;
  }
}

export async function linkGoogleAdminFirebase(): Promise<FirebaseAuthUser> {
  const result = await signInWithPopup(auth, googleProvider);
  if (result.user.email?.toLowerCase() !== BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    throw new Error(`Please sign in with admin Google account (${BOOTSTRAP_ADMIN_EMAIL}) to enable cloud admin sync.`);
  }
  await ensureFirebaseUserProfile(result.user);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export async function ensureFirebaseUserProfile(fbUser: FirebaseAuthUser): Promise<User> {
  const userPath = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapFirestoreUser(snap.id, snap.data() as Record<string, unknown>);
    }

    const isAdminAccount = isFirebaseBootstrapAdmin(fbUser);
    const randomTag = Math.floor(260000 + Math.random() * 700000);
    const rawName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'TA Player')
      .trim()
      .slice(0, 32);
    const nowDate = todayIsoDate();

    const payload: Record<string, unknown> = {
      uid: fbUser.uid,
      zvyId: isAdminAccount ? '#000001' : `#${randomTag}`,
      username: rawName || 'TA Player',
      email: fbUser.email || '',
      phone: '',
      balance: 0,
      depositedBalance: 0,
      winningBalance: 0,
      matchesPlayed: 0,
      totalKills: 0,
      totalWon: 0,
      dailyWithdrawsUsed: 0,
      lastWithdrawDate: nowDate,
      role: isAdminAccount ? 'admin' : 'user',
      banned: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (fbUser.photoURL && fbUser.photoURL.length <= 350000) {
      payload.avatarUrl = fbUser.photoURL;
    }

    await setDoc(ref, payload);

    const notifId = `n_welcome_${Date.now()}`;
    await setDoc(doc(db, 'users', fbUser.uid, 'notifications', notifId), {
      id: notifId,
      userId: fbUser.uid,
      category: 'app',
      title: 'Welcome to TA TOUR!',
      body: `Your TA ID is ${payload.zvyId}. Join live matches & receive instant room updates across all devices.`,
      timeAgo: 'Just now',
      read: false,
      createdAt: serverTimestamp(),
    });

    if (isAdminAccount) {
      await setDoc(doc(db, 'admins', fbUser.uid), {
        uid: fbUser.uid,
        email: fbUser.email || BOOTSTRAP_ADMIN_EMAIL,
        grantedAt: serverTimestamp(),
      });
    }

    const createdSnap = await getDoc(ref);
    return mapFirestoreUser(fbUser.uid, (createdSnap.data() || payload) as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribePublicLiveData(callbacks: {
  onMatches: (matches: MatchItem[]) => void;
  onResults: (results: MatchResult[]) => void;
  onAdminConfig: (config: AdminConfig) => void;
  onLeaderboard?: (leaderboard: LeaderboardData) => void;
}): Unsubscribe {
  const matchesQuery = query(
    collection(db, 'matches'),
    where('status', 'in', ['upcoming', 'live', 'completed']),
  );

  const unsubMatches = onSnapshot(
    matchesQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapFirestoreMatch(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.startsAtMs - b.startsAtMs);
      callbacks.onMatches(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'matches');
    },
  );

  const resultsQuery = query(
    collection(db, 'results'),
    where('category', 'in', ['BR', 'CS', 'LW', 'ONE_HP']),
  );

  const unsubResults = onSnapshot(
    resultsQuery,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as MatchResult);
      callbacks.onResults(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'results');
    },
  );

  const leaderboardQuery = query(
    collection(db, 'leaderboard'),
    where('earnings', '>=', 0),
  );

  const unsubLeaderboard = onSnapshot(
    leaderboardQuery,
    (snapshot) => {
      if (!callbacks.onLeaderboard) return;
      const ranked: LeaderboardEntry[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            userId: String(data.uid || d.id),
            username: String(data.username || 'Player'),
            matchesPlayed: Number(data.matchesPlayed) || 0,
            earnings: Number(data.earnings) || 0,
            avatarUrl: typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined,
          };
        })
        .filter((e) => e.earnings > 0)
        .sort((a, b) => b.earnings - a.earnings || b.matchesPlayed - a.matchesPlayed)
        .slice(0, 50)
        .map((item, idx) => ({ ...item, rank: idx + 1 }));

      callbacks.onLeaderboard({
        weekly: ranked,
        monthly: ranked,
        allTime: ranked,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'leaderboard');
    },
  );

  const supportRef = doc(db, 'appConfig', 'support');
  const unsubSupport = onSnapshot(
    supportRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data();
      if (data?.supportWhatsapp) {
        callbacks.onAdminConfig({
          supportWhatsapp: String(data.supportWhatsapp),
          supportName: String(data.supportName || 'TA TOUR Official Support'),
          depositNumbers: data.depositNumbers as AdminConfig['depositNumbers'],
          minDeposit: typeof data.minDeposit === 'number' ? data.minDeposit : undefined,
          minWithdraw: typeof data.minWithdraw === 'number' ? data.minWithdraw : undefined,
          welcomeNotice: typeof data.welcomeNotice === 'string' ? data.welcomeNotice : undefined,
          tutorialVideos: data.tutorialVideos as AdminConfig['tutorialVideos'],
          storyboardSlides: Array.isArray(data.storyboardSlides)
            ? (data.storyboardSlides as AdminConfig['storyboardSlides'])
            : undefined,
          apkDownloadUrl: typeof data.apkDownloadUrl === 'string' ? data.apkDownloadUrl : undefined,
        });
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'appConfig/support');
    },
  );

  return () => {
    unsubMatches();
    unsubResults();
    unsubLeaderboard();
    unsubSupport();
  };
}

export function subscribeUserLiveData(
  uid: string,
  callbacks: {
    onUser: (user: User) => void;
    onTransactions: (txs: Transaction[]) => void;
    onNotifications: (notifs: NotificationItem[]) => void;
  },
): Unsubscribe {
  const userRef = doc(db, 'users', uid);
  const unsubUser = onSnapshot(
    userRef,
    (snapshot) => {
      if (snapshot.exists()) {
        callbacks.onUser(mapFirestoreUser(snapshot.id, snapshot.data() as Record<string, unknown>));
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    },
  );

  const txQuery = query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid));
  const unsubTx = onSnapshot(
    txQuery,
    (snapshot) => {
      const list: Transaction[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            type: (data.type as Transaction['type']) || 'deposit',
            title: String(data.title || ''),
            amount: Number(data.amount) || 0,
            method: data.method ? String(data.method) : undefined,
            accountNumber: data.accountNumber ? String(data.accountNumber) : undefined,
            status: (data.status as Transaction['status']) || 'completed',
            createdAt: toIsoString(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callbacks.onTransactions(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${uid}/transactions`);
    },
  );

  const notifQuery = query(collection(db, 'users', uid, 'notifications'), where('userId', '==', uid));
  const unsubNotif = onSnapshot(
    notifQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            category: data.category as NotificationItem['category'],
            title: String(data.title || ''),
            body: String(data.body || ''),
            timeAgo: String(data.timeAgo || 'Just now'),
            read: Boolean(data.read),
            _sortMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => b._sortMs - a._sortMs)
        .map(({ _sortMs: _ignored, ...rest }) => rest);
      callbacks.onNotifications(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${uid}/notifications`);
    },
  );

  return () => {
    unsubUser();
    unsubTx();
    unsubNotif();
  };
}

const LEGACY_SEED_MATCH_IDS = new Set([
  'm_144237',
  'm_144238',
  'm_144241',
  'm_144250',
  'm_210104',
  'm_210109',
  'm_210115',
  'm_310501',
  'm_310508',
  'm_310514',
  'm_410101',
  'm_410102',
  'm_410103',
]);

const LEGACY_SEED_RESULT_IDS = new Set([
  'res_1',
  'res_2',
  'res_3',
  'res_4',
  'res_5',
  'res_6',
  'res_7',
  'res_8',
  'res_9',
  'res_10',
  'res_11',
  'res_12',
]);

export async function seedFirestoreIfNeeded(params: {
  matches: MatchItem[];
  results: MatchResult[];
  adminConfig: AdminConfig;
}): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;

  try {
    const supportRef = doc(db, 'appConfig', 'support');
    const supportSnap = await getDoc(supportRef);
    const currentEpoch = supportSnap.exists() ? Number(supportSnap.data()?.resetEpoch) || 0 : 0;

    if (currentEpoch < 2) {
      const existingMatches = await getDocs(
        query(collection(db, 'matches'), where('status', 'in', ['upcoming', 'live', 'completed'])),
      );
      for (const mDoc of existingMatches.docs) {
        if (LEGACY_SEED_MATCH_IDS.has(mDoc.id)) {
          await deleteDoc(doc(db, 'matches', mDoc.id));
        }
      }

      const existingResults = await getDocs(
        query(collection(db, 'results'), where('category', 'in', ['BR', 'CS', 'LW', 'ONE_HP'])),
      );
      for (const rDoc of existingResults.docs) {
        if (LEGACY_SEED_RESULT_IDS.has(rDoc.id)) {
          await deleteDoc(doc(db, 'results', rDoc.id));
        }
      }

      await setDoc(
        supportRef,
        {
          ...buildCleanConfigPayload(params.adminConfig),
          resetEpoch: 2,
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'matches');
  }
}

export async function resetFirestoreAppData(adminConfig: AdminConfig): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  try {
    const existingMatches = await getDocs(
      query(collection(db, 'matches'), where('status', 'in', ['upcoming', 'live', 'completed'])),
    );
    for (const d of existingMatches.docs) {
      await deleteDoc(doc(db, 'matches', d.id));
    }

    const existingResults = await getDocs(
      query(collection(db, 'results'), where('category', 'in', ['BR', 'CS', 'LW', 'ONE_HP'])),
    );
    for (const d of existingResults.docs) {
      await deleteDoc(doc(db, 'results', d.id));
    }

    const existingLeaderboard = await getDocs(
      query(collection(db, 'leaderboard'), where('earnings', '>=', 0)),
    );
    for (const d of existingLeaderboard.docs) {
      await deleteDoc(doc(db, 'leaderboard', d.id));
    }

    await setDoc(
      doc(db, 'appConfig', 'support'),
      {
        ...buildCleanConfigPayload(adminConfig),
        resetEpoch: 2,
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'matches');
  }
}

function buildCleanConfigPayload(cfg: AdminConfig): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    supportWhatsapp: cfg.supportWhatsapp,
    supportName: cfg.supportName,
    updatedAt: serverTimestamp(),
  };
  if (cfg.depositNumbers) payload.depositNumbers = cfg.depositNumbers;
  if (typeof cfg.minDeposit === 'number') payload.minDeposit = cfg.minDeposit;
  if (typeof cfg.minWithdraw === 'number') payload.minWithdraw = cfg.minWithdraw;
  if (typeof cfg.welcomeNotice === 'string') payload.welcomeNotice = cfg.welcomeNotice.slice(0, 3000);
  if (cfg.tutorialVideos) payload.tutorialVideos = cfg.tutorialVideos;
  if (Array.isArray(cfg.storyboardSlides)) payload.storyboardSlides = cfg.storyboardSlides.slice(0, 15);
  if (typeof cfg.apkDownloadUrl === 'string') payload.apkDownloadUrl = cfg.apkDownloadUrl.slice(0, 500);
  return payload;
}

export async function updateSupportConfigFirestore(adminConfig: AdminConfig): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = 'appConfig/support';
  try {
    await setDoc(doc(db, 'appConfig', 'support'), buildCleanConfigPayload(adminConfig), { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMatchFirestore(match: MatchItem): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `matches/${match.id}`;
  try {
    await setDoc(doc(db, 'matches', match.id), {
      ...match,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMatchFirestore(matchId: string): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateMatchRoomAndNotifyFirestore(
  match: MatchItem,
  updates: { roomId: string; roomPassword: string; status: MatchItem['status'] },
): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `matches/${match.id}`;
  try {
    await updateDoc(doc(db, 'matches', match.id), {
      roomId: updates.roomId,
      roomPassword: updates.roomPassword,
      status: updates.status,
      updatedAt: serverTimestamp(),
    });

    if (updates.roomId && updates.roomId !== 'Pending') {
      const seen = new Set<string>();
      for (const p of match.participants) {
        if (seen.has(p.userId)) continue;
        seen.add(p.userId);
        const userSnap = await getDoc(doc(db, 'users', p.userId));
        if (!userSnap.exists()) continue;
        const nId = `n_room_${Date.now()}_${p.slot}`;
        await setDoc(doc(db, 'users', p.userId, 'notifications', nId), {
          id: nId,
          userId: p.userId,
          category: 'matches',
          title: `Room ID & Password · ${match.matchNumber}`,
          body: `আপনার জয়েনকৃত ম্যাচ (${match.matchNumber}) এর Room ID: ${updates.roomId} ও Password: ${updates.roomPassword} দেওয়া হয়েছে!`,
          timeAgo: 'Just now',
          read: false,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushWinPoolsFirestore(match: MatchItem, drafts: WinPoolDraftEntry[]): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `matches/${match.id}`;
  try {
    for (let idx = 0; idx < drafts.length; idx++) {
      const d = drafts[idx];
      const userSnap = await getDoc(doc(db, 'users', d.userId));
      if (!userSnap.exists()) continue;
      const payout = Math.max(0, d.positionPrize + d.kills * match.perKill + d.extraAmount);
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'users', d.userId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const deposited = Number(data.depositedBalance) || 0;
        const winning = (Number(data.winningBalance) || 0) + payout;
        const nextTotalWon = (Number(data.totalWon) || 0) + payout;
        tx.update(ref, {
          winningBalance: winning,
          balance: deposited + winning,
          totalKills: (Number(data.totalKills) || 0) + d.kills,
          totalWon: nextTotalWon,
          updatedAt: serverTimestamp(),
        });
        if (nextTotalWon > 0 && String(data.role || 'user') !== 'admin' && !data.banned) {
          const lbPayload: Record<string, unknown> = {
            uid: d.userId,
            username: String(data.username || 'Player').slice(0, 40),
            matchesPlayed: Number(data.matchesPlayed) || 0,
            earnings: nextTotalWon,
            updatedAt: serverTimestamp(),
          };
          if (typeof data.avatarUrl === 'string' && data.avatarUrl.length > 0 && data.avatarUrl.length <= 350000) {
            lbPayload.avatarUrl = data.avatarUrl;
          }
          tx.set(doc(db, 'leaderboard', d.userId), lbPayload);
        }
        if (payout > 0) {
          const txId = `tx_wp_${Date.now()}_${d.slot}_${idx}`;
          tx.set(doc(db, 'users', d.userId, 'transactions', txId), {
            id: txId,
            userId: d.userId,
            type: 'winning',
            title: `Win Prize · ${match.matchNumber} (${d.playerName} · Pos #${d.position || '-'}, ${d.kills} Kills)`.slice(0, 155),
            amount: payout,
            status: 'completed',
            createdAt: serverTimestamp(),
          });
        }
        const nId = `n_wp_${Date.now()}_${d.slot}_${idx}`;
        tx.set(doc(db, 'users', d.userId, 'notifications', nId), {
          id: nId,
          userId: d.userId,
          category: 'yours',
          title: `Win Prize Credited · ${match.matchNumber}`,
          body: `আপনার ${match.matchNumber} ম্যাচের (${d.playerName} · Slot #${d.slot}) Win Prize ৳${payout} উইনিং ব্যালেন্সে যোগ হয়েছে!`.slice(0, 490),
          timeAgo: 'Just now',
          read: false,
          createdAt: serverTimestamp(),
        });
      });
    }
    await updateDoc(doc(db, 'matches', match.id), {
      winPoolDrafts: {},
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishMatchResultFirestore(result: MatchResult, matchId: string): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `results/${result.id}`;
  try {
    await setDoc(doc(db, 'results', result.id), result);
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'completed',
      resultDrafts: {},
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function broadcastNotificationFirestore(title: string, body: string): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  try {
    const snap = await getDocs(collection(db, 'users'));
    for (const uDoc of snap.docs) {
      const nId = `n_bc_${Date.now()}_${uDoc.id.slice(0, 5)}`;
      await setDoc(doc(db, 'users', uDoc.id, 'notifications', nId), {
        id: nId,
        userId: uDoc.id,
        category: 'app',
        title,
        body,
        timeAgo: 'Just now',
        read: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'users');
  }
}

export async function banUserFirestore(targetUserId: string, banned: boolean, reason: string): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `users/${targetUserId}`;
  try {
    const snap = await getDoc(doc(db, 'users', targetUserId));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'users', targetUserId), {
      banned,
      banReason: banned ? reason : '',
      updatedAt: serverTimestamp(),
    });
    if (banned) {
      await deleteDoc(doc(db, 'leaderboard', targetUserId));
    }
    const nId = `n_ban_${Date.now()}`;
    await setDoc(doc(db, 'users', targetUserId, 'notifications', nId), {
      id: nId,
      userId: targetUserId,
      category: 'yours',
      title: banned ? 'Account Banned' : 'Account Unbanned',
      body: banned ? `আপনার অ্যাকাউন্ট ব্যান করা হয়েছে। কারণ: ${reason}` : 'আপনার অ্যাকাউন্টের ব্যান তুলে নেওয়া হয়েছে।',
      timeAgo: 'Just now',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectTransactionFirestore(targetUserId: string, txId: string, refundAmt: number): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `users/${targetUserId}/transactions/${txId}`;
  try {
    const userRef = doc(db, 'users', targetUserId);
    const txRef = doc(db, 'users', targetUserId, 'transactions', txId);
    await runTransaction(db, async (tx) => {
      const [uSnap, tSnap] = await Promise.all([tx.get(userRef), tx.get(txRef)]);
      if (!uSnap.exists() || !tSnap.exists()) return;
      const uData = uSnap.data();
      const deposited = Number(uData.depositedBalance) || 0;
      const winning = (Number(uData.winningBalance) || 0) + refundAmt;
      tx.update(txRef, { status: 'rejected' });
      tx.update(userRef, {
        winningBalance: winning,
        balance: deposited + winning,
        dailyWithdrawsUsed: Math.max(0, (Number(uData.dailyWithdrawsUsed) || 0) - 1),
        updatedAt: serverTimestamp(),
      });
      const nId = `n_rej_${Date.now()}`;
      tx.set(doc(db, 'users', targetUserId, 'notifications', nId), {
        id: nId,
        userId: targetUserId,
        category: 'yours',
        title: 'Withdrawal Rejected (Refunded)',
        body: `আপনার ৳${refundAmt} উইথড্র বাতিল করে উইনিং ব্যালেন্সে ফেরত দেওয়া হয়েছে।`,
        timeAgo: 'Just now',
        read: false,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createSmsTransactionFirestore(record: SmsTransactionRecord): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `smsTransactions/${record.trxId}`;
  try {
    await setDoc(doc(db, 'smsTransactions', record.trxId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateProfileFirestore(
  uid: string,
  payload: { username?: string; phone?: string; avatarUrl?: string },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof payload.username === 'string' && payload.username.trim()) {
      clean.username = payload.username.trim().slice(0, 40);
    }
    if (typeof payload.phone === 'string' && payload.phone.trim()) {
      clean.phone = payload.phone.replace(/\D/g, '').slice(0, 20);
    }
    if (typeof payload.avatarUrl === 'string') {
      clean.avatarUrl = payload.avatarUrl;
    }
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function depositFirestore(
  uid: string,
  amount: number,
  method: string,
  accountNumber: string,
  trxId: string,
): Promise<void> {
  const cleanTrx = trxId.trim().toUpperCase();
  const path = `users/${uid}`;
  let serverReleaseToken = '';
  let idToken = '';

  try {
    const userRef = doc(db, 'users', uid);
    const smsRef = doc(db, 'smsTransactions', cleanTrx);
    const [preUserSnap, preSmsSnap] = await Promise.all([getDoc(userRef), getDoc(smsRef)]);
    if (!preUserSnap.exists()) throw new Error('User profile not found.');

    const useFirestoreSmsDoc = preSmsSnap.exists();
    if (!useFirestoreSmsDoc) {
      idToken = (await auth.currentUser?.getIdToken()) || '';
      const claimRes = await fetch('/api/sms-transactions/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          trxId: cleanTrx,
          amount,
          method,
          zvyId: String(preUserSnap.data()?.zvyId || ''),
        }),
      });
      const claimData = (await claimRes.json().catch(() => ({}))) as {
        error?: string;
        releaseToken?: string;
      };
      if (!claimRes.ok) {
        throw new Error(claimData.error || 'Id error Retry!');
      }
      serverReleaseToken = String(claimData.releaseToken || '');
    }

    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');

      if (useFirestoreSmsDoc) {
        const smsSnap = await tx.get(smsRef);
        if (!smsSnap.exists()) {
          throw new Error('Id error Retry!');
        }
        const smsData = smsSnap.data();
        if (smsData?.status !== 'pending' || Number(smsData?.amount) !== amount) {
          throw new Error('Id error Retry!');
        }
      }

      const data = userSnap.data();
      const deposited = (Number(data.depositedBalance) || 0) + amount;
      const winning = Number(data.winningBalance) || 0;

      if (useFirestoreSmsDoc) {
        tx.update(smsRef, {
          status: 'verified',
          claimedByUserId: uid,
          claimedByZvyId: String(data.zvyId || ''),
          verifiedAt: new Date().toISOString(),
        });
      }

      tx.update(userRef, {
        depositedBalance: deposited,
        balance: deposited + winning,
        updatedAt: serverTimestamp(),
      });

      const txId = `tx_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'transactions', txId), {
        id: txId,
        userId: uid,
        type: 'deposit',
        title: `${method || 'bKash'} Deposit (${cleanTrx})`,
        amount,
        method: method || 'bKash',
        accountNumber: accountNumber || String(data.phone || ''),
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      const nId = `n_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'notifications', nId), {
        id: nId,
        userId: uid,
        category: 'yours',
        title: 'Wallet Credited',
        body: `৳${amount} added via ${method || 'bKash'}. Deposited balance: ৳${deposited}.`,
        timeAgo: 'Just now',
        read: false,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (serverReleaseToken && idToken) {
      void fetch('/api/sms-transactions/release', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ releaseToken: serverReleaseToken }),
      }).catch(() => undefined);
    }
    if (error instanceof Error && error.message === 'Id error Retry!') {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function withdrawFirestore(
  uid: string,
  amount: number,
  method: string,
  accountNumber: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');
      const data = userSnap.data();
      const today = todayIsoDate();
      const used = String(data.lastWithdrawDate || '') === today ? Number(data.dailyWithdrawsUsed) || 0 : 0;
      if (used >= 2) throw new Error('Daily withdrawal limit (2/2) reached.');

      const winning = Number(data.winningBalance) || 0;
      const deposited = Number(data.depositedBalance) || 0;
      if (winning < amount) throw new Error(`Insufficient Winning Balance (৳${winning}).`);

      const nextWinning = winning - amount;
      tx.update(userRef, {
        winningBalance: nextWinning,
        balance: deposited + nextWinning,
        dailyWithdrawsUsed: used + 1,
        lastWithdrawDate: today,
        updatedAt: serverTimestamp(),
      });

      const txId = `tx_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'transactions', txId), {
        id: txId,
        userId: uid,
        type: 'withdraw',
        title: `${method || 'bKash'} Withdraw to ${accountNumber}`,
        amount: -amount,
        method: method || 'bKash',
        accountNumber,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      const nId = `n_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'notifications', nId), {
        id: nId,
        userId: uid,
        category: 'yours',
        title: 'Withdraw Request Submitted',
        body: `৳${amount} via ${method || 'bKash'} (${accountNumber}) is under admin review.`,
        timeAgo: 'Just now',
        read: false,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function transferFirestore(uid: string, amount: number): Promise<void> {
  const path = `users/${uid}`;
  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');
      const data = userSnap.data();
      const winning = Number(data.winningBalance) || 0;
      const deposited = Number(data.depositedBalance) || 0;
      if (winning < amount) throw new Error(`Insufficient Winning Balance (৳${winning}).`);

      tx.update(userRef, {
        winningBalance: winning - amount,
        depositedBalance: deposited + amount,
        updatedAt: serverTimestamp(),
      });

      const txId = `tx_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'transactions', txId), {
        id: txId,
        userId: uid,
        type: 'transfer',
        title: 'Transferred Winning → Deposited Balance',
        amount,
        status: 'completed',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function joinMatchFirestore(
  uid: string,
  matchId: string,
  slotsInput: number[] | number,
  players: string[],
): Promise<void> {
  const matchPath = `matches/${matchId}`;
  const rawSlots = Array.isArray(slotsInput) ? slotsInput : [slotsInput];
  const cleanSlots = Array.from(new Set(rawSlots.map((s) => Number(s))));

  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const matchRef = doc(db, 'matches', matchId);
      const [userSnap, matchSnap] = await Promise.all([tx.get(userRef), tx.get(matchRef)]);
      if (!userSnap.exists()) throw new Error('Please sign in first.');
      if (!matchSnap.exists()) throw new Error('Match not found.');

      const uData = userSnap.data();
      const mData = mapFirestoreMatch(matchSnap.id, matchSnap.data() as Record<string, unknown>);

      if (mData.status === 'completed') throw new Error('Match already completed.');

      const isBrDuo = mData.subCategory === 'br_duo' || (mData.category === 'BR' && mData.entryType === 'Duo');
      if (cleanSlots.length === 0) {
        throw new Error('Select at least 1 slot.');
      }
      if (isBrDuo) {
        if (cleanSlots.length > 2) {
          throw new Error('BR Duo allows selecting 1 or 2 slots.');
        }
      } else if (cleanSlots.length !== 1) {
        throw new Error('Only 1 slot is allowed in this mode.');
      }

      for (const s of cleanSlots) {
        if (!Number.isInteger(s) || s < 1 || s > mData.totalSlots) {
          throw new Error('Invalid slot selected.');
        }
        if (mData.participants.some((p) => p.slot === s)) {
          throw new Error(`Slot #${s} is already taken.`);
        }
      }

      if (mData.participants.some((p) => p.userId === uid)) {
        throw new Error('You already joined this match.');
      }

      const cleanPlayers = players.map((p) => p.trim()).filter(Boolean);
      if (cleanPlayers.length !== cleanSlots.length) {
        throw new Error(
          cleanSlots.length === 2
            ? 'Please enter 2 player names for your 2 selected slots.'
            : 'Please enter your in-game player name.',
        );
      }

      const totalFee = mData.entryFee * cleanSlots.length;
      let deposited = Number(uData.depositedBalance) || 0;
      let winning = Number(uData.winningBalance) || 0;
      const totalBal = deposited + winning;
      if (totalBal < totalFee) {
        throw new Error(`Insufficient balance (৳${totalBal}). Total entry fee is ৳${totalFee}.`);
      }

      let remaining = totalFee;
      const fromDep = Math.min(deposited, remaining);
      deposited -= fromDep;
      remaining -= fromDep;
      if (remaining > 0) winning = Math.max(0, winning - remaining);

      tx.update(userRef, {
        depositedBalance: deposited,
        winningBalance: winning,
        balance: deposited + winning,
        matchesPlayed: (Number(uData.matchesPlayed) || 0) + 1,
        updatedAt: serverTimestamp(),
      });

      const joinedIso = new Date().toISOString();
      const newEntries = cleanSlots.map((slotNum, idx) => ({
        slot: slotNum,
        userId: uid,
        zvyId: String(uData.zvyId || '#250000'),
        players: [cleanPlayers[idx]],
        joinedAt: joinedIso,
      }));

      const nextParticipants = [...mData.participants, ...newEntries];

      tx.update(matchRef, {
        participants: nextParticipants,
        updatedAt: serverTimestamp(),
      });

      const slotLabel = cleanSlots.map((s) => `#${s}`).join(', ');
      const txId = `tx_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'transactions', txId), {
        id: txId,
        userId: uid,
        type: 'entry_fee',
        title: `Joined ${mData.matchNumber} · Slot ${slotLabel}`,
        amount: -totalFee,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      const nId = `n_${Date.now()}`;
      tx.set(doc(db, 'users', uid, 'notifications', nId), {
        id: nId,
        userId: uid,
        category: 'matches',
        title: `Slot ${slotLabel} Confirmed (${mData.matchNumber})`,
        body: `Your registration (${cleanPlayers.join(' & ')}) for ${mData.map} (${mData.entryType}) is confirmed.`,
        timeAgo: 'Just now',
        read: false,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, matchPath);
  }
}

export async function markNotificationsReadFirestore(uid: string): Promise<void> {
  const path = `users/${uid}/notifications`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'notifications'), where('userId', '==', uid)),
    );
    for (const d of snap.docs) {
      if (!d.data().read) {
        await updateDoc(d.ref, { read: true });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAdminUsersAndTransactionsFirestore(): Promise<{
  users: User[];
  transactions: AdminUserTransaction[];
}> {
  if (!isFirebaseBootstrapAdmin()) {
    return { users: [], transactions: [] };
  }
  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    const users = usersSnap.docs.map((d) => mapFirestoreUser(d.id, d.data() as Record<string, unknown>));
    const allTxs: AdminUserTransaction[] = [];

    for (const u of users) {
      const txSnap = await getDocs(collection(db, 'users', u.id, 'transactions'));
      for (const td of txSnap.docs) {
        const data = td.data();
        allTxs.push({
          id: String(data.id || td.id),
          userId: u.id,
          username: u.username,
          zvyId: u.zvyId,
          type: (data.type as Transaction['type']) || 'deposit',
          title: String(data.title || ''),
          amount: Number(data.amount) || 0,
          method: data.method ? String(data.method) : undefined,
          accountNumber: data.accountNumber ? String(data.accountNumber) : undefined,
          status: (data.status as Transaction['status']) || 'completed',
          createdAt: toIsoString(data.createdAt),
        });
      }
    }

    allTxs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { users, transactions: allTxs.slice(0, 120) };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function approveTransactionFirestore(targetUserId: string, txId: string): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `users/${targetUserId}/transactions/${txId}`;
  try {
    await updateDoc(doc(db, 'users', targetUserId, 'transactions', txId), { status: 'completed' });
    const nId = `n_wd_${Date.now()}`;
    await setDoc(doc(db, 'users', targetUserId, 'notifications', nId), {
      id: nId,
      userId: targetUserId,
      category: 'yours',
      title: 'Withdrawal Approved',
      body: 'Your withdrawal request has been approved and paid by TA TOUR Admin.',
      timeAgo: 'Just now',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function creditUserFirestore(
  targetUserId: string,
  amount: number,
  bucket: 'deposited' | 'winning',
  reason = 'Admin Update',
  txType?: Transaction['type'],
): Promise<void> {
  if (!isFirebaseBootstrapAdmin()) return;
  const path = `users/${targetUserId}`;
  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', targetUserId);
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('User not found.');
      const data = snap.data();
      let deposited = Number(data.depositedBalance) || 0;
      let winning = Number(data.winningBalance) || 0;
      let totalWon = Number(data.totalWon) || 0;

      if (bucket === 'winning') {
        winning = Math.max(0, winning + amount);
        if (amount > 0) totalWon += amount;
      } else {
        deposited = Math.max(0, deposited + amount);
      }

      tx.update(userRef, {
        depositedBalance: deposited,
        winningBalance: winning,
        balance: deposited + winning,
        totalWon,
        updatedAt: serverTimestamp(),
      });

      if (bucket === 'winning' && amount > 0 && totalWon > 0 && String(data.role || 'user') !== 'admin' && !data.banned) {
        const lbPayload: Record<string, unknown> = {
          uid: targetUserId,
          username: String(data.username || 'Player').slice(0, 40),
          matchesPlayed: Number(data.matchesPlayed) || 0,
          earnings: totalWon,
          updatedAt: serverTimestamp(),
        };
        if (typeof data.avatarUrl === 'string' && data.avatarUrl.length > 0 && data.avatarUrl.length <= 350000) {
          lbPayload.avatarUrl = data.avatarUrl;
        }
        tx.set(doc(db, 'leaderboard', targetUserId), lbPayload);
      }

      const txId = `tx_${Date.now()}`;
      tx.set(doc(db, 'users', targetUserId, 'transactions', txId), {
        id: txId,
        userId: targetUserId,
        type: txType || (bucket === 'winning' ? 'winning' : 'deposit'),
        title: reason,
        amount,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      const nId = `n_${Date.now()}`;
      tx.set(doc(db, 'users', targetUserId, 'notifications', nId), {
        id: nId,
        userId: targetUserId,
        category: 'yours',
        title: amount >= 0 ? 'Balance Credited' : 'Balance Deducted',
        body: `৳${Math.abs(amount)} (${bucket}) — ${reason}`,
        timeAgo: 'Just now',
        read: false,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
