import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Languages,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/assets';
import { t } from '../i18n';
import { signInWithGoogleFirebase } from '../services/firestoreSync';
import type { Language, User } from '../types';

interface AuthScreenProps {
  lang: Language;
  onToggleLang: () => void;
  onAuthSuccess: (user: User, viaFirebase?: boolean) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ lang, onToggleLang, onAuthSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [agreePolicy, setAgreePolicy] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !loginPassword.trim()) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার ইমেইল/ইউজারনেম এবং পাসওয়ার্ড লিখুন।'
          : 'Please enter your email/username and password.',
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      onAuthSuccess(data.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to login');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const fbUser = await signInWithGoogleFirebase();
      onAuthSuccess(fbUser, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed';
      if (msg.includes('popup-closed-by-user')) {
        setError(lang === 'bn' ? 'Google সাইন-ইন বাতিল করা হয়েছে।' : 'Google sign-in popup was closed.');
      } else if (msg.includes('popup-blocked')) {
        setError(lang === 'bn' ? 'অনুগ্রহ করে ব্রাউজারে Pop-up অনুমতি দিয়ে আবার চেষ্টা করুন।' : 'Please allow pop-ups in your browser to continue with Google.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digitsOnly = phone.replace(/\D/g, '');
    if (!username.trim() || !email.trim() || digitsOnly.length !== 11) {
      setError(
        lang === 'bn'
          ? 'ইউজারনেম, জিমেইল এবং সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।'
          : 'Enter username, Gmail address, and a valid 11-digit BD phone number.',
      );
      return;
    }
    if (regPassword.length < 6) {
      setError(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters.',
      );
      return;
    }
    if (regPassword !== confirmPassword) {
      setError(lang === 'bn' ? 'পাসওয়ার্ড দুটো মিলছে না।' : 'Passwords do not match.');
      return;
    }
    if (!agreePolicy) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে সকল নিয়ম, নীতিমালা এবং শর্তাবলী মেনে নিন।'
          : 'Please agree to all Rules, Regulations and Policy.',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          phone: digitsOnly,
          password: regPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      onAuthSuccess(data.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#050507] text-zinc-100 flex flex-col lg:flex-row">
      {/* Desktop Left Showcase Panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-[#140406] via-[#090507] to-[#050507] border-r border-red-950/40 p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-red-600/60 shadow-[0_0_24px_rgba(239,16,16,0.35)] bg-zinc-900">
            <img src={ASSETS.logo} alt="TA TOUR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <span className="font-display text-2xl font-bold tracking-wide text-white">TA TOUR</span>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="w-28 h-28 rounded-full overflow-hidden ring-2 ring-red-500/70 shadow-[0_0_50px_rgba(239,16,16,0.45)] bg-zinc-900">
            <img src={ASSETS.logo} alt="TA TOUR Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <h1 className="font-display text-5xl font-bold tracking-tight text-white leading-[1.05]">
            Battle Royale, Clash Squad &amp; Lone Wolf Daily Cash Tournaments
          </h1>
          <p className="text-zinc-400 text-base leading-relaxed">
            Pick your exact slot, track live custom room countdowns, reveal Room ID &amp; Password before match start, and withdraw winnings straight to bKash, Nagad, or Rocket.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-red-950/40">
            <div>
              <div className="font-mono-num text-2xl font-bold text-red-500">498+</div>
              <div className="text-xs text-zinc-400 mt-1">Daily Live Matches</div>
            </div>
            <div>
              <div className="font-mono-num text-2xl font-bold text-amber-400">৳2,500</div>
              <div className="text-xs text-zinc-400 mt-1">Max Pro Pool</div>
            </div>
            <div>
              <div className="font-mono-num text-2xl font-bold text-emerald-400">2–4 Min</div>
              <div className="text-xs text-zinc-400 mt-1">Room Reveal</div>
            </div>
          </div>
        </div>

        <div className="text-xs text-zinc-500">TA TOUR Esports Arena · Bangladesh</div>
      </div>

      {/* Auth Form Container */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 sm:px-8 relative">
        {/* Top right Language Toggle */}
        <div className="w-full max-w-md flex justify-end mb-4">
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[44px] px-4 py-2 rounded-full border border-red-700/60 bg-red-950/20 hover:bg-red-950/40 text-sm font-medium text-zinc-100 inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Languages className="w-4 h-4 text-red-500" />
            <span>{lang === 'en' ? 'বাংলা' : 'English'}</span>
          </button>
        </div>

        <div className="w-full max-w-md">
          {/* Glowing Logo */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="relative mb-5">
              <div className="absolute -inset-4 rounded-full bg-red-600/25 blur-xl pointer-events-none" />
              <div className="relative w-24 h-24 rounded-full overflow-hidden ring-2 ring-red-600/70 shadow-[0_0_32px_rgba(239,16,16,0.4)] bg-zinc-900">
                <img src={ASSETS.logo} alt="TA TOUR" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-red-500">
              {mode === 'login' ? t(lang, 'welcomeBack') : t(lang, 'createAccount')}
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5">
              {mode === 'login' ? t(lang, 'signInSub') : t(lang, 'startJourney')}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-700/60 bg-red-950/40 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'emailOrUsername')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors">
                  <UserIcon className="w-4 h-4 text-red-500 ml-4 shrink-0" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t(lang, 'enterEmailOrUser')}
                    autoComplete="username"
                    className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'password')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors">
                  <Lock className="w-4 h-4 text-red-500 ml-4 shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={t(lang, 'enterPassword')}
                    autoComplete="current-password"
                    className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setRememberMe((v) => !v)}
                  className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer min-h-[44px]"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      rememberMe ? 'bg-red-600 border-red-600 text-white' : 'border-zinc-500 bg-transparent'
                    }`}
                  >
                    {rememberMe && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span>{t(lang, 'rememberMe')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setForgotSent(false);
                    setShowForgotModal(true);
                  }}
                  className="text-xs font-medium text-red-500 hover:text-red-400 text-right leading-tight cursor-pointer min-h-[44px] flex items-center"
                >
                  {t(lang, 'forgotCreds')}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-13 rounded-xl bg-[#ef1010] hover:bg-red-600 active:scale-[0.99] text-white font-semibold text-base inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(239,16,16,0.3)] transition-all cursor-pointer disabled:opacity-60"
              >
                <span>{loading ? (lang === 'bn' ? 'লগইন হচ্ছে...' : 'Signing in...') : t(lang, 'login')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-zinc-800" />
                <span className="px-3 text-[11px] uppercase tracking-wider text-zinc-500">
                  {lang === 'bn' ? 'অথবা' : 'OR'}
                </span>
                <div className="flex-1 border-t border-zinc-800" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleSignIn()}
                className="w-full h-12 rounded-xl border border-zinc-700 bg-[#0d0d13] hover:bg-zinc-900 text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.3 7.5l3.2 2.3C7.4 7.8 9.5 6.4 12 6.4c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.5z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.4 8.8 5.4z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.4 12.2c0-.7-.1-1.3-.2-2H12v3.9h5.5c-.3 1.4-1.1 2.5-2.1 3.2l3 2.4c1.8-1.6 3-4.1 3-7.5z"
                  />
                </svg>
                <span>{lang === 'bn' ? 'Google দিয়ে লগইন / সাইনআপ' : 'Continue / Sign Up with Google'}</span>
              </button>

              <div className="text-center text-sm text-zinc-400 pt-2">
                {t(lang, 'noAccount')}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('register');
                  }}
                  className="text-red-500 font-semibold hover:text-red-400 cursor-pointer"
                >
                  {t(lang, 'signUp')}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'username')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors">
                  <UserIcon className="w-4 h-4 text-red-500 ml-4 shrink-0" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t(lang, 'enterUsername')}
                    autoComplete="username"
                    className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'email')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors">
                  <Mail className="w-4 h-4 text-red-500 ml-4 shrink-0" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t(lang, 'tapSelectGmail')}
                    autoComplete="email"
                    className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'phoneNumber')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors px-2 py-1.5">
                  <span className="px-3 py-2 rounded-lg bg-red-950/60 text-red-500 font-mono-num text-sm font-semibold shrink-0">
                    +88
                  </span>
                  <input
                    type="tel"
                    maxLength={11}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder={t(lang, 'enterPhone')}
                    autoComplete="tel"
                    className="w-full bg-transparent px-3 py-2 text-sm text-white font-mono-num placeholder:font-sans placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'password')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors">
                  <Lock className="w-4 h-4 text-red-500 ml-4 shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder={t(lang, 'enterPassword')}
                    autoComplete="new-password"
                    className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-200 mb-2">{t(lang, 'confirmPassword')}</label>
                <div className="relative flex items-center rounded-xl border border-zinc-800 bg-[#0c0c10] focus-within:border-red-600 transition-colors">
                  <Lock className="w-4 h-4 text-red-500 ml-4 shrink-0" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t(lang, 'confirmPasswordPlaceholder')}
                    autoComplete="new-password"
                    className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showConfirm ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setAgreePolicy((v) => !v)}
                  className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center cursor-pointer"
                  aria-label="Agree to rules"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      agreePolicy ? 'bg-red-600 border-red-600 text-white' : 'border-zinc-500 bg-transparent'
                    }`}
                  >
                    {agreePolicy && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPolicyModal(true)}
                  className="text-sm text-zinc-300 hover:text-white text-left cursor-pointer"
                >
                  {t(lang, 'agreePolicy')}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-13 rounded-xl bg-[#ef1010] hover:bg-red-600 active:scale-[0.99] text-white font-semibold text-base shadow-[0_8px_24px_rgba(239,16,16,0.3)] transition-all cursor-pointer disabled:opacity-60"
              >
                {loading ? (lang === 'bn' ? 'তৈরি হচ্ছে...' : 'Creating account...') : t(lang, 'register')}
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-zinc-800" />
                <span className="px-3 text-[11px] uppercase tracking-wider text-zinc-500">
                  {lang === 'bn' ? 'অথবা' : 'OR'}
                </span>
                <div className="flex-1 border-t border-zinc-800" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleSignIn()}
                className="w-full h-12 rounded-xl border border-zinc-700 bg-[#0d0d13] hover:bg-zinc-900 text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.3 7.5l3.2 2.3C7.4 7.8 9.5 6.4 12 6.4c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.5z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.4 8.8 5.4z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.4 12.2c0-.7-.1-1.3-.2-2H12v3.9h5.5c-.3 1.4-1.1 2.5-2.1 3.2l3 2.4c1.8-1.6 3-4.1 3-7.5z"
                  />
                </svg>
                <span>{lang === 'bn' ? 'Google দিয়ে সাইনআপ করুন' : 'Sign up with Google'}</span>
              </button>

              <div className="text-center text-sm text-zinc-400 pt-1">
                {t(lang, 'alreadyAccount')}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className="text-red-500 font-semibold hover:text-red-400 cursor-pointer"
                >
                  {t(lang, 'signIn')}
                </button>
              </div>

              <div className="text-center text-[11px] text-zinc-600 pt-2 tracking-widest">TA TOUR</div>
            </form>
          )}
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0d0d12] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Reset Credentials</h3>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {forgotSent ? (
              <div className="space-y-3">
                <p className="text-sm text-emerald-400">
                  Recovery instructions sent to <span className="font-medium text-white">{forgotEmail}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full h-11 rounded-xl bg-red-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-zinc-400">Enter your registered Gmail address to recover your username or reset password.</p>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 py-3 text-sm text-white focus:border-red-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (forgotEmail.trim()) setForgotSent(true);
                  }}
                  className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Send Recovery Link
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rules & Policy Modal */}
      {showPolicyModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0d0d12] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-red-500" />
                <h3 className="text-lg font-semibold text-white">Rules, Regulations &amp; Policy</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-300 leading-relaxed max-h-72 overflow-y-auto pr-1">
              <li>1. Only mobile players are permitted unless a match explicitly states PC/Emulator allowed.</li>
              <li>2. Screen recording from entering Room ID until match start is mandatory for refund claims.</li>
              <li>3. Any hack, panel, script, or team-up results in permanent account suspension.</li>
              <li>4. Wallet withdrawals are processed to verified bKash/Nagad/Rocket numbers within 30 minutes.</li>
            </ul>
            <button
              type="button"
              onClick={() => {
                setAgreePolicy(true);
                setShowPolicyModal(false);
              }}
              className="w-full h-11 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer"
            >
              Accept Rules &amp; Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
