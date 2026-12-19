import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Crown, Megaphone, Send, Skull, Sparkles, X } from 'lucide-react';
import { canClassEquip, CLASS_LIST } from '../game/classes';
import { getItem, getItemGoldValue } from '../game/items';
import { getPetDefByEggItemId } from '../game/pets';
import { getSpriteBank } from '../game/sprites';
import { ChatMessageEntry, ChatTab, ItemDefinition } from '../game/types';

const ITEM_LINK_RE = /\[\[item:([a-zA-Z0-9_]+)\]\]/g;

function chatTierColor(tier: string): string {
  if (tier === 'G') return 'text-yellow-300 border-yellow-400/70 bg-yellow-950/55';
  if (tier === 'MR') return 'text-fuchsia-300 border-fuchsia-400/70 bg-fuchsia-950/55';
  if (tier === 'UR' || tier === 'UT') return 'text-cyan-300 border-cyan-400/70 bg-cyan-950/55';
  if (tier === 'R') return 'text-emerald-300 border-emerald-400/70 bg-emerald-950/55';
  if (tier === 'GOLD') return 'text-yellow-300 border-yellow-400/70 bg-amber-950/55';
  if (tier === 'KEY') return 'text-amber-300 border-amber-400/70 bg-amber-950/55';
  if (tier === 'T8') return 'text-pink-300 border-pink-400/60 bg-pink-950/45';
  if (tier === 'T7') return 'text-red-300 border-red-400/60 bg-red-950/45';
  if (tier === 'T6') return 'text-orange-300 border-orange-400/60 bg-orange-950/45';
  if (tier === 'T5') return 'text-indigo-300 border-indigo-400/60 bg-indigo-950/45';
  if (tier === 'T4') return 'text-rose-300 border-rose-400/60 bg-rose-950/45';
  if (tier === 'T3') return 'text-purple-300 border-purple-400/60 bg-purple-950/45';
  if (tier === 'T2') return 'text-sky-300 border-sky-400/60 bg-sky-950/45';
  if (tier === 'T1') return 'text-amber-200 border-amber-500/60 bg-amber-950/40';
  return 'text-slate-200 border-slate-500/60 bg-slate-900/60';
}

function chatTierText(tier: string): string {
  if (tier === 'G') return 'text-yellow-300';
  if (tier === 'MR') return 'text-fuchsia-300';
  if (tier === 'UR' || tier === 'UT') return 'text-cyan-300';
  if (tier === 'R') return 'text-emerald-300';
  if (tier === 'GOLD') return 'text-yellow-300';
  if (tier === 'KEY') return 'text-amber-300';
  if (tier === 'T8') return 'text-pink-300';
  if (tier === 'T7') return 'text-red-300';
  if (tier === 'T6') return 'text-orange-300';
  if (tier === 'T5') return 'text-indigo-300';
  if (tier === 'T4') return 'text-rose-300';
  if (tier === 'T3') return 'text-purple-300';
  if (tier === 'T2') return 'text-sky-300';
  if (tier === 'T1') return 'text-amber-200';
  return 'text-slate-200';
}

function extractDraftLinkedItems(text: string): ItemDefinition[] {
  const out: ItemDefinition[] = [];
  if (!text.includes('[[item:')) return out;
  ITEM_LINK_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ITEM_LINK_RE.exec(text)) !== null) {
    const def = getItem(m[1]);
    if (def) out.push(def);
  }
  return out;
}

interface ChatBoxProps {
  activeTab: ChatTab | null;
  onToggleTab: (tab: ChatTab) => void;
  worldMessages: ChatMessageEntry[];
  gameLogs: ChatMessageEntry[];
  partyMessages: ChatMessageEntry[];
  raidMessages: ChatMessageEntry[];
  tradeMessages: ChatMessageEntry[];
  inParty: boolean;
  inRaid: boolean;
  isAdmin?: boolean;
  unreadTabs: Record<ChatTab, boolean>;
  useLocalTime: boolean;
  whisperTarget: { uid: string; username: string } | null;
  onSelectWhisperTarget: (target: { uid: string; username: string }) => void;
  onClearWhisperTarget: () => void;
  onSendMessage: (channel: 'world' | 'trade' | 'party' | 'raid', text: string) => Promise<void>;
  onSendWhisper: (toUid: string, toUsername: string, text: string) => Promise<void>;
  onSlashCommand: (rawText: string) => Promise<boolean>;
  pendingLinkItem?: { seq: number; item: ItemDefinition } | null;
  onConsumePendingLink?: () => void;
  focusSignal?: number;
}

