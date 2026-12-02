import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import type { Language, MainCategoryId, MatchItem, SubCategoryId } from '../types';

interface SubCategoryViewProps {
  lang: Language;
  category: MainCategoryId;
  matches: MatchItem[];
  onBack: () => void;
  onSelectSubCategory: (sub: SubCategoryId, label: string) => void;
}

const SUB_CATEGORIES: Record<
  MainCategoryId,
  { id: SubCategoryId; label: string; emblemLabel: string; emblem: string }[]
> = {
  BR: [
    { id: 'br_solo', label: 'BR Solo', emblemLabel: 'BR SOLO', emblem: ASSETS.emblemBR },
    { id: 'br_duo', label: 'BR Duo', emblemLabel: 'BR DUO', emblem: ASSETS.emblemBR },
    { id: 'br_pro', label: 'BR E-Sports PRO League', emblemLabel: 'PRO LEAGUE', emblem: ASSETS.emblemBR },
  ],
  CS: [
    { id: 'cs_4v4', label: 'CS 4v4', emblemLabel: 'CS 4V4', emblem: ASSETS.emblemCS },
    { id: 'cs_1v1', label: 'CS 1v1', emblemLabel: 'CS 1V1', emblem: ASSETS.emblemCS },
    { id: 'cs_headshot', label: 'CS Headshot Only', emblemLabel: 'HEADSHOT', emblem: ASSETS.emblemCS },
    { id: 'cs_1hp', label: 'CS 1 HP Match', emblemLabel: 'CS 1 HP', emblem: ASSETS.emblemCS },
  ],
  LW: [
    { id: 'lw_1v1', label: 'LW 1v1', emblemLabel: 'LW 1V1', emblem: ASSETS.emblemLW },
    { id: 'lw_2v2', label: 'LW 2v2', emblemLabel: 'LW 2V2', emblem: ASSETS.emblemLW },
    { id: 'lw_1hp', label: 'LW 1 HP Match', emblemLabel: 'LW 1 HP', emblem: ASSETS.emblemLW },
    { id: 'lw_lose_to_win', label: 'LW Lose To Win', emblemLabel: 'LOSE TO WIN', emblem: ASSETS.emblemLW },
  ],
  ONE_HP: [
    { id: 'lw_1hp', label: '1 HP Lone Wolf (1v1)', emblemLabel: '1 HP 1V1', emblem: ASSETS.emblemLW },
    { id: 'cs_1hp', label: '1 HP Clash Squad', emblemLabel: 'CS 1 HP', emblem: ASSETS.emblemCS },
  ],
};

export const SubCategoryView: React.FC<SubCategoryViewProps> = ({
  lang,
  category,
  matches,
  onBack,
  onSelectSubCategory,
}) => {
  const titleMap: Record<MainCategoryId, string> = {
    BR: t(lang, 'brMatches'),
    CS: t(lang, 'csMatches'),
    LW: t(lang, 'lwMatches'),
    ONE_HP: t(lang, 'oneHpMatches'),
  };

  const items = SUB_CATEGORIES[category];

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center gap-3 pb-2 border-b border-zinc-900">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-2xl font-bold tracking-wide text-white uppercase">{titleMap[category]}</h1>
      </div>

      {/* Sub-category cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const count = matches.filter((m) => m.subCategory === item.id).length;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSubCategory(item.id, item.label)}
              className="w-full text-left rounded-2xl border border-red-900/60 hover:border-red-500 bg-[#0a0a0e] hover:bg-[#110a0c] p-3.5 sm:p-4 flex items-center justify-between gap-4 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative w-24 h-20 rounded-xl overflow-hidden border border-amber-500/30 bg-zinc-900 shrink-0">
                  <img
                    src={item.emblem}
                    alt={item.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-1 py-1 text-center">
                    <span className="font-display text-[11px] font-bold tracking-wider text-amber-300">
                      {item.emblemLabel}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <h2 className="text-lg font-bold text-white truncate">{item.label}</h2>
                  <p className="text-xs font-semibold text-emerald-400 tabular-nums">
                    {count} {t(lang, 'matchesLive')}
                  </p>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-red-400 shrink-0 transition-colors" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
