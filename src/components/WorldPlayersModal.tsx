import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Crown,
  Globe,
  GripHorizontal,
  MessageSquare,
  RefreshCw,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { defaultRegionForZone, sortWorldPlayers } from '../firebase';
import { useDraggablePanel } from '../hooks/useDraggablePanel';
import { FriendEntry, GroupType, PlayerRole, RoomPlayerEntry } from '../game/types';

interface WorldPlayersModalProps {
  isOpen: boolean;
  onClose: () => void;
  myUid: string;
  players: RoomPlayerEntry[];
  friends: FriendEntry[];
  onRefresh: () => Promise<void>;
  onAddFriend: (name: string) => Promise<string | void>;
  onWhisperPlayer: (target: { uid: string; username: string }) => Promise<void> | void;
  onInviteToGroup: (target: { uid: string; username: string }, groupType: GroupType) => Promise<void>;
  onBlockPlayer: (target: { uid: string; username: string; role?: PlayerRole }) => Promise<void>;
}

export const WorldPlayersModal: React.FC<WorldPlayersModalProps> = ({
  isOpen,
  onClose,
  myUid,
  players,
  friends,
  onRefresh,
  onAddFriend,
  onWhisperPlayer,
  onInviteToGroup,
  onBlockPlayer,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  const sortedPlayers = useMemo(() => sortWorldPlayers(players), [players]);
  const friendUids = useMemo(() => new Set(friends.map((f) => f.uid)), [friends]);

  useEffect(() => {
    if (!isOpen) {
      setStatusMsg(null);
      return;
    }
    void onRefreshRef.current();
    const timer = window.setInterval(() => {
      void onRefreshRef.current();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = window.setTimeout(() => {
      setStatusMsg(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [statusMsg]);

  if (!isOpen) return null;

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const runAction = async (fn: () => Promise<string | void> | void, successText?: string) => {
    setStatusMsg(null);
    try {
      const customText = await fn();
      const msg = typeof customText === 'string' && customText ? customText : successText;
      if (msg) {
        setStatusMsg({ text: msg, isError: false });
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Action failed.',
        isError: true,
      });
    }
  };

  return (
    <div
      ref={panelRef}
      style={containerStyle}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-40 w-[520px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] bg-[#131622]/96 border border-[#323a52] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Draggable Header */}
      <div
        onMouseDown={onHeaderMouseDown}
        title="Click and drag to move window"
        className="flex items-center justify-between px-4 py-3 border-b border-[#252b3d] bg-[#0f121c] cursor-move select-none"
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-slate-500" />
          <Globe className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">World Roster</h2>
          <span className="text-xs font-mono text-emerald-300 tabular-nums">
            {sortedPlayers.length} Online
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="px-2.5 py-1 text-[11px] font-mono bg-[#181c2b] hover:bg-[#22283d] border border-[#323a52] text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white hover:bg-[#1e2436] cursor-pointer"
            aria-label="Close World Players"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-4 py-2 border-b border-[#202638] bg-[#10131e] text-[11px] font-mono text-slate-400 flex items-center justify-between">
        <span>Priority: Admin · VIP · Players</span>
        <span>Live Sync · 5s</span>
      </div>

      {statusMsg && (
        <div
          className={`mx-4 mt-3 text-xs font-mono px-2.5 py-1.5 border ${
            statusMsg.isError
              ? 'bg-red-950/60 border-red-700 text-red-200'
              : 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Sorted Online Player List (full names always visible) */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
        {sortedPlayers.length === 0 ? (
          <div className="py-10 text-center text-xs font-mono text-slate-400">
            No active players found right now. Click Refresh to sync.
          </div>
        ) : (
          sortedPlayers.map((p) => {
            const isSelf = p.uid === myUid;
            const isFriend = friendUids.has(p.uid);
            const regionLabel = p.region || defaultRegionForZone(p.zone);

            return (
              <div
                key={p.uid}
                className={`px-3 py-2.5 border space-y-2 ${
                  p.role === 'admin'
                    ? 'bg-amber-950/20 border-amber-500/45'
                    : p.role === 'vip'
                    ? 'bg-cyan-950/20 border-cyan-500/40'
                    : 'bg-[#0d1018] border-[#242a3d]'
                }`}
              >
                {/* Row 1: Full Player Name + Role + Region (never truncated) */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {p.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-300 shrink-0">
                        <Crown className="w-3.5 h-3.5 text-yellow-400" />
                        ADMIN
                      </span>
                    )}
                    {p.role === 'vip' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-cyan-300 shrink-0">
                        <Sparkles className="w-3 h-3 text-cyan-400" />
                        VIP
                      </span>
                    )}
                    <span
                      className={`text-sm font-semibold whitespace-nowrap ${
                        p.role === 'admin'
                          ? 'text-yellow-200'
                          : p.role === 'vip'
                          ? 'text-cyan-200'
                          : isSelf
                          ? 'text-emerald-300'
                          : 'text-slate-100'
                      }`}
                    >
                      {p.username}
                      {isSelf ? ' (You)' : ''}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-sky-300 shrink-0">
                    {regionLabel}
                  </span>
                </div>

                {/* Row 2: Clean Action Bar */}
                {!isSelf && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1c2233]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        title="Whisper Player"
                        onClick={() =>
                          void runAction(() => onWhisperPlayer({ uid: p.uid, username: p.username }))
                        }
                        className="px-2 py-1 text-[11px] font-mono bg-fuchsia-950/65 hover:bg-fuchsia-900 text-fuchsia-200 border border-fuchsia-700/75 flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3" />
                        Whisper
                      </button>

                      {isFriend ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 px-1.5">
                          <Check className="w-3 h-3" />
                          Friend
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(
                              () => onAddFriend(p.username),
                              `Friend request sent to ${p.username}!`
                            )
                          }
                          className="px-2 py-1 text-[11px] font-mono bg-sky-950/65 hover:bg-sky-900 text-sky-200 border border-sky-700/75 flex items-center gap-1 cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" />
                          Add Friend
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            () => onInviteToGroup({ uid: p.uid, username: p.username }, 'party'),
                            `Sent Party invite to ${p.username}.`
                          )
                        }
                        className="px-2 py-1 text-[11px] font-mono bg-emerald-950/65 hover:bg-emerald-900 text-emerald-200 border border-emerald-700/75 cursor-pointer"
                      >
                        Party
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void runAction(
                            () => onInviteToGroup({ uid: p.uid, username: p.username }, 'raid'),
                            `Sent Raid invite to ${p.username}.`
                          )
                        }
                        className="px-2 py-1 text-[11px] font-mono bg-amber-950/65 hover:bg-amber-900 text-amber-200 border border-amber-700/75 cursor-pointer"
                      >
                        Raid
                      </button>
                    </div>

                    <button
                      type="button"
                      title="Block Player"
                      onClick={() =>
                        void runAction(
                          () => onBlockPlayer({ uid: p.uid, username: p.username, role: p.role }),
                          `Blocked ${p.username}.`
                        )
                      }
                      className="p-1 text-red-400 hover:text-red-200 hover:bg-red-950/60 border border-transparent hover:border-red-800 cursor-pointer shrink-0"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

