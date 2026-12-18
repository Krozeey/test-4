import React, { useMemo } from 'react';
import { Crown, Sparkles, Users } from 'lucide-react';
import { defaultRegionForZone, sortWorldPlayers } from '../firebase';
import { CLASSES } from '../game/classes';
import { ClassId, PlayerRole, RoomPlayerEntry } from '../game/types';

interface TabPlayerListOverlayProps {
  isOpen: boolean;
  myUid: string;
  myEntry: RoomPlayerEntry | null;
  players: RoomPlayerEntry[];
  clockMs: number;
  useLocalTime: boolean;
}

function formatOverlayClock(ms: number, useLocalTime: boolean): string {
  try {
    const str = new Intl.DateTimeFormat('en-GB', {
      timeZone: useLocalTime ? undefined : 'Europe/London',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(ms);
    return useLocalTime ? `LOCAL ${str}` : `UK ${str}`;
  } catch {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  }
}

function rankBadge(role: PlayerRole): {
  label: string;
  cls: string;
  nameCls: string;
  icon: React.ReactNode;
} {
  if (role === 'admin') {
    return {
      label: 'ADMIN',
      cls: 'bg-amber-950/80 border-amber-400/70 text-amber-300',
      nameCls: 'text-amber-200 font-bold',
      icon: <Crown className="w-3 h-3 text-amber-400" />,
    };
  }
  if (role === 'vip') {
    return {
      label: 'VIP',
      cls: 'bg-purple-950/80 border-purple-400/70 text-purple-300',
      nameCls: 'text-purple-200 font-semibold',
      icon: <Sparkles className="w-3 h-3 text-purple-300" />,
    };
  }
  return {
    label: 'PLAYER',
    cls: 'bg-[#171b28] border-[#2d3448] text-slate-400',
    nameCls: 'text-slate-100',
    icon: null,
  };
}

export const TabPlayerListOverlay: React.FC<TabPlayerListOverlayProps> = ({
  isOpen,
  myUid,
  myEntry,
  players,
  clockMs,
  useLocalTime,
}) => {
  const rows = useMemo(() => {
    const merged = new Map<string, RoomPlayerEntry>();
    for (const p of sortWorldPlayers(players)) {
      merged.set(p.uid, p);
    }
    if (myEntry) {
      merged.set(myEntry.uid, myEntry);
    }
    const list = Array.from(merged.values());
    list.sort((a, b) => {
      if (a.uid === myUid && b.uid !== myUid) return -1;
      if (b.uid === myUid && a.uid !== myUid) return 1;
      return 0;
    });
    const local = list.filter((p) => p.uid === myUid);
    const others = sortWorldPlayers(list.filter((p) => p.uid !== myUid));
    return [...local, ...others];
  }, [players, myEntry, myUid]);

  if (!isOpen) return null;

  return (
    <div className="fixed left-0 top-0 bottom-0 right-[300px] z-30 pointer-events-none flex items-center justify-center p-4 bg-black/35">
      <div className="w-[576px] max-w-full bg-[#0d1018]/94 border border-[#36405c] shadow-2xl overflow-hidden">
        {/* Top Banner */}
        <div className="px-3 py-2.5 bg-[#090b11] border-b border-[#262d42] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-bold tracking-wide text-white">
              Realm of Pixelmancers
            </span>
            <span className="text-xs font-mono text-emerald-300 tabular-nums">
              · {rows.length} Online
            </span>
          </div>
          <div className="text-[11px] font-mono text-sky-300 tabular-nums">
            {formatOverlayClock(clockMs, useLocalTime)}
          </div>
        </div>

        {/* Column Header */}
        <div className="grid grid-cols-[68px_minmax(96px,1.05fr)_minmax(96px,1fr)_minmax(86px,0.9fr)_68px_minmax(88px,0.95fr)] gap-1.5 px-3 py-1.5 bg-[#121622] border-b border-[#23293c] text-[10px] font-mono uppercase tracking-wider text-slate-400">
          <span>Rank</span>
          <span>Player</span>
          <span>Hero</span>
          <span>Professions</span>
          <span className="text-right">Gold</span>
          <span className="text-right">Region</span>
        </div>

        {/* Player Rows */}
        <div className="max-h-[58vh] overflow-hidden divide-y divide-[#1b2030]">
          {rows.slice(0, 18).map((p) => {
            const isMe = p.uid === myUid;
            const rank = rankBadge(p.role);
            const clsName = p.classId && CLASSES[p.classId as ClassId] ? CLASSES[p.classId as ClassId].name : '—';
            const heroLabel = p.level ? `Lv ${p.level} ${clsName}` : clsName !== '—' ? clsName : 'Active';
            const regionLabel = p.region || defaultRegionForZone(p.zone);

            return (
              <div
                key={p.uid}
                className={`grid grid-cols-[68px_minmax(96px,1.05fr)_minmax(96px,1fr)_minmax(86px,0.9fr)_68px_minmax(88px,0.95fr)] gap-1.5 px-3 py-1.5 items-center text-xs ${
                  isMe ? 'bg-sky-950/35' : ''
                }`}
              >
                <div>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono border ${rank.cls}`}
                  >
                    {rank.icon}
                    {rank.label}
                  </span>
                </div>

                <div className={`truncate font-mono ${rank.nameCls}`}>
                  {p.username}
                  {isMe && (
                    <span className="ml-1.5 text-[10px] text-sky-400 font-normal">(You)</span>
                  )}
                </div>

                <div className="text-[11px] font-mono text-slate-200 truncate tabular-nums">
                  {heroLabel}
                </div>

                <div className="text-[10px] font-mono text-teal-300 truncate tabular-nums">
                  {p.profs && p.profs.length > 0 ? p.profs : 'None'}
                </div>

                <div className="text-[11px] font-mono text-amber-300 text-right tabular-nums">
                  {typeof p.gold === 'number' ? `${p.gold.toLocaleString()}g` : '—'}
                </div>

                <div className="text-[11px] font-mono text-emerald-300 text-right truncate">
                  {regionLabel}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-1.5 bg-[#090b11] border-t border-[#262d42] flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>Sorted: You · Admin · VIP · Players</span>
          <span>Release [TAB] to close</span>
        </div>
      </div>
    </div>
  );
};
