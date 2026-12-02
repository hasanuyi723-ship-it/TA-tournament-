import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, DoorOpen, Trophy } from 'lucide-react';
import type { MatchItem, MatchResult, User } from '../types';

interface MyMatchesViewProps {
  matches: MatchItem[];
  results?: MatchResult[];
  user: User;
  onBrowsePlay: () => void;
  onOpenDetails: (match: MatchItem) => void;
}

function formatCategoryBadge(match: MatchItem): string {
  if (match.subCategory === 'br_solo') return 'BR Solo';
  if (match.subCategory === 'br_duo') return 'BR Duo';
  if (match.subCategory === 'br_pro') return 'BR PRO';
  if (match.subCategory === 'cs_4v4') return 'CS 4v4';
  if (match.subCategory === 'cs_1v1') return 'CS 1v1';
  if (match.subCategory === 'cs_headshot') return 'CS HS';
  if (match.subCategory === 'cs_1hp') return 'CS 1 HP';
  if (match.subCategory === 'lw_1v1') return 'LW 1v1';
  if (match.subCategory === 'lw_2v2') return 'LW 2v2';
  if (match.subCategory === 'lw_1hp') return '1 HP 1v1';
  return `${match.category} ${match.entryType}`;
}

function formatJoinedLabel(iso: string): string {
  try {
    const d = new Date(iso);
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' });
    const year = d.getFullYear();
    const time = d.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }).replace(' ', '');
    return `${day} ${month} ${year}\n${time}`;
  } catch {
    return iso;
  }
}

export const MyMatchesView: React.FC<MyMatchesViewProps> = ({
  matches,
  results = [],
  user,
  onBrowsePlay,
  onOpenDetails,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);

  const joinedMatches = matches.filter((m) => m.participants.some((p) => p.userId === user.id));

  const handleCopy = (val: string, key: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-5">
      <h1 className="text-center md:text-left font-display text-2xl sm:text-3xl font-bold text-white">My Matches</h1>

      {joinedMatches.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#0a0a0e] p-8 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-950/40 border border-red-900/50 text-red-500 flex items-center justify-center mx-auto">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">No Upcoming Registrations</h2>
            <p className="text-sm text-zinc-400 max-w-sm mx-auto">
              Join a BR, Clash Squad, or Lone Wolf match to reserve your slot and unlock Room credentials here.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowsePlay}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white text-sm font-semibold cursor-pointer"
          >
            Browse Live Matches
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {joinedMatches.map((match) => {
            const entries = match.participants.filter((p) => p.userId === user.id);
            const firstEntry = entries[0];
            const slotLabel = entries.map((e) => `#${e.slot}`).join(', ');
            const totalPaidFee = match.entryFee * Math.max(1, entries.length);
            const combinedIgns = entries.flatMap((e) => e.players).join(', ');
            const publishedRes = results.find((r) => r.matchNumber === match.matchNumber);
            const wonTotalTk = publishedRes
              ? publishedRes.standings
                  .filter((row) => row.zvyId === user.zvyId)
                  .reduce((sum, row) => sum + (Number(row.prizeTk) || 0), 0)
              : 0;
            const isRoomOpen = expandedRoomId === match.id;
            return (
              <div
                key={match.id}
                className="rounded-3xl border border-red-900/50 bg-[#08070a] p-5 space-y-5"
              >
                {/* Title + Category Tag (Matching Screenshot 18-58-22) */}
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm sm:text-base font-bold text-white leading-snug">{match.title}</h2>
                  <span className="px-2.5 py-1 rounded-lg border border-sky-500/70 bg-sky-500/10 text-sky-400 text-xs font-semibold whitespace-nowrap shrink-0">
                    {formatCategoryBadge(match)}
                  </span>
                </div>

                {/* 2x2 Info Grid */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                      MATCH START TIME
                    </div>
                    <div className="font-mono-num text-sm font-bold text-white mt-1 leading-snug">
                      {match.scheduleLabel}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">JOINED</div>
                    <div className="font-mono-num text-sm font-bold text-white mt-1 whitespace-pre-line leading-snug">
                      {formatJoinedLabel(firstEntry.joinedAt)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">ENTRY FEE</div>
                    <div className="font-mono-num text-base font-bold text-white mt-1">{totalPaidFee} TK</div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">WON AMOUNT</div>
                    <div className="font-mono-num text-base font-bold text-sky-400 mt-1">{wonTotalTk} TK</div>
                  </div>
                </div>

                {/* Bottom Divider Row: Match ID & #144241 + Room Controls */}
                <div className="pt-3 border-t border-zinc-900 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500 font-medium">Match ID · Slot {slotLabel}</span>
                    <span className="font-mono-num text-sm font-bold text-[#ef1010]">{match.matchNumber}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedRoomId(isRoomOpen ? null : match.id)}
                      className="flex-1 min-h-[40px] px-3 rounded-xl border border-zinc-800 hover:border-red-700 bg-[#0d0c11] text-xs font-semibold text-amber-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <DoorOpen className="w-4 h-4" />
                      <span>Room ID &amp; Pass</span>
                      {isRoomOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenDetails(match)}
                      className="min-h-[40px] px-4 rounded-xl border border-zinc-800 hover:border-zinc-600 text-xs font-semibold text-zinc-200 cursor-pointer"
                    >
                      Rules
                    </button>
                  </div>

                  {isRoomOpen && (
                    <div className="rounded-xl border border-zinc-800 bg-[#050508] p-3 space-y-2.5">
                      <div className="text-xs text-zinc-400">IGN: {combinedIgns}</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(match.roomId, `${match.id}_id`)}
                          className="rounded-lg border border-zinc-800 bg-[#0c0c10] hover:border-red-700 p-2.5 flex items-center justify-between cursor-pointer"
                        >
                          <div className="text-left">
                            <div className="text-[10px] text-zinc-500 uppercase">Room ID</div>
                            <div className="font-mono-num text-sm font-bold text-white">{match.roomId}</div>
                          </div>
                          {copiedId === `${match.id}_id` ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4 text-zinc-400" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopy(match.roomPassword, `${match.id}_pw`)}
                          className="rounded-lg border border-zinc-800 bg-[#0c0c10] hover:border-red-700 p-2.5 flex items-center justify-between cursor-pointer"
                        >
                          <div className="text-left">
                            <div className="text-[10px] text-zinc-500 uppercase">Password</div>
                            <div className="font-mono-num text-sm font-bold text-white">{match.roomPassword}</div>
                          </div>
                          {copiedId === `${match.id}_pw` ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4 text-zinc-400" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
