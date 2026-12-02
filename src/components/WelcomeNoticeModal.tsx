import React, { useEffect } from 'react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import type { Language } from '../types';
import { playWelcomeVoice } from '../utils/welcomeVoice';

interface WelcomeNoticeModalProps {
  lang: Language;
  welcomeNotice?: string;
  onAccept: () => void;
}

export const WelcomeNoticeModal: React.FC<WelcomeNoticeModalProps> = ({
  lang,
  welcomeNotice,
  onAccept,
}) => {
  useEffect(() => {
    void playWelcomeVoice();
  }, []);

  const customLines = welcomeNotice
    ? welcomeNotice
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-red-900/60 bg-[#0b0b0f] p-6 shadow-[0_0_50px_rgba(239,16,16,0.2)] flex flex-col items-center">
        <div className="relative mb-4">
          <div className="absolute -inset-3 rounded-full bg-red-600/25 blur-lg pointer-events-none" />
          <div className="relative w-20 h-20 rounded-full overflow-hidden ring-2 ring-red-600/80 bg-zinc-900">
            <img src={ASSETS.logo} alt="TA TOUR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
        </div>

        <h2 className="text-xl font-bold tracking-wider text-white mb-2">{t(lang, 'welcomeNotice')}</h2>
        <div className="w-20 h-0.5 bg-red-600 rounded-full mb-5" />

        <div className="max-h-[48vh] overflow-y-auto space-y-3.5 text-center text-sm sm:text-base text-zinc-200 leading-relaxed px-2">
          {customLines && customLines.length > 0 ? (
            customLines.map((line, i) => <p key={i}>{line}</p>)
          ) : (
            <>
              <p>
                অযথা ভয়েস অন করে চিল্লাচিল্লি বা বিশৃঙ্খলা করবেন না। এটি টুর্নামেন্টের পরিবেশ নষ্ট করে।
              </p>

              <p className="font-semibold text-white">
                🎥 ৬. ভিডিও রেকর্ড (Screen Record) বাধ্যতামূলক: ✔️
              </p>

              <p className="text-zinc-300">
                ⏩ আইডি-পাসওয়ার্ড নেওয়া থেকে শুরু করে ম্যাচ স্টার্ট হওয়া পর্যন্ত পুরো সময়টা ভিডিও করে রাখবেন। ভিডিও প্রুফ ছাড়া কোনো প্রকার রিফান্ড (Refund) দাবি করলে তা গ্রহণযোগ্য হবে না। ভিডিও না করা আপনার নিজের বোকামি এবং নিয়ম বহির্ভূত কাজ হিসেবে গণ্য হবে।
              </p>

              <p className="text-amber-300 font-medium">✨ সবার জন্য শুভকামনা রইলো!</p>
              <p className="text-zinc-200">😘 নিয়ম মেনে খেলুন এবং জয়ী হোন। ✨</p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onAccept}
          className="mt-6 w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 active:scale-[0.99] text-white font-bold tracking-wide text-sm shadow-[0_6px_20px_rgba(239,16,16,0.35)] transition-all cursor-pointer"
        >
          {t(lang, 'acceptProceed')}
        </button>
      </div>
    </div>
  );
};
