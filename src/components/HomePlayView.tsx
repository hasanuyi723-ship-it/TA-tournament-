import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Flame, Headphones, MessageCircle, Send, Sparkles, Trophy } from 'lucide-react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import type { Language, MainCategoryId, MatchItem, StoryboardSlide } from '../types';

interface HomePlayViewProps {
  lang: Language;
  matches: MatchItem[];
  slides?: StoryboardSlide[];
  supportWhatsappUrl: string;
  onSelectCategory: (cat: MainCategoryId) => void;
  onOpenWallet: () => void;
}

const SLIDES: StoryboardSlide[] = [
  {
    id: 'stage',
    image: ASSETS.storyStage,
    tagBn: 'লাইভ চ্যাম্পিয়নশিপ এরিনা',
    tagEn: 'LIVE ESPORTS ARENA',
    titleBn: 'সকাল থেকে রাত পর্যন্ত নন-স্টপ BR ও CS কাস্টম ম্যাচ খেলুন',
    titleEn: 'Compete Live All Day in Official Custom BR & Clash Squad Arenas',
    ctaBn: 'ম্যাচ দেখুন',
    ctaEn: 'Explore Matches',
    action: 'br',
  },
  {
    id: 'duel',
    image: ASSETS.storyDuel,
    tagBn: '১ এইচপি ও ওয়ান-ট্যাপ ডুয়েল',
    tagEn: '1 HP & ONE-TAP SHOWDOWN',
    titleBn: 'নতুন ১ এইচপি ও লোন উলফ ১ভি১ মোডে প্রতিপক্ষকে চ্যালেঞ্জ করুন',
    titleEn: 'Challenge Rivals in High-Stakes 1 HP & Lone Wolf 1v1 Duels',
    ctaBn: '১ এইচপি খেলুন',
    ctaEn: 'Play 1 HP Mode',
    action: 'one_hp',
  },
  {
    id: 'trophy',
    image: ASSETS.storyTrophy,
    tagBn: 'বড় প্রাইজপুল ও ইনস্ট্যান্ট পেআউট',
    tagEn: 'INSTANT BKASH & NAGAD PAYOUT',
    titleBn: 'ম্যাচ জিতেই ৩০ মিনিটে সরাসরি উইনিং ব্যালেন্সে পুরস্কার বুঝে নিন',
    titleEn: 'Win Cash Prize Pools & Withdraw Fast via bKash or Nagad',
    ctaBn: 'ওয়ালেট দেখুন',
    ctaEn: 'Open Wallet',
    action: 'wallet',
  },
  {
    id: 'squad',
    image: ASSETS.storySquad,
    tagBn: 'টিম ভিক্টরি ও প্রো লিগ',
    tagEn: 'SQUAD PRO LEAGUE',
    titleBn: 'আপনার স্কোয়াড নিয়ে নামুন ২,৫০০ টাকা প্রাইজপুলের মেগা টুর্নামেন্টে',
    titleEn: 'Bring Your 4-Player Squad & Claim the ৳2,500 Pro League Crown',
    ctaBn: 'টেলিগ্রাম চ্যানেল',
    ctaEn: 'Join Community',
    action: 'telegram',
  },
];

