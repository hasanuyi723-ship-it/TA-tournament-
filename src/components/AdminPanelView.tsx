import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  BarChart3,
  BellRing,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  CreditCard,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Film,
  Gamepad2,
  ImagePlus,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Megaphone,
  MessageCircle,
  MinusCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  Trophy,
  Upload,
  Users,
  Video,
  Wallet,
  Webhook,
  XCircle,
} from 'lucide-react';
import {
  approveTransactionFirestore,
  banUserFirestore,
  broadcastNotificationFirestore,
  createSmsTransactionFirestore,
  creditUserFirestore,
  deleteMatchFirestore,
  fetchAdminUsersAndTransactionsFirestore,
  isFirebaseBootstrapAdmin,
  publishMatchResultFirestore,
  pushWinPoolsFirestore,
  rejectTransactionFirestore,
  resetFirestoreAppData,
  updateMatchRoomAndNotifyFirestore,
  updateSupportConfigFirestore,
  upsertMatchFirestore,
} from '../services/firestoreSync';
import { auth } from '../firebase';
import type {
  AdminConfig,
  AdminOverviewPayload,
  Language,
  MainCategoryId,
  MatchItem,
  MatchResult,
  PrizeTier,
  ResultDraftEntry,
  SmsTransactionRecord,
  StoryboardSlide,
  SubCategoryId,
  WinPoolDraftEntry,
} from '../types';
import { usePWAInstall } from '../utils/usePWAInstall';
import { readGalleryImageAsDataUrl } from '../utils/imageUpload';
import { buildWhatsAppSupportUrl, normalizeWhatsappDigits } from '../utils/whatsapp';

interface AdminPanelViewProps {
  userId: string;
  lang: Language;
  adminConfig: AdminConfig;
  matches: MatchItem[];
  results: MatchResult[];
  onBack: () => void;
  onRefreshState: () => Promise<void>;
}

const SUBCAT_OPTIONS: {
  value: SubCategoryId;
  category: MainCategoryId;
  label: string;
  entryType: MatchItem['entryType'];
  playersPerSlot: number;
}[] = [
  { value: 'br_solo', category: 'BR', label: 'BR Solo', entryType: 'Solo', playersPerSlot: 1 },
  { value: 'br_duo', category: 'BR', label: 'BR Duo', entryType: 'Duo', playersPerSlot: 2 },
  { value: 'br_pro', category: 'BR', label: 'BR Pro League', entryType: 'Squad', playersPerSlot: 1 },
  { value: 'cs_4v4', category: 'CS', label: 'CS 4v4', entryType: '4v4', playersPerSlot: 1 },
  { value: 'cs_1v1', category: 'CS', label: 'CS 1v1', entryType: '1v1', playersPerSlot: 1 },
  { value: 'cs_headshot', category: 'CS', label: 'CS Headshot', entryType: '4v4', playersPerSlot: 1 },
  { value: 'lw_1v1', category: 'LW', label: 'Lone Wolf 1v1', entryType: '1v1', playersPerSlot: 1 },
  { value: 'lw_2v2', category: 'LW', label: 'Lone Wolf 2v2', entryType: '2v2', playersPerSlot: 1 },
  { value: 'lw_lose_to_win', category: 'LW', label: 'LW Lose To Win', entryType: '1v1', playersPerSlot: 1 },
  { value: 'lw_1hp', category: 'ONE_HP', label: '1 HP Lone Wolf', entryType: '1v1', playersPerSlot: 1 },
  { value: 'cs_1hp', category: 'ONE_HP', label: '1 HP Clash Squad', entryType: '1v1', playersPerSlot: 1 },
];

const CATEGORIES: { id: MainCategoryId; label: string }[] = [
  { id: 'BR', label: 'BR Match' },
  { id: 'CS', label: 'Clash Squad (CS)' },
  { id: 'LW', label: 'Lone Wolf (LW)' },
  { id: 'ONE_HP', label: '1 HP Match' },
];

type AdminMenuOption = {
  id: number;
  title: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
};

