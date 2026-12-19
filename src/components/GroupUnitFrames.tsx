import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Crown,
  LogOut,
  MessageSquare,
  Navigation,
  Shield,
  Sparkles,
  Star,
  Swords,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { defaultRegionForZone } from '../firebase';
import { getSpriteBank } from '../game/sprites';
import {
  ClassId,
  FriendRequest,
  GroupInvite,
  GroupMember,
  HudSnapshot,
  PlayerGroup,
  RemotePlayerVitals,
  RoomPlayerEntry,
  TradeSession,
} from '../game/types';

interface GroupUnitFramesProps {
  myUid: string;
  hud: HudSnapshot;
  partyGroup: PlayerGroup | null;
  raidGroup: PlayerGroup | null;
  pendingInvites: GroupInvite[];
  pendingFriendRequests: FriendRequest[];
  pendingIncomingTrades?: TradeSession[];
  worldPlayers: RoomPlayerEntry[];
  onRespondInvite: (invite: GroupInvite, accept: boolean) => Promise<void>;
  onRespondFriendRequest: (req: FriendRequest, accept: boolean) => Promise<void>;
  onRespondTrade?: (trade: TradeSession, accept: boolean) => Promise<void>;
  onWhisperMember: (member: GroupMember) => void;
  onTeleportMember: (member: GroupMember) => void;
  onTradeMember: (member: GroupMember) => void;
  onLeaveGroup: (group: PlayerGroup) => Promise<void>;
  onKickMember?: (group: PlayerGroup, member: GroupMember) => Promise<void>;
  onMakeLeader?: (group: PlayerGroup, member: GroupMember) => Promise<void>;
}

