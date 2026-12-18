import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Crown,
  GripHorizontal,
  MessageSquare,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Swords,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { defaultRegionForZone } from '../firebase';
import { useDraggablePanel } from '../hooks/useDraggablePanel';
import {
  BlockedPlayerEntry,
  FriendEntry,
  FriendRequest,
  GroupInvite,
  GroupType,
  PlayerGroup,
  PlayerRole,
  RoomPlayerEntry,
} from '../game/types';

interface FriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  myUid: string;
  friends: FriendEntry[];
  blocked: BlockedPlayerEntry[];
  worldPlayers: RoomPlayerEntry[];
  partyGroup: PlayerGroup | null;
  raidGroup: PlayerGroup | null;
  pendingInvites: GroupInvite[];
  pendingFriendRequests: FriendRequest[];
  onAddFriend: (name: string) => Promise<string | void>;
  onRemoveFriend: (uid: string) => Promise<void>;
  onBlockPlayer: (target: string | { uid: string; username: string; role?: PlayerRole }) => Promise<void>;
  onUnblockPlayer: (uid: string) => Promise<void>;
  onInviteToGroup: (
    target: string | { uid: string; username: string },
    groupType: GroupType
  ) => Promise<void>;
  onRespondInvite: (invite: GroupInvite, accept: boolean) => Promise<void>;
  onRespondFriendRequest: (req: FriendRequest, accept: boolean) => Promise<void>;
  onWhisperPlayer: (target: { uid: string; username: string }) => void;
  onLeaveGroup: (group: PlayerGroup) => Promise<void>;
  onKickMember: (group: PlayerGroup, targetUid: string) => Promise<void>;
}

