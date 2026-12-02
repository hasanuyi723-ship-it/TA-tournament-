import React, { useState } from 'react';
import { ArrowLeft, Calendar, ChevronRight } from 'lucide-react';
import { ASSETS } from '../data/assets';
import type { MatchResult, SubCategoryId } from '../types';

interface ResultsViewProps {
  results: MatchResult[];
}

type ResultTab =
  | 'all'
  | 'br_solo'
  | 'br_duo'
  | 'br_pro'
  | 'cs_4v4'
  | 'cs_1v1'
  | 'cs_headshot'
  | 'one_hp'
  | 'lw_1v1'
  | 'lw_2v2'
  | 'lw_lose_to_win';

const RESULT_TABS: { id: ResultTab; label: string }[] = [
  { id: 'br_solo', label: 'BR Solo' },
  { id: 'br_duo', label: 'BR Duo' },
  { id: 'br_pro', label: 'BR E-Sports PRO League' },
  { id: 'cs_4v4', label: 'CS 4v4' },
  { id: 'cs_1v1', label: 'CS 1v1' },
  { id: 'cs_headshot', label: 'CS Headshot' },
  { id: 'one_hp', label: '1 HP Match' },
  { id: 'lw_1v1', label: 'Lone Wolf 1v1' },
  { id: 'lw_2v2', label: 'Lone Wolf 2v2' },
  { id: 'lw_lose_to_win', label: 'LW Lose To Win' },
  { id: 'all', label: 'All' },
];