export const GroupUnitFrames: React.FC<GroupUnitFramesProps> = ({
  myUid,
  hud,
  partyGroup,
  raidGroup,
  pendingInvites,
  pendingFriendRequests,
  pendingIncomingTrades = [],
  worldPlayers,
  onRespondInvite,
  onRespondFriendRequest,
  onRespondTrade,
  onWhisperMember,
  onTeleportMember,
  onTradeMember,
  onLeaveGroup,
  onKickMember,
  onMakeLeader,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [groupContextKey, setGroupContextKey] = useState<string | null>(null);
  const [leavingGroupId, setLeavingGroupId] = useState<string | null>(null);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const remoteByUid = useMemo(() => {
    const map = new Map<string, RemotePlayerVitals>();
    for (const rv of hud.remoteVitals) {
      map.set(rv.uid, rv);
    }
    return map;
  }, [hud.remoteVitals]);

  const worldByUid = useMemo(() => {
    const map = new Map<string, RoomPlayerEntry>();
    for (const p of worldPlayers) {
      map.set(p.uid, p);
    }
    return map;
  }, [worldPlayers]);

  useEffect(() => {
    if (!selectedKey && !groupContextKey) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSelectedKey(null);
        setGroupContextKey(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedKey(null);
        setGroupContextKey(null);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedKey, groupContextKey]);

  useEffect(() => {
    if (!inviteError) return;
    const t = window.setTimeout(() => setInviteError(null), 5000);
    return () => window.clearTimeout(t);
  }, [inviteError]);

  if (
    pendingFriendRequests.length === 0 &&
    pendingInvites.length === 0 &&
    pendingIncomingTrades.length === 0 &&
    !partyGroup &&
    !raidGroup
  ) {
    return null;
  }

  const handleInviteDecision = async (inv: GroupInvite, accept: boolean) => {
    if (busyInviteId) return;
    setBusyInviteId(inv.id);
    setInviteError(null);
    try {
      await onRespondInvite(inv, accept);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not respond to invite.');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleFriendDecision = async (req: FriendRequest, accept: boolean) => {
    if (busyInviteId) return;
    setBusyInviteId(req.id);
    setInviteError(null);
    try {
      await onRespondFriendRequest(req, accept);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not respond to friend request.');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleTradeDecision = async (trade: TradeSession, accept: boolean) => {
    if (busyInviteId || !onRespondTrade) return;
    setBusyInviteId(trade.id);
    setInviteError(null);
    try {
      await onRespondTrade(trade, accept);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not respond to trade request.');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleLeaveGroup = async (group: PlayerGroup) => {
    if (leavingGroupId) return;
    setLeavingGroupId(group.id);
    setInviteError(null);
    setSelectedKey(null);
    setGroupContextKey(null);
    try {
      await onLeaveGroup(group);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not leave group.');
    } finally {
      setLeavingGroupId(null);
    }
  };

  const renderGroupPanel = (group: PlayerGroup, compactGrid: boolean) => {
    const isRaid = group.type === 'raid';
    const headerContextKey = `${group.id}:header`;
    const headerMenuOpen = groupContextKey === headerContextKey;
    return (
      <div key={group.id} className="space-y-1">
        <div className="relative pointer-events-auto w-fit">
          <div
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSelectedKey(null);
              setGroupContextKey((prev) => (prev === headerContextKey ? null : headerContextKey));
            }}
            onMouseDown={(e) => e.stopPropagation()}
            title={`Right-click to leave ${isRaid ? 'Raid' : 'Party'}`}
            className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-200 bg-[#090b10]/85 border border-[#2a3044] hover:border-slate-500 px-2 py-0.5 cursor-context-menu"
          >
            {isRaid ? (
              <Swords className="w-3 h-3 text-amber-400" />
            ) : (
              <Shield className="w-3 h-3 text-indigo-400" />
            )}
            <span>
              {isRaid ? 'RAID' : 'PARTY'} {group.members.length}/{isRaid ? 25 : 6}
            </span>
          </div>

          {headerMenuOpen && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
              className="absolute left-full top-0 ml-1.5 z-30 w-36 bg-[#121622] border border-[#3a435e] shadow-2xl p-1"
            >
              <button
                type="button"
                disabled={leavingGroupId === group.id}
                onClick={() => void handleLeaveGroup(group)}
                className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-red-200 hover:bg-red-950/70 border border-transparent hover:border-red-500/60 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3 h-3 text-red-400 shrink-0" />
                <span>{isRaid ? 'Leave Raid' : 'Leave Party'}</span>
              </button>
            </div>
          )}
        </div>

        <div
          className={
            compactGrid
              ? 'grid grid-cols-2 gap-1 max-w-[336px]'
              : 'flex flex-col gap-1 w-[178px]'
          }
        >
          {group.members.map((m) => {
            const isSelf = m.uid === myUid;
            const rv = !isSelf ? remoteByUid.get(m.uid) : undefined;
            const wp = !isSelf ? worldByUid.get(m.uid) : undefined;
            const activeClass: ClassId = isSelf
              ? hud.classId
              : rv?.classId ?? m.classId;
            const displayName = isSelf ? hud.username : rv?.username ?? wp?.username ?? m.username;
            const hp = isSelf ? hud.hp : rv?.hp ?? null;
            const maxHp = isSelf ? hud.totalStats.maxHp : rv?.maxHp ?? null;
            const mp = isSelf ? hud.mp : rv?.mp ?? null;
            const maxMp = isSelf ? hud.totalStats.maxMp : rv?.maxMp ?? null;
            const regionText = isSelf
              ? hud.regionLabel
              : rv?.region || wp?.region || (wp ? defaultRegionForZone(wp.zone) : 'Offline');

            const hpPct =
              hp !== null && maxHp !== null
                ? Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100))
                : 0;
            const mpPct =
              mp !== null && maxMp !== null
                ? Math.max(0, Math.min(100, (mp / Math.max(1, maxMp)) * 100))
                : 0;

            const hpColor =
              hpPct <= 30
                ? 'bg-red-500'
                : hpPct <= 60
                ? 'bg-amber-500'
                : 'bg-emerald-500';

            const menuKey = `${group.id}:${m.uid}`;
            const menuOpen = !isSelf && selectedKey === menuKey;
            const cardContextOpen = groupContextKey === menuKey;

            return (
              <div key={m.uid} className="relative pointer-events-auto">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGroupContextKey(null);
                    if (isSelf) return;
                    setSelectedKey((prev) => (prev === menuKey ? null : menuKey));
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedKey(null);
                    setGroupContextKey((prev) => (prev === menuKey ? null : menuKey));
                  }}
                  title={
                    isSelf
                      ? `Right-click to leave ${isRaid ? 'Raid' : 'Party'}`
                      : `Left-click for actions, right-click to leave ${isRaid ? 'Raid' : 'Party'}`
                  }
                  className={`w-full text-left flex items-center gap-1.5 bg-[#0b0e16]/88 border p-1 transition-colors ${
                    menuOpen || cardContextOpen
                      ? 'border-sky-400 bg-[#121827]/95'
                      : isSelf
                      ? 'border-[#282f44] hover:border-slate-500 cursor-context-menu'
                      : 'border-[#282f44] hover:border-sky-400/70 hover:bg-[#101522]/95 cursor-pointer'
                  }`}
                >
                  <div className="w-6 h-6 bg-[#07090e] border border-[#23293b] flex items-center justify-center shrink-0">
                    <img
                      src={sprites.dataUrls[`${activeClass}_down_0`]}
                      alt={activeClass}
                      className="w-5 h-5 pixelated"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono leading-none">
                      <div className="flex items-center gap-1 min-w-0">
                        {m.uid === group.leaderUid && (
                          <span
                            title={isRaid ? 'Raid Leader' : 'Party Leader'}
                            className="inline-flex shrink-0"
                          >
                            <Star className="w-2.5 h-2.5 text-yellow-400 fill-yellow-400" />
                          </span>
                        )}
                        {m.role === 'admin' && (
                          <Crown className="w-2.5 h-2.5 text-yellow-400 shrink-0" />
                        )}
                        <span
                          className={`truncate font-semibold ${
                            m.role === 'admin'
                              ? 'text-yellow-300'
                              : m.role === 'vip'
                              ? 'text-cyan-300'
                              : isSelf
                              ? 'text-emerald-300'
                              : 'text-slate-100'
                          }`}
                        >
                          {displayName}
                        </span>
                      </div>
                      {hp !== null && maxHp !== null && (
                        <span className="text-[9px] text-slate-300 tabular-nums shrink-0">
                          {hp}
                        </span>
                      )}
                    </div>

                    {hp !== null && maxHp !== null ? (
                      <>
                        <div className="h-1.5 w-full bg-[#07090e] overflow-hidden">
                          <div
                            className={`h-full ${hpColor} transition-all duration-100`}
                            style={{ width: `${hpPct}%` }}
                          />
                        </div>
                        <div className="h-1 w-full bg-[#07090e] overflow-hidden">
                          <div
                            className="h-full bg-blue-500 transition-all duration-100"
                            style={{ width: `${mpPct}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="text-[9px] font-mono text-slate-400 leading-none pt-0.5 truncate">
                        {regionText}
                      </div>
                    )}
                  </div>
                </button>

                {menuOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    className="absolute left-full top-0 ml-1.5 z-30 w-40 bg-[#121622] border border-[#3a435e] shadow-2xl p-1.5 space-y-1"
                  >
                    <div className="px-1.5 py-1 border-b border-[#23293c]">
                      <div className="text-[11px] font-mono font-semibold text-slate-100 truncate">
                        {displayName}
                      </div>
                      <div className="text-[10px] font-mono text-sky-300 truncate">
                        {regionText}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedKey(null);
                        onWhisperMember({ ...m, username: displayName });
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-fuchsia-200 hover:bg-fuchsia-950/70 border border-transparent hover:border-fuchsia-600/60 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3 text-fuchsia-400" />
                      Whisper
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedKey(null);
                        onTeleportMember({ ...m, username: displayName });
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-sky-200 hover:bg-sky-950/70 border border-transparent hover:border-sky-600/60 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3 text-sky-400" />
                      Teleport
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedKey(null);
                        onTradeMember({ ...m, username: displayName });
                      }}
                      className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-amber-200 hover:bg-amber-950/70 border border-transparent hover:border-amber-600/60 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3 text-amber-400" />
                      Trade
                    </button>
                    <div className="border-t border-[#23293c] pt-1">
                      <button
                        type="button"
                        disabled={leavingGroupId === group.id}
                        onClick={() => void handleLeaveGroup(group)}
                        className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-red-200 hover:bg-red-950/70 border border-transparent hover:border-red-500/60 cursor-pointer disabled:opacity-50"
                      >
                        <LogOut className="w-3 h-3 text-red-400" />
                        {isRaid ? 'Leave Raid' : 'Leave Party'}
                      </button>
                    </div>
                  </div>
                )}

                {cardContextOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    onContextMenu={(e) => e.preventDefault()}
                    className="absolute left-full top-0 ml-1.5 z-30 w-48 bg-[#121622] border border-[#3a435e] shadow-2xl p-1 space-y-0.5"
                  >
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => {
                          setGroupContextKey(null);
                          onTeleportMember({ ...m, username: displayName });
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-sky-200 hover:bg-sky-950/70 border border-transparent hover:border-sky-600/60 cursor-pointer"
                      >
                        <Navigation className="w-3 h-3 text-sky-400 shrink-0" />
                        <span>Teleport to Player</span>
                      </button>
                    )}
                    {!isSelf && group.leaderUid === myUid && onMakeLeader && (
                      <button
                        type="button"
                        onClick={() => {
                          setGroupContextKey(null);
                          void onMakeLeader(group, { ...m, username: displayName });
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-amber-200 hover:bg-amber-950/70 border border-transparent hover:border-amber-500/60 cursor-pointer"
                      >
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>{isRaid ? 'Make Raid Leader' : 'Make Party Leader'}</span>
                      </button>
                    )}
                    {!isSelf && group.leaderUid === myUid && onKickMember && (
                      <button
                        type="button"
                        onClick={() => {
                          setGroupContextKey(null);
                          void onKickMember(group, { ...m, username: displayName });
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-rose-200 hover:bg-rose-950/70 border border-transparent hover:border-rose-500/60 cursor-pointer"
                      >
                        <UserMinus className="w-3 h-3 text-rose-400 shrink-0" />
                        <span>{isRaid ? 'Kick from Raid' : 'Kick from Party'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={leavingGroupId === group.id}
                      onClick={() => void handleLeaveGroup(group)}
                      className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-red-200 hover:bg-red-950/70 border border-transparent hover:border-red-500/60 cursor-pointer disabled:opacity-50"
                    >
                      <LogOut className="w-3 h-3 text-red-400 shrink-0" />
                      <span>{isRaid ? 'Leave Raid' : 'Leave Party'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className="pointer-events-none select-none absolute top-[64px] left-3 z-20 space-y-2"
    >
      {(pendingFriendRequests.length > 0 || pendingInvites.length > 0 || pendingIncomingTrades.length > 0) && (
        <div className="space-y-1.5 w-[240px]">
          {pendingIncomingTrades.map((tr) => {
            const isBusy = busyInviteId === tr.id;
            return (
              <div
                key={tr.id}
                onMouseDown={(e) => e.stopPropagation()}
                className="pointer-events-auto bg-[#0f1422]/95 border border-yellow-400/85 shadow-2xl p-2 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono leading-tight">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  <span className="text-yellow-200 font-semibold">Trade Request</span>
                </div>
                <div className="text-[11px] font-mono text-slate-100 flex items-center gap-1 flex-wrap">
                  {tr.fromRole === 'admin' && (
                    <Crown className="w-3 h-3 text-yellow-400 shrink-0" />
                  )}
                  {tr.fromRole === 'vip' && (
                    <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                  )}
                  <span className="font-semibold text-white">{tr.fromUsername}</span>
                  <span className="text-slate-300">wants to trade with you</span>
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleTradeDecision(tr, true)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-mono font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white border border-emerald-400 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleTradeDecision(tr, false)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-mono bg-[#1b2133] hover:bg-[#272f47] disabled:opacity-50 text-slate-200 border border-[#3a425c] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Decline
                  </button>
                </div>
              </div>
            );
          })}
          {pendingFriendRequests.map((req) => {
            const isBusy = busyInviteId === req.id;
            return (
              <div
                key={req.id}
                onMouseDown={(e) => e.stopPropagation()}
                className="pointer-events-auto bg-[#0f1422]/95 border border-sky-400/85 shadow-2xl p-2 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono leading-tight">
                  <UserPlus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="text-sky-200 font-semibold">Friend Request</span>
                </div>
                <div className="text-[11px] font-mono text-slate-100 flex items-center gap-1 flex-wrap">
                  {req.fromRole === 'admin' && (
                    <Crown className="w-3 h-3 text-yellow-400 shrink-0" />
                  )}
                  {req.fromRole === 'vip' && (
                    <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                  )}
                  <span className="font-semibold text-white">{req.fromUsername}</span>
                  <span className="text-slate-300">wants to add you as a Friend</span>
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleFriendDecision(req, true)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-mono font-semibold bg-sky-700 hover:bg-sky-600 disabled:opacity-50 text-white border border-sky-400 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleFriendDecision(req, false)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-mono bg-[#1b2133] hover:bg-[#272f47] disabled:opacity-50 text-slate-200 border border-[#3a425c] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Decline
                  </button>
                </div>
              </div>
            );
          })}
          {pendingInvites.map((inv) => {
            const isRaidInvite = inv.groupType === 'raid';
            const isBusy = busyInviteId === inv.id;
            return (
              <div
                key={inv.id}
                onMouseDown={(e) => e.stopPropagation()}
                className="pointer-events-auto bg-[#0f1422]/95 border border-amber-400/85 shadow-2xl p-2 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono leading-tight">
                  {isRaidInvite ? (
                    <Swords className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                  <span className="text-amber-200 font-semibold">
                    {isRaidInvite ? 'Raid Invite' : 'Party Invite'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-100 flex items-center gap-1 flex-wrap">
                  {inv.fromRole === 'admin' && (
                    <Crown className="w-3 h-3 text-yellow-400 shrink-0" />
                  )}
                  {inv.fromRole === 'vip' && (
                    <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                  )}
                  <span className="font-semibold text-white">{inv.fromUsername}</span>
                  <span className="text-slate-300">
                    invited you to {isRaidInvite ? 'Raid' : 'Party'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleInviteDecision(inv, true)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-mono font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white border border-emerald-400 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleInviteDecision(inv, false)}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-mono bg-[#1b2133] hover:bg-[#272f47] disabled:opacity-50 text-slate-200 border border-[#3a425c] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Decline
                  </button>
                </div>
              </div>
            );
          })}
          {inviteError && (
            <div className="pointer-events-auto bg-red-950/90 border border-red-600 px-2 py-1 text-[10px] font-mono text-red-200">
              {inviteError}
            </div>
          )}
        </div>
      )}
      {partyGroup && renderGroupPanel(partyGroup, false)}
      {raidGroup && renderGroupPanel(raidGroup, raidGroup.members.length > 4)}
    </div>
  );
};
