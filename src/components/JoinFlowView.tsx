import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ExternalLink,
  Gamepad2,
  History,
  Link2,
  PlusCircle,
  Trophy,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { t } from '../i18n';
import type { Language, MatchItem, User } from '../types';

interface JoinFlowViewProps {
  lang: Language;
  match: MatchItem;
  user: User;
  onBack: () => void;
  onOpenWallet: () => void;
  onConfirmJoin: (matchId: string, slots: number[], players: string[]) => Promise<void>;
  onDoneGoToMyMatches: () => void;
}

const RECENT_IGNS_KEY = 'zvy_tour_recent_igns';

function loadRecentIgns(fallbackUsername: string): string[] {
  try {
    const raw = localStorage.getItem(RECENT_IGNS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length > 0) {
        return arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 4);
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return [fallbackUsername];
}

function saveRecentIgns(names: string[], existing: string[]) {
  try {
    const merged = Array.from(new Set([...names.map((n) => n.trim()).filter(Boolean), ...existing])).slice(0, 4);
    localStorage.setItem(RECENT_IGNS_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage failure
  }
}

export const JoinFlowView: React.FC<JoinFlowViewProps> = ({
  lang,
  match,
  user,
  onBack,
  onOpenWallet,
  onConfirmJoin,
  onDoneGoToMyMatches,
}) => {
  // Steps: 1 = Select Slot(s), 2 = Player Name(s), 3 = Review & Confirm, 4 = Match Rules Consent, 5 = Reservation Receipt
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedSlots, setSelectedSlots] = useState<number[]>([]);
  const isBrDuo = match.subCategory === 'br_duo' || (match.category === 'BR' && match.entryType === 'Duo');
  const [playerName, setPlayerName] = useState('');
  const [player2Name, setPlayer2Name] = useState('');
  const [focusedField, setFocusedField] = useState<1 | 2>(1);
  const [rulesChecked, setRulesChecked] = useState(true);
  const [showSpecialNoticeModal, setShowSpecialNoticeModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groupNotice, setGroupNotice] = useState(false);

  const recentNames = useMemo(() => loadRecentIgns(user.username), [user.username]);

  const effectiveCount = isBrDuo ? Math.max(1, selectedSlots.length) : 1;
  const totalPayable = match.entryFee * effectiveCount;
  const takenSet = new Set(match.participants.map((p) => p.slot));
  const openSlotsCount = match.totalSlots - takenSet.size;
  const slots = Array.from({ length: match.totalSlots }, (_, i) => i + 1);
  const hasEnoughBalance = user.balance >= totalPayable;

  const formatSlotsLabel = (slotList: number[]) => {
    if (slotList.length === 0) return '';
    return slotList.map((s) => `Slot #${s}`).join(', ');
  };

  const handleToggleSlot = (slotNum: number) => {
    setError(null);
    if (!isBrDuo) {
      setSelectedSlots([slotNum]);
      return;
    }
    setSelectedSlots((prev) => {
      if (prev.includes(slotNum)) {
        return prev.filter((s) => s !== slotNum);
      }
      if (prev.length < 2) {
        return [...prev, slotNum];
      }
      return [prev[1], slotNum];
    });
  };

  const stepTitles: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: t(lang, 'selectSlot'),
    2: t(lang, 'enterPlayerName'),
    3: t(lang, 'confirmEntry'),
    4: 'Match Rules',
    5: '',
  };

  const cleanPlayerName = playerName.trim();
  const cleanPlayer2Name = player2Name.trim();
  const submitPlayers =
    effectiveCount === 2 ? [cleanPlayerName, cleanPlayer2Name].filter(Boolean) : [cleanPlayerName].filter(Boolean);

  const handleStep2Next = () => {
    setError(null);
    if (!cleanPlayerName) {
      setError(
        lang === 'bn'
          ? `অনুগ্রহ করে ১ম প্লেয়ারের (Slot #${selectedSlots[0]}) ইন-গেম নাম লিখুন।`
          : `Please enter Player 1 in-game name (Slot #${selectedSlots[0]}).`,
      );
      return;
    }
    if (effectiveCount === 2 && !cleanPlayer2Name) {
      setError(
        lang === 'bn'
          ? `২টি স্লট নেওয়ায় ২য় প্লেয়ারের (Slot #${selectedSlots[1]}) ইন-গেম নাম লিখুন।`
          : `Please enter Player 2 in-game name for Slot #${selectedSlots[1]}.`,
      );
      return;
    }
    setStep(3);
  };

  const handleFinalSubmit = async () => {
    if (selectedSlots.length === 0 || submitPlayers.length !== selectedSlots.length) return;
    setError(null);
    setSubmitting(true);
    try {
      await onConfirmJoin(match.id, selectedSlots, submitPlayers);
      saveRecentIgns(submitPlayers, recentNames);
      setShowSpecialNoticeModal(false);
      setStep(5);
    } catch (err) {
      setShowSpecialNoticeModal(false);
      setError(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 max-w-2xl mx-auto">
      {/* Top Bar */}
      {step < 5 && (
        <div className="flex items-center gap-3 pb-2 border-b border-zinc-900">
          <button
            type="button"
            onClick={() => {
              if (step === 2) setStep(1);
              else if (step === 3) setStep(2);
              else if (step === 4) setStep(3);
              else onBack();
            }}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-zinc-200 hover:bg-zinc-900 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg sm:text-xl font-bold text-white flex-1 text-center pr-8">{stepTitles[step]}</h1>
        </div>
      )}

      {/* 4-Step Progress Stepper */}
      {step <= 3 && (
        <div className="flex items-center justify-between px-4">
          {[1, 2, 3, 4].map((num, idx) => {
            const isCompleted = step > num;
            const isCurrent = step === num;
            return (
              <React.Fragment key={num}>
                <div
                  className={`w-10 h-10 rounded-full font-mono-num text-sm font-bold flex items-center justify-center border-2 transition-all shrink-0 ${
                    isCompleted
                      ? 'bg-[#ef1010] border-[#ef1010] text-white'
                      : isCurrent
                        ? 'bg-[#ef1010] border-white text-white shadow-[0_0_16px_rgba(239,16,16,0.6)]'
                        : 'bg-[#121217] border-zinc-800 text-zinc-400'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" /> : num}
                </div>
                {idx < 3 && (
                  <div className={`flex-1 h-0.5 mx-2 ${step > num ? 'bg-[#ef1010]' : 'bg-zinc-800'}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-700/60 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* STEP 1: SELECT SLOT(S) (1 or 2 red slots in BR Duo; 1 slot elsewhere) */}
      {step === 1 && (
        <div className="space-y-4">
          {isBrDuo && (
            <div className="rounded-xl border border-red-800/50 bg-red-950/25 px-3.5 py-2.5 text-xs text-red-100 leading-relaxed">
              {lang === 'bn'
                ? 'ডুও ম্যাচ: ১টি স্লট (সিঙ্গেল) অথবা ২টি স্লট (ডুও) নিতে পারবেন। ২টি স্লটের উপর ক্লিক করলে দুটো স্লটই লাল হবে এবং পরবর্তী ধাপে ২ জনের নাম ও ২ জনের এন্ট্রি ফি দিতে হবে।'
                : 'BR Duo: Select 1 slot (Solo) or 2 slots (Duo). Clicking 2 slots marks both red and prompts for 2 player names & 2× entry fee.'}
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-sm text-zinc-400">{t(lang, 'availableSlots')}</span>
            <span className="font-mono-num text-xs text-zinc-400">
              {openSlotsCount} Open · {match.matchNumber}
            </span>
          </div>

          <div className={match.totalSlots <= 4 ? 'grid grid-cols-2 gap-3.5' : 'grid grid-cols-5 sm:grid-cols-6 gap-2.5'}>
            {slots.map((slotNum) => {
              const isTaken = takenSet.has(slotNum);
              const isSelected = selectedSlots.includes(slotNum);
              return (
                <button
                  key={slotNum}
                  type="button"
                  disabled={isTaken}
                  onClick={() => handleToggleSlot(slotNum)}
                  className={`h-14 rounded-xl font-mono-num text-sm font-semibold border transition-all flex items-center justify-center ${
                    isTaken
                      ? 'bg-[#2a0c0c]/70 border-red-950/50 text-zinc-500 line-through cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#ef1010] border-white text-white shadow-[0_0_18px_rgba(239,16,16,0.55)] cursor-pointer'
                        : 'bg-[#08080b] border-zinc-800 text-white hover:border-red-600 cursor-pointer'
                  }`}
                >
                  {match.totalSlots <= 4 ? `Slot #${slotNum}` : slotNum}
                </button>
              );
            })}
          </div>

          {selectedSlots.length > 0 && (
            <div className="rounded-xl border border-red-900/60 bg-[#0b0709] px-4 py-3 flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">
                {lang === 'bn' ? 'সিলেক্টেড স্লট' : 'Selected'}:{' '}
                <span className="font-mono-num font-bold text-white">{formatSlotsLabel(selectedSlots)}</span>
              </span>
              <span className="font-mono-num font-bold text-red-400">
                {selectedSlots.length} {selectedSlots.length > 1 ? 'Slots' : 'Slot'} · {totalPayable} TK
              </span>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: ENTER PLAYER NAME(S) */}
      {step === 2 && (
        <div className="space-y-5">
          {isBrDuo ? (
            <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-200 leading-relaxed flex items-center justify-between gap-3">
              <span>
                {selectedSlots.length === 2
                  ? lang === 'bn'
                    ? `ডুও জয়েন (${formatSlotsLabel(selectedSlots)}) — ২ জনের নাম লিখুন।`
                    : `Duo Join (${formatSlotsLabel(selectedSlots)}) — enter both players' names.`
                  : lang === 'bn'
                    ? `সিঙ্গেল জয়েন (${formatSlotsLabel(selectedSlots)}) — ১ জনের নাম লিখুন।`
                    : `Single Join (${formatSlotsLabel(selectedSlots)}) — enter 1 player name.`}
              </span>
              <span className="font-mono-num font-bold text-white shrink-0">
                {totalPayable} TK
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-200 leading-relaxed">
              {lang === 'bn'
                ? 'এই ম্যাচে শুধু নিজের ইন-গেম নাম দিয়ে একজন একা জয়েন করতে পারবেন (পুরো টিমের নাম লাগবে না)।'
                : 'Single-player entry only — enter your own in-game name to join this slot.'}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-zinc-200 mb-1.5">
                {selectedSlots.length === 2
                  ? lang === 'bn'
                    ? `১ম প্লেয়ারের নাম (Slot #${selectedSlots[0]})`
                    : `Player 1 Name (Slot #${selectedSlots[0]})`
                  : lang === 'bn'
                    ? `আপনার নাম (Slot #${selectedSlots[0] || ''})`
                    : `Your In-Game Name (Slot #${selectedSlots[0] || ''})`}
              </label>
              <input
                type="text"
                value={playerName}
                onFocus={() => setFocusedField(1)}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder={lang === 'bn' ? '১ম প্লেয়ারের ফ্রি ফায়ার নাম লিখুন' : 'Enter Player 1 Name'}
                className="w-full rounded-xl border border-red-900/50 bg-[#0a0a0e] px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            {effectiveCount === 2 && (
              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-1.5">
                  {lang === 'bn'
                    ? `২য় প্লেয়ারের নাম (Slot #${selectedSlots[1]})`
                    : `Player 2 Name (Slot #${selectedSlots[1]})`}
                </label>
                <input
                  type="text"
                  value={player2Name}
                  onFocus={() => setFocusedField(2)}
                  onChange={(e) => setPlayer2Name(e.target.value)}
                  placeholder={lang === 'bn' ? '২য় প্লেয়ারের ফ্রি ফায়ার নাম লিখুন' : 'Enter Player 2 Name'}
                  className="w-full rounded-xl border border-red-900/50 bg-[#0a0a0e] px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
              </div>
            )}

            {/* Previous Joined Names quick-fill */}
            <div className="space-y-1.5 pt-0.5">
              <div className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                <History className="w-3.5 h-3.5 text-[#ef1010]" />
                <span>Previous Joined Names:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentNames.map((savedName) => (
                  <button
                    key={savedName}
                    type="button"
                    onClick={() => {
                      if (effectiveCount === 2 && focusedField === 2) {
                        setPlayer2Name(savedName);
                      } else {
                        setPlayerName(savedName);
                      }
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-red-900/50 bg-[#0b0709] hover:border-red-500 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-zinc-400" />
                    <span>{savedName}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Your Balance Card */}
          <div className="rounded-2xl border border-red-900/60 bg-[#0a0a0e] p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-red-950/60 border border-red-800/50 flex items-center justify-center text-red-500 shrink-0">
                <Wallet className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[11px] tracking-wider text-zinc-400 uppercase">{t(lang, 'yourBalance')}</div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-mono-num text-2xl font-bold text-white">{user.balance}</span>
                  <span className="text-sm font-bold text-red-500">TK</span>
                </div>
              </div>
            </div>

            {!hasEnoughBalance && (
              <button
                type="button"
                onClick={onOpenWallet}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t(lang, 'addMoney')}</span>
              </button>
            )}
          </div>

          {!hasEnoughBalance && (
            <p className="text-xs text-amber-400">
              Total entry fee is {totalPayable} TK ({match.entryFee} TK × {effectiveCount}). Tap Add Money above to top up your wallet before confirming.
            </p>
          )}
        </div>
      )}

      {/* STEP 3: REVIEW & CONFIRM */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">MATCH</div>
              <div className="text-sm font-semibold text-white leading-relaxed mt-0.5">{match.title}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                {effectiveCount === 2 ? 'DUO PLAYERS (2)' : 'PLAYER NAME'}
              </div>
              <div className="text-sm font-bold text-white mt-0.5 truncate">
                {submitPlayers.map((name, i) => `${name} (#${selectedSlots[i]})`).join(' & ')}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                {selectedSlots.length > 1 ? 'SELECTED SLOTS' : 'SELECTED SLOT'}
              </div>
              <div className="font-mono-num text-sm font-bold text-white mt-0.5">{formatSlotsLabel(selectedSlots)}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">ENTRY FEE</div>
              <div className="font-mono-num text-sm font-bold text-emerald-400 mt-0.5">
                {match.entryFee} TK × {effectiveCount} {effectiveCount > 1 ? 'slots' : 'slot'}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-red-900/50 bg-[#0a0709] p-4 flex items-center justify-between">
            <span className="text-sm font-medium text-zinc-300">Total Payable</span>
            <span className="font-mono-num text-xl font-bold text-white">{totalPayable} TK</span>
          </div>

          {!hasEnoughBalance && (
            <button
              type="button"
              onClick={onOpenWallet}
              className="w-full h-11 rounded-xl border border-amber-500/60 bg-amber-950/30 text-amber-300 text-sm font-semibold cursor-pointer"
            >
              Insufficient Balance · Tap to Add Money
            </button>
          )}
        </div>
      )}

      {/* STEP 4: MATCH RULES GATE */}
      {step === 4 && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-red-900/60 bg-[#08080c] p-5 sm:p-6 space-y-4 text-sm text-zinc-200 leading-relaxed">
            <p className="text-zinc-300">
              যেকোনো সমস্যা বা সহযোগিতার ক্ষেত্রে আমাদের SUPPORT এ যোগাযোগ করতে হবে। &quot;ADMIN&quot; এর সিদ্ধান্তই চূড়ান্ত সিদ্ধান্ত।
            </p>
            <div className="space-y-3">
              <p>✔️ কোনো কারণে Room ID &amp; Pass দেওয়া না হলে ওই ম্যাচের সবাইকে রিফান্ড দেওয়া হবে।</p>
              <p>
                ✔️ নাম চেঞ্জ করার জন্য এডমিনকে কমপক্ষে ১০ মিনিট আগে জানাবেন। তা না হলে রুম থেকে কিক দেওয়া হলে ওই ম্যাচের রিফান্ড দেওয়া হবে না। (Game ID Name Stylish হলে অবশ্যই Stylish Name লিখে রেজিস্ট্রেশন করতে হবে) ম্যাচের ভিতরে কোনো সমস্যা হলে ম্যাচ শেষ হওয়ার সর্বোচ্চ ৫/১০ মিনিটের মধ্যে জানাতে হবে।
              </p>
              <p>✔️ প্রতি কিল এবং &quot;WINNINGS&quot; এর টাকা ম্যাচ শেষ হওয়ার ৩০ মিনিট পরে একাউন্টে এড করে দেওয়া হবে।</p>
              <p>✔️ যেকোনো সমস্যা বা সহযোগিতার ক্ষেত্রে আমাদের SUPPORT এ যোগাযোগ করতে হবে।</p>
              <p>
                ✔️ ম্যাচ &quot;WINNINGS&quot; এর টাকা ম্যাচ শেষ হওয়ার ৩০-৪০ মিনিটের মধ্যে একাউন্টে এড করে দেওয়া হবে। অ্যাড না হলে ৩০-৪০ মিনিট পর Admin কে মেসেজ করবেন না হলে পরে টাকা অ্যাড করা হবে না।
              </p>
            </div>
            <div className="pt-2 text-center font-bold text-white flex items-center justify-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#ef1010]" />
              <span>&quot;TA TOUR ADMIN&quot; এর সিদ্ধান্তই চূড়ান্ত সিদ্ধান্ত</span>
              <span className="w-3 h-3 rounded-full bg-[#ef1010]" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRulesChecked((v) => !v)}
            className="w-full flex items-start gap-3 text-left px-1 cursor-pointer"
          >
            <span
              className={`w-5 h-5 mt-0.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                rulesChecked ? 'bg-[#ef1010] border-[#ef1010] text-white' : 'border-zinc-500 bg-transparent'
              }`}
            >
              {rulesChecked && <Check className="w-3.5 h-3.5" />}
            </span>
            <span className="text-xs text-zinc-300 leading-relaxed">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 inline mr-1 -mt-0.5" />
              I have read and agree to follow all the rules and regulations for this match. I understand that failure to comply may result in penalties including account suspension.
            </span>
          </button>
        </div>
      )}

      {/* STEP 5: RESERVATION CONFIRMATION RECEIPT */}
      {step === 5 && (
        <div className="pt-6 text-center space-y-6">
          <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
            <span className="absolute top-2 left-3 w-2 h-2 rounded-full bg-emerald-400" />
            <span className="absolute top-4 right-2 w-2 h-2 rounded-full bg-red-500" />
            <span className="absolute bottom-3 left-2 w-2 h-2 rounded-full bg-amber-400" />
            <span className="absolute bottom-2 right-4 w-2 h-2 rounded-full bg-sky-400" />
            <div className="w-18 h-18 rounded-full bg-[#0e9be6] text-white flex items-center justify-center shadow-[0_0_32px_rgba(14,155,230,0.45)]">
              <Check className="w-9 h-9 stroke-[3]" />
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-2xl font-bold text-white">Thanks for your reservation</h2>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-md mx-auto">{match.title}</p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 items-center">
            <div className="rounded-2xl border border-zinc-800/80 bg-[#0b0b10] p-4 space-y-1.5">
              <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">WIN PRIZE</div>
              <div className="font-mono-num text-xl font-bold text-white">{match.prizePool}</div>
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-[#0b0b10] p-4 space-y-1.5">
              <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
                {selectedSlots.length > 1 ? 'SLOT NUMBERS' : 'SLOT NUMBER'}
              </div>
              <div className="font-mono-num text-lg font-bold text-white">
                {selectedSlots.map((s) => `#${s}`).join(', ')}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-[#0b0b10] p-4 space-y-1">
              <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">PAID AMOUNT</div>
              <div className="font-mono-num text-xl font-bold text-white">{totalPayable}TK</div>
              <div className="text-[10px] text-zinc-500 font-mono-num">
                {match.entryFee} TK × {effectiveCount} {effectiveCount > 1 ? 'slots' : 'slot'}
              </div>
            </div>
          </div>

          <div className="text-sm text-zinc-300 font-medium">
            {effectiveCount > 1 ? 'Players' : 'Player'}:{' '}
            <span className="text-white font-semibold">{submitPlayers.join(' & ')}</span>
          </div>

          <p className="text-xs text-[#ef1010] leading-relaxed">
            Disclaimer: You have to follow all the rules and regulations otherwise you&apos;ll be banned
          </p>

          {groupNotice && (
            <div className="rounded-xl border border-sky-700/60 bg-sky-950/35 px-4 py-3 text-xs text-sky-200 flex items-center justify-center gap-2">
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>TA TOUR Official Channel: t.me/tatour_official — Live Room ID alerts active!</span>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => setGroupNotice(true)}
              className="w-full h-13 rounded-2xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Link2 className="w-4 h-4" />
              <span>Join Group</span>
            </button>

            <button
              type="button"
              onClick={onDoneGoToMyMatches}
              className="w-full h-13 rounded-2xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Sticky Bottom CTA for Steps 1-4 */}
      {step < 5 && (
        <div className="fixed bottom-0 left-0 right-0 md:left-64 lg:left-72 z-30 p-4 bg-gradient-to-t from-[#050507] via-[#050507]/95 to-transparent">
          <div className="max-w-2xl mx-auto">
            {step === 1 && (
              <button
                type="button"
                disabled={selectedSlots.length === 0}
                onClick={() => setStep(2)}
                className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 disabled:bg-zinc-900 disabled:text-zinc-500 text-white font-bold text-sm tracking-wide transition-colors cursor-pointer"
              >
                {selectedSlots.length > 0 && isBrDuo
                  ? `${t(lang, 'proceed')} (${selectedSlots.length} ${selectedSlots.length > 1 ? 'Slots' : 'Slot'} · ${totalPayable} TK)`
                  : t(lang, 'proceed')}
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                onClick={handleStep2Next}
                className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-sm tracking-wide transition-colors cursor-pointer"
              >
                {t(lang, 'proceed')}
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                disabled={!hasEnoughBalance}
                onClick={() => setStep(4)}
                className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 disabled:bg-zinc-900 disabled:text-zinc-500 text-white font-bold text-sm tracking-wide transition-colors cursor-pointer"
              >
                PROCEED
              </button>
            )}
            {step === 4 && (
              <button
                type="button"
                disabled={!rulesChecked || submitting}
                onClick={() => setShowSpecialNoticeModal(true)}
                className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 disabled:bg-zinc-900 disabled:text-zinc-500 text-white font-bold text-sm tracking-wide transition-colors cursor-pointer"
              >
                I AGREE &amp; CONFIRM
              </button>
            )}
          </div>
        </div>
      )}

      {/* ম্যাচ সংক্রান্ত বিশেষ দ্রষ্টব্য Confirmation Modal */}
      {showSpecialNoticeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-red-900/60 bg-[#0b0a0e] p-6 space-y-5">
            <h3 className="text-center text-lg font-bold text-amber-300">ম্যাচ সংক্রান্ত বিশেষ দ্রষ্টব্য</h3>

            <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 space-y-3 text-sm text-zinc-200 leading-relaxed">
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                <p>ম্যাচের ID PASS পাওয়ার পর অবজার্ভে এ জয়েন করবেন।</p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                <p>অবজার্ভে আইসা নিজের নিজের স্লট এ গিয়ে বসবেন।</p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ef1010] shrink-0 mt-1.5" />
                <p>অবজার্ভে না আইসা যদি ডাইরেক্ট জয়েন করেন তাহলে আপনাকে কিক দেয়া হবে এবং রিফান্ড ও দেয়া হবে না।</p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                <p>অন্যের স্লট এ বসবেন না অবজার্ভে আইসা নিজের নিজের স্লট এ বসবেন।</p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                <p>নিজের স্লট দেখার জন্য ম্যাচ এ জয়েন করার পর &apos;Slots&apos; এ চাপ দিলে নিজের স্লট দেখতে পাবেন।</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowSpecialNoticeModal(false)}
                className="h-12 rounded-xl border border-zinc-700 bg-transparent hover:bg-zinc-900 text-zinc-200 text-sm font-semibold cursor-pointer"
              >
                বাহির হন
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'অপেক্ষা করুন...' : 'সম্মতি দিচ্ছি'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
