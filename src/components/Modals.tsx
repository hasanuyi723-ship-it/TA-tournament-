import React, { useState } from 'react';
import { Bell, CheckCircle2, Headphones, Send, Wallet, X } from 'lucide-react';
import type { NotificationItem, User } from '../types';

interface WalletModalProps {
  user: User;
  initialTab?: 'deposit' | 'withdraw';
  onClose: () => void;
  onDeposit: (amount: number, method: string, accountNumber: string, trxId: string) => Promise<void>;
  onWithdraw: (amount: number, method: string, accountNumber: string) => Promise<void>;
}

const PAYMENT_METHODS = ['bKash', 'Nagad', 'Rocket'];

export const WalletModal: React.FC<WalletModalProps> = ({
  user,
  initialTab = 'deposit',
  onClose,
  onDeposit,
  onWithdraw,
}) => {
  const [tab, setTab] = useState<'deposit' | 'withdraw'>(initialTab);
  const [method, setMethod] = useState('bKash');
  const [amount, setAmount] = useState(tab === 'deposit' ? '100' : '50');
  const [accountNumber, setAccountNumber] = useState(user.phone);
  const [trxId, setTrxId] = useState('TA9K20M');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDoneMsg(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid amount.');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'deposit') {
        await onDeposit(num, method, accountNumber, trxId);
        setDoneMsg(`${num} TK added to your TA TOUR wallet via ${method}.`);
      } else {
        await onWithdraw(num, method, accountNumber);
        setDoneMsg(`Withdrawal request for ${num} TK submitted to ${method} (${accountNumber}).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-red-900/60 bg-[#0b0b0f] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-red-500" />
            <h3 className="text-lg font-bold text-white">TA TOUR Wallet · ৳ {user.balance}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#060608] border border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setTab('deposit');
              setError(null);
              setDoneMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
              tab === 'deposit' ? 'bg-[#ef1010] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Add Money
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('withdraw');
              setError(null);
              setDoneMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
              tab === 'withdraw' ? 'bg-[#ef1010] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Withdraw
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2">Payment Method</label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                    method === m
                      ? 'border-red-500 bg-red-950/40 text-white'
                      : 'border-zinc-800 bg-[#070709] text-zinc-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {tab === 'deposit' && (
            <div className="rounded-xl border border-zinc-800 bg-[#070709] p-3 text-xs text-zinc-300 space-y-1">
              <div>
                Send Money ({method} Personal): <span className="font-mono-num text-amber-300 font-bold">01700-924810</span>
              </div>
              <div className="text-zinc-400">Quick amounts:</div>
              <div className="flex gap-2 pt-1">
                {[50, 100, 200, 500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 font-mono-num text-xs text-white cursor-pointer"
                  >
                    ৳{preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Amount (TK)</label>
            <input
              type="number"
              min={tab === 'deposit' ? 10 : 50}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 py-3 text-sm font-mono-num text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">{method} Number</label>
            <input
              type="tel"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 py-3 text-sm font-mono-num text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          {tab === 'deposit' && (
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Transaction ID (TrxID)</label>
              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 py-3 text-sm font-mono-num text-white focus:border-red-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-700/60 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {doneMsg && (
            <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{doneMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Processing...' : tab === 'deposit' ? 'Verify & Add Money' : 'Request Withdrawal'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface SupportModalProps {
  onClose: () => void;
}

export const SupportModal: React.FC<SupportModalProps> = ({ onClose }) => {
  const [subject, setSubject] = useState('Room / Match Issue');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, message }),
      });
      const data = await res.json();
      setReply(data.reply || 'Support ticket submitted.');
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-red-900/60 bg-[#0b0b0f] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Headphones className="w-5 h-5 text-red-500" />
            <h3 className="text-lg font-bold text-white">TA TOUR Customer Support</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSend} className="space-y-3">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 py-3 text-sm text-white focus:border-red-500 focus:outline-none"
          >
            <option value="Room / Match Issue">Room / Match Issue</option>
            <option value="Deposit / Withdraw">Deposit / Withdraw</option>
            <option value="Hacker Report (With Screen Record)">Hacker Report (With Screen Record)</option>
            <option value="Account / Other Issue">Account / Other Issue</option>
          </select>

          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your issue with Match #ID or TrxID..."
            className="w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />

          {reply && (
            <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 p-3 text-xs text-emerald-200 leading-relaxed">
              {reply}
            </div>
          )}

          <button
            type="submit"
            disabled={sending || !message.trim()}
            className="w-full h-11 rounded-xl bg-[#ef1010] hover:bg-red-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending...' : 'Send to Support'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

interface NotificationsModalProps {
  notifications: NotificationItem[];
  onClose: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({ notifications, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0b0b0f] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-red-500" />
            <h3 className="text-lg font-bold text-white">Notifications</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-zinc-800/80">
          {notifications.length === 0 ? (
            <p className="text-sm text-zinc-400 py-6 text-center">No notifications right now.</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{n.title}</span>
                  <span className="text-[11px] text-zinc-500 shrink-0">{n.timeAgo}</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">{n.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
