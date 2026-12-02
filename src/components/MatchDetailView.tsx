import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, Play, Rocket, Timer, X } from 'lucide-react';
import { t } from '../i18n';
import type { Language, MatchItem, User } from '../types';
import { VideoTutorialEmbed } from './VideoTutorialEmbed';

interface MatchDetailViewProps {
  lang: Language;
  match: MatchItem;
  user: User;
  joinTutorialVideo?: string;
  onBack: () => void;
  onJoinMatch: (match: MatchItem) => void;
}

export const MatchDetailView: React.FC<MatchDetailViewProps> = ({
  lang,
  match,
  user,
  joinTutorialVideo,
  onBack,
  onJoinMatch,
}) => {
  const [showTutorial, setShowTutorial] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const joinedEntries = match.participants.filter((p) => p.userId === user.id);
  const joinedSlotLabel = joinedEntries.map((e) => `#${e.slot}`).join(', ');

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const diffSec = Math.max(0, Math.floor((match.startsAtMs - nowMs) / 1000));
  const remHrs = Math.floor(diffSec / 3600);
  const remMins = Math.floor((diffSec % 3600) / 60);
  const remSecs = diffSec % 60;
  const countdownText =
    diffSec === 0
      ? lang === 'bn'
        ? 'রুম এখন চালু'
        : 'Room Open Now'
      : lang === 'bn'
        ? `${remHrs} ঘণ্টা ${remMins} মিনিট ${remSecs} সেকেন্ড`
        : `${remHrs} Hour ${remMins} Minute ${remSecs} Second`;

  return (
    <div className="space-y-5 pb-24">
      {/* Top Bar */}
      <div className="flex items-center gap-3 pb-2 border-b border-zinc-900">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-2xl font-bold tracking-wide text-white">Match Details</h1>
      </div>

      {/* Title & ID badge */}
      <div className="flex flex-col items-center gap-3">
        <div className="w-full rounded-2xl border border-red-900/60 bg-[#0a0a0e] p-4 text-center text-sm sm:text-base font-medium text-white leading-relaxed">
          {match.title}
        </div>
        <span className="px-4 py-1.5 rounded-full bg-[#ef1010] font-mono-num text-sm font-bold text-white">
          {match.matchNumber}
        </span>
      </div>

      {/* 2-column Metadata Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-red-950/60 bg-[#0a0a0e] p-3.5 text-center">
          <div className="text-xs text-zinc-400">Entry Type</div>
          <div className="text-sm sm:text-base font-bold text-white mt-1">{match.entryType}</div>
        </div>

        <div className="rounded-xl border border-red-950/60 bg-[#0a0a0e] p-3.5 text-center">
          <div className="text-xs text-zinc-400">Version / Device</div>
          <div className="text-sm sm:text-base font-bold text-white mt-1">
            {match.version} · {match.deviceMode || 'Mobile'}
          </div>
        </div>

        <div className="rounded-xl border border-red-950/60 bg-[#0a0a0e] p-3.5 text-center">
          <div className="text-xs text-zinc-400">Map</div>
          <div className="text-sm sm:text-base font-bold text-white mt-1">{match.map}</div>
        </div>

        <div className="rounded-xl border border-red-950/60 bg-[#0a0a0e] p-3.5 text-center">
          <div className="text-xs text-zinc-400">Match Type</div>
          <div className="text-sm sm:text-base font-bold text-white mt-1">
            {match.category} {match.entryType}
          </div>
        </div>

        <div className="rounded-xl border border-red-950/60 bg-[#0a0a0e] p-3.5 text-center">
          <div className="text-xs text-zinc-400">Entry Fee</div>
          <div className="font-mono-num text-sm sm:text-base font-bold text-white mt-1">{match.entryFee} TK</div>
        </div>

        <div className="rounded-xl border border-red-950/60 bg-[#0a0a0e] p-3.5 text-center">
          <div className="text-xs text-zinc-400">Match Schedule</div>
          <div className="font-mono-num text-xs sm:text-sm font-bold text-white mt-1">{match.scheduleLabel}</div>
        </div>
      </div>

      {/* Live Countdown Bar */}
      <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/25 px-4 py-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold">
        <Timer className="w-4 h-4 text-emerald-400 shrink-0" />
        <span className="text-zinc-300">{t(lang, 'startsIn')}</span>
        <span className="font-mono-num text-emerald-400">{countdownText}</span>
      </div>

      {/* Amber Room Warning */}
      <div className="rounded-2xl border border-amber-700/50 bg-[#1a1103] p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-sm text-amber-300 leading-relaxed">{t(lang, 'roomNotice')}</p>
      </div>

      {/* Tutorial CTA */}
      <button
        type="button"
        onClick={() => setShowTutorial(true)}
        className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 shadow-[0_6px_20px_rgba(239,16,16,0.28)] transition-colors cursor-pointer"
      >
        <span className="w-6 h-6 rounded-full bg-white text-[#ef1010] flex items-center justify-center">
          <Play className="w-3 h-3 fill-current ml-0.5" />
        </span>
        <span>{t(lang, 'watchTutorial')}</span>
      </button>

      {/* Instructions & Rules */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-white text-center">{t(lang, 'matchRules')}</h2>
        <div className="rounded-2xl border border-red-900/60 bg-[#0a0a0e] p-5 space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>&quot;TA TOUR&quot; {match.category} {match.entryType} Match Rules &amp; Conditions</span>
          </div>
          <ul className="space-y-2.5 text-sm text-zinc-200 leading-relaxed">
            {(lang === 'bn' ? match.rulesBn : match.rulesEn).map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>
          {lang === 'en' && (
            <div className="pt-3 border-t border-zinc-800 space-y-2 text-sm text-zinc-300">
              {match.rulesBn.map((rule, idx) => (
                <p key={idx}>{rule}</p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Join CTA */}
      <div className="fixed bottom-0 left-0 right-0 md:left-64 lg:left-72 z-30 p-4 bg-gradient-to-t from-[#050507] via-[#050507]/95 to-transparent">
        <div className="max-w-3xl mx-auto">
          {joinedEntries.length > 0 ? (
            <div className="w-full h-12 rounded-xl bg-emerald-600/20 border border-emerald-500/60 text-emerald-300 font-semibold text-sm flex items-center justify-center gap-2">
              <Check className="w-4 h-4" />
              <span>Already Joined · Slot {joinedSlotLabel}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onJoinMatch(match)}
              className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(239,16,16,0.35)] cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              <span>
                {t(lang, 'joinNow')} · {match.entryFee} TK
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Tutorial Sheet */}
      {showTutorial && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0b0b0f] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Join Walkthrough</h3>
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <VideoTutorialEmbed url={joinTutorialVideo} title="How to Join a Match" />
            <ol className="space-y-2.5 text-sm text-zinc-300">
              <li>1. Tap Join Now and pick an available slot number (1–{match.totalSlots}).</li>
              <li>2. Type your exact in-game Free Fire name so admins can verify your kills &amp; Booyah.</li>
              <li>3. Confirm entry fee ({match.entryFee} TK) from your TA Wallet.</li>
              <li>4. Copy the Room ID &amp; Password 2–4 minutes prior to start and sit in your booked slot!</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowTutorial(false)}
              className="w-full h-11 rounded-xl bg-[#ef1010] text-white text-sm font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