function formatChatTime(ms: number, useLocalTime: boolean): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: useLocalTime ? undefined : 'Europe/London',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(ms);
  } catch {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

const TABS: { id: ChatTab; label: string; activeText: string; activeBorder: string }[] = [
  { id: 'world', label: 'World', activeText: 'text-sky-200', activeBorder: 'border-sky-400 bg-sky-950/75' },
  { id: 'game', label: 'Game', activeText: 'text-emerald-200', activeBorder: 'border-emerald-400 bg-emerald-950/75' },
  { id: 'party', label: 'Party', activeText: 'text-indigo-200', activeBorder: 'border-indigo-400 bg-indigo-950/75' },
  { id: 'raid', label: 'Raid', activeText: 'text-amber-200', activeBorder: 'border-amber-400 bg-amber-950/75' },
  { id: 'trade', label: 'Trade', activeText: 'text-fuchsia-200', activeBorder: 'border-fuchsia-400 bg-fuchsia-950/75' },
];

export const ChatBox: React.FC<ChatBoxProps> = ({
  activeTab,
  onToggleTab,
  worldMessages,
  gameLogs,
  partyMessages,
  raidMessages,
  tradeMessages,
  inParty,
  inRaid,
  isAdmin = false,
  unreadTabs,
  useLocalTime,
  whisperTarget,
  onSelectWhisperTarget,
  onClearWhisperTarget,
  onSendMessage,
  onSendWhisper,
  onSlashCommand,
  pendingLinkItem,
  onConsumePendingLink,
  focusSignal = 0,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [draft, setDraft] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [hoveredItem, setHoveredItem] = useState<ItemDefinition | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [tooltipCoords, setTooltipCoords] = useState<{ left: number; top: number }>({ left: -9999, top: -9999 });
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastConsumedSeqRef = useRef<number>(0);

  const draftLinkedItems = useMemo(() => extractDraftLinkedItems(draft), [draft]);

  useEffect(() => {
    if (!pendingLinkItem || pendingLinkItem.seq === lastConsumedSeqRef.current) return;
    lastConsumedSeqRef.current = pendingLinkItem.seq;
    const token = `[[item:${pendingLinkItem.item.id}]]`;
    setDraft((prev) => {
      const sep = prev.length === 0 || prev.endsWith(' ') ? '' : ' ';
      const candidate = `${prev}${sep}${token} `;
      return candidate.length <= 240 ? candidate : prev;
    });
    if (activeTab !== null) {
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
    onConsumePendingLink?.();
  }, [pendingLinkItem, activeTab, onConsumePendingLink]);

  useLayoutEffect(() => {
    if (!hoveredItem) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = tooltipRef.current?.getBoundingClientRect();
    const tw = rect?.width ?? 264;
    const th = rect?.height ?? 140;
    const pad = 8;
    const offset = 12;

    let left = cursorPos.x + offset;
    if (left + tw > vw - pad) left = cursorPos.x - tw - offset;
    left = Math.max(pad, Math.min(vw - tw - pad, left));

    let top = cursorPos.y - th - offset;
    if (top < pad) top = cursorPos.y + offset;
    top = Math.max(pad, Math.min(vh - th - pad, top));
    setTooltipCoords({ left, top });
  }, [hoveredItem, cursorPos]);

  useEffect(() => {
    if (activeTab === null) {
      setIsInputFocused(false);
      setHoveredItem(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!isInputFocused) {
      setHoveredItem(null);
    }
  }, [isInputFocused]);

  const renderLinkedText = (text: string): React.ReactNode => {
    if (!text.includes('[[item:')) return text;
    ITEM_LINK_RE.lastIndex = 0;
    const parts: React.ReactNode[] = [];
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    let keyIdx = 0;
    while ((match = ITEM_LINK_RE.exec(text)) !== null) {
      if (match.index > lastIdx) {
        parts.push(text.slice(lastIdx, match.index));
      }
      const def = getItem(match[1]);
      if (def) {
        const iconUrl = sprites.dataUrls[def.spriteId];
        parts.push(
          <span
            key={`il_${keyIdx++}_${match.index}`}
            onMouseEnter={(e) => {
              setHoveredItem(def);
              setCursorPos({ x: e.clientX, y: e.clientY });
            }}
            onMouseMove={(e) => setCursorPos({ x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setHoveredItem(null)}
            className={`inline-flex items-center gap-0.5 px-1 py-[0.5px] mx-0.5 border font-semibold cursor-help align-baseline transition-colors hover:brightness-125 ${chatTierColor(
              def.tier
            )}`}
          >
            {iconUrl && (
              <img
                src={iconUrl}
                alt=""
                draggable={false}
                className="w-3 h-3 pixelated shrink-0 pointer-events-none"
              />
            )}
            <span>[{def.name}]</span>
          </span>
        );
      } else {
        parts.push(match[0]);
      }
      lastIdx = match.index + match[0].length;
    }
    if (lastIdx < text.length) {
      parts.push(text.slice(lastIdx));
    }
    return parts;
  };

  const visibleMessages: ChatMessageEntry[] =
    activeTab === 'world'
      ? worldMessages
      : activeTab === 'game'
      ? gameLogs
      : activeTab === 'party'
      ? partyMessages
      : activeTab === 'raid'
      ? raidMessages
      : activeTab === 'trade'
      ? tradeMessages
      : [];

  const lastVisibleMsg = visibleMessages[visibleMessages.length - 1];
  const scrollSignal = `${activeTab ?? 'closed'}:${visibleMessages.length}:${lastVisibleMsg?.id ?? ''}:${lastVisibleMsg?.createdAtMs ?? 0}:${sendError ?? ''}:${whisperTarget?.uid ?? ''}`;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!activeTab || !el) return;
    el.scrollTop = el.scrollHeight;
    const raf = window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeTab, scrollSignal]);

  useEffect(() => {
    setSendError(null);
  }, [activeTab, whisperTarget?.uid]);

  useEffect(() => {
    if (whisperTarget && activeTab !== null) {
      inputRef.current?.focus();
    }
  }, [whisperTarget, activeTab]);

  useEffect(() => {
    if (focusSignal <= 0) return;
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusSignal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab || sending) return;
    const text = draft.trim();
    if (!text) {
      inputRef.current?.blur();
      return;
    }

    const isCommand = text.startsWith('/');
    if (!isCommand && !whisperTarget) {
      if (activeTab === 'game') {
        inputRef.current?.blur();
        return;
      }
      if (activeTab === 'party' && !inParty) {
        inputRef.current?.blur();
        return;
      }
      if (activeTab === 'raid' && !inRaid) {
        inputRef.current?.blur();
        return;
      }
    }

    setSending(true);
    setSendError(null);
    let sentOk = false;
    try {
      if (isCommand) {
        await onSlashCommand(text);
        setDraft('');
        sentOk = true;
        return;
      }
      if (whisperTarget) {
        await onSendWhisper(whisperTarget.uid, whisperTarget.username, text);
      } else if (activeTab !== 'game') {
        await onSendMessage(activeTab, text);
      }
      setDraft('');
      sentOk = true;
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
      if (sentOk) {
        inputRef.current?.blur();
      }
    }
  };

  const canTypeInBox = activeTab !== null;
  const isCommandDraft = draft.trim().startsWith('/');
  const canSendInActiveTab =
    isCommandDraft ||
    Boolean(whisperTarget) ||
    activeTab === 'world' ||
    activeTab === 'trade' ||
    (activeTab === 'party' && inParty) ||
    (activeTab === 'raid' && inRaid);

  return (
    <div className="absolute bottom-3 left-3 z-20 w-[356px] max-w-[calc(100%-24px)] select-none pointer-events-none">
      {/* Expanded Chat Panel (hidden completely when toggled off via clicking active tab) */}
      {activeTab !== null && (
        <div className="bg-[#0b0e16]/90 border border-b-0 border-[#2e354a] shadow-2xl flex flex-col">
          <div
            ref={scrollRef}
            onMouseDown={(e) => {
              if (isInputFocused) e.stopPropagation();
            }}
            className={`h-[164px] overflow-y-auto p-2 space-y-1 text-[11px] font-mono leading-snug ${
              isInputFocused ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {activeTab === 'party' && !inParty && (
              <div className="text-slate-400 pb-1 mb-1 border-b border-[#23293a] text-[10px] text-center">
                You are not in a Party. Open Friends or World to invite players.
              </div>
            )}
            {activeTab === 'raid' && !inRaid && (
              <div className="text-slate-400 pb-1 mb-1 border-b border-[#23293a] text-[10px] text-center">
                You are not in a Raid Group. Open Friends or World to start or join a Raid.
              </div>
            )}
            {visibleMessages.length === 0 ? (
              !(activeTab === 'party' && !inParty) &&
              !(activeTab === 'raid' && !inRaid) && (
                <div className="text-slate-500 py-4 text-center">
                  {activeTab === 'game'
                    ? 'Loot bag drops, system notices & whispers will appear here.'
                    : `No messages in ${activeTab} chat yet.`}
                </div>
              )
            ) : (
              visibleMessages.map((msg) => {
                const stamp = formatChatTime(msg.createdAtMs, useLocalTime);

                if (msg.channel === 'announcement') {
                  return (
                    <div
                      key={msg.id}
                      className="break-words bg-amber-950/65 border border-amber-500/70 px-2 py-1 flex items-center justify-start gap-1.5 text-left text-white leading-[15px]"
                    >
                      <span className="text-[10px] text-amber-300/80 shrink-0">[{stamp}]</span>
                      <span className="inline-flex items-center gap-1 text-yellow-300 font-bold shrink-0 leading-[15px]">
                        <Megaphone className="w-3 h-3 text-yellow-300 shrink-0" />
                        <span>[ANNOUNCEMENT]</span>
                      </span>
                      <span className="text-white font-semibold leading-[15px]">
                        {renderLinkedText(msg.text)}
                      </span>
                    </div>
                  );
                }

                if (msg.channel === 'collection') {
                  return (
                    <div
                      key={msg.id}
                      className="break-words bg-emerald-950/40 border-l-2 border-emerald-400/80 pl-1.5 pr-1 py-0.5 text-emerald-100 leading-[15px]"
                    >
                      <span className="text-[10px] text-emerald-400/70 mr-1">[{stamp}]</span>
                      <BookOpen className="w-3 h-3 inline text-emerald-300 mr-1 -mt-0.5" />
                      <span className="text-emerald-300 font-semibold mr-1">[Collection Log]</span>
                      <span>{renderLinkedText(msg.text)}</span>
                    </div>
                  );
                }

                if (msg.channel === 'game') {
                  return (
                    <div key={msg.id} className="break-words" style={{ color: msg.color ?? '#cbd5e1' }}>
                      <span className="text-slate-500 mr-1">[{stamp}]</span>
                      <span className="text-slate-500 mr-1.5">[Loot]</span>
                      <span>{renderLinkedText(msg.text)}</span>
                    </div>
                  );
                }

                if (msg.channel === 'world' && msg.text.startsWith('[DEATH] ')) {
                  return (
                    <div
                      key={msg.id}
                      className="break-words bg-rose-950/55 border-l-2 border-rose-500 pl-1.5 pr-1 py-0.5 text-rose-200"
                    >
                      <span className="text-rose-400/75 mr-1">[{stamp}]</span>
                      <Skull className="w-3 h-3 inline text-rose-400 mr-1 -mt-0.5" />
                      <span className="text-rose-400 font-bold mr-1">[DEATH]</span>
                      <span className="text-rose-100">{msg.text.slice('[DEATH] '.length)}</span>
                    </div>
                  );
                }

                if (msg.isWhisper) {
                  return (
                    <div
                      key={msg.id}
                      onClick={() => {
                        if (msg.whisperPeerUid && msg.whisperPeerName) {
                          onSelectWhisperTarget({
                            uid: msg.whisperPeerUid,
                            username: msg.whisperPeerName,
                          });
                        }
                      }}
                      title="Click to reply via Whisper"
                      className="break-words text-fuchsia-300 cursor-pointer hover:bg-fuchsia-950/35 px-0.5"
                    >
                      <span className="text-fuchsia-400/70 mr-1">[{stamp}]</span>
                      <span className="font-semibold mr-1">{msg.senderName}:</span>
                      <span className="text-fuchsia-100">{renderLinkedText(msg.text)}</span>
                    </div>
                  );
                }

                const isRareDrop =
                  (msg.channel === 'party' || msg.channel === 'raid') &&
                  msg.text.startsWith('[Rare Drop]');
                if (isRareDrop) {
                  return (
                    <div
                      key={msg.id}
                      className="break-words bg-cyan-950/45 border-l-2 border-cyan-400 pl-1.5 py-0.5 text-cyan-200"
                    >
                      <span className="text-cyan-400/75 mr-1">[{stamp}]</span>
                      <Sparkles className="w-3 h-3 inline text-cyan-300 mr-1 -mt-0.5" />
                      <span className="font-semibold text-cyan-100 mr-1">{msg.senderName}:</span>
                      <span className="text-cyan-200">{renderLinkedText(msg.text)}</span>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="break-words text-slate-200">
                    <span className="text-slate-500 mr-1">[{stamp}]</span>
                    {msg.senderRole === 'admin' && (
                      <span className="inline-flex items-center gap-0.5 text-yellow-400 font-bold mr-1 align-baseline">
                        <Crown className="w-3 h-3 inline text-yellow-400 -mt-0.5" />
                        <span>[ADMIN]</span>
                      </span>
                    )}
                    {msg.senderRole === 'vip' && (
                      <span className="text-cyan-300 font-bold mr-1">[VIP]</span>
                    )}
                    <span
                      className={`font-semibold mr-1 ${
                        msg.senderRole === 'admin'
                          ? 'text-yellow-200'
                          : msg.senderRole === 'vip'
                          ? 'text-cyan-200'
                          : msg.channel === 'party'
                          ? 'text-indigo-300'
                          : msg.channel === 'raid'
                          ? 'text-amber-300'
                          : msg.channel === 'trade'
                          ? 'text-fuchsia-300'
                          : 'text-sky-300'
                      }`}
                    >
                      {msg.senderName}:
                    </span>
                    <span className="text-slate-100">{renderLinkedText(msg.text)}</span>
                  </div>
                );
              })
            )}
          </div>

          {sendError && (
            <div className="px-2 py-1 bg-red-950/80 border-t border-red-800 text-[10px] font-mono text-red-200">
              {sendError}
            </div>
          )}

          {whisperTarget && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center justify-between px-2 py-1 bg-fuchsia-950/60 border-t border-fuchsia-700/60 text-[10px] font-mono text-fuchsia-200"
            >
              <span>Whispering to {whisperTarget.username}</span>
              <button
                type="button"
                onClick={onClearWhisperTarget}
                className="text-fuchsia-300 hover:text-white cursor-pointer"
                title="Cancel Whisper"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {draftLinkedItems.length > 0 && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex flex-wrap items-center gap-1 px-2 py-1 bg-[#101420] border-t border-[#262c3f] text-[10px] font-mono"
            >
              <span className="text-slate-400 mr-0.5">Linked:</span>
              {draftLinkedItems.map((def, idx) => (
                <span
                  key={`${def.id}_${idx}`}
                  onMouseEnter={(e) => {
                    setHoveredItem(def);
                    setCursorPos({ x: e.clientX, y: e.clientY });
                  }}
                  onMouseMove={(e) => setCursorPos({ x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHoveredItem(null)}
                  className={`inline-flex items-center gap-0.5 px-1 py-[0.5px] border font-semibold cursor-help ${chatTierColor(
                    def.tier
                  )}`}
                >
                  {sprites.dataUrls[def.spriteId] && (
                    <img
                      src={sprites.dataUrls[def.spriteId]}
                      alt=""
                      className="w-3 h-3 pixelated shrink-0 pointer-events-none"
                    />
                  )}
                  <span>{def.name}</span>
                </span>
              ))}
              {activeTab === 'game' && !whisperTarget && (
                <span className="text-amber-300/85 ml-1">· Pick World/Trade/Party/Raid to send</span>
              )}
            </div>
          )}

          {canTypeInBox && (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              onMouseDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex items-center border-t border-[#262c3f] bg-[#0e111a]"
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                maxLength={240}
                readOnly={sending}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    inputRef.current?.blur();
                  }
                }}
                placeholder={
                  whisperTarget
                    ? `Whisper ${whisperTarget.username} (/w, /r)...`
                    : activeTab === 'game'
                    ? 'Use /w <name> <msg> or /r <msg>...'
                    : canSendInActiveTab
                    ? isAdmin
                      ? `Message ${activeTab} (/w, /r, /announce)...`
                      : `Message ${activeTab} (/w, /r)...`
                    : `Join a ${activeTab} or use /w <name> <msg>...`
                }
                className="flex-1 bg-transparent px-2.5 py-1.5 text-[11px] font-mono text-slate-100 placeholder:text-slate-500 outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!canSendInActiveTab || sending || !draft.trim()}
                className="px-2.5 py-1.5 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                title="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Persistent 5-Tab Bar (clicking active tab collapses whole chatbox, leaving tabs visible) */}
      <div
        className="flex items-center gap-1 pointer-events-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          const hasUnread = !isActive && unreadTabs[t.id];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onToggleTab(t.id)}
              title={isActive ? `Close ${t.label} Chat` : `Open ${t.label} Chat`}
              className={`px-2.5 py-1 text-[11px] font-mono font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? `${t.activeBorder} ${t.activeText}`
                  : hasUnread
                  ? 'bg-[#1a1824]/95 border-amber-400/70 text-amber-200 hover:bg-[#232030]'
                  : 'bg-[#0b0e16]/85 border-[#2b3145] text-slate-400 hover:text-slate-100 hover:border-slate-500'
              }`}
            >
              {t.label}
              {hasUnread ? ' *' : ''}
            </button>
          );
        })}
      </div>

      {/* Viewport-clamped tooltip for any hovered item linked in chat */}
      {hoveredItem && (
        <div
          ref={tooltipRef}
          style={{ left: `${tooltipCoords.left}px`, top: `${tooltipCoords.top}px` }}
          className="fixed z-[80] pointer-events-none w-[268px] bg-[#0c0f17]/98 border border-slate-500 shadow-2xl p-2.5 text-xs space-y-1 font-sans"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {sprites.dataUrls[hoveredItem.spriteId] && (
                <img
                  src={sprites.dataUrls[hoveredItem.spriteId]}
                  alt=""
                  className="w-6 h-6 pixelated bg-[#151925] border border-[#2d3346] p-0.5 shrink-0"
                />
              )}
              <span className={`font-semibold leading-tight break-words ${chatTierText(hoveredItem.tier)}`}>
                {hoveredItem.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
              <span className="text-amber-300 tabular-nums">{getItemGoldValue(hoveredItem).toLocaleString()}g</span>
              <span className="px-1 bg-[#181d2c] border border-[#343c54] text-slate-200 font-bold">
                {hoveredItem.tier}
              </span>
            </div>
          </div>
          <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wide">
            {hoveredItem.isPetEgg
              ? 'Pet Egg'
              : hoveredItem.tier === 'KEY' || hoveredItem.keyKind
              ? 'Key'
              : hoveredItem.category}
            {hoveredItem.category !== 'consumable' && !hoveredItem.isPetEgg && (
              <>
                {' · '}
                {CLASS_LIST.filter((c) => canClassEquip(c.id, hoveredItem))
                  .map((c) => c.name)
                  .join(', ') || 'All Classes'}
              </>
            )}
          </div>
          {hoveredItem.minDmg !== undefined && (
            <div className="text-[11px] font-mono text-amber-300 tabular-nums">
              Damage: {hoveredItem.minDmg}–{hoveredItem.maxDmg}
              {hoveredItem.range ? ` · Range ${hoveredItem.range}` : ''}
              {hoveredItem.rateOfFire && hoveredItem.rateOfFire !== 1
                ? ` · RoF ${hoveredItem.rateOfFire.toFixed(1)}x`
                : ''}
            </div>
          )}
          {hoveredItem.category === 'ability' && (
            <div className="text-[11px] font-mono text-purple-300 tabular-nums">
              {hoveredItem.abilityKind === 'cloak' && hoveredItem.cloakDuration
                ? `Cloak ${hoveredItem.cloakDuration.toFixed(1)}s · MP ${hoveredItem.mpCost ?? 0}`
                : hoveredItem.abilityKind === 'tome' && hoveredItem.healAmount
                ? `Heal +${hoveredItem.healAmount} · Burst ${hoveredItem.spellMinDmg ?? 0}–${hoveredItem.spellMaxDmg ?? 0} · MP ${hoveredItem.mpCost ?? 0}`
                : `Ability: ${hoveredItem.spellProjectiles ?? 1}x ${hoveredItem.spellMinDmg ?? 0}–${hoveredItem.spellMaxDmg ?? 0} · MP ${hoveredItem.mpCost ?? 0}`}
            </div>
          )}
          {hoveredItem.bonuses && Object.keys(hoveredItem.bonuses).length > 0 && (
            <div className="text-[11px] font-mono text-emerald-400 tabular-nums">
              {Object.entries(hoveredItem.bonuses)
                .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
                .join(' · ')}
            </div>
          )}
          {(hoveredItem.healHp || hoveredItem.healMp) && (
            <div className="text-[11px] font-mono text-emerald-300 tabular-nums">
              {[
                hoveredItem.healHp ? `+${hoveredItem.healHp} HP` : null,
                hoveredItem.healMp ? `+${hoveredItem.healMp} MP` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
          {hoveredItem.permanentStat && (
            <div className="text-[11px] font-mono text-sky-300">
              Permanently grants +{hoveredItem.permanentAmount ?? 1} {hoveredItem.permanentStat.toUpperCase()}
            </div>
          )}
          {hoveredItem.goldMin !== undefined && hoveredItem.goldMax !== undefined && (
            <div className="text-[11px] font-mono text-amber-300 tabular-nums">
              Contains {hoveredItem.goldMin.toLocaleString()}–{hoveredItem.goldMax.toLocaleString()} Mystery Gold
            </div>
          )}
          {hoveredItem.isPetEgg &&
            (() => {
              const pet = getPetDefByEggItemId(hoveredItem.id);
              if (!pet) return null;
              return (
                <div className="text-[10px] font-mono text-pink-200 bg-pink-950/35 border border-pink-500/35 px-1.5 py-1 space-y-0.5">
                  <div>
                    Hatches: <span className="font-bold text-pink-100">{pet.name}</span> ({pet.incubateLabel})
                  </div>
                  <div className="text-pink-300/90">{pet.perkLines.join(' · ')}</div>
                </div>
              );
            })()}
          <p className="text-[11px] text-slate-300 leading-snug">{hoveredItem.description}</p>
        </div>
      )}
    </div>
  );
};