function RoleTag({ role }: { role: PlayerRole }) {
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-amber-300 shrink-0">
        <Crown className="w-3 h-3 text-yellow-400" />
        ADMIN
      </span>
    );
  }
  if (role === 'vip') {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-cyan-300 shrink-0">
        <Sparkles className="w-3 h-3 text-cyan-400" />
        VIP
      </span>
    );
  }
  return null;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  isOpen,
  onClose,
  myUid,
  friends,
  blocked,
  worldPlayers,
  partyGroup,
  raidGroup,
  pendingInvites,
  pendingFriendRequests,
  onAddFriend,
  onRemoveFriend,
  onBlockPlayer,
  onUnblockPlayer,
  onInviteToGroup,
  onRespondInvite,
  onRespondFriendRequest,
  onWhisperPlayer,
  onLeaveGroup,
  onKickMember,
}) => {
  const [targetName, setTargetName] = useState('');
  const [activeTab, setActiveTab] = useState<'friends' | 'groups' | 'blocked'>('friends');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  const onlineByUid = useMemo(() => {
    const map = new Map<string, RoomPlayerEntry>();
    for (const p of worldPlayers) {
      map.set(p.uid, p);
    }
    return map;
  }, [worldPlayers]);

  useEffect(() => {
    if (!isOpen) {
      setStatusMsg(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = window.setTimeout(() => {
      setStatusMsg(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [statusMsg]);

  if (!isOpen) return null;

  const runAction = async (fn: () => Promise<string | void>, successText?: string) => {
    if (busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const customText = await fn();
      const msg = typeof customText === 'string' && customText ? customText : successText;
      if (msg) {
        setStatusMsg({ text: msg, isError: false });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed.';
      setStatusMsg({ text: msg, isError: true });
    } finally {
      setBusy(false);
    }
  };

  const renderGroupCard = (group: PlayerGroup | null, label: string, maxMembers: number) => {
    if (!group) {
      return (
        <div className="bg-[#0d1018] border border-[#242a3d] p-3 text-xs font-mono text-slate-400">
          No active {label}.
        </div>
      );
    }
    const amLeader = group.leaderUid === myUid;
    return (
      <div className="bg-[#0d1018] border border-[#2b3248] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 border-b border-[#202638] pb-2">
          <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-100 tabular-nums">
            <span>
              {label} · {group.members.length}/{maxMembers} ·
            </span>
            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400 shrink-0" />
            <span>{group.leaderName}</span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => onLeaveGroup(group), `Left ${label.toLowerCase()}.`)}
            className="px-2.5 py-1 text-[11px] font-mono bg-red-950/60 border border-red-700/70 text-red-200 hover:bg-red-900/70 cursor-pointer whitespace-nowrap"
          >
            {amLeader && group.members.length === 1 ? 'Disband' : 'Leave'}
          </button>
        </div>
        <div className="space-y-1 max-h-44 overflow-y-auto">
          {group.members.map((m) => (
            <div
              key={m.uid}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#121624] border border-[#22283a] text-xs font-mono"
            >
              <div className="flex items-center gap-2">
                {m.uid === group.leaderUid && (
                  <span
                    title={group.type === 'raid' ? 'Raid Leader' : 'Party Leader'}
                    className="inline-flex shrink-0"
                  >
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                  </span>
                )}
                <RoleTag role={m.role} />
                <span className={m.uid === myUid ? 'text-emerald-300 font-semibold' : 'text-slate-100'}>
                  {m.username}
                </span>
              </div>
              {amLeader && m.uid !== myUid && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(() => onKickMember(group, m.uid), `Removed ${m.username}.`)}
                  className="px-2 py-0.5 text-[10px] bg-red-950/60 border border-red-800 text-red-200 hover:bg-red-900/70 cursor-pointer"
                >
                  Kick
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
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
          <Users className="w-4 h-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">Friends &amp; Groups</h2>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {friends.length} Friends · {blocked.length} Blocked
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white hover:bg-[#1e2436] cursor-pointer"
          aria-label="Close Friends Modal"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Name Lookup + Direct Social Actions */}
      <div className="p-3.5 border-b border-[#252b3d] bg-[#10131e] space-y-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <input
            type="text"
            value={targetName}
            maxLength={16}
            onChange={(e) => setTargetName(e.target.value)}
            placeholder="Enter player name..."
            className="flex-1 min-w-[160px] bg-[#0b0d14] border border-[#323a52] focus:border-sky-400 outline-none px-3 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-500"
          />
          <button
            type="button"
            disabled={busy || !targetName.trim()}
            onClick={() =>
              void runAction(async () => {
                const clean = targetName.trim();
                const msg = await onAddFriend(clean);
                setTargetName('');
                return msg || `Friend request sent to ${clean}!`;
              })
            }
            className="px-2.5 py-1.5 text-xs font-medium bg-sky-700 hover:bg-sky-600 disabled:opacity-40 text-white border border-sky-500 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Friend
          </button>
          <button
            type="button"
            disabled={busy || !targetName.trim()}
            onClick={() =>
              void runAction(async () => {
                const clean = targetName.trim();
                await onInviteToGroup(clean, 'party');
                setTargetName('');
              }, `Sent Party invite to ${targetName.trim()}!`)
            }
            className="px-2.5 py-1.5 text-xs font-medium bg-emerald-800 hover:bg-emerald-700 disabled:opacity-40 text-white border border-emerald-600 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5" />
            Party
          </button>
          <button
            type="button"
            disabled={busy || !targetName.trim()}
            onClick={() =>
              void runAction(async () => {
                const clean = targetName.trim();
                await onInviteToGroup(clean, 'raid');
                setTargetName('');
              }, `Sent Raid invite to ${targetName.trim()}!`)
            }
            className="px-2.5 py-1.5 text-xs font-medium bg-amber-800 hover:bg-amber-700 disabled:opacity-40 text-white border border-amber-600 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Swords className="w-3.5 h-3.5" />
            Raid
          </button>
          <button
            type="button"
            disabled={busy || !targetName.trim()}
            onClick={() =>
              void runAction(async () => {
                const clean = targetName.trim();
                await onBlockPlayer(clean);
                setTargetName('');
              }, `Blocked ${targetName.trim()}.`)
            }
            title="Block Player"
            className="px-2 py-1.5 text-xs font-medium bg-red-950 hover:bg-red-900 disabled:opacity-40 text-red-200 border border-red-700 flex items-center gap-1 cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" />
          </button>
        </div>

        {statusMsg && (
          <div
            className={`text-xs font-mono px-2.5 py-1.5 border ${
              statusMsg.isError
                ? 'bg-red-950/60 border-red-700 text-red-200'
                : 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Pending Incoming Friend Requests & Group Invites */}
        {(pendingFriendRequests.length > 0 || pendingInvites.length > 0) && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-mono font-semibold text-amber-300">
              Pending Requests ({pendingFriendRequests.length + pendingInvites.length})
            </div>
            {pendingFriendRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#161a28] border border-sky-500/60 text-xs font-mono"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <RoleTag role={req.fromRole} />
                  <span className="text-slate-100">
                    {req.fromUsername} sent you a Friend Request
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        () => onRespondFriendRequest(req, true),
                        `You and ${req.fromUsername} are now friends!`
                      )
                    }
                    className="px-2.5 py-1 bg-sky-700 hover:bg-sky-600 text-white border border-sky-500 flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction(() => onRespondFriendRequest(req, false))}
                    className="px-2.5 py-1 bg-[#1e2334] hover:bg-[#2a3147] text-slate-300 border border-[#3a425c] cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#161a28] border border-amber-500/60 text-xs font-mono"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <RoleTag role={inv.fromRole} />
                  <span className="text-slate-100">
                    {inv.fromUsername} invited you to {inv.groupType === 'raid' ? 'Raid Group' : 'Party'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        () => onRespondInvite(inv, true),
                        `Joined ${inv.fromUsername}'s ${inv.groupType}!`
                      )
                    }
                    className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500 flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction(() => onRespondInvite(inv, false))}
                    className="px-2.5 py-1 bg-[#1e2334] hover:bg-[#2a3147] text-slate-300 border border-[#3a425c] cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 px-4 pt-2 border-b border-[#252b3d] bg-[#10131e]">
        {(
          [
            { id: 'friends', label: `Friends (${friends.length})` },
            { id: 'groups', label: 'Active Group' },
            { id: 'blocked', label: `Blocked (${blocked.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-2 text-xs font-mono border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === t.id
                ? 'border-sky-400 text-sky-200 bg-[#171b29]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2 bg-[#131622]">
        {activeTab === 'friends' && (
          <>
            {friends.length === 0 ? (
              <div className="py-10 text-center text-xs font-mono text-slate-400">
                Your friends list is empty. Type a player's name above to send a friend request!
              </div>
            ) : (
              friends.map((f) => {
                const online = onlineByUid.get(f.uid);
                const displayName = online?.username ?? f.username;
                return (
                  <div
                    key={f.uid}
                    className="px-3 py-2.5 bg-[#0d1018] border border-[#242a3d] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <RoleTag role={online?.role ?? f.role} />
                        <span className="text-sm font-semibold text-slate-100 whitespace-nowrap">
                          {displayName}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-mono shrink-0 ${
                          online ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {online ? `Online · ${online.region || defaultRegionForZone(online.zone)}` : 'Offline'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1c2233]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          disabled={busy}
                          title="Whisper Friend"
                          onClick={() => onWhisperPlayer({ uid: f.uid, username: displayName })}
                          className="px-2 py-1 text-[11px] font-mono bg-fuchsia-950/65 hover:bg-fuchsia-900 text-fuchsia-200 border border-fuchsia-700/75 flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          Whisper
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              () => onInviteToGroup({ uid: f.uid, username: displayName }, 'party'),
                              `Sent Party invite to ${displayName}.`
                            )
                          }
                          className="px-2 py-1 text-[11px] font-mono bg-emerald-950/65 hover:bg-emerald-900 text-emerald-200 border border-emerald-700/75 cursor-pointer"
                        >
                          Party
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              () => onInviteToGroup({ uid: f.uid, username: displayName }, 'raid'),
                              `Sent Raid invite to ${displayName}.`
                            )
                          }
                          className="px-2 py-1 text-[11px] font-mono bg-amber-950/65 hover:bg-amber-900 text-amber-200 border border-amber-700/75 cursor-pointer"
                        >
                          Raid
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          title="Remove Friend"
                          onClick={() =>
                            void runAction(
                              () => onRemoveFriend(f.uid),
                              `Removed ${displayName} from friends.`
                            )
                          }
                          className="px-2 py-1 text-[11px] font-mono bg-[#1a1f2e] hover:bg-[#252c42] text-slate-300 border border-[#323a52] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        title="Block Player"
                        onClick={() =>
                          void runAction(
                            () => onBlockPlayer({ uid: f.uid, username: displayName, role: f.role }),
                            `Blocked ${displayName}.`
                          )
                        }
                        className="p-1 text-red-400 hover:text-red-200 hover:bg-red-950/60 border border-transparent hover:border-red-800 cursor-pointer shrink-0"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {activeTab === 'groups' && (
          <div className="space-y-3">
            {partyGroup ? (
              renderGroupCard(partyGroup, 'Party', 6)
            ) : raidGroup ? (
              renderGroupCard(raidGroup, 'Raid Group', 25)
            ) : (
              <div className="bg-[#0d1018] border border-[#242a3d] p-4 text-xs font-mono text-slate-400 space-y-1.5">
                <div className="text-slate-200 font-semibold">No Active Party or Raid Group</div>
                <div>
                  You can belong to either a Party (up to 6 players) or a Raid Group (up to 25 players) at a time.
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'blocked' && (
          <>
            {blocked.length === 0 ? (
              <div className="py-10 text-center text-xs font-mono text-slate-400">
                No blocked players.
              </div>
            ) : (
              blocked.map((b) => (
                <div
                  key={b.uid}
                  className="flex items-center justify-between gap-3 px-3 py-2 bg-[#0d1018] border border-[#242a3d]"
                >
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-200">
                    <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                    <span>{b.username}</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(() => onUnblockPlayer(b.uid), `Unblocked ${b.username}.`)
                    }
                    className="px-2.5 py-1 text-[11px] font-mono bg-[#1a1f2e] hover:bg-[#252c42] text-slate-200 border border-[#323a52] flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Unblock
                  </button>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
};

