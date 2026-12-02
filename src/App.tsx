/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Ban, LogOut, MessageCircle } from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AuthScreen } from './components/AuthScreen';
import { DeveloperProfileView } from './components/DeveloperProfileView';
import { HomePlayView } from './components/HomePlayView';
import { JoinFlowView } from './components/JoinFlowView';
import { LayoutShell } from './components/LayoutShell';
import { LeaderboardView } from './components/LeaderboardView';
import { MatchDetailView } from './components/MatchDetailView';
import { MatchListView } from './components/MatchListView';
import { MatchRulesView } from './components/MatchRulesView';
import { MyMatchesView } from './components/MyMatchesView';
import { NotificationsView } from './components/NotificationsView';
import { EditProfileModal } from './components/ProfileModals';
import { ProfileView } from './components/ProfileView';
import { ResultsView } from './components/ResultsView';
import { SubCategoryView } from './components/SubCategoryView';
import { WalletView, type WalletSubView } from './components/WalletView';
import { WelcomeNoticeModal } from './components/WelcomeNoticeModal';
import { auth } from './firebase';
import {
  depositFirestore,
  ensureFirebaseUserProfile,
  isFirebaseBootstrapAdmin,
  joinMatchFirestore,
  markNotificationsReadFirestore,
  seedFirestoreIfNeeded,
  signOutFirebase,
  subscribePublicLiveData,
  subscribeUserLiveData,
  transferFirestore,
  updateProfileFirestore,
  withdrawFirestore,
} from './services/firestoreSync';
import {
  requestBrowserNotificationPermission,
  triggerBrowserNotification,
} from './utils/browserNotifications';
import { playWelcomeVoice, resetWelcomeVoiceLock } from './utils/welcomeVoice';
import { buildWhatsAppSupportUrl } from './utils/whatsapp';
import type {
  AdminConfig,
  AppStatePayload,
  BottomTab,
  Language,
  LeaderboardData,
  MainCategoryId,
  MatchItem,
  MatchResult,
  NotificationItem,
  SubCategoryId,
  Transaction,
  User,
} from './types';

type PlayRoute =
  | { view: 'home' }
  | { view: 'sub'; category: MainCategoryId }
  | { view: 'list'; category: MainCategoryId; subCategory: SubCategoryId; label: string }
  | { view: 'detail'; matchId: string; returnTo: 'list' | 'my-matches' }
  | { view: 'join'; matchId: string; returnTo: 'list' | 'detail' };

type ProfileRoute =
  | { view: 'main' }
  | { view: 'wallet'; subView: WalletSubView }
  | { view: 'rules' }
  | { view: 'leaderboard' }
  | { view: 'developer' }
  | { view: 'admin' };

