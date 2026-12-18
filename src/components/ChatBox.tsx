import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Crown, Megaphone, Send, Skull, Sparkles, X } from 'lucide-react';
import { ChatMessageEntry, ChatTab } from '../game/types';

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
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab || sending) return;
    const text = draft.trim();
    if (!text) return;

    const isCommand = text.startsWith('/');
    if (!isCommand && !whisperTarget) {
      if (activeTab === 'game') return;
      if (activeTab === 'party' && !inParty) return;
      if (activeTab === 'raid' && !inRaid) return;
    }

    setSending(true);
    setSendError(null);
    try {
      if (isCommand) {
        await onSlashCommand(text);
        setDraft('');
        return;
      }
      if (whisperTarget) {
        await onSendWhisper(whisperTarget.uid, whisperTarget.username, text);
      } else if (activeTab !== 'game') {
        await onSendMessage(activeTab, text);
      }
      setDraft('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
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
    <div
      className="absolute bottom-3 left-3 z-20 w-[356px] max-w-[calc(100%-24px)] select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Expanded Chat Panel (hidden completely when toggled off via clicking active tab) */}
      {activeTab !== null && (
        <div className="bg-[#0b0e16]/90 border border-b-0 border-[#2e354a] shadow-2xl flex flex-col">
          <div
            ref={scrollRef}
            className="h-[164px] overflow-y-auto p-2 space-y-1 text-[11px] font-mono leading-snug"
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
                      <span className="text-white font-semibold leading-[15px]">{msg.text}</span>
                    </div>
                  );
                }

                if (msg.channel === 'game') {
                  return (
                    <div key={msg.id} className="break-words" style={{ color: msg.color ?? '#cbd5e1' }}>
                      <span className="text-slate-500 mr-1">[{stamp}]</span>
                      <span className="text-slate-500 mr-1.5">[Loot]</span>
                      <span>{msg.text}</span>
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
                      <span className="text-fuchsia-100">{msg.text}</span>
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
                      <span className="text-cyan-200">{msg.text}</span>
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
                    <span className="text-slate-100">{msg.text}</span>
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
            <div className="flex items-center justify-between px-2 py-1 bg-fuchsia-950/60 border-t border-fuchsia-700/60 text-[10px] font-mono text-fuchsia-200">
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

          {canTypeInBox && (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="flex items-center border-t border-[#262c3f] bg-[#0e111a]"
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                maxLength={240}
                disabled={sending}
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
      <div className="flex items-center gap-1">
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
    </div>
  );
};
