import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Coins,
  Copy,
  DoorOpen,
  Eye,
  KeyRound,
  Map as MapIcon,
  Play,
  Rocket,
  Skull,
  Timer,
  Trophy,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import type { Language, MatchItem, User } from '../types';
import { VideoTutorialEmbed } from './VideoTutorialEmbed';

interface MatchListViewProps {
  lang: Language;
  title: string;
  matches: MatchItem[];
  user: User;
  joinTutorialVideo?: string;
  onBack: () => void;
  onOpenDetails: (match: MatchItem) => void;
  onJoinMatch: (match: MatchItem) => void;
}

function formatCountdown(startsAtMs: number, nowMs: number, lang: Language): string {
  const diff = Math.max(0, Math.floor((startsAtMs - nowMs) / 1000));
  const hrs = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  if (diff === 0) return lang === 'bn' ? 'রুম এখন চালু' : 'Room Open Now';
  if (lang === 'bn') {
    return `${hrs} ঘণ্টা ${mins} মিনিট ${secs} সেকেন্ড`;
  }
  return `${hrs} Hour ${mins} Minute ${secs} Second`;
}

export const MatchListView: React.FC<MatchListViewProps> = ({
  lang,
  title,
  matches,
  user,
  joinTutorialVideo,
  onBack,
  onOpenDetails,
  onJoinMatch,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [slotsModalMatch, setSlotsModalMatch] = useState<MatchItem | null>(null);
  const [roomModalMatch, setRoomModalMatch] = useState<MatchItem | null>(null);
  const [prizesModalMatch, setPrizesModalMatch] = useState<MatchItem | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const copyText = (val: string, label: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1500);
  };

  const getEmblem = (match: MatchItem) => {
    if (match.category === 'ONE_HP' || match.subCategory === 'cs_1hp' || match.subCategory === 'lw_1hp') {
      return ASSETS.bannerClash;
    }
    if (match.category === 'BR') return ASSETS.emblemBR;
    if (match.category === 'CS') return ASSETS.emblemCS;
    return ASSETS.emblemLW;
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-zinc-900">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-zinc-200 hover:bg-zinc-900 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-2xl font-bold tracking-wide text-white truncate">{title}</h1>
        </div>

        <button
          type="button"
          onClick={() => setShowTutorial(true)}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-red-800/70 bg-red-950/20 hover:bg-red-950/40 text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer shrink-0"
        >
          <span className="w-5 h-5 rounded-full bg-red-600 flex items-center justify-center">
            <Play className="w-2.5 h-2.5 fill-white text-white ml-0.5" />
          </span>
          <span>{t(lang, 'tutorial')}</span>
        </button>
      </div>

      {/* Matches Grid */}
      {matches.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0e] p-8 text-center text-zinc-400">
          No upcoming matches in this category right now. Check back shortly!
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {matches.map((match) => {
            const joinedEntries = match.participants.filter((p) => p.userId === user.id);
            const joinedSlotLabel = joinedEntries.map((e) => `#${e.slot}`).join(', ');
            const isFull = match.participants.length >= match.totalSlots;
            const registeredSeats = match.participants.length;
            const totalSeats = match.totalSlots;
            const fillPct = Math.min(100, Math.round((registeredSeats / Math.max(1, totalSeats)) * 100));

            return (
              <div
                key={match.id}
                className="relative rounded-2xl border border-red-900/60 bg-[#0a0a0e] overflow-hidden flex flex-col"
              >
                {/* Top-right match ID tag */}
                <span className="absolute top-0 right-0 px-3 py-1 rounded-bl-xl bg-[#ef1010] font-mono-num text-xs font-bold text-white">
                  {match.matchNumber}
                </span>

                <div className="p-4 sm:p-5 space-y-4 flex-1">
                  {/* Header clickable to details */}
                  <div
                    onClick={() => onOpenDetails(match)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && onOpenDetails(match)}
                    className="flex items-start gap-3.5 pr-16 cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden border border-amber-500/40 bg-zinc-900 shrink-0">
                      <img
                        src={getEmblem(match)}
                        alt={match.entryType}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <h2 className="text-sm sm:text-base font-semibold text-white leading-snug group-hover:text-red-400 transition-colors">
                        {match.title}
                      </h2>
                      <div className="inline-flex items-center gap-1.5 text-xs text-zinc-400 font-mono-num">
                        <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{match.scheduleLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* 3x2 Stat Grid */}
                  <div
                    onClick={() => onOpenDetails(match)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && onOpenDetails(match)}
                    className="grid grid-cols-3 gap-2.5 cursor-pointer"
                  >
                    <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-zinc-500 uppercase">PRIZE</div>
                        <div className="font-mono-num text-xs sm:text-sm font-bold text-white truncate">
                          {match.prizePool} TK
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-zinc-500 uppercase">TYPE</div>
                        <div className="text-xs sm:text-sm font-bold text-white truncate">{match.entryType}</div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                        <Coins className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-zinc-500 uppercase">FEE</div>
                        <div className="font-mono-num text-xs sm:text-sm font-bold text-white truncate">
                          {match.entryFee} TK
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                        <Skull className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-zinc-500 uppercase">KILL</div>
                        <div className="font-mono-num text-xs sm:text-sm font-bold text-white truncate">
                          {match.perKill} TK
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0">
                        <MapIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-zinc-500 uppercase">MAP</div>
                        <div className="text-xs sm:text-sm font-bold text-white truncate">{match.map}</div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-2.5 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                        <Eye className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-zinc-500 uppercase">DEVICE / POV</div>
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {match.deviceMode || match.version}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Registration Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-zinc-300">
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{t(lang, 'registration')}</span>
                      </span>
                      <span className="font-mono-num font-semibold text-white">
                        {registeredSeats}/{totalSeats}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.max(4, fillPct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2.5 pt-1">
                    {joinedEntries.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => onOpenDetails(match)}
                        className="w-full h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/60 text-emerald-300 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {t(lang, 'joined')} · Slot {joinedSlotLabel}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={() => onJoinMatch(match)}
                        className="w-full h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(239,16,16,0.28)] transition-colors cursor-pointer"
                      >
                        <Rocket className="w-4 h-4" />
                        <span>{isFull ? 'Match Full' : t(lang, 'joinNow')}</span>
                      </button>
                    )}

                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSlotsModalMatch(match)}
                        className="h-11 rounded-xl bg-[#d61010] hover:bg-red-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Users className="w-4 h-4" />
                        <span>{t(lang, 'slots')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRoomModalMatch(match)}
                        className="h-11 rounded-xl bg-[#d61010] hover:bg-red-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <DoorOpen className="w-4 h-4" />
                        <span>{t(lang, 'room')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPrizesModalMatch(match)}
                        className="h-11 rounded-xl bg-[#d61010] hover:bg-red-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trophy className="w-4 h-4" />
                        <span>{t(lang, 'prizes')}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Countdown Footer */}
                <div className="border-t border-zinc-900 bg-[#070709] px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold">
                  <Timer className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-zinc-300">{t(lang, 'startsIn')}</span>
                  <span className="font-mono-num text-emerald-400">
                    {formatCountdown(match.startsAtMs, nowMs, lang)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Slots Modal */}
      {slotsModalMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0b0b0f] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                Registered Players ({slotsModalMatch.participants.length}/{slotsModalMatch.totalSlots})
              </h3>
              <button
                type="button"
                onClick={() => setSlotsModalMatch(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/80">
              {slotsModalMatch.participants.length === 0 ? (
                <p className="py-6 text-center text-sm text-zinc-400">No players have joined yet. Be the first!</p>
              ) : (
                slotsModalMatch.participants
                  .slice()
                  .sort((a, b) => a.slot - b.slot)
                  .map((p) => (
                    <div key={p.slot} className="py-2.5 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2.5">
                        <span className="px-2 py-0.5 rounded bg-red-950/60 text-red-400 font-mono-num text-xs font-bold">
                          #{p.slot}
                        </span>
                        <span className="font-medium text-white">{p.players.join(', ')}</span>
                      </div>
                      <span className="font-mono-num text-xs text-zinc-400">{p.zvyId}</span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Room Details Modal */}
      {roomModalMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-red-900/60 bg-[#0b0b0f] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-red-500" />
                <h3 className="text-lg font-bold text-white">Room Details {roomModalMatch.matchNumber}</h3>
              </div>
              <button
                type="button"
                onClick={() => setRoomModalMatch(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {roomModalMatch.participants.some((p) => p.userId === user.id) ? (
              <div className="space-y-3">
                <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-800/40 rounded-xl p-3">
                  Credentials become active inside Custom Room 2–4 minutes prior to match start. Do not share outside your slot.
                </p>
                <div className="rounded-xl border border-zinc-800 bg-[#060608] p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-400 uppercase">Room ID</div>
                    <div className="font-mono-num text-base font-bold text-white">{roomModalMatch.roomId}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(roomModalMatch.roomId, 'id')}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedField === 'id' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'id' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#060608] p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-400 uppercase">Password</div>
                    <div className="font-mono-num text-base font-bold text-white">{roomModalMatch.roomPassword}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(roomModalMatch.roomPassword, 'pw')}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedField === 'pw' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === 'pw' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-center py-2">
                <p className="text-sm text-zinc-300">
                  Join this match first to unlock Custom Room ID &amp; Password access.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const target = roomModalMatch;
                    setRoomModalMatch(null);
                    onJoinMatch(target);
                  }}
                  className="w-full h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-semibold cursor-pointer"
                >
                  {t(lang, 'joinNow')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Prizes Modal */}
      {prizesModalMatch && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0b0b0f] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h3 className="text-lg font-bold text-white">Prize Breakdown {prizesModalMatch.matchNumber}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPrizesModalMatch(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="divide-y divide-zinc-800">
              {prizesModalMatch.prizeBreakdown.map((tier) => (
                <div key={tier.rank} className="py-3 flex items-center justify-between text-sm">
                  <span className="text-zinc-200">{tier.rank}</span>
                  <span className="font-mono-num font-bold text-amber-400">{tier.amount} TK</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tutorial Modal */}
      {showTutorial && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0b0b0f] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">How to Join a Custom Match</h3>
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <VideoTutorialEmbed url={joinTutorialVideo} title="How to Join a Match" />
            <ol className="space-y-3 text-sm text-zinc-300 leading-relaxed">
              <li>1. Ensure your wallet has enough balance (add funds via bKash/Nagad in Profile).</li>
              <li>2. Tap <span className="text-white font-semibold">Join Now</span> and choose an open slot number.</li>
              <li>3. Enter your exact Free Fire In-Game Name (IGN) matching your account.</li>
              <li>4. Start Screen Recording, open <span className="text-white font-semibold">Room</span> 2–4 minutes before match start, and sit in your booked slot!</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowTutorial(false)}
              className="w-full h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-semibold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