export const HomePlayView: React.FC<HomePlayViewProps> = ({
  lang,
  matches,
  slides,
  supportWhatsappUrl,
  onSelectCategory,
  onOpenWallet,
}) => {
  const activeSlides = slides && slides.length > 0 ? slides : SLIDES;
  const [slideIdx, setSlideIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [telegramNotice, setTelegramNotice] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  // Move storyboard every 2 seconds
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setDirection(1);
      setSlideIdx((prev) => (prev + 1) % activeSlides.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [paused, activeSlides.length]);

  const safeIdx = slideIdx % activeSlides.length;

  const goToSlide = (nextIdx: number) => {
    setDirection(nextIdx > safeIdx ? 1 : -1);
    setSlideIdx((nextIdx + activeSlides.length) % activeSlides.length);
  };

  const stepSlide = (delta: number) => {
    setDirection(delta);
    setSlideIdx((prev) => (prev + delta + activeSlides.length) % activeSlides.length);
  };

  const brCount = matches.filter((m) => m.category === 'BR').length;
  const csCount = matches.filter((m) => m.category === 'CS' && m.subCategory !== 'cs_1hp').length;
  const lwCount = matches.filter((m) => m.category === 'LW' && m.subCategory !== 'lw_1hp').length;
  const oneHpCount = matches.filter((m) => m.subCategory === 'cs_1hp' || m.subCategory === 'lw_1hp').length;

  const categories: {
    id: MainCategoryId;
    title: string;
    subtitle: string;
    liveLabel: string;
    emblem: string;
    badgeText: string;
  }[] = [
    {
      id: 'BR',
      title: t(lang, 'brMatches'),
      subtitle: 'Solo • Duo • Esports PRO',
      liveLabel: `${brCount} ${t(lang, 'matchesLive')}`,
      emblem: ASSETS.emblemBR,
      badgeText: 'BR MATCH',
    },
    {
      id: 'CS',
      title: t(lang, 'csMatches'),
      subtitle: '4v4 • 1v1 • Headshot Only',
      liveLabel: `${csCount} ${t(lang, 'matchesLive')}`,
      emblem: ASSETS.emblemCS,
      badgeText: 'CS MATCH',
    },
    {
      id: 'LW',
      title: t(lang, 'lwMatches'),
      subtitle: '1v1 • 2v2 • Lose To Win',
      liveLabel: `${lwCount} ${t(lang, 'matchesLive')}`,
      emblem: ASSETS.emblemLW,
      badgeText: 'LONE WOLF',
    },
    {
      id: 'ONE_HP',
      title: t(lang, 'oneHpMatches'),
      subtitle: '1 HP 1v1 • CS 1 HP • One-Tap',
      liveLabel: `${oneHpCount} ${t(lang, 'matchesLive')}`,
      emblem: ASSETS.storyDuel,
      badgeText: '1 HP MODE',
    },
  ];

  const currentSlide = activeSlides[safeIdx];

  const handleBannerAction = () => {
    if (currentSlide.action === 'telegram') {
      setTelegramNotice(true);
    } else if (currentSlide.action === 'br') {
      onSelectCategory('BR');
    } else if (currentSlide.action === 'cs') {
      onSelectCategory('CS');
    } else if (currentSlide.action === 'lw') {
      onSelectCategory('LW');
    } else if (currentSlide.action === 'one_hp') {
      onSelectCategory('ONE_HP');
    } else {
      onOpenWallet();
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Realistic 2s Auto-Moving Storyboard + Direct WhatsApp Support Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          className="lg:col-span-8 flex flex-col"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(dx) > 40) {
              stepSlide(dx < 0 ? 1 : -1);
            }
            touchStartX.current = null;
          }}
        >
          <div className="relative h-56 sm:h-64 rounded-2xl overflow-hidden border border-red-900/60 bg-[#0d0708] shadow-[0_18px_45px_rgba(0,0,0,0.65)] group">
            <AnimatePresence initial={false} mode="popLayout" custom={direction}>
              <motion.div
                key={currentSlide.id}
                custom={direction}
                initial={reduceMotion ? { opacity: 0 } : { x: direction > 0 ? '100%' : '-100%', opacity: 0.7 }}
                animate={{ x: '0%', opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { x: direction > 0 ? '-100%' : '100%', opacity: 0.7 }}
                transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                onClick={handleBannerAction}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleBannerAction()}
                className="absolute inset-0 cursor-pointer"
              >
                <motion.img
                  src={currentSlide.image}
                  alt={lang === 'bn' ? currentSlide.titleBn : currentSlide.titleEn}
                  className="w-full h-full object-cover object-center"
                  referrerPolicy="no-referrer"
                  initial={reduceMotion ? undefined : { scale: 1.02 }}
                  animate={reduceMotion ? undefined : { scale: 1.08 }}
                  transition={{ duration: 2.2, ease: 'easeOut' }}
                />

                {/* Bottom-weighted realistic cinematic scrim so photo stays vibrant */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15 flex flex-col justify-between p-4 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                      <img
                        src={ASSETS.logo}
                        alt="TA TOUR"
                        className="w-9 h-9 rounded-full ring-1 ring-amber-400/80 object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <span className="font-display text-base sm:text-lg font-bold tracking-wide text-amber-400 block leading-none">
                          TA TOUR
                        </span>
                        <span className="text-[11px] font-semibold tracking-wider text-white/90">
                          {lang === 'bn' ? currentSlide.tagBn : currentSlide.tagEn}
                        </span>
                      </div>
                    </div>

                    <span className="font-mono-num text-xs font-bold text-white/90 drop-shadow">
                      0{slideIdx + 1} / 0{SLIDES.length}
                    </span>
                  </div>

                  <div className="max-w-xl space-y-2 pr-8">
                    <p className="text-base sm:text-xl font-bold text-white leading-snug drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                      {lang === 'bn' ? currentSlide.titleBn : currentSlide.titleEn}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 drop-shadow">
                      {currentSlide.action === 'telegram' && <Send className="w-3.5 h-3.5" />}
                      {currentSlide.action === 'br' && <Trophy className="w-3.5 h-3.5" />}
                      {currentSlide.action === 'one_hp' && <Flame className="w-3.5 h-3.5" />}
                      {currentSlide.action === 'wallet' && <Sparkles className="w-3.5 h-3.5" />}
                      <span>{lang === 'bn' ? currentSlide.ctaBn : currentSlide.ctaEn}</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Prev / Next Controls */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepSlide(-1);
              }}
              aria-label="Previous Slide"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/55 hover:bg-[#ef1010] border border-white/20 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepSlide(1);
              }}
              aria-label="Next Slide"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/55 hover:bg-[#ef1010] border border-white/20 text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* 2-second Progress Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/15 z-10">
              <motion.div
                key={`progress_${slideIdx}_${paused}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: paused ? 0 : 1 }}
                transition={{ duration: 2.0, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-full bg-[#ef1010]"
              />
            </div>
          </div>

          {/* 4 Realistic Thumbnail Preview Dots */}
          <div className="flex items-center justify-center gap-2 mt-2.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToSlide(i)}
                aria-label={`Slide ${i + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === slideIdx ? 'w-7 bg-[#ef1010]' : 'w-2 bg-zinc-600 hover:bg-zinc-400'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Customer Support Banner -> Direct WhatsApp Link */}
        <div className="lg:col-span-4 rounded-2xl border border-red-900/50 bg-[#0b0b0f] p-4 sm:p-5 flex items-center lg:flex-col lg:justify-center lg:text-center justify-between gap-4">
          <div className="flex items-center lg:flex-col gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-800/50 flex items-center justify-center text-red-500 shrink-0">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">{t(lang, 'needHelp')}</h3>
              <p className="text-xs sm:text-sm text-emerald-400 mt-0.5">{t(lang, 'customerSupport')}</p>
            </div>
          </div>

          <a
            href={supportWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2.5 lg:w-full rounded-full bg-[#ef1010] hover:bg-red-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(239,16,16,0.3)] transition-colors cursor-pointer shrink-0"
          >
            <span>{t(lang, 'contact')}</span>
            <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Tournament Categories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className="w-full text-left rounded-2xl border border-red-900/60 hover:border-red-500 bg-[#0a0a0e] hover:bg-[#110a0c] p-3.5 sm:p-4 flex items-center justify-between gap-4 transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-24 h-20 sm:w-28 sm:h-24 rounded-xl overflow-hidden border border-amber-500/30 bg-zinc-900 shrink-0">
                <img
                  src={cat.emblem}
                  alt={cat.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-1.5 py-1 text-center">
                  <span className="font-display text-xs font-bold tracking-wider text-amber-300">{cat.badgeText}</span>
                </div>
              </div>

              <div className="min-w-0 space-y-1.5">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                  {cat.title}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400 truncate">{cat.subtitle}</p>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 tabular-nums">
                  <span>{cat.liveLabel}</span>
                </div>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-red-400 shrink-0 transition-colors" />
          </button>
        ))}
      </div>

      {/* Floating Help Button on Mobile -> Direct Admin WhatsApp */}
      <a
        href={supportWhatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp Help Support"
        className="md:hidden fixed bottom-20 right-4 z-30 w-13 h-13 rounded-full bg-[#e31010] hover:bg-red-600 text-white shadow-[0_8px_24px_rgba(227,16,16,0.45)] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <MessageCircle className="w-6 h-6 fill-white/20" />
      </a>

      {/* Telegram Modal */}
      {telegramNotice && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-red-900/60 bg-[#0d0d12] p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-400 flex items-center justify-center mx-auto">
              <Send className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white">TA TOUR Official Telegram</h3>
            <p className="text-sm text-zinc-300">
              Channel: <span className="font-mono-num text-amber-300">@tatour_official</span>
              <br />
              Daily custom room alerts, giveaway codes, and live tournament winner announcements.
            </p>
            <button
              type="button"
              onClick={() => setTelegramNotice(false)}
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
