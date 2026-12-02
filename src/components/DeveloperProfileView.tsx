import React from 'react';
import { ArrowLeft, BadgeCheck } from 'lucide-react';
import { ASSETS } from '../data/assets';

interface DeveloperProfileViewProps {
  onBack: () => void;
}

const TECH_STACK = ['Flutter', 'Dart', 'Bun.js', 'ElysiaJS', 'PostgreSQL', 'React', 'TypeScript'];

export const DeveloperProfileView: React.FC<DeveloperProfileViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-2xl mx-auto space-y-7 pb-12">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-zinc-900 cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg sm:text-xl font-bold text-white flex-1 text-center pr-8">Developer Profile</h1>
      </div>

      {/* Glowing Dashed Avatar + Name + Role Pill */}
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="relative">
          <div className="absolute -inset-4 rounded-full bg-red-600/20 blur-2xl pointer-events-none" />
          <div className="relative w-36 h-36 rounded-full p-2.5 border-2 border-dashed border-[#ef1010]/75 flex items-center justify-center">
            <div className="w-full h-full rounded-full overflow-hidden ring-2 ring-red-600 bg-zinc-900">
              <img src={ASSETS.logo} alt="R!Y4Z" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 pt-1">
          <h2 className="font-display text-3xl font-extrabold tracking-[0.25em] text-white">
            R<span className="text-[#ef1010]">!</span>Y<span className="text-[#ef1010]">4</span>Z
          </h2>
          <BadgeCheck className="w-6 h-6 text-white fill-[#ef1010] shrink-0" />
        </div>

        <div className="px-5 py-2 rounded-full border border-red-900/60 bg-red-950/20 inline-flex items-center gap-2.5 text-sm font-semibold text-zinc-200">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ef1010]" />
          <span>Full Stack DevOps Developer</span>
        </div>
      </div>

      {/* 3 Stat Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 text-center space-y-1">
          <div className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#ef1010]">5+</div>
          <div className="text-xs text-zinc-400">Years Exp</div>
        </div>
        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 text-center space-y-1">
          <div className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#ef1010]">4+</div>
          <div className="text-xs text-zinc-400">Apps Built</div>
        </div>
        <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 text-center space-y-1">
          <div className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#ef1010]">100%</div>
          <div className="text-xs text-zinc-400">Delivered</div>
        </div>
      </div>

      {/* Tech Stack Horizontal Pills */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        {TECH_STACK.map((tech) => (
          <span
            key={tech}
            className="px-4 py-2 rounded-full border border-red-900/40 bg-[#0b080a] text-xs font-semibold text-zinc-200 whitespace-nowrap"
          >
            {tech}
          </span>
        ))}
      </div>

      {/* Bengali Bio Card */}
      <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] p-6 space-y-4">
        <div className="text-lg font-bold text-white">হ্যালো! 👋</div>
        <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
          আমি একজন প্রফেশনাল সফটওয়্যার ডেভেলপার, এবং আমি বিশেষভাবে টুর্নামেন্ট পরিচালনার জন্য কাস্টম অ্যাপ তৈরি করি। আমার অ্যাপগুলো সাধারণ কমিউনিটি বা অন্যান্য ডেভেলপারদের অ্যাপের থেকে আলাদা, কারণ আমি সর্বোচ্চ গতির প্রযুক্তি এবং লেটেস্ট আর্কিটেকচার ব্যবহার করি।
        </p>
      </div>
    </div>
  );
};
