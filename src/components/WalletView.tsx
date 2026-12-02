import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  HelpCircle,
  Info,
  Languages,
  ListOrdered,
  Plus,
  Smartphone,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { t } from '../i18n';
import type { AdminConfig, Language, Transaction, User } from '../types';
import { VideoTutorialEmbed } from './VideoTutorialEmbed';

export type WalletSubView = 'main' | 'add-money' | 'withdraw';

interface WalletViewProps {
  user: User;
  lang: Language;
  transactions: Transaction[];
  adminConfig?: AdminConfig;
  initialSubView?: WalletSubView;
  onBack: () => void;
  onToggleLang: () => void;
  onDeposit: (amount: number, method: string, accountNumber: string, trxId: string) => Promise<void>;
  onWithdraw: (amount: number, method: string, accountNumber: string) => Promise<void>;
  onTransfer: (amount: number) => Promise<void>;
}

const GUIDE_ITEMS = [
  {
    id: 'add',
    titleKey: 'howToAddMoney' as const,
    subEn: 'Learn how to deposit money to your wallet',
    subBn: 'ওয়ালেটে টাকা যোগ করার নিয়ম দেখুন',
    stepsEn: [
      '1. Tap "Add Money" and choose BKASH & NAGAD or Rocket.',
      '2. Enter an amount between ৳10 and ৳1000 and tap Proceed to Payment.',
      '3. Send Money the exact amount to our official Personal number, then submit your TrxID.',
    ],
    stepsBn: [
      '১. "টাকা যোগ করুন" বাটনে ক্লিক করে BKASH & NAGAD বা Rocket বেছে নিন।',
      '২. ১০ থেকে ১০০০ টাকার মধ্যে পরিমাণ লিখে Proceed to Payment এ যান।',
      '৩. প্রদত্ত নম্বরে সঠিক পরিমাণ Send Money করে TrxID সাবমিট করুন।',
    ],
  },
  {
    id: 'join',
    titleKey: 'howToJoinMatch' as const,
    subEn: 'Step-by-step guide to join tournaments',
    subBn: 'টুর্নামেন্টে জয়েন করার ধাপসমূহ দেখুন',
    stepsEn: [
      '1. Go to Play tab and pick BR, CS, or LW mode.',
      '2. Select an upcoming match, pick an open Slot number, and enter your exact Free Fire IGN.',
      '3. Entry fee is deducted from Deposited balance. Check Room ID & Password 2–4 mins before start.',
    ],
    stepsBn: [
      '১. Play ট্যাবে গিয়ে BR, CS অথবা LW ম্যাচ ক্যাটাগরি নির্বাচন করুন।',
      '২. খালি স্লট বাছাই করে আপনার সঠিক Free Fire গেম নেম দিন।',
      '৩. এন্ট্রি ফি পেমেন্ট সম্পন্ন হলে ম্যাচ শুরুর ২–৪ মিনিট আগে Room ID ও Password পাবেন।',
    ],
  },
  {
    id: 'withdraw',
    titleKey: 'howToWithdraw' as const,
    subEn: 'Everything about withdrawing winnings',
    subBn: 'উইনিং ব্যালেন্স উত্তোলনের নিয়ম জানুন',
    stepsEn: [
      '1. Only Winning Balance can be withdrawn (Minimum ৳100).',
      '2. Up to 2 withdrawals are allowed every 24 hours via bKash, Nagad, or Rocket.',
      '3. Admin reviews and sends payouts within 15–30 minutes.',
    ],
    stepsBn: [
      '১. শুধুমাত্র Winning ব্যালেন্স থেকে সর্বনিম্ন ১০০ টাকা তোলা যাবে।',
      '২. প্রতি ২৪ ঘণ্টায় সর্বোচ্চ ২ বার bKash, Nagad বা Rocket এ উইথড্র করা যায়।',
      '৩. অ্যাডমিন যাচাইয়ের পর ১৫–৩০ মিনিটের মধ্যে পেমেন্ট পাঠানো হয়।',
    ],
  },
];

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  lang,
  transactions,
  adminConfig,
  initialSubView = 'main',
  onBack,
  onToggleLang,
  onDeposit,
  onWithdraw,
  onTransfer,
}) => {
  const [subView, setSubView] = useState<WalletSubView>(initialSubView);
  const [expandedGuide, setExpandedGuide] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Add Money state
  const [gateway, setGateway] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositStep, setDepositStep] = useState<1 | 2>(1);
  const [senderNumber, setSenderNumber] = useState(user.phone || '');
  const [trxId, setTrxId] = useState('');
  const [copiedMerchant, setCopiedMerchant] = useState(false);

  // Withdraw state
  const [withdrawMethod, setWithdrawMethod] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [withdrawPhone, setWithdrawPhone] = useState(user.phone || '');
  const [withdrawAmount, setWithdrawAmount] = useState('');

  // Transfer Balance modal state
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const minDeposit = Math.max(1, adminConfig?.minDeposit ?? 10);
  const minWithdraw = Math.max(1, adminConfig?.minWithdraw ?? 100);
  const remainingWithdraws = Math.max(0, 2 - (user.dailyWithdrawsUsed ?? 0));

  const merchantNumbers = {
    bKash: adminConfig?.depositNumbers?.bkash || '01700924810',
    Nagad: adminConfig?.depositNumbers?.nagad || '01700924810',
    Rocket: adminConfig?.depositNumbers?.rocket || '017009248105',
  };
  const merchantNumber = merchantNumbers[gateway];

  const resetFeedback = () => {
    setError(null);
    setSuccessMsg(null);
  };

  const handleProceedDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    const num = Number(depositAmount);
    if (!Number.isFinite(num) || num < minDeposit || num > 100000) {
      setError(
        lang === 'bn'
          ? `সর্বনিম্ন ৳${minDeposit} এবং সর্বোচ্চ ৳১,০০,০০০ ডিপোজিট করা যাবে।`
          : `You must enter an amount between ${minDeposit} and 100000 Taka.`,
      );
      return;
    }
    setDepositStep(2);
  };

  const handleConfirmDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    const num = Number(depositAmount);
    if (!trxId.trim() || trxId.trim().length < 4) {
      setError('Id error Retry!');
      return;
    }
    setLoading(true);
    try {
      await onDeposit(num, gateway, senderNumber, trxId.trim().toUpperCase());
      setSuccessMsg(`৳${num} ${lang === 'bn' ? 'সফলভাবে ওয়ালেটে যোগ হয়েছে!' : 'added to your Deposited balance!'}`);
      setDepositAmount('');
      setTrxId('');
      setDepositStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Id error Retry!');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    const num = Number(withdrawAmount);
    const digits = withdrawPhone.replace(/\D/g, '');
    if (digits.length !== 11 || !digits.startsWith('01')) {
      setError(lang === 'bn' ? 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।' : 'Enter a valid 11-digit BD mobile number (01XXXXXXXXX).');
      return;
    }
    if (!Number.isFinite(num) || num < minWithdraw) {
      setError(
        lang === 'bn'
          ? `সর্বনিম্ন উত্তোলন ${minWithdraw} টাকা।`
          : `Minimum withdraw amount is ${minWithdraw} Taka.`,
      );
      return;
    }
    if (num > user.winningBalance) {
      setError(
        lang === 'bn'
          ? `আপনার উইনিং ব্যালেন্স মাত্র ৳${user.winningBalance}।`
          : `Insufficient Winning Balance (Max: ৳${user.winningBalance}).`,
      );
      return;
    }

    setLoading(true);
    try {
      await onWithdraw(num, withdrawMethod, digits);
      setSuccessMsg(
        lang === 'bn'
          ? `৳${num} উত্তোলনের অনুরোধ (${withdrawMethod}) সফলভাবে জমা হয়েছে।`
          : `Withdraw request for ৳${num} via ${withdrawMethod} submitted for review!`,
      );
      setWithdrawAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Withdrawal failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    const num = Number(transferAmount);
    if (!Number.isFinite(num) || num < 100) {
      setError(lang === 'bn' ? 'সর্বনিম্ন ট্রান্সফার ১০০ টাকা।' : 'Minimum transfer amount is 100 Taka.');
      return;
    }
    setLoading(true);
    try {
      await onTransfer(num);
      setSuccessMsg(`৳${num} transferred from Winning to Deposited Balance.`);
      setTransferAmount('');
      setShowTransferModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- ADD MONEY SUB-VIEW ---------------- */
  if (subView === 'add-money') {
    const numPreview = Number(depositAmount);
    const validAmount = Number.isFinite(numPreview) && numPreview >= minDeposit && numPreview <= 100000;

    return (
      <div className="max-w-xl mx-auto space-y-6 pb-12">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              resetFeedback();
              if (depositStep === 2) setDepositStep(1);
              else setSubView('main');
            }}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-red-800/60 bg-red-950/20 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Languages className="w-4 h-4 text-red-500" />
            <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>
        </div>

        {/* Red Wallet Glow Icon + Title */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="relative">
            <div className="absolute -inset-4 rounded-full bg-red-600/30 blur-2xl pointer-events-none" />
            <div className="relative w-16 h-16 rounded-2xl bg-red-600/15 border border-red-600/40 flex items-center justify-center text-[#ef1010]">
              <Wallet className="w-9 h-9 fill-[#ef1010]/20" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight pt-2">{t(lang, 'addMoney')}</h1>
          <p className="text-sm text-zinc-400">
            {lang === 'bn' ? 'আপনার ওয়ালেটে টাকা যোগ করতে পরিমাণ লিখুন' : 'Enter amount to add to your wallet'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-700/60 bg-red-950/40 px-4 py-3 text-sm font-bold text-red-200">{error}</div>
        )}
        {successMsg && (
          <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {depositStep === 1 ? (
          <form onSubmit={handleProceedDeposit} className="space-y-6">
            <div className="rounded-2xl border border-red-900/50 bg-[#0b0708] p-4 flex items-start gap-3">
              <div className="w-6 h-6 rounded-full border border-amber-400 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <Info className="w-3.5 h-3.5" />
              </div>
              <p className="text-sm text-zinc-200 leading-relaxed">
                {lang === 'bn'
                  ? `আপনি সর্বনিম্ন ${minDeposit} টাকা ডিপোজিট করতে পারবেন। যে পরিমাণ লিখবেন ঠিক সেই পরিমাণই সেন্ড মানি করে সঠিক TrxID দিন। ভুল দিলে ব্যালেন্স অ্যাড হবে না।`
                  : `Minimum deposit is ${minDeposit} Taka. Send Money the exact amount you enter, then submit your verified TrxID.`}
              </p>
            </div>

            {/* Payment Gateway Radio Cards (bKash / Nagad / Rocket) */}
            <div className="space-y-3">
              <div className="text-sm font-bold text-white">
                {lang === 'bn' ? 'পেমেন্ট গেটওয়ে' : 'Payment Gateway'}
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(['bKash', 'Nagad', 'Rocket'] as const).map((gw) => {
                  const active = gateway === gw;
                  return (
                    <button
                      key={gw}
                      type="button"
                      onClick={() => setGateway(gw)}
                      className={`min-h-[54px] px-3 rounded-xl border flex items-center gap-2 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[#ef1010] bg-red-950/20 text-white'
                          : 'border-zinc-800 bg-[#09090d] text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                          active ? 'bg-[#ef1010] border-[#ef1010] text-white' : 'border-zinc-600'
                        }`}
                      >
                        {active && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className="text-xs sm:text-sm font-bold tracking-wide truncate">{gw}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Enter Amount */}
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-white">
                {lang === 'bn' ? 'পরিমাণ লিখুন' : 'Enter Amount'}
              </label>
              <input
                type="number"
                min={minDeposit}
                max={100000}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder={`Min ${minDeposit} Taka`}
                className="w-full h-16 rounded-2xl border border-zinc-800 bg-[#08080c] px-4 text-center font-mono-num text-xl font-bold text-white placeholder:text-zinc-500 focus:border-[#ef1010] focus:outline-none"
              />
              <div className="flex flex-wrap gap-2 justify-center pt-1">
                {[50, 100, 200, 500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDepositAmount(String(amt))}
                    className="px-3.5 py-1.5 rounded-full border border-zinc-800 bg-[#0b0b10] hover:border-red-700 font-mono-num text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    ৳{amt}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!validAmount}
              className="w-full h-13 rounded-2xl bg-[#ef1010] hover:bg-red-600 disabled:bg-zinc-800 disabled:text-zinc-400 text-white font-bold text-base transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'পেমেন্টে এগিয়ে যান' : 'Proceed to Payment'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirmDeposit} className="space-y-5">
            <div className="rounded-2xl border border-red-900/60 bg-[#0b0a0e] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Selected Gateway</span>
                <span className="text-xs font-bold text-red-400">{gateway}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Amount to Send</span>
                <span className="font-mono-num text-xl font-bold text-white">৳{depositAmount}</span>
              </div>
              <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-zinc-400">Send Money (Personal)</div>
                  <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">{merchantNumber}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(merchantNumber.replace(/-/g, ''));
                    setCopiedMerchant(true);
                    setTimeout(() => setCopiedMerchant(false), 1600);
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedMerchant ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMerchant ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Your Sender Mobile Number</label>
                <input
                  type="tel"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-zinc-800 bg-[#08080c] px-4 py-3 text-sm font-mono-num text-white focus:border-[#ef1010] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Transaction ID (TrxID)</label>
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="e.g. BL9K48MX21"
                  className="w-full rounded-xl border border-zinc-800 bg-[#08080c] px-4 py-3 text-sm font-mono-num uppercase text-white focus:border-[#ef1010] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-13 rounded-2xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-base cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Verifying Payment...' : 'Verify & Add Money'}
            </button>
          </form>
        )}
      </div>
    );
  }

  /* ---------------- WITHDRAW SUB-VIEW ---------------- */
  if (subView === 'withdraw') {
    const progressPct = (remainingWithdraws / 2) * 100;

    return (
      <div className="max-w-xl mx-auto space-y-5 pb-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetFeedback();
                setSubView('main');
              }}
              className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-xl font-bold text-white">{t(lang, 'withdraw')}</h1>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-red-800/60 bg-red-950/20 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Languages className="w-4 h-4 text-red-500" />
            <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>
        </div>

        {/* Available Winning Balance Card */}
        <div className="rounded-3xl border border-[#f4135a]/40 bg-gradient-to-b from-[#13060c] to-[#08080c] p-6 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-full bg-[#f4135a]/15 border border-[#f4135a]/30 text-[#f4135a] flex items-center justify-center mx-auto">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="text-sm text-zinc-300">
            {lang === 'bn' ? 'উত্তোলনযোগ্য উইনিং ব্যালেন্স' : 'Available Winning Balance'}
          </div>
          <div className="font-mono-num text-4xl font-bold text-white">
            <span className="text-[#f4135a] mr-1">৳</span>
            {user.winningBalance}
          </div>
        </div>

        {/* Daily Withdrawal Limit Card */}
        <div className="rounded-2xl border border-emerald-500/40 bg-[#06120c] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {lang === 'bn' ? 'দৈনিক উত্তোলন সীমা' : 'Daily Withdrawal Limit'}
                </div>
                <div className="text-xs text-zinc-400">{lang === 'bn' ? 'প্রতি ২৪ ঘণ্টায়' : 'Per 24 hours'}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-xl font-bold text-emerald-400">{remainingWithdraws}/2</div>
              <div className="text-[11px] text-zinc-400">{lang === 'bn' ? 'বাকি আছে' : 'Remaining'}</div>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-700/60 bg-red-950/40 px-4 py-3 text-sm text-red-200">{error}</div>
        )}
        {successMsg && (
          <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmitWithdraw} className="space-y-5">
          {/* Select Payment Method */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Wallet className="w-4 h-4 text-zinc-400" />
              <span>{lang === 'bn' ? 'পেমেন্ট মেথড নির্বাচন করুন' : 'Select Payment Method'}</span>
            </div>
            <div className="grid grid-cols-3 p-1 rounded-2xl border border-zinc-800 bg-[#09090d]">
              {(['bKash', 'Nagad', 'Rocket'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setWithdrawMethod(m)}
                  className={`min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    withdrawMethod === m ? 'bg-[#f4135a] text-white shadow-md' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Withdrawal Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ListOrdered className="w-4 h-4 text-zinc-400" />
              <span>{lang === 'bn' ? 'উত্তোলনের তথ্য' : 'Withdrawal Details'}</span>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Smartphone className="w-3.5 h-3.5 text-zinc-400" />
                <span>{lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="h-12 px-4 rounded-xl border border-zinc-800 bg-[#0b0b10] font-mono-num text-sm font-bold text-white flex items-center justify-center shrink-0">
                  +88
                </span>
                <input
                  type="tel"
                  maxLength={11}
                  value={withdrawPhone}
                  onChange={(e) => setWithdrawPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-12 rounded-xl border border-zinc-800 bg-[#09090d] px-4 text-sm font-mono-num text-white placeholder:text-zinc-500 focus:border-[#f4135a] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                ৳ {lang === 'bn' ? 'উত্তোলনের পরিমাণ' : 'Amount to Withdraw'}
              </label>
              <input
                type="number"
                min={minWithdraw}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder={`Enter amount (Min: ${minWithdraw}, Max: ${user.winningBalance})`}
                className="w-full h-12 rounded-xl border border-zinc-800 bg-[#09090d] px-4 text-sm font-mono-num text-white placeholder:font-sans placeholder:text-zinc-500 focus:border-[#f4135a] focus:outline-none"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {[100, 200, 500, 1000, 2000].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setWithdrawAmount(String(chip))}
                    className={`px-4 py-2 rounded-full border font-mono-num text-xs font-semibold transition-colors cursor-pointer ${
                      withdrawAmount === String(chip)
                        ? 'border-[#f4135a] bg-[#f4135a]/20 text-white'
                        : 'border-zinc-800 bg-[#09090d] text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    ৳{chip}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Minimum Withdraw Warning */}
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-200 leading-relaxed space-y-0.5">
              <div className="font-bold uppercase tracking-wide">MINIMUM WITHDRAW AMOUNT {minWithdraw}.</div>
              <div className="text-zinc-300">
                {lang === 'bn' ? 'আপনার অনুরোধ অ্যাডমিন দ্বারা যাচাই করা হবে।' : 'Your request will be reviewed by admin.'}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || remainingWithdraws <= 0}
            className="w-full h-13 rounded-2xl bg-[#f4135a] hover:bg-rose-600 disabled:bg-zinc-800 disabled:text-zinc-400 text-white font-bold text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(244,19,90,0.3)] cursor-pointer transition-colors"
          >
            <Wallet className="w-5 h-5" />
            <span>{loading ? 'Submitting...' : 'Submit Withdraw Request'}</span>
          </button>
        </form>
      </div>
    );
  }

  /* ---------------- MAIN WALLET VIEW ---------------- */
  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-12">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-red-800/60 bg-red-950/20 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Languages className="w-4 h-4 text-red-500" />
          <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>

      {/* TA TOUR WALLET Red Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#ef1010] via-[#d70000] to-[#9b0000] p-6 shadow-[0_14px_36px_rgba(239,16,16,0.3)] space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-amber-300" />
            <span className="font-display text-lg font-bold tracking-wider text-white">TA TOUR</span>
          </div>
          <span className="text-xs font-extrabold tracking-widest text-amber-300 uppercase">WALLET</span>
        </div>

        <div>
          <div className="text-xs text-red-100/90 font-medium">{t(lang, 'availableBalance')}</div>
          <div className="font-mono-num text-4xl font-bold text-white mt-1">৳ {user.balance}</div>
        </div>
      </div>

      {/* DEPOSITED & WINNING 2-Card Row */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-5 text-center space-y-2">
          <Wallet className="w-5 h-5 text-amber-300 mx-auto" />
          <div className="text-[11px] tracking-widest font-semibold text-zinc-400 uppercase">{t(lang, 'deposited')}</div>
          <div className="font-mono-num text-2xl font-bold text-white">৳ {user.depositedBalance}</div>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-5 text-center space-y-2">
          <Trophy className="w-5 h-5 text-amber-400 mx-auto" />
          <div className="text-[11px] tracking-widest font-semibold text-zinc-400 uppercase">{t(lang, 'winning')}</div>
          <div className="font-mono-num text-2xl font-bold text-white">৳ {user.winningBalance}</div>
        </div>
      </div>

      {/* Add Money (Blue) & Withdraw (Green) */}
      <div className="grid grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() => {
            resetFeedback();
            setSubView('add-money');
          }}
          className="h-24 rounded-2xl bg-[#1049ff] hover:bg-blue-600 active:scale-[0.98] text-white flex flex-col items-center justify-center gap-2 shadow-[0_10px_28px_rgba(16,73,255,0.28)] transition-all cursor-pointer"
        >
          <Plus className="w-6 h-6" />
          <span className="text-sm font-bold">{t(lang, 'addMoney')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            resetFeedback();
            setSubView('withdraw');
          }}
          className="h-24 rounded-2xl bg-[#18a800] hover:bg-emerald-600 active:scale-[0.98] text-white flex flex-col items-center justify-center gap-2 shadow-[0_10px_28px_rgba(24,168,0,0.25)] transition-all cursor-pointer"
        >
          <ArrowUp className="w-6 h-6" />
          <span className="text-sm font-bold">{t(lang, 'withdraw')}</span>
        </button>
      </div>

      {/* Transfer Balance (Purple) */}
      <button
        type="button"
        onClick={() => {
          resetFeedback();
          setShowTransferModal(true);
        }}
        className="w-full h-22 rounded-2xl bg-[#5c0be8] hover:bg-violet-700 active:scale-[0.99] text-white flex flex-col items-center justify-center gap-1.5 shadow-[0_10px_28px_rgba(92,11,232,0.28)] transition-all cursor-pointer"
      >
        <ArrowLeftRight className="w-5 h-5" />
        <span className="text-sm font-bold">{t(lang, 'transferBalance')}</span>
      </button>

      {successMsg && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Transaction History Row */}
      <button
        type="button"
        onClick={() => setShowHistoryModal(true)}
        className="w-full rounded-2xl border border-zinc-800/80 bg-[#08080c] hover:border-zinc-700 p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-red-950/40 border border-red-900/40 text-red-500 flex items-center justify-center shrink-0">
            <ListOrdered className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white">{t(lang, 'transactionHistory')}</div>
            <div className="text-xs text-zinc-400 truncate">{t(lang, 'viewAllTransactions')}</div>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
      </button>

      {/* Expandable How-to Guide Rows */}
      <div className="space-y-3">
        {GUIDE_ITEMS.map((guide) => {
          const isOpen = expandedGuide === guide.id;
          const steps = lang === 'bn' ? guide.stepsBn : guide.stepsEn;
          return (
            <div key={guide.id} className="rounded-2xl border border-zinc-800/80 bg-[#08080c] overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandedGuide(isOpen ? null : guide.id)}
                className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-sky-950/40 border border-sky-900/40 text-sky-400 flex items-center justify-center shrink-0">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">{t(lang, guide.titleKey)}</div>
                    <div className="text-xs text-zinc-400 truncate">{lang === 'bn' ? guide.subBn : guide.subEn}</div>
                  </div>
                </div>
                {isOpen ? (
                  <ChevronDown className="w-5 h-5 text-zinc-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-zinc-900 space-y-3 text-xs text-zinc-300 leading-relaxed">
                  <VideoTutorialEmbed
                    url={
                      guide.id === 'add'
                        ? adminConfig?.tutorialVideos?.addMoney
                        : guide.id === 'join'
                          ? adminConfig?.tutorialVideos?.joinMatch
                          : adminConfig?.tutorialVideos?.withdraw
                    }
                    title={t(lang, guide.titleKey)}
                  />
                  {steps.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Transfer Balance Bottom Sheet Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-zinc-800 bg-[#0b0b0f] p-6 space-y-5 animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">{t(lang, 'transferBalance')}</h3>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-red-900/50 bg-red-950/20 px-4 py-3 text-xs font-semibold text-red-200 flex items-center justify-between">
              <span>Winning Balance → Deposited Balance</span>
              <span className="font-mono-num">Min ৳100</span>
            </div>

            <form onSubmit={handleConfirmTransfer} className="space-y-4">
              <div className="text-sm text-zinc-300">
                Available Winning Balance:{' '}
                <span className="font-mono-num font-bold text-white">৳ {user.winningBalance}</span>
              </div>

              <input
                type="number"
                min={100}
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="Enter amount (Min 100)"
                className="w-full h-13 rounded-xl border border-zinc-800 bg-[#070709] px-4 text-sm font-mono-num text-white placeholder:font-sans placeholder:text-zinc-500 focus:border-[#ef1010] focus:outline-none"
              />

              {error && (
                <div className="rounded-xl border border-red-700/60 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-13 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Transferring...' : 'Confirm Transfer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Transaction History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-zinc-800 bg-[#0b0b0f] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">{t(lang, 'transactionHistory')}</h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-zinc-900 pr-1">
              {transactions.length === 0 ? (
                <p className="text-sm text-zinc-400 py-10 text-center">No wallet transactions yet.</p>
              ) : (
                transactions.map((tx) => {
                  const isCredit = tx.amount > 0;
                  return (
                    <div key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            isCredit ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                          }`}
                        >
                          {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{tx.title}</div>
                          <div className="text-xs text-zinc-500">
                            {new Date(tx.createdAt).toLocaleString()} · {tx.status}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`font-mono-num text-sm font-bold shrink-0 ${
                          isCredit ? 'text-emerald-400' : 'text-zinc-200'
                        }`}
                      >
                        {isCredit ? `+৳${tx.amount}` : `-৳${Math.abs(tx.amount)}`}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
