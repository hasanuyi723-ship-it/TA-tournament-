import React, { useRef, useState } from 'react';
import {
  BarChart2,
  Bell,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Languages,
  Loader2,
  LogOut,
  MessageCircle,
  Pencil,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import type { Language, User } from '../types';
import { readGalleryImageAsDataUrl } from '../utils/imageUpload';
import { usePWAInstall } from '../utils/usePWAInstall';

interface ProfileViewProps {
  user: User;
  lang: Language;
  unreadNotifications: number;
  supportWhatsappUrl: string;
  onToggleLang: () => void;
  onOpenWallet: () => void;
  onOpenAllRules: () => void;
  onOpenLeaderboard: () => void;
  onOpenDeveloperProfile: () => void;
  onOpenEditProfile: () => void;
  onOpenAdminPanel: () => void;
  onUploadAvatar: (avatarUrl: string) => Promise<void>;
  onOpenNotifications: () => void;
  onLogout: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  lang,
  unreadNotifications,
  supportWhatsappUrl,
  onToggleLang,
  onOpenWallet,
  onOpenAllRules,
  onOpenLeaderboard,
  onOpenDeveloperProfile,
  onOpenEditProfile,
  onOpenAdminPanel,
  onUploadAvatar,
  onOpenNotifications,
  onLogout,
}) => {
  const [copied, setCopied] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();

  const copyId = () => {
    navigator.clipboard?.writeText(user.zvyId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploadingAvatar(true);
    try {
      const dataUrl = await readGalleryImageAsDataUrl(file, 512);
      await onUploadAvatar(dataUrl);
      setUploadSuccess(true);
      setTimeout(() => setUploadSuccess(false), 2200);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const menuItems = [
    {
      id: 'wallet',
      icon: Wallet,
      title: lang === 'bn' ? 'ওয়ালেট' : 'Wallet',
      subtitle: lang === 'bn' ? 'পেমেন্ট ও উইথড্র পরিচালনা করুন' : 'Manage payments & withdrawals',
      onClick: onOpenWallet,
    },
    {
      id: 'rules',
      icon: BookOpen,
      title: t(lang, 'allRules'),
      subtitle: lang === 'bn' ? 'গেমপ্লের সকল নিয়মাবলী দেখুন' : 'Check gameplay guidelines',
      onClick: onOpenAllRules,
    },
    {
      id: 'leaderboard',
      icon: BarChart2,
      title: t(lang, 'leaderboard'),
      subtitle: lang === 'bn' ? 'শীর্ষ র‍্যাংকিং প্লেয়ারদের দেখুন' : 'See top ranking players',
      onClick: onOpenLeaderboard,
    },
    {
      id: 'developer',
      icon: Code2,
      title: t(lang, 'developerProfile'),
      subtitle: lang === 'bn' ? 'ডেভেলপমেন্ট টিম সম্পর্কে জানুন' : 'About the development team',
      onClick: onOpenDeveloperProfile,
    },
    ...(user.isAdmin
      ? [
          {
            id: 'admin-panel',
            icon: ShieldCheck,
            title: lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel',
            subtitle:
              lang === 'bn'
                ? 'ম্যাচ, হেল্প নম্বর ও ইউজার নিয়ন্ত্রণ করুন'
                : 'Manage matches, helpline WhatsApp & payouts',
            onClick: onOpenAdminPanel,
          },
        ]
      : []),
  ];

  return (
    <div className="relative pb-10">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Avatar, ZVY ID & 2x2 Stat Grid */}
        <div className="lg:col-span-5 space-y-6">
          {/* Top-right Notification Bell inside Profile Header */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative min-w-[44px] min-h-[44px] rounded-full hover:bg-zinc-900 flex items-center justify-center text-[#ef1010] cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-6 h-6 fill-[#ef1010]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[20px] h-[20px] px-1 rounded-full bg-white text-red-600 font-mono-num text-[10px] font-extrabold flex items-center justify-center shadow">
                  {unreadNotifications}
                </span>
              )}
            </button>
          </div>

          {/* Glowing Dashed Ring Avatar + Direct Gallery Upload + Username */}
          <div className="flex flex-col items-center text-center space-y-3 -mt-4">
            <div className="relative">
              <div className="absolute -inset-4 rounded-full bg-red-600/25 blur-2xl pointer-events-none" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                title={lang === 'bn' ? 'গ্যালারি থেকে ছবি আপলোড করুন' : 'Upload photo from gallery'}
                className="relative w-32 h-32 rounded-full p-2 border-2 border-dashed border-[#ef1010]/85 flex items-center justify-center cursor-pointer group"
              >
                <div className="w-full h-full rounded-full overflow-hidden ring-2 ring-red-600 bg-zinc-900 relative">
                  <img
                    src={user.avatarUrl || ASSETS.logo}
                    alt={user.username}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-white animate-spin" />
                    </div>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-[#ef1010] hover:bg-red-600 border-2 border-[#050507] text-white flex items-center justify-center shadow-lg cursor-pointer"
                aria-label={lang === 'bn' ? 'গ্যালারি থেকে ছবি আপলোড' : 'Upload from Gallery'}
              >
                {uploadSuccess ? <Check className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              </button>
            </div>

            {uploadSuccess && (
              <span className="text-xs font-medium text-emerald-400">
                {lang === 'bn' ? 'প্রোফাইল ছবি আপডেট হয়েছে!' : 'Profile photo updated!'}
              </span>
            )}
            {uploadError && <span className="text-xs text-red-400">{uploadError}</span>}

            <div className="flex items-center justify-center gap-2 pt-1">
              <h1 className="text-2xl font-bold text-white tracking-tight">{user.username}</h1>
              {user.isAdmin && (
                <span className="px-2 py-0.5 rounded bg-[#ef1010] text-white text-[10px] font-bold tracking-wider">
                  ADMIN
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={copyId}
                className="min-h-[38px] px-4 py-1.5 rounded-full border border-zinc-800 bg-[#0b0b10] hover:border-zinc-700 font-mono-num text-xs font-semibold text-zinc-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <span>TA ID {user.zvyId}</span>
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#ef1010]" />}
              </button>

              <button
                type="button"
                onClick={onOpenEditProfile}
                className="min-h-[38px] px-4 py-1.5 rounded-full border border-red-900/70 bg-red-950/25 hover:bg-red-950/45 text-xs font-semibold text-[#ef1010] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t(lang, 'editProfile')}</span>
              </button>
            </div>
          </div>

          {/* 2x2 Stats Grid */}
          <div className="grid grid-cols-2 gap-3.5 pt-2">
            <button
              type="button"
              onClick={onOpenWallet}
              className="rounded-2xl border-2 border-[#ef1010] bg-[#08080c] p-4 text-left space-y-3 hover:bg-red-950/15 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase leading-tight">
                {t(lang, 'bdtBalance')}
              </div>
              <div className="font-mono-num text-2xl font-bold text-[#ef1010]">৳ {user.balance}</div>
            </button>

            <button
              type="button"
              onClick={onOpenWallet}
              className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 text-left space-y-3 hover:border-zinc-700 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase leading-tight">
                {t(lang, 'winningBalance')}
              </div>
              <div className="font-mono-num text-2xl font-bold text-white">৳ {user.winningBalance}</div>
            </button>

            <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 text-left space-y-3">
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase leading-tight">
                {t(lang, 'totalMatches')}
              </div>
              <div className="font-mono-num text-2xl font-bold text-white">{user.matchesPlayed}</div>
            </div>

            <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 text-left space-y-3">
              <div className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase leading-tight">
                {t(lang, 'totalWon')}
              </div>
              <div className="font-mono-num text-2xl font-bold text-white">৳ {user.totalWon}</div>
            </div>
          </div>
        </div>

        {/* Right Column: Action Menu List + Language + Logout */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-3xl border border-zinc-800/80 bg-[#08080c] divide-y divide-zinc-900 overflow-hidden">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3.5 text-left hover:bg-zinc-900/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-red-950/35 border border-red-900/40 text-white flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-bold text-white">{item.title}</div>
                      <div className="text-xs text-zinc-400 truncate mt-0.5">{item.subtitle}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
                </button>
              );
            })}
          </div>

          {/* Language Switch */}
          <button
            type="button"
            onClick={onToggleLang}
            className="w-full min-h-[52px] px-5 rounded-2xl border border-zinc-800/80 bg-[#08080c] hover:border-zinc-700 text-sm text-zinc-200 flex items-center justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-3 font-medium">
              <Languages className="w-5 h-5 text-red-500" />
              <span>{lang === 'bn' ? 'অ্যাপের ভাষা' : 'App Language'}</span>
            </span>
            <span className="font-bold text-red-400">{lang === 'en' ? 'English · Switch to বাংলা' : 'বাংলা · Switch to EN'}</span>
          </button>

          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="w-full min-h-[52px] px-5 rounded-2xl border border-emerald-700/60 bg-emerald-950/20 hover:bg-emerald-950/40 text-sm text-emerald-300 font-bold flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-3">
                <Download className="w-5 h-5 text-emerald-400" />
                <span>{lang === 'bn' ? 'অ্যাপ ইনস্টল করুন (PWA)' : 'Install TA TOUR App'}</span>
              </span>
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Logout Button */}
          <button
            type="button"
            onClick={onLogout}
            className="w-full h-14 rounded-2xl border border-red-900/60 bg-[#0d0709] hover:bg-red-950/40 text-[#ef1010] font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span>{t(lang, 'logout')}</span>
          </button>
        </div>
      </div>

      {/* Floating Red Help WhatsApp Button */}
      <a
        href={supportWhatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed right-5 bottom-22 md:bottom-7 z-30 w-14 h-14 rounded-full bg-[#e31010] hover:bg-red-600 text-white flex items-center justify-center shadow-[0_10px_28px_rgba(227,16,16,0.5)] active:scale-95 transition-all cursor-pointer"
        aria-label="WhatsApp Help Support"
      >
        <MessageCircle className="w-6 h-6 fill-white" />
      </a>
    </div>
  );
};
