import React, { useState } from 'react';
import { ArrowLeft, Crown, Languages, User as UserIcon } from 'lucide-react';
import { ASSETS } from '../data/assets';
import type { Language, LeaderboardData, LeaderboardEntry, User } from '../types';

interface LeaderboardViewProps {
  user: User;
  lang: Language;
  leaderboard: LeaderboardData;
  onBack: () => void;
  onToggleLang: () => void;
}

const AVATAR_TONES = [
  'from-red-600/40 to-zinc-900',
  'from-sky-600/40 to-zinc-900',
  'from-amber-600/40 to-zinc-900',
  'from-purple-600/40 to-zinc-900',
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  user,
  lang,
  leaderboard,
  onBack,
  onToggleLang,
}) => {
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'allTime'>('allTime');

  const entries: LeaderboardEntry[] = leaderboard[period] || [];
  const first = entries[0];
  const second = entries[1];
  const third = entries[2];
  const rest = entries.slice(3);

  const userRankEntry = entries.find(
    (e) => e.userId === user.id || e.username.toLowerCase() === user.username.toLowerCase(),
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="text-xl font-bold text-white">Leaderboard</h1>

        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[40px] px-3 py-1.5 rounded-full border border-zinc-800 bg-[#0b0b10] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Languages className="w-4 h-4 text-red-500" />
          <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>

      {/* Period Segmented Tabs */}
      <div className="grid grid-cols-3 p-1.5 rounded-2xl border border-zinc-800/80 bg-[#09090d]">
        {(
          [
            { id: 'weekly', label: lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly' },
            { id: 'monthly', label: lang === 'bn' ? 'মাসিক' : 'Monthly' },
            { id: 'allTime', label: lang === 'bn' ? 'সর্বকালের' : 'All-Time' },
          ] as const
        ).map((tab) => {
          const active = period === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
                active ? 'bg-[#ef1010] text-white shadow-[0_6px_18px_rgba(239,16,16,0.3)]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Empty State or Top Podium */}
      {entries.length === 0 ? (
        <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] p-10 text-center space-y-2.5">
          <Crown className="w-10 h-10 text-amber-400/70 mx-auto" />
          <div className="text-base font-bold text-white">
            {lang === 'bn' ? 'এখনো কোনো উইনার নেই' : 'No Winners Yet'}
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-sm mx-auto">
            {lang === 'bn'
              ? 'ম্যাচ জিতে যত বেশি টাকা পুরস্কার পাবেন, ততই লিডারবোর্ডের শীর্ষে থাকবেন!'
              : 'Win matches to climb the live earnings leaderboard. Top prize earners appear here automatically.'}
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          {first && (
            <div className="grid grid-cols-3 items-end gap-2 sm:gap-4 pt-4 pb-2">
              {/* #2 Rank Left */}
              {second ? (
                <div className="flex flex-col items-center text-center space-y-2">
                  <div className="relative">
                    <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-full p-0.5 bg-zinc-300 shadow-[0_0_24px_rgba(255,255,255,0.16)]">
                      <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-sky-700/50 to-zinc-900 flex items-center justify-center">
                        <img
                          src={second.avatarUrl || ASSETS.emblemCS}
                          alt={second.username}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 font-mono-num text-[11px] font-bold text-zinc-200">
                      #2
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white truncate max-w-full px-1">
                    {second.username}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono-num">{second.matchesPlayed} Matches</div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#ef1010]">
                    ৳{second.earnings}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center space-y-2 opacity-40">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-dashed border-zinc-700 flex items-center justify-center text-xs font-mono-num text-zinc-500">
                    #2
                  </div>
                  <div className="text-xs text-zinc-500">{lang === 'bn' ? 'খালি' : 'Open Spot'}</div>
                </div>
              )}

              {/* #1 Rank Center with Crown */}
              <div className="flex flex-col items-center text-center space-y-2 -mt-4">
                <Crown className="w-8 h-8 text-amber-400 fill-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]" />
                <div className="relative">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 bg-gradient-to-b from-amber-300 to-amber-500 shadow-[0_0_36px_rgba(251,191,36,0.35)]">
                    <div className="w-full h-full rounded-full overflow-hidden bg-zinc-900 flex items-center justify-center">
                      <img
                        src={first.avatarUrl || ASSETS.logo}
                        alt={first.username}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-amber-400 text-black font-mono-num text-xs font-extrabold shadow">
                    #1
                  </span>
                </div>
                <div className="text-sm sm:text-base font-extrabold text-white truncate max-w-full px-1 pt-1">
                  {first.username}
                </div>
                <div className="text-xs text-zinc-400 font-mono-num">{first.matchesPlayed} Matches</div>
                <div className="font-mono-num text-lg sm:text-xl font-extrabold text-amber-400">
                  ৳{first.earnings}
                </div>
              </div>

              {/* #3 Rank Right */}
              {third ? (
                <div className="flex flex-col items-center text-center space-y-2">
                  <div className="relative">
                    <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-full p-0.5 bg-amber-600 shadow-[0_0_24px_rgba(217,119,6,0.22)]">
                      <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-amber-800/50 to-zinc-900 flex items-center justify-center">
                        <img
                          src={third.avatarUrl || ASSETS.emblemLW}
                          alt={third.username}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-amber-700/60 font-mono-num text-[11px] font-bold text-amber-400">
                      #3
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white truncate max-w-full px-1">
                    {third.username}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono-num">{third.matchesPlayed} Matches</div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#ef1010]">
                    ৳{third.earnings}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center space-y-2 opacity-40">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-dashed border-zinc-700 flex items-center justify-center text-xs font-mono-num text-zinc-500">
                    #3
                  </div>
                  <div className="text-xs text-zinc-500">{lang === 'bn' ? 'খালি' : 'Open Spot'}</div>
                </div>
              )}
            </div>
          )}

          {rest.length > 0 && (
            <>
              {/* List Header */}
              <div className="flex items-center justify-between px-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <div className="flex items-center gap-6">
                  <span>#</span>
                  <span>Player</span>
                </div>
                <span>Earnings</span>
              </div>

              {/* #4+ Rows */}
              <div className="space-y-3">
                {rest.map((entry, idx) => {
                  const isMe =
                    entry.userId === user.id || entry.username.toLowerCase() === user.username.toLowerCase();
                  return (
                    <div
                      key={`${entry.rank}_${entry.username}`}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                        isMe ? 'border-red-600/80 bg-red-950/25' : 'border-zinc-800/80 bg-[#08080c]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-6 font-mono-num text-sm font-bold text-zinc-400 shrink-0">
                          {entry.rank}
                        </span>
                        <div
                          className={`w-11 h-11 rounded-full bg-gradient-to-br ${
                            AVATAR_TONES[idx % AVATAR_TONES.length]
                          } border border-zinc-700 flex items-center justify-center overflow-hidden shrink-0`}
                        >
                          {entry.avatarUrl ? (
                            <img src={entry.avatarUrl} alt={entry.username} className="w-full h-full object-cover" />
                          ) : (
                            <UserIcon className="w-5 h-5 text-zinc-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{entry.username}</div>
                          <div className="text-xs text-zinc-400 font-mono-num">
                            {entry.matchesPlayed} Matches Played
                          </div>
                        </div>
                      </div>
                      <div className="font-mono-num text-base font-extrabold text-[#ef1010] shrink-0">
                        ৳{entry.earnings}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* Bottom User Ranking Status Banner */}
      <div className="rounded-2xl border border-amber-500/40 bg-[#0d0b08] px-4 py-3.5 text-center text-sm font-medium text-zinc-200">
        {userRankEntry ? (
          <span>
            {lang === 'bn' ? (
              <>
                আপনি বর্তমানে <strong className="text-amber-400 font-mono-num">#{userRankEntry.rank}</strong> র‍্যাংকে
                আছেন — মোট জিতেছেন{' '}
                <strong className="text-emerald-400 font-mono-num">৳{userRankEntry.earnings}</strong>!
              </>
            ) : (
              <>
                You are currently ranked <strong className="text-amber-400 font-mono-num">#{userRankEntry.rank}</strong>{' '}
                with <strong className="text-emerald-400 font-mono-num">৳{userRankEntry.earnings}</strong> earnings!
              </>
            )}
          </span>
        ) : (
          <span>
            {lang === 'bn'
              ? 'আপনি এখনো র‍্যাংকিংয়ে নেই — ম্যাচ জিতে টপ লিস্টে আসুন!'
              : 'You are not in the ranking yet — win matches to climb the board!'}
          </span>
        )}
      </div>
    </div>
  );
};