const STORAGE_USER_KEY = 'zvy_tour_user_id';
const STORAGE_AUTH_MODE_KEY = 'ta_tour_auth_mode';
const STORAGE_LANG_KEY = 'zvy_tour_lang';
const SESSION_WELCOME_KEY = 'ta_tour_session_welcomed';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    return saved === 'bn' ? 'bn' : 'en';
  });

  const [userId, setUserId] = useState<string>(() => localStorage.getItem(STORAGE_USER_KEY) || '');
  const [authMode, setAuthMode] = useState<'server' | 'firebase'>(() =>
    localStorage.getItem(STORAGE_AUTH_MODE_KEY) === 'firebase' ? 'firebase' : 'server',
  );
  const [state, setState] = useState<AppStatePayload | null>(null);
  const [fbMatches, setFbMatches] = useState<MatchItem[] | null>(null);
  const [fbResults, setFbResults] = useState<MatchResult[] | null>(null);
  const [fbLeaderboard, setFbLeaderboard] = useState<LeaderboardData | null>(null);
  const [fbAdminConfig, setFbAdminConfig] = useState<AdminConfig | null>(null);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [fbTransactions, setFbTransactions] = useState<Transaction[] | null>(null);
  const [fbNotifications, setFbNotifications] = useState<NotificationItem[] | null>(null);
  const [booting, setBooting] = useState(true);
  const seededOnceRef = useRef(false);

  const [activeTab, setActiveTab] = useState<BottomTab>('play');
  const [playRoute, setPlayRoute] = useState<PlayRoute>({ view: 'home' });
  const [profileRoute, setProfileRoute] = useState<ProfileRoute>({ view: 'main' });
  const [walletReturnTab, setWalletReturnTab] = useState<BottomTab>('profile');
  const [showWelcomeNotice, setShowWelcomeNotice] = useState(false);

  const [showNotificationsScreen, setShowNotificationsScreen] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifInitializedRef = useRef(false);

  const fetchAppState = useCallback(async (uid: string) => {
    try {
      const res = await fetch('/api/state', {
        headers: uid ? { 'x-user-id': uid } : {},
      });
      if (!res.ok) throw new Error('Failed to load state');
      const data = (await res.json()) as AppStatePayload;
      setState(data);
      if (data.user && !sessionStorage.getItem(SESSION_WELCOME_KEY)) {
        sessionStorage.setItem(SESSION_WELCOME_KEY, '1');
        setShowWelcomeNotice(true);
      }
      if (uid && !data.user && localStorage.getItem(STORAGE_AUTH_MODE_KEY) !== 'firebase') {
        localStorage.removeItem(STORAGE_USER_KEY);
        setUserId('');
      }
    } catch (err) {
      console.error('State load error:', err);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void fetchAppState(authMode === 'server' ? userId : '');
  }, [fetchAppState, userId, authMode]);

  // Real-time Server-Sent Events listener for server-backed sessions
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onmessage = () => {
      void fetchAppState(authMode === 'server' ? userId : '');
    };
    return () => {
      es.close();
    };
  }, [fetchAppState, userId, authMode]);

  // Real-time Firestore public data listener (Matches, Results, Leaderboard, Admin Support WhatsApp)
  useEffect(() => {
    const unsubPublic = subscribePublicLiveData({
      onMatches: (matches) => setFbMatches(matches),
      onResults: (results) => setFbResults(results),
      onLeaderboard: (lb) => setFbLeaderboard(lb),
      onAdminConfig: (config) => setFbAdminConfig(config),
    });
    return () => unsubPublic();
  }, []);

  // Firebase Auth state & per-user Firestore real-time listener
  useEffect(() => {
    let unsubUserLive: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (current) => {
      if (unsubUserLive) {
        unsubUserLive();
        unsubUserLive = null;
      }

      if (!current) {
        setFbUser(null);
        setFbTransactions(null);
        setFbNotifications(null);
        if (localStorage.getItem(STORAGE_AUTH_MODE_KEY) === 'firebase') {
          localStorage.removeItem(STORAGE_AUTH_MODE_KEY);
          localStorage.removeItem(STORAGE_USER_KEY);
          setAuthMode('server');
          setUserId('');
        }
        return;
      }

      // Keep server-mode session active if user is logged in as server Admin7890 linking Google Admin
      const currentMode = localStorage.getItem(STORAGE_AUTH_MODE_KEY);
      if (currentMode === 'firebase') {
        const profile = await ensureFirebaseUserProfile(current);
        setFbUser(profile);
        setUserId(profile.id);
        setAuthMode('firebase');
        if (!sessionStorage.getItem(SESSION_WELCOME_KEY)) {
          sessionStorage.setItem(SESSION_WELCOME_KEY, '1');
          setShowWelcomeNotice(true);
        }
        unsubUserLive = subscribeUserLiveData(current.uid, {
          onUser: (u) => setFbUser(u),
          onTransactions: (txs) => setFbTransactions(txs),
          onNotifications: (notifs) => setFbNotifications(notifs),
        });
      }
    });

    return () => {
      unsubAuth();
      if (unsubUserLive) unsubUserLive();
    };
  }, []);

  // Automatically seed Firestore if Admin signs in with Google & Firestore is fresh
  useEffect(() => {
    if (!seededOnceRef.current && state && isFirebaseBootstrapAdmin(auth.currentUser)) {
      seededOnceRef.current = true;
      void seedFirestoreIfNeeded({
        matches: state.matches,
        results: state.results,
        adminConfig: state.adminConfig,
      });
    }
  }, [state]);

  const toggleLang = () => {
    setLang((prev) => {
      const next: Language = prev === 'en' ? 'bn' : 'en';
      localStorage.setItem(STORAGE_LANG_KEY, next);
      return next;
    });
  };

  const handleAuthSuccess = (user: User, viaFirebase = false) => {
    localStorage.setItem(STORAGE_USER_KEY, user.id);
    localStorage.setItem(STORAGE_AUTH_MODE_KEY, viaFirebase ? 'firebase' : 'server');
    sessionStorage.setItem(SESSION_WELCOME_KEY, '1');
    setAuthMode(viaFirebase ? 'firebase' : 'server');
    if (viaFirebase) {
      setFbUser(user);
    }
    setUserId(user.id);
    setActiveTab('play');
    setPlayRoute({ view: 'home' });
    setProfileRoute({ view: 'main' });
    setShowNotificationsScreen(false);
    setShowWelcomeNotice(true);
    void playWelcomeVoice();
    void requestBrowserNotificationPermission();
  };

  const handleLogout = async () => {
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_AUTH_MODE_KEY);
    sessionStorage.removeItem(SESSION_WELCOME_KEY);
    resetWelcomeVoiceLock();
    seenNotifIdsRef.current.clear();
    notifInitializedRef.current = false;
    setAuthMode('server');
    setFbUser(null);
    setFbTransactions(null);
    setFbNotifications(null);
    setUserId('');
    setShowWelcomeNotice(false);
    setPlayRoute({ view: 'home' });
    setProfileRoute({ view: 'main' });
    setShowNotificationsScreen(false);
    await signOutFirebase();
  };

  const openWalletScreen = (initialSubView: WalletSubView = 'main') => {
    setShowNotificationsScreen(false);
    setWalletReturnTab(activeTab);
    setActiveTab('profile');
    setProfileRoute({ view: 'wallet', subView: initialSubView });
  };

  const activeUser: User | null = authMode === 'firebase' ? fbUser : state?.user || null;
  const isUsingFirebaseAccount = authMode === 'firebase' && Boolean(auth.currentUser);
  const notifications = isUsingFirebaseAccount ? fbNotifications || [] : state?.notifications || [];

  useEffect(() => {
    if (!activeUser) return;
    if (!notifInitializedRef.current) {
      for (const n of notifications) {
        seenNotifIdsRef.current.add(n.id);
      }
      notifInitializedRef.current = true;
      return;
    }

    for (const n of notifications) {
      if (!seenNotifIdsRef.current.has(n.id)) {
        seenNotifIdsRef.current.add(n.id);
        if (!n.read) {
          triggerBrowserNotification(n.title, n.body, n.id);
        }
      }
    }
  }, [notifications, activeUser]);

  const handleDeposit = async (amount: number, method: string, accountNumber: string, trxId: string) => {
    if (isUsingFirebaseAccount && auth.currentUser) {
      await depositFirestore(auth.currentUser.uid, amount, method, accountNumber, trxId);
      return;
    }
    const res = await fetch('/api/wallet/deposit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ amount, method, accountNumber, trxId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Deposit failed');
    await fetchAppState(userId);
  };

  const handleWithdraw = async (amount: number, method: string, accountNumber: string) => {
    if (isUsingFirebaseAccount && auth.currentUser) {
      await withdrawFirestore(auth.currentUser.uid, amount, method, accountNumber);
      return;
    }
    const res = await fetch('/api/wallet/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ amount, method, accountNumber }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Withdrawal failed');
    await fetchAppState(userId);
  };

  const handleTransfer = async (amount: number) => {
    if (isUsingFirebaseAccount && auth.currentUser) {
      await transferFirestore(auth.currentUser.uid, amount);
      return;
    }
    const res = await fetch('/api/wallet/transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ amount }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Transfer failed');
    await fetchAppState(userId);
  };

  const handleUpdateProfile = async (payload: { username?: string; phone?: string; avatarUrl?: string }) => {
    if (isUsingFirebaseAccount && auth.currentUser) {
      await updateProfileFirestore(auth.currentUser.uid, payload);
      return;
    }
    const res = await fetch('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Profile update failed');
    await fetchAppState(userId);
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    if (isUsingFirebaseAccount) {
      throw new Error('Google Sign-In accounts manage password security through Google.');
    }
    const res = await fetch('/api/profile/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Password update failed');
  };

  const handleConfirmJoin = async (matchId: string, slots: number[], players: string[]) => {
    if (isUsingFirebaseAccount && auth.currentUser) {
      await joinMatchFirestore(auth.currentUser.uid, matchId, slots, players);
      return;
    }
    const res = await fetch(`/api/matches/${matchId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ slots, players }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to join match');
    await fetchAppState(userId);
  };

  const handleOpenNotifications = async () => {
    setShowNotificationsScreen(true);
    if (isUsingFirebaseAccount && auth.currentUser) {
      await markNotificationsReadFirestore(auth.currentUser.uid);
      return;
    }
    if (userId) {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'x-user-id': userId },
      });
      await fetchAppState(userId);
    }
  };

  if (booting) {
    return (
      <div className="min-h-dvh bg-[#050507] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-red-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!activeUser || !state) {
    return <AuthScreen lang={lang} onToggleLang={toggleLang} onAuthSuccess={handleAuthSuccess} />;
  }

  const user = activeUser;
  const matches = isUsingFirebaseAccount ? fbMatches ?? [] : state.matches;
  const results = isUsingFirebaseAccount ? fbResults ?? [] : state.results;
  const activeLeaderboard =
    isUsingFirebaseAccount && fbLeaderboard ? fbLeaderboard : state.leaderboard;
  const transactions = isUsingFirebaseAccount ? fbTransactions || [] : state.transactions;
  const adminConfig =
    (isUsingFirebaseAccount ? fbAdminConfig : null) ||
    state.adminConfig || { supportWhatsapp: '01965332694', supportName: 'TA TOUR Official Support' };
  const supportWhatsappUrl = buildWhatsAppSupportUrl(adminConfig.supportWhatsapp, user);
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  if (user.banned && !user.isAdmin) {
    return (
      <div className="min-h-dvh bg-[#050507] text-white flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-3xl border border-red-800/70 bg-[#0b0709] p-6 text-center space-y-5 shadow-[0_0_50px_rgba(239,16,16,0.2)]">
          <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-600/40 text-red-500 flex items-center justify-center mx-auto">
            <Ban className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-white">Account Banned</h1>
            <p className="text-xs font-mono-num text-zinc-400">TA ID: {user.zvyId} · {user.username}</p>
          </div>
          <div className="rounded-2xl border border-red-900/50 bg-black/50 p-4 text-sm text-red-200 leading-relaxed">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400 mb-1 font-bold">ব্যান করার কারণ (Reason)</div>
            {user.banReason || 'TA TOUR এর নিয়ম ভঙ্গ করার কারণে আপনার অ্যাকাউন্টটি ব্যান করা হয়েছে।'}
          </div>
          <div className="flex flex-col gap-2.5">
            <a
              href={supportWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contact Admin Support</span>
            </a>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full h-11 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hideMobileChrome =
    showNotificationsScreen ||
    (activeTab === 'play' && playRoute.view !== 'home') ||
    (activeTab === 'profile' && profileRoute.view !== 'main');
  const hideMobileTopBar = activeTab === 'profile' && profileRoute.view === 'main';

  const findMatch = (id: string): MatchItem | undefined => matches.find((m) => m.id === id);

  const renderPlayContent = () => {
    if (playRoute.view === 'home') {
      return (
        <HomePlayView
          lang={lang}
          matches={matches}
          slides={adminConfig.storyboardSlides}
          supportWhatsappUrl={supportWhatsappUrl}
          onSelectCategory={(category) => setPlayRoute({ view: 'sub', category })}
          onOpenWallet={() => openWalletScreen('main')}
        />
      );
    }

    if (playRoute.view === 'sub') {
      return (
        <SubCategoryView
          lang={lang}
          category={playRoute.category}
          matches={matches}
          onBack={() => setPlayRoute({ view: 'home' })}
          onSelectSubCategory={(subCategory, label) =>
            setPlayRoute({ view: 'list', category: playRoute.category, subCategory, label })
          }
        />
      );
    }

    if (playRoute.view === 'list') {
      const listMatches = matches.filter((m) => m.subCategory === playRoute.subCategory);
      return (
        <MatchListView
          lang={lang}
          title={playRoute.label}
          matches={listMatches}
          user={user}
          joinTutorialVideo={adminConfig.tutorialVideos?.joinMatch}
          onBack={() => setPlayRoute({ view: 'sub', category: playRoute.category })}
          onOpenDetails={(m) => setPlayRoute({ view: 'detail', matchId: m.id, returnTo: 'list' })}
          onJoinMatch={(m) => setPlayRoute({ view: 'join', matchId: m.id, returnTo: 'list' })}
        />
      );
    }

    if (playRoute.view === 'detail') {
      const match = findMatch(playRoute.matchId);
      if (!match) {
        setPlayRoute({ view: 'home' });
        return null;
      }
      return (
        <MatchDetailView
          lang={lang}
          match={match}
          user={user}
          joinTutorialVideo={adminConfig.tutorialVideos?.joinMatch}
          onBack={() => {
            if (playRoute.returnTo === 'my-matches') {
              setActiveTab('my-matches');
              setPlayRoute({ view: 'home' });
            } else {
              setPlayRoute({
                view: 'list',
                category: match.category,
                subCategory: match.subCategory,
                label: `${match.category} ${match.entryType}`,
              });
            }
          }}
          onJoinMatch={(m) => setPlayRoute({ view: 'join', matchId: m.id, returnTo: 'detail' })}
        />
      );
    }

    if (playRoute.view === 'join') {
      const match = findMatch(playRoute.matchId);
      if (!match) {
        setPlayRoute({ view: 'home' });
        return null;
      }
      return (
        <JoinFlowView
          lang={lang}
          match={match}
          user={user}
          onBack={() => {
            if (playRoute.returnTo === 'detail') {
              setPlayRoute({ view: 'detail', matchId: match.id, returnTo: 'list' });
            } else {
              setPlayRoute({
                view: 'list',
                category: match.category,
                subCategory: match.subCategory,
                label: `${match.category} ${match.entryType}`,
              });
            }
          }}
          onOpenWallet={() => openWalletScreen('add-money')}
          onConfirmJoin={handleConfirmJoin}
          onDoneGoToMyMatches={() => {
            setPlayRoute({ view: 'home' });
            setActiveTab('my-matches');
          }}
        />
      );
    }

    return null;
  };

  const renderProfileContent = () => {
    if (profileRoute.view === 'wallet') {
      return (
        <WalletView
          user={user}
          lang={lang}
          transactions={transactions}
          adminConfig={adminConfig}
          initialSubView={profileRoute.subView}
          onBack={() => {
            setProfileRoute({ view: 'main' });
            if (walletReturnTab !== 'profile') {
              setActiveTab(walletReturnTab);
            }
          }}
          onToggleLang={toggleLang}
          onDeposit={handleDeposit}
          onWithdraw={handleWithdraw}
          onTransfer={handleTransfer}
        />
      );
    }

    if (profileRoute.view === 'rules') {
      return (
        <MatchRulesView
          lang={lang}
          onBack={() => setProfileRoute({ view: 'main' })}
          onToggleLang={toggleLang}
        />
      );
    }

    if (profileRoute.view === 'leaderboard') {
      return (
        <LeaderboardView
          user={user}
          lang={lang}
          leaderboard={activeLeaderboard}
          onBack={() => setProfileRoute({ view: 'main' })}
          onToggleLang={toggleLang}
        />
      );
    }

    if (profileRoute.view === 'developer') {
      return <DeveloperProfileView onBack={() => setProfileRoute({ view: 'main' })} />;
    }

    if (profileRoute.view === 'admin' && user.isAdmin) {
      return (
        <AdminPanelView
          userId={user.id}
          lang={lang}
          adminConfig={adminConfig}
          matches={matches}
          results={results}
          onBack={() => setProfileRoute({ view: 'main' })}
          onRefreshState={() => fetchAppState(authMode === 'server' ? userId : '')}
        />
      );
    }

    return (
      <ProfileView
        user={user}
        lang={lang}
        unreadNotifications={unreadNotifications}
        supportWhatsappUrl={supportWhatsappUrl}
        onToggleLang={toggleLang}
        onOpenWallet={() => {
          setWalletReturnTab('profile');
          setProfileRoute({ view: 'wallet', subView: 'main' });
        }}
        onOpenAllRules={() => setProfileRoute({ view: 'rules' })}
        onOpenLeaderboard={() => setProfileRoute({ view: 'leaderboard' })}
        onOpenDeveloperProfile={() => setProfileRoute({ view: 'developer' })}
        onOpenEditProfile={() => setShowEditProfile(true)}
        onOpenAdminPanel={() => {
          if (user.isAdmin) setProfileRoute({ view: 'admin' });
        }}
        onUploadAvatar={(avatarUrl) => handleUpdateProfile({ avatarUrl })}
        onOpenNotifications={handleOpenNotifications}
        onLogout={() => void handleLogout()}
      />
    );
  };

  return (
    <>
      <LayoutShell
        user={user}
        lang={lang}
        activeTab={activeTab}
        unreadNotifications={unreadNotifications}
        supportWhatsappUrl={supportWhatsappUrl}
        hideMobileChrome={hideMobileChrome}
        hideMobileTopBar={hideMobileTopBar}
        onSelectTab={(tab) => {
          setShowNotificationsScreen(false);
          setActiveTab(tab);
          if (tab === 'play') setPlayRoute({ view: 'home' });
          if (tab === 'profile') setProfileRoute({ view: 'main' });
        }}
        onToggleLang={toggleLang}
        onOpenWallet={() => openWalletScreen('main')}
        onOpenNotifications={handleOpenNotifications}
      >
        {showNotificationsScreen ? (
          <NotificationsView
            notifications={notifications}
            onBack={() => setShowNotificationsScreen(false)}
          />
        ) : (
          <>
            {activeTab === 'play' && renderPlayContent()}
            {activeTab === 'results' && <ResultsView results={results} />}
            {activeTab === 'my-matches' && (
              <MyMatchesView
                matches={matches}
                results={results}
                user={user}
                onBrowsePlay={() => {
                  setActiveTab('play');
                  setPlayRoute({ view: 'home' });
                }}
                onOpenDetails={(m) => {
                  setActiveTab('play');
                  setPlayRoute({ view: 'detail', matchId: m.id, returnTo: 'my-matches' });
                }}
              />
            )}
            {activeTab === 'profile' && renderProfileContent()}
          </>
        )}
      </LayoutShell>

      {showWelcomeNotice && (
        <WelcomeNoticeModal
          lang={lang}
          welcomeNotice={adminConfig.welcomeNotice}
          onAccept={() => {
            setShowWelcomeNotice(false);
            void requestBrowserNotificationPermission();
          }}
        />
      )}

      {showEditProfile && (
        <EditProfileModal
          user={user}
          onClose={() => setShowEditProfile(false)}
          onSave={handleUpdateProfile}
          onChangePassword={handleChangePassword}
        />
      )}
    </>
  );
}
