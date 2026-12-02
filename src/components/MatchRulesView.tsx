import React, { useState } from 'react';
import { ArrowLeft, AlertTriangle, Ban, CheckCircle2, Languages } from 'lucide-react';
import type { Language } from '../types';

interface MatchRulesViewProps {
  lang: Language;
  onBack: () => void;
  onToggleLang: () => void;
}

type RuleTabId =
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

const RULE_TABS: {
  id: RuleTabId;
  label: string;
  heading: string;
  subBn: string;
  subEn: string;
  bannedItems: { en: string; bn: string }[];
  allowedItems: { en: string; bn: string }[];
  mandatoryNotesBn: string[];
  mandatoryNotesEn: string[];
}[] = [
  {
    id: 'br_solo',
    label: 'BR Solo',
    heading: '"TA TOUR" BR Solo Match Rules & Conditions',
    subBn: '"TA TOUR" BR Solo Match এর নিয়মাবলী এবং শর্তসমূহ:-',
    subEn: '"TA TOUR" BR Solo Match Rules & Conditions:-',
    bannedItems: [
      { en: 'Double Vector & Charge Buster Not Allow', bn: 'Double Vector ও Charge Buster নিষিদ্ধ' },
      { en: 'Vehicle (গাড়ি) Not Allow', bn: 'যেকোনো Vehicle (গাড়ি) ব্যবহার নিষিদ্ধ' },
      { en: 'Only Kord Gun Not Allow', bn: 'Kord গান ব্যবহার সম্পূর্ণ নিষিদ্ধ' },
      { en: 'All Sniper Not Allow', bn: 'সকল Sniper গান ব্যবহার নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'M590 Gun Allow', bn: 'M590 শটগান ব্যবহার করা যাবে' },
      { en: 'Normal SMG, AR & SG Guns Allow', bn: 'সাধারণ SMG, AR এবং SG গান ব্যবহার অনুমোদিত' },
    ],
    mandatoryNotesBn: [
      '৫০ লেভেলের কম Free Fire আইডি দিয়ে রুমে জয়েন করলে রুম থেকে কিক দেওয়া হলে কোনো প্রকার REFUND দেওয়া হবে না।',
      'Kord গান TA TOUR অ্যাপ থেকে ব্যান করে দেওয়া হলো। Kord চালালে উইনিং দেওয়া হবে না এবং কেউ Kord গানের কাছে মরলে স্ক্রিন-রেকর্ড সহ সাপোর্টে রিফান্ড নিতে পারবেন।',
      'টিম-আপ বা কোনো প্যানেল/হ্যাক প্রমাণিত হলে অ্যাকাউন্ট স্থায়ীভাবে ব্যান করা হবে।',
    ],
    mandatoryNotesEn: [
      'Joining custom rooms with a Free Fire ID below Level 50 may result in a kick without any REFUND.',
      'Kord gun is banned across TA TOUR matches. Victims with screen recording receive a full refund via Support.',
      'Teaming up or using panels/hacks leads to permanent account suspension without refund.',
    ],
  },
  {
    id: 'br_duo',
    label: 'BR Duo',
    heading: '"TA TOUR" BR Duo Match Rules & Conditions',
    subBn: '"TA TOUR" BR Duo Match এর নিয়মাবলী এবং শর্তসমূহ:-',
    subEn: '"TA TOUR" BR Duo Match Rules & Conditions:-',
    bannedItems: [
      { en: 'Double Vector & Charge Buster Not Allow', bn: 'Double Vector ও Charge Buster নিষিদ্ধ' },
      { en: 'Vehicle (গাড়ি) Not Allow', bn: 'Vehicle (গাড়ি) চালানো নিষিদ্ধ' },
      { en: 'Kord Gun & All Snipers Not Allow', bn: 'Kord গান ও সকল Sniper নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'M590 & Standard Duo Weapons Allow', bn: 'M590 ও সাধারণ Duo গান ব্যবহার করা যাবে' },
      { en: 'Revive Card & Gloo Wall Allow', bn: 'Revive ও Gloo Wall ব্যবহার অনুমোদিত' },
    ],
    mandatoryNotesBn: [
      'ডুয়ো ম্যাচে অবশ্যই দুইজন প্লেয়ারের সঠিক নাম রেজিস্ট্রেশনে দিতে হবে।',
      '৫০ লেভেলের নিচে আইডি হলে কিক পেলে রিফান্ড দেওয়া হবে না।',
      'ম্যাচ শুরুর আগে রুম আইডি নেওয়া থেকে গেম স্টার্ট হওয়া পর্যন্ত Screen Record রাখা বাধ্যতামূলক।',
    ],
    mandatoryNotesEn: [
      'Both partner Free Fire IGNs must match the registered slot names.',
      'Free Fire IDs under Level 50 will be kicked without refund.',
      'Full screen recording from entering Room ID until match start is required for any refund claim.',
    ],
  },
  {
    id: 'br_pro',
    label: 'BR PRO League',
    heading: '"TA TOUR" PRO League Rules & Conditions',
    subBn: '"TA TOUR" E-Sports PRO League এর নিয়মাবলী:-',
    subEn: '"TA TOUR" E-Sports PRO League Official Rules:-',
    bannedItems: [
      { en: 'PC / Emulator Strictly Not Allow', bn: 'PC বা Emulator প্লেয়ার সম্পূর্ণ নিষিদ্ধ (Mobile Only)' },
      { en: 'Hack / Panel / Config Not Allow', bn: 'যেকোনো হ্যাক, প্যানেল বা ফাইল এডিট নিষিদ্ধ' },
      { en: 'Kord Gun & Vehicle Ramming Not Allow', bn: 'Kord গান এবং গাড়ি দিয়ে নক করা নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'Full 4-Player Registered Squad Allow', bn: 'সম্পূর্ণ ৪ জনের রেজিস্টার্ড স্কোয়াড খেলতে পারবে' },
      { en: 'Esports Tournament Point System', bn: 'অফিসিয়াল ইস্পোর্টস পয়েন্ট ও কিল বোনাস সিস্টেম' },
    ],
    mandatoryNotesBn: [
      'স্কোয়াডের সব প্লেয়ারের আইডি লেভেল ৫০+ হতে হবে এবং একই স্লটে বসা বাধ্যতামূলক।',
      'অন্য স্লটে বসলে অ্যাডমিন কিক দিয়ে দিলে কোনো রিফান্ড পাওয়া যাবে না।',
      'প্রো লিগের প্রাইজ ম্যাচ শেষ হওয়ার ৩০ মিনিটের মধ্যে ওয়ালেটে যুক্ত হবে।',
    ],
    mandatoryNotesEn: [
      'All 4 squad players must have Level 50+ accounts and sit in their assigned Slot.',
      'Sitting in another team’s slot may result in kick without refund.',
      'Pro League winnings are credited to Winning Balance within 30 minutes after result verification.',
    ],
  },
  {
    id: 'cs_4v4',
    label: 'CS 4v4',
    heading: '"TA TOUR" CS 4v4 Rules & Conditions',
    subBn: '"TA TOUR" CS 4v4 এর নিয়মাবলী:-',
    subEn: '"TA TOUR" CS 4v4 Match Rules:-',
    bannedItems: [
      { en: 'Grenade, Flashbang & Smoke Not Allow', bn: 'গ্রেনেড, ফ্ল্যাশব্যাং ও স্মোক নিষিদ্ধ' },
      { en: 'Double Vector & Roof Climbing Not Allow', bn: 'Double Vector এবং ছাদে (Roof) ওঠা নিষিদ্ধ' },
      { en: 'PC / Emulator Not Allow', bn: 'PC বা Emulator ব্যবহার নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'Unlimited Ammo · 13 Rounds · 1500 Coin', bn: 'Unlimited Ammo · 13 Rounds · 1500 Coin' },
      { en: 'UMP, MP40, M1887, Desert Eagle Allow', bn: 'UMP, MP40, M1887, Desert Eagle অনুমোদিত' },
    ],
    mandatoryNotesBn: [
      'কোনো দল নিয়ম ভঙ্গ করলে সাথে সাথে স্ক্রিন রেকর্ড করে সাপোর্টে পাঠাবেন।',
      'ম্যাচ চলাকালীন ইচ্ছাকৃত অফলাইন বা রুম লিভ করলে রিফান্ড পাওয়া যাবে না।',
    ],
    mandatoryNotesEn: [
      'Report any opponent rule break with full round screen recording via Support.',
      'Disconnecting intentionally or leaving room forfeits the match fee.',
    ],
  },
  {
    id: 'cs_1v1',
    label: 'CS 1v1',
    heading: '"TA TOUR" CS 1v1 Duel Rules & Conditions',
    subBn: '"TA TOUR" CS 1v1 কাস্টম ডুয়েল নিয়মাবলী:-',
    subEn: '"TA TOUR" CS 1v1 Custom Duel Rules:-',
    bannedItems: [
      { en: 'Grenade, Flashbang & Double Vector Not Allow', bn: 'গ্রেনেড, ফ্ল্যাশব্যাং ও Double Vector নিষিদ্ধ' },
      { en: 'Gloo Wall Breaking in 1v1 Not Allow', bn: '1v1 ম্যাচে প্রতিপক্ষের গ্লু-ওয়াল ভাঙা নিষিদ্ধ' },
      { en: 'Roof Climbing & Camping Not Allow', bn: 'ছাদে ওঠা ও অযথা ক্যাম্পিং নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'Desert Eagle & UMP One-Tap Duel', bn: 'Desert Eagle ও UMP দিয়ে ওয়ানট্যাপ ডুয়েল' },
      { en: 'Unlimited Ammo · 13 Rounds', bn: 'Unlimited Ammo · ১৩ রাউন্ড কাস্টম' },
    ],
    mandatoryNotesBn: [
      '১. ৫-১০ মিনিটের মধ্যে উইনার স্ক্রিনশট সাপোর্টে অথবা ইন-অ্যাপে আপডেট রাখুন।',
      '২. ডুয়েলে কোনো প্রকার হ্যাক বা প্যানেল ব্যবহার করলে সাথে সাথে ব্যান করা হবে।',
    ],
    mandatoryNotesEn: [
      'Keep your winning match screenshot & screen recording ready in case of dispute.',
      'Any unfair third-party panel or macro leads to instant account ban.',
    ],
  },
  {
    id: 'cs_headshot',
    label: 'CS Headshot',
    heading: '"TA TOUR" CS Headshot Only Rules',
    subBn: '"TA TOUR" CS Headshot Only ম্যাচের নিয়মাবলী:-',
    subEn: '"TA TOUR" CS Headshot Only Match Rules:-',
    bannedItems: [
      { en: 'Grenade, Smoke & Flashbang Not Allow', bn: 'গ্রেনেড, স্মোক ও ফ্ল্যাশব্যাং সম্পূর্ণ নিষিদ্ধ' },
      { en: 'PC / Emulator Not Allow (Mobile Only)', bn: 'PC বা Emulator প্লেয়ার অনুমোদিত নয় (Mobile Only)' },
    ],
    allowedItems: [
      { en: 'Headshot-Only Damage Enabled', bn: 'শুধুমাত্র হেডশট ড্যামেজ কাউন্ট হবে' },
      { en: 'Desert Eagle, Woodpecker, M1887 Allow', bn: 'Desert Eagle, Woodpecker, M1887 অনুমোদিত' },
    ],
    mandatoryNotesBn: [
      'বডি ড্যামেজ কাজ করবে না — ফেয়ার হেডশট গেমপ্লে বজায় রাখুন।',
      'রুম থেকে স্ক্রিন রেকর্ড অন রেখে খেলতে হবে।',
    ],
    mandatoryNotesEn: [
      'Body shot damage is disabled in custom settings; play fair headshot rounds.',
      'Mandatory full-match screen recording required for support disputes.',
    ],
  },
  {
    id: 'one_hp',
    label: '1 HP Match',
    heading: '"TA TOUR" 1 HP Match Rules & Conditions',
    subBn: '"TA TOUR" 1 HP Match (১ এইচপি) এর নিয়মাবলী:-',
    subEn: '"TA TOUR" 1 HP Match Rules & Conditions:-',
    bannedItems: [
      { en: 'Grenade, Flashbang & Landmine Not Allow', bn: 'গ্রেনেড, ফ্ল্যাশব্যাং ও ল্যান্ডমাইন সম্পূর্ণ নিষিদ্ধ' },
      { en: 'Active Healing / Medkit / Character Skill Not Allow', bn: 'মেডকিট, হিলিং বা ক্যারেক্টার স্কিল ব্যবহার নিষিদ্ধ' },
      { en: 'Roof Climbing & Fist Rush Not Allow', bn: 'ছাদে ওঠা ও ফিস্ট রাশ নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'Custom Setting: Player HP = 1 HP', bn: 'কাস্টম সেটিংস: প্লেয়ার হেলথ ১ (1 HP)' },
      { en: 'Desert Eagle, Woodpecker, M1887 Allow', bn: 'Desert Eagle, Woodpecker ও M1887 অনুমোদিত' },
    ],
    mandatoryNotesBn: [
      '১ এইচপি ম্যাচে এক গুলিতেই নক/এলিমিনেট হবে — অবজার্ভে এসে নিজের স্লটে বসবেন।',
      'কেউ গ্রেনেড বা ক্যারেক্টার স্কিল দিয়ে মারলে স্ক্রিন-রেকর্ড সহ সাপোর্টে মেসেজ দিলে রিফান্ড পাবেন।',
    ],
    mandatoryNotesEn: [
      'Player HP is locked to 1 HP; join observe and sit in your booked slot.',
      'Submit screen recording to Support for instant refund if opponent uses banned grenades or skills.',
    ],
  },
  {
    id: 'lw_1v1',
    label: 'LW 1v1',
    heading: '"TA TOUR" Lone Wolf 1v1 Rules',
    subBn: '"TA TOUR" Lone Wolf 1v1 এর নিয়মাবলী:-',
    subEn: '"TA TOUR" Lone Wolf 1v1 Rules:-',
    bannedItems: [
      { en: 'Grenade & Flashbang Not Allow', bn: 'গ্রেনেড ও ফ্ল্যাশব্যাং নিষিদ্ধ' },
      { en: 'Hiding / Time Wasting Not Allow', bn: 'অযথা লুকিয়ে সময় নষ্ট করা নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'First to 5 Round Wins Takes the Prize', bn: '৫ রাউন্ডে যে আগে জিতবে সে বিজয়ী' },
      { en: 'Open Iron Cage 1v1 Duel', bn: 'Iron Cage ম্যাপে সরাসরি ১ভি১ ডুয়েল' },
    ],
    mandatoryNotesBn: [
      'রুম আইডি ও পাসওয়ার্ড পাওয়ার পর অবজার্ভে এসে নিজের স্লটে বসবেন।',
      'ম্যাচ শেষ হওয়ার ৩০ মিনিটের মধ্যে উইনিং টাকা ওয়ালেটে এড হবে।',
    ],
    mandatoryNotesEn: [
      'Join custom room observe first and take your assigned slot.',
      'Winning reward is credited within 30 minutes after match completion.',
    ],
  },
  {
    id: 'lw_2v2',
    label: 'LW 2v2',
    heading: '"TA TOUR" Lone Wolf 2v2 Duo Rules',
    subBn: '"TA TOUR" Lone Wolf 2v2 ডুয়ো নিয়মাবলী:-',
    subEn: '"TA TOUR" Lone Wolf 2v2 Duo Match Rules:-',
    bannedItems: [
      { en: 'Double Grenade & Flash Freeze Not Allow', bn: 'ডাবল গ্রেনেড ও ফ্ল্যাশ ফ্রিজ নিষিদ্ধ' },
      { en: 'Emulator / PC Players Not Allow', bn: 'Emulator বা PC প্লেয়ার অনুমোদিত নয়' },
    ],
    allowedItems: [
      { en: 'Registered 2-Player Partner Team', bn: 'রেজিস্টার্ড ২ জনের পার্টনার টিম খেলতে পারবে' },
      { en: 'First to 5 Round Wins', bn: '৫ রাউন্ডে প্রথম বিজয়ী ডুয়ো প্রাইজ পাবে' },
    ],
    mandatoryNotesBn: [
      'উভয় পার্টনারের সঠিক ইন-গেম নাম দিয়ে স্লট বুক করতে হবে।',
      'অবজার্ভে না এসে ডাইরেক্ট জয়েন করলে কিক দেওয়া হবে ও রিফান্ড পাবেন না।',
    ],
    mandatoryNotesEn: [
      'Register accurate Free Fire IGNs for both duo teammates.',
      'Direct joining without observe check-in results in kick without refund.',
    ],
  },
  {
    id: 'lw_lose_to_win',
    label: 'LW Lose To Win',
    heading: '"TA TOUR" Lone Wolf Lose To Win Rules',
    subBn: '"TA TOUR" Lose To Win মোডের বিশেষ নিয়মাবলী:-',
    subEn: '"TA TOUR" Lone Wolf Lose To Win Rules:-',
    bannedItems: [
      { en: 'Self-Zone Elimination Strictly Not Allow', bn: 'জোনে গিয়ে নিজে মরে যাওয়া সম্পূর্ণ নিষিদ্ধ' },
      { en: 'Self-Grenade / Suicide Not Allow', bn: 'নিজেকে গ্রেনেড মেরে বা সুইসাইড করা নিষিদ্ধ' },
    ],
    allowedItems: [
      { en: 'Who Loses Fairly by Opponent Gun Wins!', bn: 'বিপক্ষের গুলিতে যে হারবে সেই ম্যাচ জিতবে!' },
      { en: 'Active Combat Only Inside Safe Zone', bn: 'সেফ জোনের ভিতর ফেয়ার ফাইট করতে হবে' },
    ],
    mandatoryNotesBn: [
      'জোনে বা নিজের গ্রেনেডে মারা গেলে সেই প্লেয়ার ডিসকোয়ালিফাই হবে এবং রিওয়ার্ড পাবে না।',
      'বিপক্ষ প্লেয়ার জোনে মারা গেলে স্ক্রিন রেকর্ড করে সাপোর্টে পাঠান।',
    ],
    mandatoryNotesEn: [
      'Dying to the shrinking zone or your own grenade results in immediate disqualification.',
      'Only eliminations caused directly by opponent gunfire count toward Lose-To-Win victory.',
    ],
  },
];

export const MatchRulesView: React.FC<MatchRulesViewProps> = ({ lang, onBack, onToggleLang }) => {
  const [activeTab, setActiveTab] = useState<RuleTabId>('br_solo');
  const current = RULE_TABS.find((t) => t.id === activeTab) || RULE_TABS[0];

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg sm:text-xl font-bold tracking-wide text-white uppercase">MATCH RULES</h1>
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

      {/* Horizontal Mode Tabs covering ALL match categories */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-900 no-scrollbar">
        {RULE_TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative px-4 py-3 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'text-red-500' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
              {active && <span className="absolute left-3 right-3 bottom-0 h-0.5 rounded-full bg-red-500" />}
            </button>
          );
        })}
      </div>

      {/* Rules Card */}
      <div className="rounded-3xl border border-zinc-800/90 bg-[#08080c] p-5 sm:p-7 space-y-6">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center gap-2 text-amber-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-cyan-400 leading-snug">{current.heading}</h2>
          <p className="text-sm font-medium text-zinc-200 pt-1">
            ⚠️ {lang === 'bn' ? current.subBn : current.subEn}
          </p>
        </div>

        {/* Banned Items */}
        <div className="space-y-3">
          {current.bannedItems.map((item, idx) => (
            <div key={idx} className="flex items-start gap-3 rounded-xl border border-red-950/50 bg-red-950/15 px-4 py-3">
              <Ban className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <span className="text-sm text-zinc-100 font-medium leading-relaxed">
                {lang === 'bn' ? item.bn : item.en}
              </span>
            </div>
          ))}
        </div>

        {/* Allowed Items */}
        <div className="space-y-2.5">
          {current.allowedItems.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3 rounded-xl border border-emerald-900/50 bg-emerald-950/15 px-4 py-3"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <span className="text-sm text-emerald-100 font-medium leading-relaxed">
                {lang === 'bn' ? item.bn : item.en}
              </span>
            </div>
          ))}
        </div>

        {/* Mandatory Follow Notes */}
        <div className="space-y-3 pt-2 border-t border-zinc-900">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>Must Be Follow</span>
          </div>
          {(lang === 'bn' ? current.mandatoryNotesBn : current.mandatoryNotesEn).map((note, idx) => (
            <div key={idx} className="flex items-start gap-3 text-sm text-zinc-200 leading-relaxed">
              <Ban className="w-4 h-4 text-red-500 shrink-0 mt-1" />
              <p>{note}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
