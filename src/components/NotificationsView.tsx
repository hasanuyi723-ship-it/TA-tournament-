import React, { useState } from 'react';
import { ArrowLeft, Megaphone } from 'lucide-react';
import type { NotificationItem } from '../types';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onBack: () => void;
}

type NotifTab = 'all' | 'app' | 'matches' | 'yours';

export const NotificationsView: React.FC<NotificationsViewProps> = ({ notifications, onBack }) => {
  const [tab, setTab] = useState<NotifTab>('all');

  const filtered =
    tab === 'all' ? notifications : notifications.filter((n) => (n.category || 'app') === tab);

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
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
        <h1 className="text-lg sm:text-xl font-bold tracking-wider text-white uppercase">NOTIFICATIONS</h1>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 border-b border-zinc-900">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'app', label: 'App' },
            { id: 'matches', label: 'Matches' },
            { id: 'yours', label: 'Yours' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative py-3 text-sm font-semibold text-center transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.label}
              {active && <span className="absolute left-6 right-6 bottom-0 h-0.5 rounded-full bg-[#ef1010]" />}
            </button>
          );
        })}
      </div>

      {/* Notification Cards */}
      <div className="space-y-3.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-10 text-center text-sm text-zinc-400">
            No notifications in this category yet.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className="rounded-2xl border border-zinc-800/80 bg-[#08080c] p-4 sm:p-5 flex items-start gap-3.5"
            >
              <div className="w-11 h-11 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-white leading-snug">{n.title}</h2>
                  {!n.read && <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />}
                </div>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{n.body}</p>
                <div className="text-[11px] font-mono-num text-zinc-500 pt-0.5">{n.timeAgo}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
