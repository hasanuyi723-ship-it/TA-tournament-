import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ExternalLink,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/assets';
import type { AdminConfig, User } from '../types';
import { readGalleryImageAsDataUrl } from '../utils/imageUpload';
import { buildWhatsAppSupportUrl, normalizeWhatsappDigits } from '../utils/whatsapp';

interface EditProfileModalProps {
  user: User;
  onClose: () => void;
  onSave: (payload: { username?: string; phone?: string; avatarUrl?: string }) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AVATAR_PRESETS = [
  ASSETS.logo,
  ASSETS.emblemBR,
  ASSETS.emblemCS,
  ASSETS.emblemLW,
  ASSETS.storyStage,
  ASSETS.storyDuel,
];

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  user,
  onClose,
  onSave,
  onChangePassword,
}) => {
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || ASSETS.logo);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setSuccessMsg(null);
    setReadingImage(true);
    try {
      const dataUrl = await readGalleryImageAsDataUrl(file, 512);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load image from gallery.');
    } finally {
      setReadingImage(false);
    }
  };

  const handleSaveAvatar = async (nextAvatar: string) => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await onSave({ avatarUrl: nextAvatar });
      setSuccessMsg('Profile photo updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile photo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const hasAvatarChange = avatarUrl !== (user.avatarUrl || ASSETS.logo);
    const hasPasswordInput = currentPassword.length > 0 || newPassword.length > 0 || confirmPassword.length > 0;

    if (!hasAvatarChange && !hasPasswordInput) {
      onClose();
      return;
    }

    if (hasPasswordInput) {
      if (!currentPassword) {
        setError('Please enter your current password.');
        return;
      }
      if (newPassword.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New password and confirmation do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      if (hasAvatarChange) {
        await onSave({ avatarUrl });
      }
      if (hasPasswordInput) {
        await onChangePassword(currentPassword, newPassword);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
      setSuccessMsg('Profile updated successfully.');
      setTimeout(() => {
        onClose();
      }, 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl border border-red-900/60 bg-[#0b0b10] shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 flex items-center justify-center cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-bold text-white">Edit Profile</h2>
          <div className="w-9" />
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[82dvh] overflow-y-auto">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleGalleryUpload}
            className="hidden"
          />

          {/* Avatar Picker & Gallery Upload */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <div className="w-24 h-24 rounded-full p-1 border-2 border-dashed border-[#ef1010] bg-zinc-900">
                <img
                  src={avatarUrl}
                  alt={user.username}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={readingImage}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#ef1010] hover:bg-red-600 border-2 border-[#0b0b10] text-white flex items-center justify-center cursor-pointer"
                title="Upload from Gallery"
              >
                {readingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={readingImage}
                className="px-3.5 py-1.5 rounded-full bg-red-950/50 hover:bg-red-950 border border-red-800/60 text-xs font-semibold text-red-300 cursor-pointer"
              >
                Upload from Gallery
              </button>
              {avatarUrl !== (user.avatarUrl || ASSETS.logo) && (
                <button
                  type="button"
                  onClick={() => handleSaveAvatar(avatarUrl)}
                  disabled={loading}
                  className="px-3.5 py-1.5 rounded-full bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Apply Photo
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              {AVATAR_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAvatarUrl(preset)}
                  className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-all cursor-pointer ${
                    avatarUrl === preset ? 'border-[#ef1010] scale-105' : 'border-zinc-800 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={preset} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          </div>

          {/* Account Details (Locked) */}
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                Username
              </label>
              <div className="h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 text-sm flex items-center justify-between">
                <span>{user.username}</span>
                <Lock className="w-3.5 h-3.5 text-zinc-500" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                Email Address
              </label>
              <div className="h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 text-sm flex items-center justify-between">
                <span className="truncate">{user.email}</span>
                <Lock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                Phone Number
              </label>
              <div className="h-11 px-3.5 rounded-xl border border-zinc-800 bg-zinc-950 font-mono-num text-zinc-300 text-sm flex items-center justify-between">
                <span>{user.phone}</span>
                <Lock className="w-3.5 h-3.5 text-zinc-500" />
              </div>
            </div>
          </div>

          {/* Change Password */}
          <div className="pt-2 border-t border-zinc-800/80 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Change Password (Optional)</h3>

            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 focus:border-red-600 bg-zinc-950 text-sm text-white placeholder-zinc-500 outline-none"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 chars)"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 focus:border-red-600 bg-zinc-950 text-sm text-white placeholder-zinc-500 outline-none"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 focus:border-red-600 bg-zinc-950 text-sm text-white placeholder-zinc-500 outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-800/60 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-300">
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Changes</span>
          </button>
        </form>
      </div>
    </div>
  );
};

interface AdminSupportModalProps {
  adminConfig: AdminConfig;
  onClose: () => void;
  onSave: (supportWhatsapp: string, supportName: string) => Promise<void>;
}

export const AdminSupportModal: React.FC<AdminSupportModalProps> = ({
  adminConfig,
  onClose,
  onSave,
}) => {
  const [supportWhatsapp, setSupportWhatsapp] = useState(adminConfig.supportWhatsapp);
  const [supportName, setSupportName] = useState(adminConfig.supportName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const normalizedDigits = normalizeWhatsappDigits(supportWhatsapp);
  const previewUrl = buildWhatsAppSupportUrl(supportWhatsapp);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const digitsOnly = supportWhatsapp.replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      setError('সঠিক ১০-১৩ সংখ্যার WhatsApp নম্বর দিন (যেমন: 01965332694)।');
      return;
    }

    setSaving(true);
    try {
      await onSave(digitsOnly, supportName.trim() || 'TA TOUR Official Support');
      setSaved(true);
      setTimeout(() => onClose(), 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save WhatsApp support number.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-red-900/60 bg-[#0b0b10] shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-red-950/60 border border-red-800/60 text-red-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-white">Admin Help WhatsApp</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-zinc-400 leading-relaxed">
            অ্যাপের Contact অথবা Help বাটনে ক্লিক করলে প্লেয়াররা সরাসরি নিচে সেট করা অ্যাডমিনের WhatsApp নম্বরে চলে যাবে।
          </p>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Admin Help WhatsApp Number
            </label>
            <input
              type="tel"
              value={supportWhatsapp}
              onChange={(e) => setSupportWhatsapp(e.target.value)}
              placeholder="01XXXXXXXXX or 8801XXXXXXXXX"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 focus:border-red-600 bg-zinc-950 font-mono-num text-sm text-white placeholder-zinc-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Support Desk Name
            </label>
            <input
              type="text"
              value={supportName}
              onChange={(e) => setSupportName(e.target.value)}
              placeholder="TA TOUR Official Support"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-800 focus:border-red-600 bg-zinc-950 text-sm text-white placeholder-zinc-500 outline-none"
            />
          </div>

          <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-emerald-400 font-semibold uppercase tracking-wider">Active WhatsApp Link</div>
              <div className="font-mono-num text-xs text-zinc-200 truncate mt-0.5">wa.me/{normalizedDigits}</div>
            </div>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Test</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {error && (
            <div className="rounded-xl border border-red-800/60 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {saved && (
            <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-300">
              অ্যাডমিন WhatsApp নম্বর সফলভাবে আপডেট হয়েছে!
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save WhatsApp Number</span>
          </button>
        </form>
      </div>
    </div>
  );
};
