import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  GripHorizontal,
  MessageSquare,
  Monitor,
  Play,
  RotateCcw,
  Sliders,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  SoundChannel,
  SoundSettings,
} from '../game/audio';
import { useDraggablePanel } from '../hooks/useDraggablePanel';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  fpsLimit: number;
  onFpsLimitChange: (val: number) => void;
  vsync: boolean;
  onVsyncChange: (val: boolean) => void;
  brightness: number;
  onBrightnessChange: (val: number) => void;
  showShadows: boolean;
  onShowShadowsChange: (val: boolean) => void;
  screenShakeEnabled: boolean;
  onScreenShakeEnabledChange: (val: boolean) => void;
  entityActionsEnabled: boolean;
  onEntityActionsEnabledChange: (val: boolean) => void;
  useLocalTime: boolean;
  onUseLocalTimeChange: (val: boolean) => void;
  autoFireKey: string;
  onAutoFireKeyChange: (val: string) => void;
  abilityKey: string;
  onAbilityKeyChange: (val: string) => void;
  nexusKey: string;
  onNexusKeyChange: (val: string) => void;
  allowTrades: boolean;
  onAllowTradesChange: (val: boolean) => void;
  allowWhispers: boolean;
  onAllowWhispersChange: (val: boolean) => void;
  soundSettings: SoundSettings;
  onSoundChannelChange: (channel: SoundChannel, value: number) => void;
  onTestSoundChannel: (channel: SoundChannel) => void;
  onResetSoundSettings: () => void;
  isAdmin?: boolean;
  onRebindingChange?: (rebinding: boolean) => void;
}

const SOUND_CHANNEL_META: Record<SoundChannel, { label: string; description: string }> = {
  master: { label: 'Master Volume', description: 'Controls overall volume across music and all sound effects.' },
  music: { label: 'Background Music', description: 'Evolving Nexus, Realm, Dungeon, and Title musical scores.' },
  shoot: { label: 'Weapon Shots', description: 'Basic attack bolts, bows, swords, and daggers.' },
  ability: { label: 'Class Abilities', description: 'Spells, quivers, shields, heals, cloaks, and skulls.' },
  combat: { label: 'Enemy Hits & Kills', description: 'Hit markers, enemy defeats, and critical impacts.' },
  damage: { label: 'Damage & Alerts', description: 'Incoming player hits and death sounds.' },
  loot: { label: 'Loot & Gold Drops', description: 'Bag drops, auction coins, and floor raid key chimes.' },
  gather: { label: 'Resource Gathering', description: 'Mining ore veins, chopping trees, and foraging bushes.' },
  potions: { label: 'Potions & Level Up', description: 'HP/MP potion drinks and level-up fanfares.' },
  teleport: { label: 'Portals & Teleport', description: 'Nexus warps, dungeon portals, and teammate teleports.' },
};