const MENU_OPTIONS: AdminMenuOption[] = [
  { id: 1, title: 'Create Match', sub: 'ক্যাটাগরি, ফী, প্রাইজপুল ও ম্যাপ সেট করুন', icon: Plus, accent: 'text-red-400' },
  { id: 2, title: 'Edit Match', sub: 'ম্যাচ আপডেট বা ডিলিট করুন', icon: Edit3, accent: 'text-amber-400' },
  { id: 3, title: 'Room ID & Password', sub: 'রুম আইডি পাস দিয়ে প্লেয়ারদের নোটিফাই', icon: KeyRound, accent: 'text-sky-400' },
  { id: 4, title: 'Give Win Pools', sub: 'পজিশন ও কিল অনুযায়ী Win Balance দিন', icon: Trophy, accent: 'text-emerald-400' },
  { id: 5, title: 'Give Results', sub: 'ম্যাচ রেজাল্ট সেভ করে পাবলিশ করুন', icon: CheckCircle2, accent: 'text-violet-400' },
  { id: 6, title: 'Refund Money', sub: 'Deposit Balance এ টাকা রিফান্ড করুন', icon: RotateCcw, accent: 'text-cyan-400' },
  { id: 7, title: 'Give Win Balance', sub: 'সরাসরি Win Balance এ টাকা পাঠান', icon: DollarSign, accent: 'text-emerald-400' },
  { id: 8, title: 'Cut Money & Why', sub: 'Deposit/Win থেকে টাকা কাটুন ও কারণ লিখুন', icon: MinusCircle, accent: 'text-rose-400' },
  { id: 9, title: 'Set Match Rules', sub: 'ক্যাটাগরি ও ম্যাচের রুলস সেট করুন', icon: BookOpen, accent: 'text-amber-300' },
  { id: 10, title: 'Welcome Notice', sub: 'অ্যাপ ওপেন হওয়ার নোটিশ পরিবর্তন করুন', icon: Megaphone, accent: 'text-red-400' },
  { id: 11, title: 'Push Notifications', sub: 'সব প্লেয়ারদের মোবাইলে নোটিফিকেশন পাঠান', icon: BellRing, accent: 'text-yellow-400' },
  { id: 12, title: 'Ban Player', sub: 'কারণ সহ প্লেয়ার ব্যান বা আনব্যান করুন', icon: Ban, accent: 'text-red-500' },
  { id: 13, title: 'See All Players', sub: 'মোট প্লেয়ার ও সকলের ব্যালেন্স দেখুন', icon: Users, accent: 'text-sky-400' },
  { id: 14, title: 'Withdrawals', sub: 'উইথড্র রিকোয়েস্ট Approve বা Reject করুন', icon: Wallet, accent: 'text-emerald-400' },
  { id: 15, title: 'Add Videos', sub: 'Add Money, Join ও Withdraw ভিডিও দিন', icon: Video, accent: 'text-pink-400' },
  { id: 16, title: 'Admin Login Info', sub: 'অ্যাডমিন ইমেইল ও পাসওয়ার্ড পরিবর্তন', icon: Lock, accent: 'text-orange-400' },
  { id: 17, title: 'Help & Deposit Numbers', sub: 'WhatsApp + bKash, Nagad, Rocket নম্বর', icon: MessageCircle, accent: 'text-emerald-400' },
  { id: 18, title: 'Min Deposit & Withdraw', sub: 'সর্বনিম্ন ডিপোজিট ও উইথড্র লিমিট', icon: Sliders, accent: 'text-indigo-400' },
  { id: 19, title: 'App Value', sub: 'আজকের ও সর্বমোট ডিপোজিট, উইথড্র, ম্যাচ', icon: BarChart3, accent: 'text-amber-400' },
  { id: 20, title: 'Add Storyboard', sub: 'হোম স্লাইডারে নতুন ব্যানার যোগ করুন', icon: Layers, accent: 'text-cyan-400' },
  { id: 21, title: 'Set Auto Payment', sub: 'SMS Forwarder Webhook ও ভেরিফাইড TrxID', icon: Webhook, accent: 'text-emerald-400' },
  { id: 22, title: 'Download APK File', sub: 'PWA অ্যাপ ইনস্টল ও Android প্রজেক্ট ডাউনলোড', icon: Download, accent: 'text-red-400' },
  { id: 23, title: 'Create TrxID', sub: 'ম্যানুয়াল TrxID ও টাকা তৈরি করুন', icon: CreditCard, accent: 'text-amber-300' },
];

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  userId,
  lang,
  adminConfig,
  matches,
  results,
  onBack,
  onRefreshState,
}) => {
  const [activeOption, setActiveOption] = useState<number | null>(null);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const firebaseLinked = isFirebaseBootstrapAdmin();
  const [confirmResetApp, setConfirmResetApp] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const copyText = (val: string, label: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const mergedUsersMap = new Map<string, AdminOverviewPayload['users'][number]>();
      const mergedTxsMap = new Map<string, AdminOverviewPayload['transactions'][number]>();

      if (isFirebaseBootstrapAdmin()) {
        const fbData = await fetchAdminUsersAndTransactionsFirestore();
        for (const u of fbData.users) mergedUsersMap.set(u.id, u);
        for (const tx of fbData.transactions) mergedTxsMap.set(`${tx.userId}_${tx.id}`, tx);
      }

      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch('/api/admin/overview', {
        headers: {
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
      });
      let serverData: AdminOverviewPayload | null = null;
      if (res.ok) {
        serverData = (await res.json()) as AdminOverviewPayload;
        for (const u of serverData.users) {
          if (!mergedUsersMap.has(u.id)) mergedUsersMap.set(u.id, u);
        }
        for (const tx of serverData.transactions) {
          const key = `${tx.userId}_${tx.id}`;
          if (!mergedTxsMap.has(key)) mergedTxsMap.set(key, tx);
        }
        if (isFirebaseBootstrapAdmin() && Array.isArray(serverData.smsTransactions)) {
          const pendingServerSms = serverData.smsTransactions.filter((s) => s.status === 'pending').slice(0, 20);
          for (const smsRec of pendingServerSms) {
            void createSmsTransactionFirestore(smsRec).catch(() => undefined);
          }
        }
      }

      const mergedTxs = Array.from(mergedTxsMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      setOverview({
        users: Array.from(mergedUsersMap.values()),
        transactions: mergedTxs.slice(0, 120),
        adminConfig: serverData?.adminConfig || adminConfig,
        smsTransactions: serverData?.smsTransactions || [],
        smsWebhookSecret: serverData?.smsWebhookSecret || '',
        appUrl: serverData?.appUrl,
        appValue: serverData?.appValue,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoadingOverview(false);
    }
  }, [adminConfig, userId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Live SSE auto-receive listener so incoming SMS Forwarder payments appear immediately
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as { type?: string; record?: SmsTransactionRecord };
        if (parsed.type === 'sms_received' && parsed.record) {
          showToast(`নতুন SMS রিসিভ হয়েছে! ${parsed.record.method} · ${parsed.record.trxId} (৳${parsed.record.amount})`);
          if (isFirebaseBootstrapAdmin()) {
            void createSmsTransactionFirestore(parsed.record).catch(() => undefined);
          }
        }
      } catch {
        // ignore non-JSON keepalive
      }
      void loadOverview();
    };
    return () => {
      es.close();
    };
  }, [loadOverview]);

  const handleResetAllAppData = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/admin/reset-app', {
        method: 'POST',
        headers: { 'x-user-id': userId },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');
      if (isFirebaseBootstrapAdmin()) {
        await resetFirestoreAppData(adminConfig);
      }
      setConfirmResetApp(false);
      setEditMatchId('');
      await onRefreshState();
      await loadOverview();
      showToast('অ্যাপ সম্পূর্ণ রিসেট হয়ে নতুন থেকে শুরু হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset app data');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #1 CREATE MATCH STATE -------------------- */
  const [cCategory, setCCategory] = useState<MainCategoryId>('BR');
  const [cSubCat, setCSubCat] = useState<SubCategoryId>('br_solo');
  const [cTitle, setCTitle] = useState('Solo Time | Normal | TA TOUR Official Custom');
  const [cSchedule, setCSchedule] = useState('Today 09:00 PM');
  const [cHours, setCHours] = useState('0');
  const [cMinutes, setCMinutes] = useState('45');
  const [cSeconds, setCSeconds] = useState('0');
  const [cEntryFee, setCEntryFee] = useState('20');
  const [cPrizePool, setCPrizePool] = useState('800');
  const [cPerKill, setCPerKill] = useState('10');
  const [cPositionPrizes, setCPositionPrizes] = useState('300, 150, 100');
  const [cMap, setCMap] = useState('Bermuda');
  const [cDeviceMode, setCDeviceMode] = useState<'PC & Mobile' | 'Mobile' | 'PC'>('Mobile');
  const [cTotalSlots, setCTotalSlots] = useState('48');

  const subcatsForCreate = useMemo(
    () => SUBCAT_OPTIONS.filter((s) => s.category === cCategory),
    [cCategory],
  );

  useEffect(() => {
    if (!subcatsForCreate.some((s) => s.value === cSubCat) && subcatsForCreate[0]) {
      setCSubCat(subcatsForCreate[0].value);
    }
  }, [cCategory, cSubCat, subcatsForCreate]);

  const parsePositionPrizes = (raw: string, fallbackTotal: number): PrizeTier[] => {
    const nums = raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 0);
    if (nums.length === 0) return [{ rank: '1st Winner', amount: fallbackTotal }];
    const ordinals = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
    return nums.map((amt, i) => ({
      rank: `${ordinals[i] || `${i + 1}th`} Prize`,
      amount: amt,
    }));
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    const meta = SUBCAT_OPTIONS.find((s) => s.value === cSubCat) || SUBCAT_OPTIONS[0];
    const breakdown = parsePositionPrizes(cPositionPrizes, Number(cPrizePool) || 0);
    const hrs = Math.max(0, Number(cHours) || 0);
    const mins = Math.max(0, Number(cMinutes) || 0);
    const secs = Math.max(0, Number(cSeconds) || 0);
    const countdownSeconds = hrs * 3600 + mins * 60 + secs;
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch('/api/admin/matches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
        body: JSON.stringify({
          category: cCategory,
          subCategory: meta.value,
          title: cTitle,
          scheduleLabel: cSchedule,
          hours: hrs,
          minutes: mins,
          seconds: secs,
          countdownSeconds,
          entryFee: Number(cEntryFee),
          prizePool: Number(cPrizePool),
          perKill: Number(cPerKill),
          prizeBreakdown: breakdown,
          map: cMap,
          deviceMode: cDeviceMode,
          entryType: meta.entryType,
          playersPerSlot: meta.playersPerSlot,
          totalSlots: Number(cTotalSlots),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Match creation failed');
      if (isFirebaseBootstrapAdmin() && data.match) {
        await upsertMatchFirestore(data.match as MatchItem);
      }
      await onRefreshState();
      showToast(`নতুন ম্যাচ ${data.match?.matchNumber || ''} তৈরি হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create match');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #2 EDIT / DELETE MATCH STATE -------------------- */
  const [editMatchId, setEditMatchId] = useState('');
  const selectedEditMatch = useMemo(
    () => matches.find((m) => m.id === editMatchId) || matches[0] || null,
    [editMatchId, matches],
  );
  const [eTitle, setETitle] = useState('');
  const [eSchedule, setESchedule] = useState('');
  const [eHours, setEHours] = useState('0');
  const [eMinutes, setEMinutes] = useState('45');
  const [eSeconds, setESeconds] = useState('0');
  const [eEntryFee, setEEntryFee] = useState('');
  const [ePrizePool, setEPrizePool] = useState('');
  const [ePerKill, setEPerKill] = useState('');
  const [eMap, setEMap] = useState('');
  const [eDeviceMode, setEDeviceMode] = useState<'PC & Mobile' | 'Mobile' | 'PC'>('Mobile');
  const [eSlots, setESlots] = useState('');
  const [eStatus, setEStatus] = useState<MatchItem['status']>('upcoming');

  useEffect(() => {
    if (selectedEditMatch) {
      setETitle(selectedEditMatch.title);
      setESchedule(selectedEditMatch.scheduleLabel);
      const remSec = Math.max(0, Math.floor((selectedEditMatch.startsAtMs - Date.now()) / 1000));
      setEHours(String(Math.floor(remSec / 3600)));
      setEMinutes(String(Math.floor((remSec % 3600) / 60)));
      setESeconds(String(remSec % 60));
      setEEntryFee(String(selectedEditMatch.entryFee));
      setEPrizePool(String(selectedEditMatch.prizePool));
      setEPerKill(String(selectedEditMatch.perKill));
      setEMap(selectedEditMatch.map);
      setEDeviceMode(selectedEditMatch.deviceMode || 'Mobile');
      setESlots(String(selectedEditMatch.totalSlots));
      setEStatus(selectedEditMatch.status);
    }
  }, [selectedEditMatch]);

  const handleUpdateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEditMatch) return;
    setErrorMsg(null);
    setBusy(true);
    const hrs = Math.max(0, Number(eHours) || 0);
    const mins = Math.max(0, Number(eMinutes) || 0);
    const secs = Math.max(0, Number(eSeconds) || 0);
    const countdownSeconds = hrs * 3600 + mins * 60 + secs;
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch(`/api/admin/matches/${selectedEditMatch.id}/edit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
        body: JSON.stringify({
          title: eTitle,
          scheduleLabel: eSchedule,
          hours: hrs,
          minutes: mins,
          seconds: secs,
          countdownSeconds,
          entryFee: Number(eEntryFee),
          prizePool: Number(ePrizePool),
          perKill: Number(ePerKill),
          map: eMap,
          deviceMode: eDeviceMode,
          totalSlots: Number(eSlots),
          status: eStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      if (isFirebaseBootstrapAdmin() && data.match) {
        await upsertMatchFirestore(data.match as MatchItem);
      }
      await onRefreshState();
      showToast(`ম্যাচ ${selectedEditMatch.matchNumber} আপডেট হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update match');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMatch = async (mId: string) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch(`/api/admin/matches/${mId}`, {
        method: 'DELETE',
        headers: {
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      if (isFirebaseBootstrapAdmin()) {
        await deleteMatchFirestore(mId);
      }
      setEditMatchId('');
      await onRefreshState();
      showToast('ম্যাচটি স্থায়ীভাবে ডিলিট করা হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete match');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #3 ROOM ID & PASSWORD STATE -------------------- */
  const [rCat, setRCat] = useState<MainCategoryId>('BR');
  const rMatches = useMemo(() => matches.filter((m) => m.category === rCat), [matches, rCat]);
  const [rMatchId, setRMatchId] = useState('');
  const rSelected = useMemo(
    () => rMatches.find((m) => m.id === rMatchId) || rMatches[0] || null,
    [rMatches, rMatchId],
  );
  const [rRoomId, setRRoomId] = useState('');
  const [rPassword, setRPassword] = useState('');
  const [rStatus, setRStatus] = useState<MatchItem['status']>('live');

  useEffect(() => {
    if (rSelected) {
      setRRoomId(rSelected.roomId === 'Pending' ? '' : rSelected.roomId);
      setRPassword(rSelected.roomPassword === 'Pending' ? '' : rSelected.roomPassword);
      setRStatus(rSelected.status);
    }
  }, [rSelected]);

  const handlePushRoomId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rSelected) return;
    if (!rRoomId.trim() || !rPassword.trim()) {
      setErrorMsg('Room ID ও Password উভয়ই লিখুন।');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/matches/${rSelected.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          roomId: rRoomId.trim(),
          roomPassword: rPassword.trim(),
          status: rStatus,
          pushNotification: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to push room details');
      if (isFirebaseBootstrapAdmin()) {
        await updateMatchRoomAndNotifyFirestore(rSelected, {
          roomId: rRoomId.trim(),
          roomPassword: rPassword.trim(),
          status: rStatus,
        });
      }
      await onRefreshState();
      showToast(`Room ID পুশ হয়েছে ও ${data.notifiedCount || rSelected.participants.length} জন প্লেয়ারকে নোটিফিকেশন পাঠানো হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to push room details');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #4 GIVE WIN POOLS STATE -------------------- */
  const [wpCat, setWpCat] = useState<MainCategoryId>('BR');
  const wpMatches = useMemo(() => matches.filter((m) => m.category === wpCat), [matches, wpCat]);
  const [wpMatchId, setWpMatchId] = useState('');
  const wpSelected = useMemo(
    () => wpMatches.find((m) => m.id === wpMatchId) || wpMatches[0] || null,
    [wpMatches, wpMatchId],
  );
  const [wpActiveKey, setWpActiveKey] = useState<string | null>(null);
  const [wpPos, setWpPos] = useState('1');
  const [wpPosPrize, setWpPosPrize] = useState('0');
  const [wpKills, setWpKills] = useState('0');
  const [wpExtra, setWpExtra] = useState('0');
  const [wpOutcome, setWpOutcome] = useState<'winner' | 'loser'>('winner');

  type AdminPlayerRow = {
    draftKey: string;
    legacyKey: string;
    userId: string;
    zvyId: string;
    slot: number;
    playerName: string;
  };

  const expandParticipantsForAdmin = (participants: MatchItem['participants']): AdminPlayerRow[] => {
    const rows: AdminPlayerRow[] = [];
    for (const p of participants) {
      const names = p.players.length > 0 ? p.players : ['Player'];
      names.forEach((rawName, idx) => {
        const cleanName = rawName.trim() || `Player ${idx + 1}`;
        const draftKey = idx === 0 ? `${p.userId}_${p.slot}` : `${p.userId}_${p.slot}_${idx}`;
        rows.push({
          draftKey,
          legacyKey: p.userId,
          userId: p.userId,
          zvyId: p.zvyId,
          slot: p.slot,
          playerName: cleanName,
        });
      });
    }
    return rows;
  };

  const wpPlayerRows = useMemo(
    () => (wpSelected ? expandParticipantsForAdmin(wpSelected.participants) : []),
    [wpSelected],
  );

  const wpAccountCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of wpPlayerRows) {
      map.set(r.userId, (map.get(r.userId) || 0) + 1);
    }
    return map;
  }, [wpPlayerRows]);

  const handleOpenGiveWinPool = (row: AdminPlayerRow) => {
    const saved = wpSelected?.winPoolDrafts?.[row.draftKey] || wpSelected?.winPoolDrafts?.[row.legacyKey];
    setWpActiveKey(row.draftKey);
    setWpPos(String(saved?.position ?? 1));
    setWpPosPrize(String(saved?.positionPrize ?? (wpSelected?.prizeBreakdown?.[0]?.amount || 0)));
    setWpKills(String(saved?.kills ?? 0));
    setWpExtra(String(saved?.extraAmount ?? 0));
    setWpOutcome(saved?.outcome || 'winner');
  };

  const handleSaveWinPoolDraft = async () => {
    if (!wpSelected || !wpActiveKey) return;
    const row = wpPlayerRows.find((r) => r.draftKey === wpActiveKey);
    if (!row) return;
    const entry: WinPoolDraftEntry = {
      userId: row.userId,
      zvyId: row.zvyId,
      playerName: row.playerName,
      slot: row.slot,
      position: Math.max(0, Number(wpPos) || 0),
      positionPrize: Math.max(0, Number(wpPosPrize) || 0),
      kills: Math.max(0, Number(wpKills) || 0),
      extraAmount: Math.max(0, Number(wpExtra) || 0),
      outcome: wpOutcome,
    };
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${wpSelected.id}/winpool-draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ entry: { ...entry, draftKey: row.draftKey } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save draft');
      if (isFirebaseBootstrapAdmin() && data.match) {
        await upsertMatchFirestore(data.match as MatchItem);
      }
      await onRefreshState();
      setWpActiveKey(null);
      showToast(`${entry.playerName} এর Win Pool সেভ হয়েছে (এখনো পেআউট হয়নি — সবশেষে Push চাপুন)।`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save win pool draft');
    } finally {
      setBusy(false);
    }
  };

  const handlePushWinPools = async () => {
    if (!wpSelected) return;
    const drafts = Object.values(wpSelected.winPoolDrafts || {});
    if (drafts.length === 0) {
      setErrorMsg('আগে অন্তত ১ জন প্লেয়ারের পাশে Give -> Save করুন।');
      return;
    }
    const draftsTotal = drafts.reduce(
      (sum, d) => sum + Math.max(0, d.positionPrize + d.kills * wpSelected.perKill + d.extraAmount),
      0,
    );
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${wpSelected.id}/winpool-push`, {
        method: 'POST',
        headers: { 'x-user-id': userId },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to push win pools');
      if (isFirebaseBootstrapAdmin()) {
        await pushWinPoolsFirestore(wpSelected, drafts);
      }
      await onRefreshState();
      await loadOverview();
      const shownCount = isFirebaseBootstrapAdmin()
        ? Math.max(Number(data.paidCount) || 0, drafts.length)
        : Number(data.paidCount) || 0;
      const shownTotal = isFirebaseBootstrapAdmin()
        ? Math.max(Number(data.totalDisbursed) || 0, draftsTotal)
        : Number(data.totalDisbursed) || 0;
      showToast(`Push সফল! ${shownCount}টি এন্ট্রির মোট ৳${shownTotal} সংশ্লিষ্ট অ্যাকাউন্টের Win Balance এ পাঠানো হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to push win pools');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #5 GIVE RESULTS STATE -------------------- */
  const [resCat, setResCat] = useState<MainCategoryId>('BR');
  const resMatches = useMemo(() => matches.filter((m) => m.category === resCat), [matches, resCat]);
  const [resMatchId, setResMatchId] = useState('');
  const resSelected = useMemo(
    () => resMatches.find((m) => m.id === resMatchId) || resMatches[0] || null,
    [resMatches, resMatchId],
  );
  const [resActiveKey, setResActiveKey] = useState<string | null>(null);
  const [resPos, setResPos] = useState('1');
  const [resKills, setResKills] = useState('0');
  const [resExtra, setResExtra] = useState('0');

  const resPlayerRows = useMemo(
    () => (resSelected ? expandParticipantsForAdmin(resSelected.participants) : []),
    [resSelected],
  );

  const resAccountCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of resPlayerRows) {
      map.set(r.userId, (map.get(r.userId) || 0) + 1);
    }
    return map;
  }, [resPlayerRows]);

  const handleOpenGiveResult = (row: AdminPlayerRow) => {
    const saved = resSelected?.resultDrafts?.[row.draftKey] || resSelected?.resultDrafts?.[row.legacyKey];
    setResActiveKey(row.draftKey);
    setResPos(String(saved?.position ?? 1));
    setResKills(String(saved?.kills ?? 0));
    setResExtra(String(saved?.extraAmount ?? 0));
  };

  const handleSaveResultDraft = async () => {
    if (!resSelected || !resActiveKey) return;
    const row = resPlayerRows.find((r) => r.draftKey === resActiveKey);
    if (!row) return;
    const entry: ResultDraftEntry = {
      userId: row.userId,
      zvyId: row.zvyId,
      playerName: row.playerName,
      slot: row.slot,
      position: Math.max(1, Number(resPos) || 1),
      kills: Math.max(0, Number(resKills) || 0),
      extraAmount: Math.max(0, Number(resExtra) || 0),
    };
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${resSelected.id}/result-draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ entry: { ...entry, draftKey: row.draftKey } }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save result draft');
      if (isFirebaseBootstrapAdmin() && data.match) {
        await upsertMatchFirestore(data.match as MatchItem);
      }
      await onRefreshState();
      setResActiveKey(null);
      showToast(`${entry.playerName} এর রেজাল্ট সেভ হয়েছে।`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save result');
    } finally {
      setBusy(false);
    }
  };

  const handlePushResults = async () => {
    if (!resSelected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${resSelected.id}/result-push`, {
        method: 'POST',
        headers: { 'x-user-id': userId },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish result');
      if (isFirebaseBootstrapAdmin() && data.result) {
        await publishMatchResultFirestore(data.result as MatchResult, resSelected.id);
      }
      await onRefreshState();
      showToast(`ম্যাচ ${resSelected.matchNumber} এর রেজাল্ট Results ট্যাবে পাবলিশ হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to push result');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #6 #7 #8 #12 USER ACTIONS STATE -------------------- */
  const [targetUserKey, setTargetUserKey] = useState('');
  const [actionAmount, setActionAmount] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [cutBucket, setCutBucket] = useState<'deposited' | 'winning'>('deposited');

  const resolveUserDocId = (identifier: string): string | null => {
    const needle = identifier.trim().toLowerCase();
    const stripped = needle.replace(/^#/, '');
    const matchUser = (overview?.users || []).find(
      (u) =>
        u.id.toLowerCase() === needle ||
        u.zvyId.toLowerCase() === needle ||
        u.zvyId.toLowerCase().replace(/^#/, '') === stripped ||
        u.username.toLowerCase() === needle ||
        u.email.toLowerCase() === needle,
    );
    return matchUser ? matchUser.id : null;
  };

  const handleRefundOrGiveWin = async (mode: 'refund' | 'give-win') => {
    if (!targetUserKey.trim() || !actionAmount) {
      setErrorMsg('User ID / TA ID এবং টাকার পরিমাণ লিখুন।');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const endpoint = mode === 'refund' ? '/api/admin/refund' : '/api/admin/give-win';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          userIdentifier: targetUserKey.trim(),
          amount: Number(actionAmount),
          reason: actionReason.trim() || (mode === 'refund' ? 'Match Refund' : 'Win Balance Bonus'),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');

      if (isFirebaseBootstrapAdmin()) {
        const fbId = resolveUserDocId(targetUserKey);
        if (fbId) {
          await creditUserFirestore(
            fbId,
            Number(actionAmount),
            mode === 'refund' ? 'deposited' : 'winning',
            actionReason.trim() || (mode === 'refund' ? 'Match Refund' : 'Win Bonus'),
            mode === 'refund' ? 'refund' : 'winning',
          );
        }
      }
      setActionAmount('');
      setActionReason('');
      await loadOverview();
      await onRefreshState();
      showToast(
        mode === 'refund'
          ? 'রিফান্ড টাকা Deposit Balance এ যোগ হয়েছে ও নোটিফিকেশন পাঠানো হয়েছে!'
          : 'টাকা Win Balance এ যোগ হয়েছে ও নোটিফিকেশন পাঠানো হয়েছে!',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process request');
    } finally {
      setBusy(false);
    }
  };

  const handleCutMoney = async () => {
    if (!targetUserKey.trim() || !actionAmount || !actionReason.trim()) {
      setErrorMsg('User ID, কাটার পরিমাণ এবং কারণ লিখুন।');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/cut-money', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          userIdentifier: targetUserKey.trim(),
          amount: Number(actionAmount),
          bucket: cutBucket,
          reason: actionReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cut money failed');

      if (isFirebaseBootstrapAdmin()) {
        const fbId = resolveUserDocId(targetUserKey);
        if (fbId) {
          await creditUserFirestore(fbId, -Math.abs(Number(actionAmount)), cutBucket, actionReason.trim(), 'cut');
        }
      }
      setActionAmount('');
      setActionReason('');
      await loadOverview();
      await onRefreshState();
      showToast('প্লেয়ারের ব্যালেন্স থেকে টাকা কাটা হয়েছে এবং কারণসহ নোটিফিকেশন পাঠানো হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to cut balance');
    } finally {
      setBusy(false);
    }
  };

  const handleBanToggle = async (banFlag: boolean, overrideId?: string) => {
    const who = (overrideId || targetUserKey).trim();
    if (!who) {
      setErrorMsg('User ID / TA ID লিখুন।');
      return;
    }
    if (banFlag && !actionReason.trim()) {
      setErrorMsg('ব্যান করার কারণ (Why Reason) লিখুন।');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/ban', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          userIdentifier: who,
          reason: actionReason.trim() || 'Fair play violation',
          banned: banFlag,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ban action failed');

      if (isFirebaseBootstrapAdmin()) {
        const fbId = resolveUserDocId(who);
        if (fbId) {
          await banUserFirestore(fbId, banFlag, actionReason.trim());
        }
      }
      await loadOverview();
      showToast(banFlag ? 'প্লেয়ারকে ব্যান করা হয়েছে ও নোটিফিকেশন পাঠানো হয়েছে!' : 'প্লেয়ারের ব্যান তুলে নেওয়া হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ban update failed');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #9 RULES, #10 WELCOME, #11 BROADCAST -------------------- */
  const [rulesCat, setRulesCat] = useState<MainCategoryId>('BR');
  const [rulesMatchId, setRulesMatchId] = useState('ALL');
  const [rulesText, setRulesText] = useState(
    '১. ম্যাচ শুরু হওয়ার ৫ মিনিট আগে Room ID ও Password দেওয়া হবে।\n২. হ্যাক বা প্যানেল ব্যবহার করলে সাথে সাথে ব্যান ও নো রিফান্ড।\n৩. Screen Record বাধ্যতামূলক।',
  );

  const handleSetRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ category: rulesCat, matchId: rulesMatchId, rulesText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update rules');

      if (isFirebaseBootstrapAdmin() && Array.isArray(data.rules)) {
        const targets = matches.filter(
          (m) => m.category === rulesCat && (rulesMatchId === 'ALL' || m.id === rulesMatchId),
        );
        for (const tm of targets) {
          await upsertMatchFirestore({ ...tm, rulesBn: data.rules, rulesEn: data.rules });
        }
      }
      await onRefreshState();
      showToast(`${data.updatedCount}টি ম্যাচে নতুন রুলস সেট হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save rules');
    } finally {
      setBusy(false);
    }
  };

  const [welcomeNoticeText, setWelcomeNoticeText] = useState(adminConfig.welcomeNotice || '');
  const handleSaveWelcomeNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/welcome-notice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ welcomeNotice: welcomeNoticeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save welcome notice');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      await onRefreshState();
      showToast('অ্যাপের Welcome Notice আপডেট হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save notice');
    } finally {
      setBusy(false);
    }
  };

  const [notifTitle, setNotifTitle] = useState('TA TOUR জরুরি ঘোষণা');
  const [notifBody, setNotifBody] = useState('');
  const handleBroadcastNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifBody.trim()) {
      setErrorMsg('নোটিফিকেশন মেসেজ লিখুন।');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/broadcast-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ title: notifTitle, body: notifBody }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Broadcast failed');
      if (isFirebaseBootstrapAdmin()) {
        await broadcastNotificationFirestore(notifTitle, notifBody);
      }
      setNotifBody('');
      await onRefreshState();
      showToast(`মোট ${data.sent || 1} জন প্লেয়ারের কাছে নোটিফিকেশন পুশ করা হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Broadcast failed');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #13 SEARCH & #14 WITHDRAWALS -------------------- */
  const [playerSearch, setPlayerSearch] = useState('');
  const handleWithdrawAction = async (targetUserId: string, txId: string, action: 'approve' | 'reject') => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const txObj = (overview?.transactions || []).find((t) => t.id === txId);
      const res = await fetch(`/api/admin/transactions/${targetUserId}/${txId}/${action}`, {
        method: 'POST',
        headers: { 'x-user-id': userId },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');

      if (isFirebaseBootstrapAdmin()) {
        if (action === 'approve') {
          await approveTransactionFirestore(targetUserId, txId);
        } else {
          await rejectTransactionFirestore(targetUserId, txId, Math.abs(txObj?.amount || 0));
        }
      }
      await loadOverview();
      await onRefreshState();
      showToast(action === 'approve' ? 'উইথড্র অ্যাপ্রুভ করা হয়েছে।' : 'উইথড্র বাতিল করে টাকা ফেরত দেওয়া হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Withdraw action failed');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #15 VIDEOS, #16 CREDS, #17 NUMBERS, #18 LIMITS -------------------- */
  const [vidAddMoney, setVidAddMoney] = useState(adminConfig.tutorialVideos?.addMoney || '');
  const [vidJoinMatch, setVidJoinMatch] = useState(adminConfig.tutorialVideos?.joinMatch || '');
  const [vidWithdraw, setVidWithdraw] = useState(adminConfig.tutorialVideos?.withdraw || '');

  const uploadMediaFile = async (file: File): Promise<string> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('File read error'));
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/admin/media/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    return String(data.url);
  };

  const handleVideoFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setErrorMsg('ভিডিও ফাইল সাইজ ১৬ MB এর নিচে দিন অথবা YouTube/MP4 লিংক বসান।');
      return;
    }
    setBusy(true);
    try {
      const url = await uploadMediaFile(file);
      setter(url);
      showToast('ভিডিও আপলোড সম্পন্ন! নিচে Save Videos বাটনে ক্লিক করুন।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveVideos = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/admin/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          addMoney: vidAddMoney,
          joinMatch: vidJoinMatch,
          withdraw: vidWithdraw,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save videos');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      await onRefreshState();
      showToast('টিউটোরিয়াল ভিডিও সেট করা হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save videos');
    } finally {
      setBusy(false);
    }
  };

  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const handleChangeAdminCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ newEmail: newAdminEmail, newPassword: newAdminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update credentials');
      setNewAdminEmail('');
      setNewAdminPassword('');
      await onRefreshState();
      showToast('অ্যাডমিন ইমেইল ও পাসওয়ার্ড পরিবর্তন হয়েছে! পুরনোটা এখন আর কাজ করবে না।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const [whatsapp, setWhatsapp] = useState(adminConfig.supportWhatsapp);
  const [supportName, setSupportName] = useState(adminConfig.supportName);
  const [numBkash, setNumBkash] = useState(adminConfig.depositNumbers?.bkash || '01700924810');
  const [numNagad, setNumNagad] = useState(adminConfig.depositNumbers?.nagad || '01700924810');
  const [numRocket, setNumRocket] = useState(adminConfig.depositNumbers?.rocket || '017009248105');

  const handleSaveNumbers = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/support-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          supportWhatsapp: whatsapp,
          supportName,
          depositNumbers: { bkash: numBkash, nagad: numNagad, rocket: numRocket },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      await onRefreshState();
      showToast('হেল্পলাইন WhatsApp ও ৩টি ডিপোজিট নম্বর আপডেট হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save numbers');
    } finally {
      setBusy(false);
    }
  };

  const [minDep, setMinDep] = useState(String(adminConfig.minDeposit || 10));
  const [minWd, setMinWd] = useState(String(adminConfig.minWithdraw || 100));
  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/limits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({ minDeposit: Number(minDep), minWithdraw: Number(minWd) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update limits');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      await onRefreshState();
      showToast(`Minimum Deposit ৳${minDep} ও Minimum Withdraw ৳${minWd} আপডেট হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update limits');
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- #20 STORYBOARD, #21 AUTO PAY, #23 CREATE TRXID -------------------- */
  const [sbImage, setSbImage] = useState('');
  const [sbTag, setSbTag] = useState('মেগা টুর্নামেন্ট');
  const [sbTitle, setSbTitle] = useState('');
  const [sbCta, setSbCta] = useState('ম্যাচ দেখুন');
  const [sbAction, setSbAction] = useState<StoryboardSlide['action']>('br');

  const handleStoryboardImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await readGalleryImageAsDataUrl(file, 900);
      setSbImage(dataUrl);
      showToast('ব্যানার ছবি সিলেক্ট হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddStoryboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
        body: JSON.stringify({
          slide: {
            image: sbImage,
            tagBn: sbTag,
            tagEn: sbTag,
            titleBn: sbTitle,
            titleEn: sbTitle,
            ctaBn: sbCta,
            ctaEn: sbCta,
            action: sbAction,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add storyboard');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      setSbTitle('');
      setSbImage('');
      await onRefreshState();
      showToast('নতুন Storyboard ব্যানার যোগ হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add slide');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteStoryboard = async (slideId: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/storyboard/${slideId}`, {
        method: 'DELETE',
        headers: { 'x-user-id': userId },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      await onRefreshState();
      showToast('Storyboard ব্যানার সরানো হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  const [autoPayTab, setAutoPayTab] = useState<'copy' | 'sms' | 'verified'>('copy');
  const [testSmsMsg, setTestSmsMsg] = useState('You have received Tk 200.00 from 01711223344. Fee Tk 0.00. TrxID BK9988TA77');
  const [testSmsMethod, setTestSmsMethod] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');

  const handleSimulateSms = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch('/api/webhooks/sms-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
          'x-webhook-secret': overview?.smsWebhookSecret || '',
        },
        body: JSON.stringify({
          method: testSmsMethod,
          sender: testSmsMethod,
          message: testSmsMsg,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'SMS parse failed');
      if (isFirebaseBootstrapAdmin() && data.record) {
        await createSmsTransactionFirestore(data.record as SmsTransactionRecord);
      }
      await loadOverview();
      showToast(`SMS রিসিভ হয়েছে! TrxID: ${data.record?.trxId} (৳${data.record?.amount}) পেন্ডিং তালিকায় যোগ হয়েছে।`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SMS webhook test failed');
    } finally {
      setBusy(false);
    }
  };

  const [newTrxId, setNewTrxId] = useState('');
  const [newTrxAmount, setNewTrxAmount] = useState('');
  const [newTrxMethod, setNewTrxMethod] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');

  const handleCreateTrxId = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch('/api/admin/trx-ids', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
        body: JSON.stringify({
          trxId: newTrxId.trim().toUpperCase(),
          amount: Number(newTrxAmount),
          method: newTrxMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create TrxID');
      if (isFirebaseBootstrapAdmin() && data.record) {
        await createSmsTransactionFirestore(data.record as SmsTransactionRecord);
      }
      setNewTrxId('');
      setNewTrxAmount('');
      await loadOverview();
      showToast(`TrxID ${data.record?.trxId} (৳${data.record?.amount}) তৈরি হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create TrxID');
    } finally {
      setBusy(false);
    }
  };

  const [apkUrlInput, setApkUrlInput] = useState(adminConfig.apkDownloadUrl || '');
  const [apkUploading, setApkUploading] = useState(false);
  const [apkCopied, setApkCopied] = useState(false);
  const [showPwaGuide, setShowPwaGuide] = useState(false);

  const handleUploadApkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setErrorMsg('অনুগ্রহ করে একটি সঠিক .apk ফাইল সিলেক্ট করুন।');
      return;
    }
    setApkUploading(true);
    setErrorMsg(null);
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const buf = await file.arrayBuffer();
      const res = await fetch('/api/admin/apk-upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/vnd.android.package-archive',
          'x-user-id': userId,
          'x-apk-filename': file.name,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
        body: buf,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'APK upload failed');
      await loadOverview();
      showToast(`${data.apkFileMeta?.filename || 'TA-TOUR.apk'} আপলোড ও সেভ হয়েছে!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload APK');
    } finally {
      setApkUploading(false);
    }
  };

  const handleDeleteUploadedApk = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch('/api/admin/apk-upload', {
        method: 'DELETE',
        headers: {
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      await loadOverview();
      showToast('আপলোড করা APK ফাইল সরানো হয়েছে।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete APK');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveApkUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const fbToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const res = await fetch('/api/admin/apk-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
          ...(fbToken ? { Authorization: `Bearer ${fbToken}` } : {}),
        },
        body: JSON.stringify({ apkDownloadUrl: apkUrlInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save APK URL');
      if (isFirebaseBootstrapAdmin() && data.adminConfig) {
        await updateSupportConfigFirestore(data.adminConfig as AdminConfig);
      }
      await onRefreshState();
      await loadOverview();
      showToast('APK ডাউনলোড লিংক সেভ হয়েছে!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save APK link');
    } finally {
      setBusy(false);
    }
  };

  const baseOrigin =
    overview?.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const webhookUrl = baseOrigin ? `${baseOrigin}/api/webhooks/sms-payment` : '/api/webhooks/sms-payment';
  const fullWebhookUrlWithSecret = overview?.smsWebhookSecret
    ? `${webhookUrl}?secret=${encodeURIComponent(overview.smsWebhookSecret)}`
    : webhookUrl;
  const webhookJsonSample = JSON.stringify(
    {
      sender: '{{sender}}',
      message: '{{text}}',
    },
    null,
    2,
  );

  const withdrawTxs = (overview?.transactions || []).filter((t) => t.type === 'withdraw');
  const pendingSmsTxs = (overview?.smsTransactions || []).filter((s) => s.status === 'pending');
  const verifiedSmsTxs = (overview?.smsTransactions || []).filter((s) => s.status === 'verified');
  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    const list = (overview?.users || []).filter((u) => !u.isAdmin);
    if (!q) return list;
    return list.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.zvyId.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.phone.includes(q),
    );
  }, [overview?.users, playerSearch]);

  const activeMeta = MENU_OPTIONS.find((o) => o.id === activeOption) || null;

  return (
    <div className="space-y-5 pb-14">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => (activeOption !== null ? setActiveOption(null) : onBack())}
            className="min-w-[42px] min-h-[42px] rounded-xl border border-zinc-800 bg-[#0b0b10] hover:bg-zinc-900 text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#ef1010] shrink-0" />
              <h1 className="text-lg sm:text-xl font-bold text-white truncate">
                {activeMeta ? `#${activeMeta.id} · ${activeMeta.title}` : lang === 'bn' ? 'TA TOUR অ্যাডমিন প্যানেল' : 'TA TOUR Admin Panel'}
              </h1>
            </div>
            <p className="text-xs text-zinc-400 truncate">
              {activeMeta ? activeMeta.sub : 'সকল ২৩টি অ্যাডমিন কন্ট্রোল এখান থেকে পরিচালনা করুন'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loadingOverview}
          className="min-h-[40px] px-3 rounded-xl border border-zinc-800 bg-[#0b0b10] hover:bg-zinc-900 text-zinc-300 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* 24/7 Auto Live Server Status + Quick Reset */}
      <div className="rounded-2xl border border-emerald-700/50 bg-emerald-950/20 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <Cloud className="w-4 h-4 shrink-0 text-emerald-400" />
          <span className="text-xs font-semibold text-white">
            {firebaseLinked
              ? '24/7 অটো লাইভ সার্ভার ও ক্লাউড সিঙ্ক চালু আছে'
              : '24/7 অটো লাইভ সার্ভার চালু আছে — কাউকে অন করতে হবে না'}
          </span>
        </div>

        {!confirmResetApp ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmResetApp(true)}
            className="h-8 px-3 rounded-lg border border-red-800/70 bg-red-950/40 hover:bg-red-900/60 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset App Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetAllAppData()}
              className="h-8 px-3 rounded-lg bg-[#ef1010] hover:bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {busy && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>Confirm Reset</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmResetApp(false)}
              className="h-8 px-2.5 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-800/60 bg-red-950/40 px-4 py-3 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* ---------------- ALL 23 OPTION MENU GRID ---------------- */}
      {activeOption === null && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {MENU_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setActiveOption(opt.id);
                }}
                className="rounded-2xl border border-zinc-800/90 hover:border-red-600/70 bg-[#09090e] hover:bg-[#12090c] p-3.5 text-left flex flex-col justify-between gap-2.5 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                    <Icon className={`w-4 h-4 ${opt.accent}`} />
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-zinc-500">#{opt.id}</span>
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold text-white leading-snug">{opt.title}</div>
                  <div className="text-[11px] text-zinc-400 leading-snug mt-0.5 line-clamp-2">{opt.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* #1 CREATE MATCH */}
      {activeOption === 1 && (
        <form onSubmit={handleCreateMatch} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">1. Category Select</label>
              <select
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value as MainCategoryId)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Sub-Category</label>
              <select
                value={cSubCat}
                onChange={(e) => setCSubCat(e.target.value as SubCategoryId)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {subcatsForCreate.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Match Name</label>
              <input
                type="text"
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Match Time</label>
              <input
                type="text"
                value={cSchedule}
                onChange={(e) => setCSchedule(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">
                Countdown Timer (ঘণ্টা / মিনিট / সেকেন্ড)
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={cHours}
                    onChange={(e) => setCHours(e.target.value)}
                    placeholder="Hr"
                    className="w-full h-11 px-2.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white text-center outline-none"
                  />
                  <div className="text-[10px] text-zinc-500 text-center mt-0.5">ঘণ্টা (Hr)</div>
                </div>
                <div>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={cMinutes}
                    onChange={(e) => setCMinutes(e.target.value)}
                    placeholder="Min"
                    className="w-full h-11 px-2.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white text-center outline-none"
                  />
                  <div className="text-[10px] text-zinc-500 text-center mt-0.5">মিনিট (Min)</div>
                </div>
                <div>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={cSeconds}
                    onChange={(e) => setCSeconds(e.target.value)}
                    placeholder="Sec"
                    className="w-full h-11 px-2.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white text-center outline-none"
                  />
                  <div className="text-[10px] text-zinc-500 text-center mt-0.5">সেকেন্ড (Sec)</div>
                </div>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Match Map</label>
              <input
                type="text"
                value={cMap}
                onChange={(e) => setCMap(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Entry Fee (৳)</label>
              <input
                type="number"
                value={cEntryFee}
                onChange={(e) => setCEntryFee(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Win Pool (৳) / Per Kill (৳)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={cPrizePool}
                  onChange={(e) => setCPrizePool(e.target.value)}
                  placeholder="Win Pool"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
                />
                <input
                  type="number"
                  value={cPerKill}
                  onChange={(e) => setCPerKill(e.target.value)}
                  placeholder="Per Kill"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">
                Position Prizes (কমা দিয়ে: 1st, 2nd, 3rd...)
              </label>
              <input
                type="text"
                value={cPositionPrizes}
                onChange={(e) => setCPositionPrizes(e.target.value)}
                placeholder="300, 150, 100"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Mobile Version</label>
              <select
                value={cDeviceMode}
                onChange={(e) => setCDeviceMode(e.target.value as 'PC & Mobile' | 'Mobile' | 'PC')}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                <option value="Mobile">Mobile Only</option>
                <option value="PC & Mobile">PC and Mobile</option>
                <option value="PC">PC Only</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Total Slots</label>
              <input
                type="number"
                value={cTotalSlots}
                onChange={(e) => setCTotalSlots(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full sm:w-auto px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Create Match</span>
          </button>
        </form>
      )}

      {/* #2 EDIT & DELETE MATCH */}
      {activeOption === 2 && (
        <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          {matches.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center space-y-2">
              <div className="text-sm font-bold text-white">কোনো ম্যাচ নেই</div>
              <p className="text-xs text-zinc-400">
                সব ম্যাচ ডিলিট করা হয়েছে বা এখনো কোনো ম্যাচ তৈরি করা হয়নি। #1 Create Match থেকে নতুন ম্যাচ যোগ করুন।
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Select Match to Edit / Delete</label>
              <select
                value={selectedEditMatch?.id || ''}
                onChange={(e) => setEditMatchId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.matchNumber} · {m.category} {m.entryType} — {m.title.slice(0, 42)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedEditMatch && (
            <form onSubmit={handleUpdateMatch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Match Title</label>
                  <input
                    type="text"
                    value={eTitle}
                    onChange={(e) => setETitle(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Time Label</label>
                  <input
                    type="text"
                    value={eSchedule}
                    onChange={(e) => setESchedule(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">
                    Countdown Timer (ঘণ্টা / মিনিট / সেকেন্ড)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={eHours}
                        onChange={(e) => setEHours(e.target.value)}
                        className="w-full h-11 px-2.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white text-center outline-none"
                      />
                      <div className="text-[10px] text-zinc-500 text-center mt-0.5">ঘণ্টা</div>
                    </div>
                    <div>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={eMinutes}
                        onChange={(e) => setEMinutes(e.target.value)}
                        className="w-full h-11 px-2.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white text-center outline-none"
                      />
                      <div className="text-[10px] text-zinc-500 text-center mt-0.5">মিনিট</div>
                    </div>
                    <div>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={eSeconds}
                        onChange={(e) => setESeconds(e.target.value)}
                        className="w-full h-11 px-2.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white text-center outline-none"
                      />
                      <div className="text-[10px] text-zinc-500 text-center mt-0.5">সেকেন্ড</div>
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Map</label>
                  <input
                    type="text"
                    value={eMap}
                    onChange={(e) => setEMap(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Entry Fee (৳)</label>
                  <input
                    type="number"
                    value={eEntryFee}
                    onChange={(e) => setEEntryFee(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Win Pool (৳) &amp; Per Kill</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={ePrizePool}
                      onChange={(e) => setEPrizePool(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
                    />
                    <input
                      type="number"
                      value={ePerKill}
                      onChange={(e) => setEPerKill(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Mobile Version</label>
                  <select
                    value={eDeviceMode}
                    onChange={(e) => setEDeviceMode(e.target.value as 'PC & Mobile' | 'Mobile' | 'PC')}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                  >
                    <option value="Mobile">Mobile Only</option>
                    <option value="PC & Mobile">PC and Mobile</option>
                    <option value="PC">PC Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Slots &amp; Status</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={eSlots}
                      onChange={(e) => setESlots(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
                    />
                    <select
                      value={eStatus}
                      onChange={(e) => setEStatus(e.target.value as MatchItem['status'])}
                      className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-white outline-none"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="live">Live</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Update Match</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeleteMatch(selectedEditMatch.id)}
                  className="px-5 h-11 rounded-xl bg-red-950/60 border border-red-700 hover:bg-red-700 text-red-200 hover:text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Match</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* #3 GIVE ROOM ID & PASSWORD */}
      {activeOption === 3 && (
        <form onSubmit={handlePushRoomId} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">1. Select Category</label>
              <select
                value={rCat}
                onChange={(e) => {
                  setRCat(e.target.value as MainCategoryId);
                  setRMatchId('');
                }}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">2. Select Match</label>
              <select
                value={rSelected?.id || ''}
                onChange={(e) => setRMatchId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {rMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.matchNumber} · {m.entryType} ({m.participants.length} joined)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Room ID</label>
              <input
                type="text"
                value={rRoomId}
                onChange={(e) => setRRoomId(e.target.value)}
                placeholder="e.g. 88492014"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Room Password</label>
              <input
                type="text"
                value={rPassword}
                onChange={(e) => setRPassword(e.target.value)}
                placeholder="e.g. TA77"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            Push বাটনে ক্লিক করলে এই ম্যাচে জয়েনকৃত সব প্লেয়ারের ফোনে সরাসরি Room ID ও Password নোটিফিকেশন চলে যাবে।
          </p>
          <button
            type="submit"
            disabled={busy || !rSelected}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Push Room ID &amp; Notify Players</span>
          </button>
        </form>
      )}

      {/* #4 GIVE WIN POOLS */}
      {activeOption === 4 && (
        <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">1. Select Category</label>
              <select
                value={wpCat}
                onChange={(e) => {
                  setWpCat(e.target.value as MainCategoryId);
                  setWpMatchId('');
                }}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">2. Select Match</label>
              <select
                value={wpSelected?.id || ''}
                onChange={(e) => setWpMatchId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {wpMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.matchNumber} · {m.entryType} (Per Kill: ৳{m.perKill})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {wpSelected && (
            <div className="space-y-3">
              <div className="text-xs text-zinc-400">
                প্রতি প্লেয়ারের পাশে <span className="text-white font-semibold">Give</span> এ ক্লিক করে Save করুন (এখনো টাকা যাবে না), সবশেষে নিচের <span className="text-emerald-400 font-semibold">Push Win Pools</span> বাটনে ক্লিক করলে Win Balance এ টাকা পৌঁছাবে। একই অ্যাকাউন্ট থেকে ২ জনের নাম দিয়ে জয়েন করলে দুজনের পাশেই আলাদা Give থাকবে এবং Push করলে দুজনের প্রাইজই জয়েন দেওয়া অ্যাকাউন্টে যোগ হবে।
              </div>

              {wpPlayerRows.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center text-xs text-zinc-400">
                  এই ম্যাচে এখনো কোনো প্লেয়ার জয়েন করেনি।
                </div>
              ) : (
                <div className="space-y-2">
                  {wpPlayerRows.map((row) => {
                    const draft = wpSelected.winPoolDrafts?.[row.draftKey] || wpSelected.winPoolDrafts?.[row.legacyKey];
                    const previewPay = draft ? draft.positionPrize + draft.kills * wpSelected.perKill + draft.extraAmount : 0;
                    const isEditing = wpActiveKey === row.draftKey;
                    const isSharedAccount = (wpAccountCounts.get(row.userId) || 0) > 1;
                    return (
                      <div key={row.draftKey} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-white flex flex-wrap items-center gap-1.5">
                              <span>
                                #{row.slot} {row.playerName}
                              </span>
                              <span className="font-mono-num text-xs text-zinc-400">({row.zvyId})</span>
                              {isSharedAccount && (
                                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-semibold">
                                  একই অ্যাকাউন্ট (Duo)
                                </span>
                              )}
                            </div>
                            {draft && (
                              <div className="text-xs text-emerald-400 mt-0.5 font-mono-num">
                                Saved: Pos #{draft.position} · {draft.kills} Kills · Total ৳{previewPay} ({draft.outcome})
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => (isEditing ? setWpActiveKey(null) : handleOpenGiveWinPool(row))}
                            className="px-3.5 py-1.5 rounded-lg bg-[#ef1010] hover:bg-red-600 text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            {isEditing ? 'Close' : draft ? 'Edit Give' : 'Give'}
                          </button>
                        </div>

                        {isEditing && (
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-zinc-800">
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Position</label>
                              <input
                                type="number"
                                value={wpPos}
                                onChange={(e) => setWpPos(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Pos Prize (৳)</label>
                              <input
                                type="number"
                                value={wpPosPrize}
                                onChange={(e) => setWpPosPrize(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Kills</label>
                              <input
                                type="number"
                                value={wpKills}
                                onChange={(e) => setWpKills(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Extra (৳)</label>
                              <input
                                type="number"
                                value={wpExtra}
                                onChange={(e) => setWpExtra(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Winner/Loser</label>
                              <select
                                value={wpOutcome}
                                onChange={(e) => setWpOutcome(e.target.value as 'winner' | 'loser')}
                                className="w-full h-9 px-2 rounded-lg border border-zinc-800 bg-black text-xs text-white"
                              >
                                <option value="winner">Winner</option>
                                <option value="loser">Loser</option>
                              </select>
                            </div>
                            <div className="col-span-2 sm:col-span-5 flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveWinPoolDraft()}
                                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Save (Draft)</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={busy || Object.keys(wpSelected.winPoolDrafts || {}).length === 0}
                onClick={() => void handlePushWinPools()}
                className="w-full sm:w-auto px-6 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Push Win Pools ({Object.keys(wpSelected.winPoolDrafts || {}).length} Saved)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* #5 GIVE RESULTS */}
      {activeOption === 5 && (
        <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">1. Select Category</label>
              <select
                value={resCat}
                onChange={(e) => {
                  setResCat(e.target.value as MainCategoryId);
                  setResMatchId('');
                }}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">2. Select Match</label>
              <select
                value={resSelected?.id || ''}
                onChange={(e) => setResMatchId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {resMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.matchNumber} · {m.entryType} ({m.participants.length} players)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {resSelected && (
            <div className="space-y-3">
              <div className="text-xs text-zinc-400">
                একই অ্যাকাউন্ট থেকে ২ জনের নাম দিয়ে জয়েন করলে দুজনের নামের পাশেই আলাদা <span className="text-white font-semibold">Result</span> অপশন থাকবে — দুজনকে আলাদা Position (যেমন ১ম ও ২য়, বা দুজনেই ১ম) দিতে পারবেন।
              </div>
              {resPlayerRows.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center text-xs text-zinc-400">
                  এই ম্যাচে কোনো জয়েনকৃত প্লেয়ার নেই।
                </div>
              ) : (
                <div className="space-y-2">
                  {resPlayerRows.map((row) => {
                    const draft = resSelected.resultDrafts?.[row.draftKey] || resSelected.resultDrafts?.[row.legacyKey];
                    const isEditing = resActiveKey === row.draftKey;
                    const isSharedAccount = (resAccountCounts.get(row.userId) || 0) > 1;
                    return (
                      <div key={row.draftKey} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-white flex flex-wrap items-center gap-1.5">
                              <span>
                                #{row.slot} {row.playerName}
                              </span>
                              <span className="font-mono-num text-xs text-zinc-400">({row.zvyId})</span>
                              {isSharedAccount && (
                                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-semibold">
                                  একই অ্যাকাউন্ট (Duo)
                                </span>
                              )}
                            </div>
                            {draft && (
                              <div className="text-xs text-violet-300 font-mono-num mt-0.5">
                                Saved: Pos #{draft.position} · {draft.kills} Kills · Extra ৳{draft.extraAmount}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => (isEditing ? setResActiveKey(null) : handleOpenGiveResult(row))}
                            className="px-3.5 py-1.5 rounded-lg bg-[#ef1010] hover:bg-red-600 text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            {isEditing ? 'Close' : 'Result'}
                          </button>
                        </div>

                        {isEditing && (
                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800">
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Kills</label>
                              <input
                                type="number"
                                value={resKills}
                                onChange={(e) => setResKills(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Position</label>
                              <input
                                type="number"
                                value={resPos}
                                onChange={(e) => setResPos(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 uppercase mb-1">Extra (৳)</label>
                              <input
                                type="number"
                                value={resExtra}
                                onChange={(e) => setResExtra(e.target.value)}
                                className="w-full h-9 px-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                              />
                            </div>
                            <div className="col-span-3 flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveResultDraft()}
                                className="h-9 px-4 rounded-lg bg-amber-500 text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={busy || Object.keys(resSelected.resultDrafts || {}).length === 0}
                onClick={() => void handlePushResults()}
                className="w-full sm:w-auto px-6 h-11 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Push &amp; Send Result ({Object.keys(resSelected.resultDrafts || {}).length} Saved)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* #6 REFUND MONEY & #7 GIVE WIN BALANCE */}
      {(activeOption === 6 || activeOption === 7) && (
        <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="text-xs text-zinc-300">
            {activeOption === 6
              ? 'প্লেয়ারের TA ID (যেমন #252145) বা Username লিখুন — টাকা Deposit Balance এ যোগ হবে এবং নোটিফিকেশন যাবে।'
              : 'প্লেয়ারের TA ID (যেমন #252145) বা Username লিখুন — টাকা Win Balance এ যোগ হবে এবং নোটিফিকেশন যাবে।'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set User ID (TA ID / Username)</label>
              <input
                type="text"
                value={targetUserKey}
                onChange={(e) => setTargetUserKey(e.target.value)}
                placeholder="#252145 or okopo"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Amount (৳)</label>
              <input
                type="number"
                value={actionAmount}
                onChange={(e) => setActionAmount(e.target.value)}
                placeholder="100"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Reason</label>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={activeOption === 6 ? 'Match cancelled refund' : 'Tournament special bonus'}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRefundOrGiveWin(activeOption === 6 ? 'refund' : 'give-win')}
            className="px-6 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Push &amp; Notify Player</span>
          </button>
        </div>
      )}

      {/* #8 CUT MONEY & WHY */}
      {activeOption === 8 && (
        <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set User ID (TA ID / Username)</label>
              <input
                type="text"
                value={targetUserKey}
                onChange={(e) => setTargetUserKey(e.target.value)}
                placeholder="#252145 or okopo"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Cut Amount (৳)</label>
              <input
                type="number"
                value={actionAmount}
                onChange={(e) => setActionAmount(e.target.value)}
                placeholder="50"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Cut From Balance</label>
              <select
                value={cutBucket}
                onChange={(e) => setCutBucket(e.target.value as 'deposited' | 'winning')}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                <option value="deposited">Deposit Balance</option>
                <option value="winning">Win Balance</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Reason (Why)</label>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g. Wrong slot / Penalty"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCutMoney()}
            className="px-6 h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <MinusCircle className="w-4 h-4" />
            <span>Push &amp; Cut Balance</span>
          </button>
        </div>
      )}

      {/* #9 SET RULES OF MATCHES */}
      {activeOption === 9 && (
        <form onSubmit={handleSetRules} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">1. Select Category</label>
              <select
                value={rulesCat}
                onChange={(e) => {
                  setRulesCat(e.target.value as MainCategoryId);
                  setRulesMatchId('ALL');
                }}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">2. Select Match</label>
              <select
                value={rulesMatchId}
                onChange={(e) => setRulesMatchId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                <option value="ALL">All Matches in {rulesCat} (Current &amp; Future)</option>
                {matches
                  .filter((m) => m.category === rulesCat)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.matchNumber} · {m.entryType}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Write Rules (প্রতি লাইনে ১টি নিয়ম)</label>
            <textarea
              rows={5}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Set Rules</span>
          </button>
        </form>
      )}

      {/* #10 SET WELCOME NOTICE */}
      {activeOption === 10 && (
        <form onSubmit={handleSaveWelcomeNotice} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <label className="block text-[11px] font-semibold text-zinc-400 uppercase">Write Welcome Notice</label>
          <textarea
            rows={6}
            value={welcomeNoticeText}
            onChange={(e) => setWelcomeNoticeText(e.target.value)}
            placeholder="অ্যাপ ওপেন করার পর প্লেয়াররা যে নোটিশ দেখবে..."
            className="w-full p-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Welcome Notice</span>
          </button>
        </form>
      )}

      {/* #11 PUSH NOTIFICATIONS */}
      {activeOption === 11 && (
        <form onSubmit={handleBroadcastNotification} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Notification Title</label>
            <input
              type="text"
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Write Notification Message</label>
            <textarea
              rows={4}
              value={notifBody}
              onChange={(e) => setNotifBody(e.target.value)}
              placeholder="সকল প্লেয়ারদের উদ্দেশ্যে নোটিফিকেশন লিখুন..."
              className="w-full p-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            <span>Push to All Players</span>
          </button>
        </form>
      )}

      {/* #12 BAN PLAYER */}
      {activeOption === 12 && (
        <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set User ID (TA ID / Username)</label>
              <input
                type="text"
                value={targetUserKey}
                onChange={(e) => setTargetUserKey(e.target.value)}
                placeholder="#252145 or okopo"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Why Reason</label>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g. Hack / Panel using"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBanToggle(true)}
              className="px-6 h-11 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              <span>Ban Player</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBanToggle(false)}
              className="px-5 h-11 rounded-xl border border-emerald-600 text-emerald-300 hover:bg-emerald-950/40 text-sm font-bold cursor-pointer"
            >
              Unban Player
            </button>
          </div>
        </div>
      )}

      {/* #13 SEE ALL PLAYERS */}
      {activeOption === 13 && (
        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-white">
              মোট প্লেয়ার: <span className="font-mono-num text-amber-400">{(overview?.users || []).filter((u) => !u.isAdmin).length} জন</span>
            </div>
            <input
              type="text"
              value={playerSearch}
              onChange={(e) => setPlayerSearch(e.target.value)}
              placeholder="Search TA ID / Username..."
              className="h-10 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-white outline-none w-full sm:w-64"
            />
          </div>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {filteredPlayers.map((u) => (
              <div key={u.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{u.username}</span>
                    <span className="font-mono-num text-xs text-sky-400">{u.zvyId}</span>
                    {u.banned && (
                      <span className="px-2 py-0.5 rounded bg-red-600/20 border border-red-600/50 text-[10px] font-bold text-red-400">
                        BANNED
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5 font-mono-num">
                    Deposit Bal: <span className="text-sky-300">৳{u.depositedBalance}</span> · Win Bal:{' '}
                    <span className="text-emerald-400">৳{u.winningBalance}</span>
                  </div>
                </div>
                {u.banned && (
                  <button
                    type="button"
                    onClick={() => void handleBanToggle(false, u.id)}
                    className="px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    Unban
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* #14 WITHDRAWALS */}
      {activeOption === 14 && (
        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">All Withdraw Requests ({withdrawTxs.length})</h2>
          {withdrawTxs.length === 0 ? (
            <p className="text-xs text-zinc-500">কোনো উইথড্র রিকোয়েস্ট পাওয়া যায়নি।</p>
          ) : (
            <div className="space-y-2.5">
              {withdrawTxs.map((tx) => (
                <div
                  key={tx.userId + tx.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{tx.username}</span>
                      <span className="font-mono-num text-xs text-zinc-400">({tx.zvyId})</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          tx.status === 'pending'
                            ? 'bg-amber-500/20 text-amber-300'
                            : tx.status === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {tx.title} · <span className="font-mono-num text-amber-300">৳{Math.abs(tx.amount)}</span>
                    </div>
                  </div>
                  {tx.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWithdrawAction(tx.userId, tx.id, 'approve')}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWithdrawAction(tx.userId, tx.id, 'reject')}
                        className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* #15 ADD VIDEOS */}
      {activeOption === 15 && (
        <form onSubmit={handleSaveVideos} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          {[
            { label: 'Upload How to Add Money Video', val: vidAddMoney, set: setVidAddMoney },
            { label: 'Upload How to Join a Match Video', val: vidJoinMatch, set: setVidJoinMatch },
            { label: 'Upload How to Withdraw Video', val: vidWithdraw, set: setVidWithdraw },
          ].map((item) => (
            <div key={item.label} className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase">{item.label}</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={item.val}
                  onChange={(e) => item.set(e.target.value)}
                  placeholder="YouTube / MP4 Link অথবা ডানপাশ থেকে ফাইল Upload করুন"
                  className="flex-1 min-w-[200px] h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-white outline-none"
                />
                <label className="h-11 px-3.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-red-400" />
                  <span>Upload Video</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => void handleVideoFileUpload(e, item.set)}
                  />
                </label>
              </div>
            </div>
          ))}

          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            <span>Save Videos</span>
          </button>
        </form>
      )}

      {/* #16 CHANGE ADMIN EMAIL & PASSWORD */}
      {activeOption === 16 && (
        <form onSubmit={handleChangeAdminCredentials} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <p className="text-xs text-amber-300">
            সতর্কতা: Change বাটনে ক্লিক করলে সাথে সাথে আগের অ্যাডমিন Email/Password কাজ করা বন্ধ হয়ে যাবে এবং শুধু নতুনটা কাজ করবে।
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set New Email / Username</label>
              <input
                type="text"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                required
                placeholder="New Admin Email/Username"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set New Password</label>
              <input
                type="text"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                required
                placeholder="Min 6 characters"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>Change Admin Login</span>
          </button>
        </form>
      )}

      {/* #17 SET HELP & 3 DEPOSIT NUMBERS */}
      {activeOption === 17 && (
        <form onSubmit={handleSaveNumbers} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Help WhatsApp Number</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Support Title</label>
              <input
                type="text"
                value={supportName}
                onChange={(e) => setSupportName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-pink-400 uppercase mb-1">1. bKash Deposit Number</label>
              <input
                type="tel"
                value={numBkash}
                onChange={(e) => setNumBkash(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-orange-400 uppercase mb-1">2. Nagad Deposit Number</label>
              <input
                type="tel"
                value={numNagad}
                onChange={(e) => setNumNagad(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-purple-400 uppercase mb-1">3. Rocket Deposit Number</label>
              <input
                type="tel"
                value={numRocket}
                onChange={(e) => setNumRocket(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-3 flex items-center justify-between gap-3">
            <span className="font-mono-num text-xs text-zinc-200 truncate">
              wa.me/{normalizeWhatsappDigits(whatsapp)}
            </span>
            <a
              href={buildWhatsAppSupportUrl(whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <span>Test Help Link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save Help &amp; Deposit Numbers</span>
          </button>
        </form>
      )}

      {/* #18 MIN DEPOSIT & WITHDRAW */}
      {activeOption === 18 && (
        <form onSubmit={handleSaveLimits} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Minimum Deposit (৳)</label>
              <input
                type="number"
                value={minDep}
                onChange={(e) => setMinDep(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Set Minimum Withdraw (৳)</label>
              <input
                type="number"
                value={minWd}
                onChange={(e) => setMinWd(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Update Limits</span>
          </button>
        </form>
      )}

      {/* #19 APP VALUE */}
      {activeOption === 19 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="rounded-2xl border border-emerald-800/50 bg-[#08120c] p-5">
            <div className="text-xs text-zinc-400 uppercase">আজকে মোট সফল Deposit হয়েছে</div>
            <div className="font-mono-num text-3xl font-bold text-emerald-400 mt-1">
              ৳ {overview?.appValue?.todayDepositTotal ?? 0}
            </div>
            <div className="text-xs text-zinc-400 mt-1">
              সর্বমোট ডিপোজিট (All-Time): ৳ {overview?.appValue?.totalDepositAllTime ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-800/50 bg-[#120d06] p-5">
            <div className="text-xs text-zinc-400 uppercase">মোট Withdrawal হয়েছে</div>
            <div className="font-mono-num text-3xl font-bold text-amber-400 mt-1">
              ৳ {overview?.appValue?.totalWithdrawCompleted ?? 0}
            </div>
            <div className="text-xs text-zinc-400 mt-1">সফল পেআউট সম্পন্ন হয়েছে</div>
          </div>

          <div className="rounded-2xl border border-sky-800/50 bg-[#070d14] p-5">
            <div className="text-xs text-zinc-400 uppercase">Total কত Match খেলা হয়েছে</div>
            <div className="font-mono-num text-3xl font-bold text-sky-400 mt-1">
              {overview?.appValue?.totalMatchesPlayed ?? results.length} টি
            </div>
            <div className="text-xs text-zinc-400 mt-1">চলমান ও আসন্ন ম্যাচ: {matches.length} টি</div>
          </div>

          <div className="rounded-2xl border border-red-800/50 bg-[#12080a] p-5">
            <div className="text-xs text-zinc-400 uppercase">মোট রেজিস্টার্ড প্লেয়ার</div>
            <div className="font-mono-num text-3xl font-bold text-white mt-1">
              {overview?.appValue?.totalUsers ?? (overview?.users || []).filter((u) => !u.isAdmin).length} জন
            </div>
            <div className="text-xs text-zinc-400 mt-1">TA TOUR লাইভ কমিউনিটি</div>
          </div>
        </div>
      )}

      {/* #20 ADD NEW STORYBOARD */}
      {activeOption === 20 && (
        <div className="space-y-4">
          <form onSubmit={handleAddStoryboard} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Banner Image URL or Upload</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={sbImage}
                    onChange={(e) => setSbImage(e.target.value)}
                    placeholder="Image URL অথবা ডানপাশ থেকে Upload করুন"
                    className="flex-1 min-w-[200px] h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-white outline-none"
                  />
                  <label className="h-11 px-3.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Upload Image</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleStoryboardImagePick(e)} />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Tag Label</label>
                <input
                  type="text"
                  value={sbTag}
                  onChange={(e) => setSbTag(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Button Action</label>
                <select
                  value={sbAction}
                  onChange={(e) => setSbAction(e.target.value as StoryboardSlide['action'])}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                >
                  <option value="br">Open BR Matches</option>
                  <option value="cs">Open CS Matches</option>
                  <option value="lw">Open LW Matches</option>
                  <option value="one_hp">Open 1 HP Matches</option>
                  <option value="wallet">Open Wallet</option>
                  <option value="telegram">Telegram Notice</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Slide Headline</label>
                <input
                  type="text"
                  value={sbTitle}
                  onChange={(e) => setSbTitle(e.target.value)}
                  required
                  placeholder="নতুন ইভেন্টের শিরোনাম লিখুন"
                  className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-6 h-11 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Storyboard Slide</span>
            </button>
          </form>

          <div className="space-y-2">
            {(adminConfig.storyboardSlides || []).map((s) => (
              <div key={s.id} className="rounded-xl border border-zinc-800 bg-[#08080c] p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={s.image} alt={s.titleEn} className="w-16 h-10 rounded-lg object-cover shrink-0 bg-zinc-900" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{s.titleBn || s.titleEn}</div>
                    <div className="text-[11px] text-zinc-400">{s.tagBn}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteStoryboard(s.id)}
                  className="p-2 rounded-lg text-red-400 hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* #21 SET AUTO PAYMENT (3 OPTIONS: COPY / SMS TRX IDS / VERIFIED) */}
      {activeOption === 21 && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-zinc-800 bg-[#08080c] p-1.5">
            <button
              type="button"
              onClick={() => setAutoPayTab('copy')}
              className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                autoPayTab === 'copy' ? 'bg-[#ef1010] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              1. COPY Webhook
            </button>
            <button
              type="button"
              onClick={() => setAutoPayTab('sms')}
              className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                autoPayTab === 'sms' ? 'bg-[#ef1010] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              2. TrxIDs ({pendingSmsTxs.length})
            </button>
            <button
              type="button"
              onClick={() => setAutoPayTab('verified')}
              className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                autoPayTab === 'verified' ? 'bg-[#ef1010] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              3. Verified ({verifiedSmsTxs.length})
            </button>
          </div>

          {autoPayTab === 'copy' && (
            <div className="rounded-2xl border border-zinc-800 bg-[#08080c] p-5 space-y-4">
              <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/25 p-3 flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <p className="text-xs text-emerald-200">
                  অটো SMS রিসিভার ২৪/৭ চালু আছে — যেকোনো Android SMS Forwarder অ্যাপ থেকে bKash, Nagad বা Rocket SMS পাঠালেই সাথে সাথে অ্যাপে রিসিভ হবে (JSON, Form ও GET সব সাপোর্টেড)।
                </p>
              </div>

              <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/15 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-300 uppercase">
                    ★ 1-Tap Complete Webhook URL (Header ছাড়াই কাজ করবে)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(fullWebhookUrlWithSecret, 'wh_full')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'wh_full' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'wh_full' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="font-mono-num text-xs text-emerald-300 whitespace-pre-wrap break-all">
                  {fullWebhookUrlWithSecret}
                </pre>
              </div>

              <p className="text-xs text-zinc-400">
                অথবা আলাদা Header ব্যবহার করলে নিচের তথ্যগুলো SMS Forwarder অ্যাপে বসান:
              </p>

              {[
                { id: 'wh_url', label: '1. Webhook URL', val: webhookUrl },
                { id: 'wh_hkey', label: '2. Header Key', val: 'x-webhook-secret' },
                { id: 'wh_hval', label: '3. Header Value', val: overview?.smsWebhookSecret || 'Loading...' },
                { id: 'wh_body', label: '4. Request Body JSON (বা Form: sender={{sender}}&message={{text}})', val: webhookJsonSample },
              ].map((item) => (
                <div key={item.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-zinc-400 uppercase">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => copyText(item.val, item.id)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === item.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === item.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="font-mono-num text-xs text-emerald-300 whitespace-pre-wrap break-all">{item.val}</pre>
                </div>
              ))}

              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-white">Test / Receive Raw SMS Here</div>
                <div className="flex gap-2">
                  {(['bKash', 'Nagad', 'Rocket'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTestSmsMethod(m)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        testSmsMethod === m ? 'bg-emerald-600 text-white' : 'bg-zinc-900 text-zinc-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={testSmsMsg}
                  onChange={(e) => setTestSmsMsg(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-zinc-800 bg-black font-mono-num text-xs text-white"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSimulateSms()}
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  Receive SMS Now
                </button>
              </div>
            </div>
          )}

          {autoPayTab === 'sms' && (
            <div className="rounded-2xl border border-zinc-800 bg-[#08080c] p-5 space-y-2.5">
              {pendingSmsTxs.length === 0 ? (
                <p className="text-xs text-zinc-500">এখনো কোনো অব্যবহৃত SMS TrxID আসেনি।</p>
              ) : (
                pendingSmsTxs.map((s) => (
                  <div key={s.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono-num text-sm font-bold text-amber-300">
                        {s.trxId} · ৳{s.amount}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {s.method} ({s.source.toUpperCase()}) · {new Date(s.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-[10px] font-bold">PENDING</span>
                  </div>
                ))
              )}
            </div>
          )}

          {autoPayTab === 'verified' && (
            <div className="rounded-2xl border border-zinc-800 bg-[#08080c] p-5 space-y-2.5">
              {verifiedSmsTxs.length === 0 ? (
                <p className="text-xs text-zinc-500">এখনো কোনো ভেরিফাইড ট্রানজেকশন নেই।</p>
              ) : (
                verifiedSmsTxs.map((s) => (
                  <div key={s.id} className="rounded-xl border border-emerald-900/40 bg-emerald-950/15 p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono-num text-sm font-bold text-emerald-300">
                        {s.trxId} · ৳{s.amount}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {s.method} · Claimed by {s.claimedByZvyId || s.claimedByUserId}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">VERIFIED</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* #22 DOWNLOAD APK FILE & EXTRACT FULL APP */}
      {activeOption === 22 && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-600/20 border border-red-600/40 text-red-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">TA TOUR — APK ডাউনলোড, সেভ ও অ্যাপ এক্সট্র্যাক্ট সেন্টার</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  এখান থেকে আপনি পুরো অ্যাপটি ডাউনলোড করে সেভ/এক্সট্র্যাক্ট করতে পারবেন, মোবাইলে সরাসরি অ্যাপ হিসেবে ইনস্টল করতে পারবেন, অথবা তৈরি করা <span className="text-white font-semibold">.apk</span> ফাইল এখানে আপলোড/লিংক করে সেভ রাখতে পারবেন।
                </p>
              </div>
            </div>

            {/* Extractable ZIP Downloads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <a
                href="/api/admin/download-apk"
                download="TA-TOUR-Android-APK-Project.zip"
                className="min-h-[52px] px-4 py-3 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Android APK Project (.zip)</span>
              </a>

              <a
                href="/api/admin/download-source"
                download="TA-TOUR-Full-App-Source.zip"
                className="min-h-[52px] px-4 py-3 rounded-xl border border-red-800/70 bg-red-950/30 hover:bg-red-950/50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Full App Source Backup (.zip)</span>
              </a>
            </div>
            <p className="text-[11px] text-zinc-400">
              মোবাইলে ZArchiver / File Manager বা পিসিতে WinRAR দিয়ে ZIP ফাইল Extract করে পুরো অ্যাপ ও Android প্রজেক্ট সেভ রাখতে পারবেন।
            </p>
          </div>

          {/* Direct Saved .apk Vault */}
          <div className="rounded-2xl border border-zinc-800 bg-[#08080c] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">সরাসরি .apk ফাইল ডাউনলোড ও সেভ</h4>
              {(overview?.apkFileMeta || adminConfig.apkDownloadUrl) && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold">
                  Ready for Download
                </span>
              )}
            </div>

            {overview?.apkFileMeta ? (
              <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-white">{overview.apkFileMeta.filename}</div>
                  <div className="text-xs text-emerald-300 font-mono-num">
                    {(overview.apkFileMeta.sizeBytes / (1024 * 1024)).toFixed(2)} MB · সার্ভার ভল্টে সেভ আছে
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href="/api/apk/download"
                    download={overview.apkFileMeta.filename}
                    className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download .apk</span>
                  </a>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteUploadedApk()}
                    className="h-10 px-3 rounded-xl border border-red-800/60 bg-red-950/30 hover:bg-red-950/50 text-red-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : adminConfig.apkDownloadUrl ? (
              <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-bold text-white">TA-TOUR.apk (External Link Saved)</div>
                  <div className="text-xs text-emerald-300 truncate">{adminConfig.apkDownloadUrl}</div>
                </div>
                <a
                  href="/api/apk/download"
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download .apk</span>
                </a>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-700/40 bg-amber-950/20 px-4 py-3 text-xs text-amber-200 leading-relaxed">
                এই ক্লাউড সার্ভার থেকে সরাসরি Android APK কম্পাইল করার Android SDK না থাকায় আপনি উপরের <span className="font-bold text-white">Android APK Project (.zip)</span> অথবা নিচের <span className="font-bold text-white">PWABuilder</span> লিংক দিয়ে ১ মিনিটে রিয়েল <span className="font-mono-num">.apk</span> বানিয়ে এখানে আপলোড/সেভ করে রাখতে পারবেন।
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="min-h-[48px] px-4 py-2.5 rounded-xl border border-dashed border-zinc-700 hover:border-red-600 bg-zinc-950 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 cursor-pointer">
                {apkUploading ? <Loader2 className="w-4 h-4 animate-spin text-red-400" /> : <Upload className="w-4 h-4 text-red-400" />}
                <span>{apkUploading ? 'Uploading APK...' : 'Upload .apk File & Save Here'}</span>
                <input type="file" accept=".apk,application/vnd.android.package-archive" onChange={handleUploadApkFile} className="hidden" />
              </label>

              <form onSubmit={handleSaveApkUrl} className="flex gap-2">
                <input
                  type="url"
                  value={apkUrlInput}
                  onChange={(e) => setApkUrlInput(e.target.value)}
                  placeholder="অথবা .apk ডাউনলোড লিংক দিন (https://...)"
                  className="flex-1 h-12 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-12 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </form>
            </div>
          </div>

          {/* 1-Minute APK Generator URL + Direct Mobile PWA Install */}
          <div className="rounded-2xl border border-zinc-800 bg-[#08080c] p-5 space-y-3">
            <h4 className="text-sm font-bold text-white">মোবাইলে সরাসরি অ্যাপ ইনস্টল ও ১-মিনিট APK তৈরি</h4>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 h-11 px-3.5 rounded-xl border border-zinc-800 bg-black flex items-center justify-between gap-2 min-w-0">
                <span className="font-mono-num text-xs text-zinc-300 truncate">{baseOrigin}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(baseOrigin);
                    setApkCopied(true);
                    setTimeout(() => setApkCopied(false), 1800);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {apkCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{apkCopied ? 'Copied' : 'Copy App URL'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isInstallable && !isInstalled) {
                    void promptInstall();
                  } else {
                    setShowPwaGuide((v) => !v);
                  }
                }}
                className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>{isInstalled ? 'App Installed' : 'Install Mobile App (PWA)'}</span>
              </button>
            </div>

            {showPwaGuide && (
              <div className="rounded-xl border border-emerald-800/50 bg-emerald-950/20 p-3.5 text-xs text-emerald-200 space-y-1">
                <div>১. Chrome ব্রাউজারে আপনার Live App URL খুলুন।</div>
                <div>২. ডানদিকে উপরে <span className="font-bold text-white">⋮ মেনু → Add to Home screen / Install App</span> এ চাপুন — মোবাইলে সম্পূর্ণ অ্যাপ হিসেবে ইনস্টল হয়ে যাবে।</div>
              </div>
            )}

            <div className="text-xs text-zinc-400 leading-relaxed flex flex-wrap items-center gap-1.5">
              <span>ফ্রি অনলাইনে .apk বানাতে উপরের Live App URL কপি করে</span>
              <a
                href="https://www.pwabuilder.com/"
                target="_blank"
                rel="noreferrer"
                className="text-sky-400 hover:text-sky-300 font-semibold inline-flex items-center gap-1 underline"
              >
                <span>PWABuilder.com</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span>এ পেস্ট করে Android → Generate Package চাপলেই Signed .apk ডাউনলোড হবে।</span>
            </div>
          </div>
        </div>
      )}

      {/* #23 CREATE TRANSACTION ID */}
      {activeOption === 23 && (
        <form onSubmit={handleCreateTrxId} className="rounded-2xl border border-red-900/50 bg-[#08080c] p-5 space-y-4">
          <p className="text-xs text-zinc-400">
            এখানে তৈরি করা Transaction ID এবং Amount প্লেয়াররা Add Money তে দিলে সাথে সাথে টাকা যোগ হয়ে যাবে। ভুল ID বা পরিমাণ দিলে প্লেয়ারের সামনে <span className="text-red-400 font-bold">Id error Retry!</span> দেখাবে।
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Transaction ID</label>
              <input
                type="text"
                value={newTrxId}
                onChange={(e) => setNewTrxId(e.target.value)}
                required
                placeholder="e.g. TA9090XX"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num uppercase text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Amount (৳)</label>
              <input
                type="number"
                value={newTrxAmount}
                onChange={(e) => setNewTrxAmount(e.target.value)}
                required
                placeholder="100"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-sm text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 uppercase mb-1">Method</label>
              <select
                value={newTrxMethod}
                onChange={(e) => setNewTrxMethod(e.target.value as 'bKash' | 'Nagad' | 'Rocket')}
                className="w-full h-11 px-3 rounded-xl border border-zinc-800 bg-zinc-950 text-sm text-white outline-none"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>Push Transaction ID</span>
          </button>
        </form>
      )}
    </div>
  );
};