export const ResultsView: React.FC<ResultsViewProps> = ({ results }) => {
  const [activeTab, setActiveTab] = useState<ResultTab>('br_solo');
  const [selectedResult, setSelectedResult] = useState<MatchResult | null>(null);

  const getEmblem = (cat: MatchResult['category'], subCat: SubCategoryId) => {
    if (subCat === 'cs_1hp' || subCat === 'lw_1hp' || cat === 'ONE_HP') return ASSETS.bannerClash;
    if (cat === 'CS') return ASSETS.emblemCS;
    if (cat === 'LW') return ASSETS.emblemLW;
    return ASSETS.emblemBR;
  };

  /* ---------------- MATCH RESULTS DETAIL SCREEN ---------------- */
  if (selectedResult) {
    const rankOneRows = selectedResult.standings.filter((r) => r.rank === 1);
    const booyahRows = rankOneRows.length > 0 ? rankOneRows : selectedResult.standings.slice(0, 1);

    return (
      <div className="max-w-3xl mx-auto space-y-5 pb-12">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedResult(null)}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
            aria-label="Back to results"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg sm:text-xl font-bold text-white flex-1 text-center pr-8">Match Results</h1>
        </div>

        {/* Summary Header Card */}
        <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] p-5 sm:p-6 text-center space-y-4">
          <h2 className="text-sm sm:text-base font-bold text-white uppercase leading-relaxed">
            {selectedResult.title}
          </h2>
          <div className="text-xs sm:text-sm font-medium text-[#ef1010]">
            Organised on {selectedResult.dateLabel}
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2">
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">WIN PRIZE</div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-white mt-1">
                {selectedResult.prizePool} TK
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">PER KILL</div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-white mt-1">
                {selectedResult.perKill} TK
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">ENTRY FEE</div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-white mt-1">
                {selectedResult.entryFee} TK
              </div>
            </div>
          </div>
        </div>

        {/* BOOYAH Highlight Card */}
        {booyahRows.length > 0 && (
          <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] overflow-hidden">
            <div className="bg-[#ef1010] py-3 text-center font-display text-xl font-extrabold tracking-[0.2em] text-white uppercase">
              BOOYAH
            </div>
            <div className="bg-[#960b0b] px-4 py-2.5 grid grid-cols-12 text-xs font-bold text-white">
              <div className="col-span-2">#</div>
              <div className="col-span-5">Player Name</div>
              <div className="col-span-2 text-center">Kills</div>
              <div className="col-span-3 text-right">Winning</div>
            </div>
            <div className="divide-y divide-zinc-900">
              {booyahRows.map((booyahWinner, idx) => (
                <div key={`booyah_${booyahWinner.zvyId}_${booyahWinner.playerName}_${idx}`} className="px-4 py-4 grid grid-cols-12 items-center text-sm">
                  <div className="col-span-2 font-mono-num text-zinc-300">{booyahWinner.rank}</div>
                  <div className="col-span-5 font-semibold text-white truncate pr-2">{booyahWinner.playerName}</div>
                  <div className="col-span-2 text-center font-mono-num text-zinc-200">{booyahWinner.kills}</div>
                  <div className="col-span-3 text-right font-mono-num font-bold text-[#ef1010]">
                    {booyahWinner.prizeTk}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FULL RESULT Card */}
        <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] overflow-hidden">
          <div className="bg-[#ef1010] py-3 text-center font-display text-xl font-extrabold tracking-[0.15em] text-white uppercase">
            FULL RESULT
          </div>
          <div className="bg-[#960b0b] px-4 py-2.5 grid grid-cols-12 text-xs font-bold text-white">
            <div className="col-span-2">#</div>
            <div className="col-span-5">Player Name</div>
            <div className="col-span-2 text-center">Kills</div>
            <div className="col-span-3 text-right">Winning</div>
          </div>
          <div className="divide-y divide-zinc-900">
            {selectedResult.standings.map((row, idx) => (
              <div key={`${row.rank}_${row.zvyId}_${row.playerName}_${idx}`} className="px-4 py-3.5 grid grid-cols-12 items-center text-sm">
                <div className="col-span-2 font-mono-num text-zinc-300">{row.rank}</div>
                <div className="col-span-5 font-semibold text-white truncate pr-2">{row.playerName}</div>
                <div className="col-span-2 text-center font-mono-num text-zinc-200">{row.kills}</div>
                <div className="col-span-3 text-right font-mono-num font-bold text-[#ef1010]">{row.prizeTk}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- RESULTS LIST VIEW ---------------- */
  const filtered = results.filter((r) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'one_hp') return r.subCategory === 'cs_1hp' || r.subCategory === 'lw_1hp' || r.category === 'ONE_HP';
    return r.subCategory === activeTab;
  });

  return (
    <div className="space-y-5">
      <div className="text-center md:text-left">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Results</h1>
      </div>

      {/* Horizontal Mode Tabs for EVERY match category */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-900 no-scrollbar">
        {RESULT_TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative px-4 py-3 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'text-[#ef1010]' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
              {active && <span className="absolute left-3 right-3 bottom-0 h-0.5 rounded-full bg-[#ef1010]" />}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] p-12 text-center text-sm text-zinc-400">
          No published results in this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((res) => (
            <button
              key={res.id}
              type="button"
              onClick={() => setSelectedResult(res)}
              className="relative rounded-3xl border border-red-900/50 bg-[#08080c] hover:border-red-600/80 p-4 sm:p-5 text-left transition-all cursor-pointer group"
            >
              {/* Red Match # Tag Top-Right */}
              <span className="absolute top-0 right-0 px-3.5 py-1.5 rounded-bl-2xl rounded-tr-3xl bg-[#ef1010] font-mono-num text-xs font-extrabold text-white">
                {res.matchNumber}
              </span>

              <div className="flex items-start gap-3.5 pr-16">
                <div className="w-18 h-18 rounded-2xl overflow-hidden border border-red-900/40 bg-zinc-900 shrink-0">
                  <img
                    src={getEmblem(res.category, res.subCategory)}
                    alt={res.subCategoryLabel}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h2 className="text-sm sm:text-base font-bold text-white leading-snug line-clamp-3">
                    {res.title}
                  </h2>
                  <div className="text-xs text-zinc-500 font-mono-num">
                    {res.subCategoryLabel} · Room ID: HIDDEN
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#ef1010]">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{res.dateLabel}</span>
                  </div>
                </div>
              </div>

              <div className="my-4 border-t border-zinc-900" />

              {/* 2x3 Metric Grid */}
              <div className="grid grid-cols-3 gap-y-4 gap-x-2 text-center">
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">WIN PRIZE</div>
                  <div className="font-mono-num text-sm font-bold text-sky-400 mt-1">{res.prizePool} TK</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">ENTRY TYPE</div>
                  <div className="text-sm font-bold text-white mt-1">{res.entryType}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">ENTRY FEE</div>
                  <div className="font-mono-num text-sm font-bold text-emerald-400 mt-1">{res.entryFee}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">PER KILL</div>
                  <div className="font-mono-num text-sm font-bold text-[#ef1010] mt-1">{res.perKill}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">MAP</div>
                  <div className="text-sm font-bold text-white mt-1">{res.map}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">VERSION</div>
                  <div className="text-sm font-bold text-zinc-200 mt-1 inline-flex items-center justify-center gap-1">
                    <span>{res.version}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors" />
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