const SOUND_CHANNEL_ORDER: SoundChannel[] = [
  'master',
  'music',
  'shoot',
  'ability',
  'combat',
  'damage',
  'loot',
  'gather',
  'potions',
  'teleport',
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  fpsLimit,
  onFpsLimitChange,
  vsync,
  onVsyncChange,
  brightness,
  onBrightnessChange,
  showShadows,
  onShowShadowsChange,
  screenShakeEnabled,
  onScreenShakeEnabledChange,
  entityActionsEnabled,
  onEntityActionsEnabledChange,
  useLocalTime,
  onUseLocalTimeChange,
  autoFireKey,
  onAutoFireKeyChange,
  abilityKey,
  onAbilityKeyChange,
  nexusKey,
  onNexusKeyChange,
  allowTrades,
  onAllowTradesChange,
  allowWhispers,
  onAllowWhispersChange,
  soundSettings,
  onSoundChannelChange,
  onTestSoundChannel,
  onResetSoundSettings,
  isAdmin = false,
  onRebindingChange,
}) => {
  const [tab, setTab] = useState<'general' | 'sound' | 'social'>('general');
  const [listeningKey, setListeningKey] = useState<'auto' | 'ability' | 'nexus' | null>(null);
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  useEffect(() => {
    onRebindingChange?.(isOpen && listeningKey !== null);
    return () => {
      onRebindingChange?.(false);
    };
  }, [isOpen, listeningKey, onRebindingChange]);

  useEffect(() => {
    if (!isOpen) {
      setListeningKey(null);
      return;
    }

    const onKey = (e: KeyboardEvent) => {
      if (listeningKey) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') {
          setListeningKey(null);
          return;
        }
        let key = e.key.toUpperCase();
        if (e.code === 'Space' || key === ' ') {
          key = 'Space';
        }
        if (key.length === 1 || key === 'Space') {
          if (listeningKey === 'auto') onAutoFireKeyChange(key);
          if (listeningKey === 'ability') onAbilityKeyChange(key);
          if (listeningKey === 'nexus') onNexusKeyChange(key);
        }
        setListeningKey(null);
        return;
      }

      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, listeningKey, onAutoFireKeyChange, onAbilityKeyChange, onNexusKeyChange, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      style={containerStyle}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-40 w-[470px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] bg-[#131622]/96 border border-[#323a52] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Draggable Header */}
      <div
        onMouseDown={onHeaderMouseDown}
        title="Click and drag to move window"
        className="flex items-center justify-between px-4 py-3 border-b border-[#252b3d] bg-[#0f121c] cursor-move select-none"
      >
        <div className="flex items-center gap-2 text-white">
          <GripHorizontal className="w-4 h-4 text-slate-500" />
          <Sliders className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold tracking-wide">Settings</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white hover:bg-[#1e2436] transition-colors cursor-pointer"
          aria-label="Close Settings"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1 px-4 pt-2 border-b border-[#252b3d] bg-[#10131e]">
        <button
          type="button"
          onClick={() => setTab('general')}
          className={`px-3 py-2 text-xs font-mono border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
            tab === 'general'
              ? 'border-amber-400 text-amber-200 bg-[#171b29]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          General
        </button>
        <button
          type="button"
          onClick={() => setTab('sound')}
          className={`px-3 py-2 text-xs font-mono border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
            tab === 'sound'
              ? 'border-emerald-400 text-emerald-200 bg-[#171b29]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          Sound
        </button>
        <button
          type="button"
          onClick={() => setTab('social')}
          className={`px-3 py-2 text-xs font-mono border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
            tab === 'social'
              ? 'border-sky-400 text-sky-200 bg-[#171b29]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Social
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tab === 'general' ? (
          <div className="space-y-3 text-xs">
            <div className="space-y-3 bg-[#0d1018] border border-[#242a3d] p-3.5">
              <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                <Monitor className="w-4 h-4" />
                Performance &amp; Graphics
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">FPS Limit Target</span>
                <div className="flex items-center gap-1.5">
                  {[60, 120, 144, 240].map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => onFpsLimitChange(fps)}
                      className={`px-2.5 py-1 font-mono border transition-colors cursor-pointer ${
                        fpsLimit === fps
                          ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                          : 'bg-[#181c2b] border-[#343b52] text-slate-300 hover:text-white'
                      }`}
                    >
                      {fps}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">V-Sync / Smooth Frame Pacing</span>
                <button
                  type="button"
                  onClick={() => onVsyncChange(!vsync)}
                  className={`px-3 py-1 font-mono border transition-colors cursor-pointer ${
                    vsync
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-[#181c2b] border-[#343b52] text-slate-400'
                  }`}
                >
                  {vsync ? 'ENABLED' : 'DISABLED'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Character &amp; Entity Shadows</span>
                <button
                  type="button"
                  onClick={() => onShowShadowsChange(!showShadows)}
                  className={`px-3 py-1 font-mono border transition-colors cursor-pointer ${
                    showShadows
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-[#181c2b] border-[#343b52] text-slate-400'
                  }`}
                >
                  {showShadows ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Screen Shake</span>
                <button
                  type="button"
                  onClick={() => onScreenShakeEnabledChange(!screenShakeEnabled)}
                  className={`px-3 py-1 font-mono border transition-colors cursor-pointer ${
                    screenShakeEnabled
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-[#181c2b] border-[#343b52] text-slate-400'
                  }`}
                >
                  {screenShakeEnabled ? 'ENABLED' : 'DISABLED'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-slate-300">Mob, Enemy &amp; Player Actions</div>
                  <div className="text-[10px] text-slate-500">
                    Disable walk bobs, hit flashes &amp; particle effects to reduce PC lag.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEntityActionsEnabledChange(!entityActionsEnabled)}
                  className={`px-3 py-1 font-mono border transition-colors cursor-pointer shrink-0 ${
                    entityActionsEnabled
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-[#181c2b] border-[#343b52] text-slate-400'
                  }`}
                >
                  {entityActionsEnabled ? 'ENABLED' : 'DISABLED'}
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-slate-300">
                  <span>World Brightness</span>
                  <span className="font-mono text-amber-300">{brightness}%</span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="150"
                  value={brightness}
                  onChange={(e) => onBrightnessChange(parseInt(e.target.value, 10))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2.5 bg-[#0d1018] border border-[#242a3d] p-3.5">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                General Chat &amp; World Clock
              </div>
              <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <div>
                  <div className="text-slate-200">Use Local Time instead of Global UK Time</div>
                  <div className="text-[10px] text-slate-500">
                    Applies to the map corner clock and chat message timestamps ({useLocalTime ? 'LOCAL' : 'UK SERVER'}).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={useLocalTime}
                  onChange={(e) => onUseLocalTimeChange(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                />
              </label>
            </div>

            <div className="space-y-3 bg-[#0d1018] border border-[#242a3d] p-3.5">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                Custom Keybindings
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Auto-Fire Toggle (Default: T)</span>
                <button
                  type="button"
                  onClick={() => setListeningKey('auto')}
                  className="px-3 py-1 font-mono bg-[#181c2b] border border-[#343b52] text-amber-300 hover:border-amber-400 cursor-pointer"
                >
                  {listeningKey === 'auto' ? 'Press key...' : `[ ${autoFireKey} ]`}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Class Ability (Default: Space)</span>
                <button
                  type="button"
                  onClick={() => setListeningKey('ability')}
                  className="px-3 py-1 font-mono bg-[#181c2b] border border-[#343b52] text-amber-300 hover:border-amber-400 cursor-pointer"
                >
                  {listeningKey === 'ability' ? 'Press key...' : `[ ${abilityKey} ]`}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Teleport to Nexus (Default: R)</span>
                <button
                  type="button"
                  onClick={() => setListeningKey('nexus')}
                  className="px-3 py-1 font-mono bg-[#181c2b] border border-[#343b52] text-amber-300 hover:border-amber-400 cursor-pointer"
                >
                  {listeningKey === 'nexus' ? 'Press key...' : `[ ${nexusKey} ]`}
                </button>
              </div>
            </div>
          </div>
        ) : tab === 'sound' ? (
          <div className="space-y-3 text-xs">
            <div className="bg-[#0d1018] border border-[#242a3d] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" />
                  Audio Channels &amp; Volume Mixer
                </div>
                <button
                  type="button"
                  onClick={onResetSoundSettings}
                  className="px-2 py-1 text-[11px] font-mono bg-[#181c2b] hover:bg-[#23293f] border border-[#343b52] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Defaults
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Adjust individual sound effect channels or background music volume. Click the speaker icon to mute a channel or play to preview.
              </p>

              <div className="space-y-2.5">
                {SOUND_CHANNEL_ORDER.map((channel) => {
                  const meta = SOUND_CHANNEL_META[channel];
                  const val = soundSettings[channel] ?? 0;
                  const isMasterOrMusic = channel === 'master' || channel === 'music';
                  return (
                    <div
                      key={channel}
                      className={`p-2.5 border space-y-1.5 ${
                        isMasterOrMusic
                          ? 'bg-[#111624] border-emerald-700/40'
                          : 'bg-[#0a0d14] border-[#202638]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-slate-100 font-medium leading-tight">
                            {meta.label}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {meta.description}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`w-9 text-right font-mono text-[11px] tabular-nums font-bold ${
                              val === 0 ? 'text-red-400' : 'text-emerald-300'
                            }`}
                          >
                            {val}%
                          </span>
                          <button
                            type="button"
                            onClick={() => onSoundChannelChange(channel, val === 0 ? 75 : 0)}
                            title={val === 0 ? 'Unmute channel' : 'Mute channel'}
                            className={`p-1 border cursor-pointer ${
                              val === 0
                                ? 'bg-red-950/60 border-red-700/60 text-red-300'
                                : 'bg-[#181c2b] border-[#323a52] text-slate-300 hover:text-white'
                            }`}
                          >
                            {val === 0 ? (
                              <VolumeX className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {channel !== 'music' && (
                            <button
                              type="button"
                              onClick={() => onTestSoundChannel(channel)}
                              title={`Preview ${meta.label}`}
                              className="p-1 bg-[#181c2b] hover:bg-[#23293f] border border-[#323a52] text-amber-300 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={val}
                        onChange={(e) => onSoundChannelChange(channel, parseInt(e.target.value, 10))}
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="space-y-3 bg-[#0d1018] border border-[#242a3d] p-3.5">
              <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                Social &amp; Interaction Preferences
              </div>

              <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[#1c2233]">
                <div>
                  <div className="text-slate-200 font-medium flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                    Allow Trade Requests
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Players are notified if your trades are turned off.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAllowTradesChange(!allowTrades)}
                  className={`px-3 py-1.5 font-mono border transition-colors cursor-pointer shrink-0 ${
                    allowTrades
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-red-950/70 border-red-700 text-red-200 font-bold'
                  }`}
                >
                  {allowTrades ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <div className="text-slate-200 font-medium flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-fuchsia-400" />
                    Allow Whispers
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Only accepted friends can whisper you while ON.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAllowWhispersChange(!allowWhispers)}
                  className={`px-3 py-1.5 font-mono border transition-colors cursor-pointer shrink-0 ${
                    allowWhispers
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-red-950/70 border-red-700 text-red-200 font-bold'
                  }`}
                >
                  {allowWhispers ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="space-y-2 bg-[#0d1018] border border-[#242a3d] p-3.5 font-mono text-[11px]">
              <div className="font-semibold text-amber-300 font-sans text-xs">Chat Commands</div>
              <div className="text-slate-300">
                <span className="text-fuchsia-300">/w &lt;name&gt; &lt;message&gt;</span> — Whisper a friend
              </div>
              <div className="text-slate-300">
                <span className="text-fuchsia-300">/r [name] &lt;message&gt;</span> — Reply to a friend
              </div>
              {isAdmin && (
                <div className="text-amber-200">
                  <span className="text-yellow-300 font-bold">/announce &lt;text&gt;</span> — Global alert across all tabs
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end px-4 py-2.5 border-t border-[#252b3d] bg-[#0f121c]">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};


