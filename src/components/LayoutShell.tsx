import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  Copy,
  Gamepad2,
  Headphones,
  Languages,
  Trophy,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import type { BottomTab, Language, User } from '../types';

interface LayoutShellProps {
  user: User;
  lang: Language;
  activeTab: BottomTab;
  unreadNotifications: number;
  supportWhatsappUrl: string;
  hideMobileChrome?: boolean;
  hideMobileTopBar?: boolean;
  onSelectTab: (tab: BottomTab) => void;
  onToggleLang: () => void;
  onOpenWallet: () => void;
  onOpenNotifications: () => void;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  user,
  lang,
  activeTab,
  unreadNotifications,
  supportWhatsappUrl,
  hideMobileChrome = false,
  hideMobileTopBar = false,
  onSelectTab,
  onToggleLang,
  onOpenWallet,
  onOpenNotifications,
  children,
}) => {
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(user.zvyId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const navItems: { id: BottomTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'results', label: t(lang, 'results'), icon: BarChart3 },
    { id: 'play', label: t(lang, 'play'), icon: Gamepad2 },
    { id: 'my-matches', label: t(lang, 'myMatches'), icon: Trophy },
    { id: 'profile', label: t(lang, 'profile'), icon: UserIcon },
  ];

  return (
    <div className="min-h-dvh bg-[#050507] text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col border-r border-zinc-800/80 bg-[#08080b] p-5 justify-between sticky top-0 h-dvh">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-1">
            <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-red-600/70 shadow-[0_0_18px_rgba(239,16,16,0.3)] bg-zinc-900 shrink-0">
              <img src={ASSETS.logo} alt="TA TOUR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-xl font-bold tracking-wide text-white leading-none truncate">TA TOUR</div>
              <div className="text-xs text-zinc-400 mt-1 truncate">Esports Arena</div>
            </div>
          </div>

          {/* Player Identity Card */}
          <div className="rounded-2xl border border-red-950/60 bg-[#0d0d12] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-zinc-400 uppercase tracking-wider">Welcome Back</div>
                <div className="font-semibold text-white truncate">{user.username}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyId}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 font-mono-num text-xs text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                title="Copy TA ID"
              >
                <span>{user.zvyId}</span>
                {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-zinc-400" />}
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenWallet}
              className="w-full min-h-[44px] rounded-xl border border-red-800/60 bg-red-950/25 hover:bg-red-950/45 px-3 py-2 flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-zinc-300">
                <Wallet className="w-4 h-4 text-red-500" />
                Wallet Balance
              </span>
              <span className="font-mono-num font-bold text-white">৳ {user.balance}</span>
            </button>
          </div>

          {/* Desktop Nav Links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#ef1010] text-white shadow-[0_6px_18px_rgba(239,16,16,0.28)]'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={onOpenNotifications}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm text-zinc-300 hover:bg-zinc-900 flex items-center justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-red-500" />
              Notifications
            </span>
            {unreadNotifications > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white font-mono-num text-xs font-semibold">
                {unreadNotifications}
              </span>
            )}
          </button>

          <a
            href={supportWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm text-zinc-300 hover:bg-zinc-900 flex items-center gap-2.5 cursor-pointer"
          >
            <Headphones className="w-4 h-4 text-red-500" />
            <span>{t(lang, 'customerSupport')}</span>
          </a>

          <button
            type="button"
            onClick={onToggleLang}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm text-zinc-300 hover:bg-zinc-900 flex items-center gap-2.5 cursor-pointer"
          >
            <Languages className="w-4 h-4 text-red-500" />
            <span>{lang === 'en' ? 'বাংলা ভাষা' : 'English Language'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Header (hidden on drill-down views and main Profile view) */}
        {!hideMobileChrome && !hideMobileTopBar && (
          <header className="md:hidden sticky top-0 z-30 bg-[#050507]/95 backdrop-blur-md border-b border-zinc-900 px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-red-600/70 bg-zinc-900 shrink-0">
                <img
                  src={user.avatarUrl || ASSETS.logo}
                  alt="TA TOUR"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] tracking-wider text-zinc-400 uppercase leading-none">WELCOME BACK,</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-mono-num text-sm font-bold text-white whitespace-nowrap">
                    TA ID: {user.zvyId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="text-zinc-400 hover:text-white p-1 cursor-pointer"
                    aria-label="Copy TA ID"
                  >
                    {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="text-xs text-zinc-400 truncate leading-none">{user.username}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative min-w-[40px] min-h-[40px] flex items-center justify-center text-red-500 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5 fill-red-500/20" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white font-mono-num text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenWallet}
                className="min-h-[40px] px-3 py-1.5 rounded-full border border-red-800/70 bg-[#140709] hover:bg-red-950/50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wallet className="w-4 h-4 text-red-500" />
                <span className="font-mono-num text-sm font-bold text-white whitespace-nowrap">৳ {user.balance}</span>
              </button>
            </div>
          </header>
        )}

        <main className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 ${hideMobileChrome ? '' : 'pb-24 md:pb-8'}`}>
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      {!hideMobileChrome && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0b0b0f]/95 backdrop-blur-md border-t border-zinc-800/80 pb-safe">
          <div className="grid grid-cols-4 h-16">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="relative flex flex-col items-center justify-center gap-1 min-h-[44px] cursor-pointer"
                >
                  {isActive && <span className="absolute top-0 w-9 h-0.5 rounded-full bg-[#ef1010]" />}
                  <Icon className={`w-5 h-5 transition-colors ${isActive ? 'text-[#ef1010]' : 'text-zinc-400'}`} />
                  <span
                    className={`text-[10px] font-medium tracking-tight truncate max-w-[68px] ${
                      isActive ? 'text-[#ef1010]' : 'text-zinc-400'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
