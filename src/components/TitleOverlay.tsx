import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Coins, LogOut, Plus, Star, Trash2 } from 'lucide-react';
import { CLASS_LIST, CLASSES, PRESTIGE_FAME_REQUIREMENT } from '../game/classes';
import { getItem } from '../game/items';
import { MAX_CHARACTER_SLOTS } from '../game/roster';
import { getSpriteBank } from '../game/sprites';
import { ClassId, SavedCharacter } from '../game/types';

interface TitleOverlayProps {
  userEmail: string;
  gold: number;
  loadingRoster: boolean;
  bestFame: number;
  roster: SavedCharacter[];
  initialClassId: ClassId;
  initialUsername: string;
  onPlayCharacter: (character: SavedCharacter) => void;
  onDeleteCharacter: (id: string) => void;
  onPrestigeCharacter: (id: string) => Promise<void>;
  onStartNewCharacter: (classId: ClassId, username: string, skipTutorial: boolean) => void;
  onSignOut: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  userEmail,
  gold,
  loadingRoster,
  bestFame,
  roster,
  initialClassId,
  initialUsername,
  onPlayCharacter,
  onDeleteCharacter,
  onPrestigeCharacter,
  onStartNewCharacter,
  onSignOut,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [step, setStep] = useState<'ROSTER' | 'CREATE'>('ROSTER');
  const [selectedClass, setSelectedClass] = useState<ClassId>(initialClassId);
  const [username, setUsername] = useState<string>(initialUsername);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [hoveredPrestigeId, setHoveredPrestigeId] = useState<string | null>(null);
  const [prestigeBusyId, setPrestigeBusyId] = useState<string | null>(null);
  const [prestigeNotice, setPrestigeNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setSelectedClass(initialClassId);
  }, [initialClassId]);

  useEffect(() => {
    setUsername(initialUsername);
  }, [initialUsername]);

  const activeCls = CLASSES[selectedClass];
  const resolvedName = username.trim().slice(0, 16) || 'PixelHero';
  const isRosterFull = roster.length >= MAX_CHARACTER_SLOTS;

  const openCreateScreen = () => {
    if (loadingRoster || isRosterFull) return;
    setConfirmDeleteId(null);
    setHoveredPrestigeId(null);
    setPrestigeNotice(null);
    setStep('CREATE');
  };

  if (step === 'ROSTER') {
    const slots = Array.from({ length: MAX_CHARACTER_SLOTS }, (_, i) => roster[i] ?? null);

    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 sm:p-6">
        <div className="w-full max-w-3xl max-h-[94vh] overflow-y-auto bg-[#141722] border border-[#343b52] p-5 sm:p-6 shadow-2xl space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#252b3d] pb-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Realm of Pixelmancers
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {loadingRoster
                  ? 'Loading your saved characters...'
                  : `Select an existing character or create a new one (${roster.length}/${MAX_CHARACTER_SLOTS} slots used).`}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-mono text-slate-400">
                <span className="truncate max-w-[220px]">{userEmail}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-bold tabular-nums">
                  <Coins className="w-3 h-3 text-amber-400" />
                  {gold.toLocaleString()}g
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  Sign Out
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={loadingRoster || isRosterFull}
              onClick={openCreateScreen}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                loadingRoster || isRosterFull
                  ? 'bg-[#1c2030] border border-[#2d3346] text-slate-500 cursor-not-allowed'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
              }`}
            >
              <Plus className="w-4 h-4" />
              {isRosterFull ? 'Roster Full (6/6)' : 'Create a Character'}
            </button>
          </div>

          {prestigeNotice && (
            <div
              className={`px-3 py-2 text-xs font-mono border ${
                prestigeNotice.kind === 'ok'
                  ? 'bg-orange-950/50 border-orange-500/70 text-orange-200'
                  : 'bg-red-950/60 border-red-700/70 text-red-200'
              }`}
            >
              {prestigeNotice.text}
            </div>
          )}

          {/* 6 Character Slots Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {slots.map((char, idx) => {
              if (!char) {
                return (
                  <button
                    key={`empty_${idx}`}
                    type="button"
                    onClick={openCreateScreen}
                    className="min-h-[158px] bg-[#0c0f17] border border-dashed border-[#2f3750] hover:border-amber-400/80 hover:bg-[#111624] p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer group"
                  >
                    <div className="w-10 h-10 bg-[#141824] border border-[#2a3147] group-hover:border-amber-400/60 flex items-center justify-center text-slate-400 group-hover:text-amber-300 transition-colors">
                      <Plus className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-200 group-hover:text-amber-300">
                        Create a Character
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        Slot {idx + 1} · Empty
                      </div>
                    </div>
                  </button>
                );
              }

              const cls = CLASSES[char.classId];
              const equipItems = [
                char.equipmentIds.weapon ? getItem(char.equipmentIds.weapon) : null,
                char.equipmentIds.ability ? getItem(char.equipmentIds.ability) : null,
                char.equipmentIds.armor ? getItem(char.equipmentIds.armor) : null,
                char.equipmentIds.neck ? getItem(char.equipmentIds.neck) : null,
                char.equipmentIds.ring ? getItem(char.equipmentIds.ring) : null,
              ];
              const isConfirmingDelete = confirmDeleteId === char.id;
              const isPrestiged = Boolean(char.prestiged);
              const showPrestigePreview = isPrestiged || hoveredPrestigeId === char.id;
              const canPrestige = !isPrestiged && char.fame >= PRESTIGE_FAME_REQUIREMENT;
              const isPrestigeBusy = prestigeBusyId === char.id;

              const handlePrestigeClick = async () => {
                if (isPrestiged || isPrestigeBusy) return;
                if (!canPrestige) {
                  setPrestigeNotice({
                    kind: 'err',
                    text: `${char.username} needs ${PRESTIGE_FAME_REQUIREMENT.toLocaleString()} Fame to Prestige to ${cls.prestigeName} (${char.fame.toLocaleString()}/${PRESTIGE_FAME_REQUIREMENT.toLocaleString()}).`,
                  });
                  return;
                }
                setPrestigeBusyId(char.id);
                setPrestigeNotice(null);
                try {
                  await onPrestigeCharacter(char.id);
                  setPrestigeNotice({
                    kind: 'ok',
                    text: `${char.username} ascended to ${cls.prestigeName}!`,
                  });
                } catch (err) {
                  setPrestigeNotice({
                    kind: 'err',
                    text: err instanceof Error ? err.message : 'Could not unlock Prestige.',
                  });
                } finally {
                  setPrestigeBusyId(null);
                }
              };

              return (
                <div
                  key={char.id}
                  className={`min-h-[158px] bg-[#0e111a] border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                    isPrestiged
                      ? 'border-orange-500/60 hover:border-orange-400'
                      : 'border-[#2c334a] hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`relative w-11 h-11 shrink-0 bg-[#090b10] border flex items-center justify-center overflow-hidden transition-colors duration-300 ${
                          showPrestigePreview ? 'border-orange-400/75' : 'border-[#242a3d]'
                        }`}
                      >
                        <img
                          src={sprites.dataUrls[`${cls.spritePrefix}_down_0`]}
                          alt={`${char.username} ${cls.name}`}
                          className={`absolute inset-0 m-auto w-8 h-8 pixelated transition-opacity duration-300 ${
                            showPrestigePreview ? 'opacity-0' : 'opacity-100'
                          }`}
                        />
                        <img
                          src={sprites.dataUrls[`${cls.spritePrefix}_prestige_down_0`]}
                          alt={`${char.username} ${cls.prestigeName}`}
                          className={`absolute inset-0 m-auto w-8 h-8 pixelated transition-opacity duration-300 ${
                            showPrestigePreview ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white leading-tight truncate">
                          {char.username}
                        </div>
                        <div className="relative h-4 mt-0.5">
                          <div
                            className={`absolute inset-0 text-[11px] font-mono leading-tight truncate transition-opacity duration-300 ${
                              showPrestigePreview ? 'opacity-0' : 'opacity-100'
                            }`}
                            style={{ color: cls.accentColor }}
                          >
                            Lv {char.level} {cls.name}
                          </div>
                          <div
                            className={`absolute inset-0 text-[11px] font-mono font-semibold leading-tight truncate transition-opacity duration-300 ${
                              showPrestigePreview ? 'opacity-100' : 'opacity-0'
                            }`}
                            style={{ color: cls.prestigeAccentColor }}
                          >
                            Lv {char.level} {cls.prestigeName}
                          </div>
                        </div>
                        <div className="text-[10px] font-mono text-amber-400 tabular-nums mt-0.5">
                          Fame {char.fame.toLocaleString()} · {char.tutorialCleared ? 'Nexus' : 'Tutorial'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <button
                        type="button"
                        title={isConfirmingDelete ? 'Confirm delete character' : 'Delete character'}
                        onClick={() => {
                          if (isConfirmingDelete) {
                            setConfirmDeleteId(null);
                            onDeleteCharacter(char.id);
                          } else {
                            setConfirmDeleteId(char.id);
                          }
                        }}
                        className={`px-1.5 py-1 text-[10px] font-mono border transition-colors cursor-pointer shrink-0 ${
                          isConfirmingDelete
                            ? 'bg-red-950/80 border-red-500 text-red-200'
                            : 'bg-[#141824] border-[#282f44] text-slate-400 hover:text-red-300 hover:border-red-700/70'
                        }`}
                      >
                        {isConfirmingDelete ? 'Confirm' : <Trash2 className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        disabled={isPrestigeBusy}
                        onMouseEnter={() => setHoveredPrestigeId(char.id)}
                        onMouseLeave={() => setHoveredPrestigeId((id) => (id === char.id ? null : id))}
                        onClick={() => void handlePrestigeClick()}
                        title={
                          isPrestiged
                            ? `${cls.prestigeName} · Prestige Unlocked`
                            : canPrestige
                            ? `Unlock Prestige: ${cls.prestigeName} (${PRESTIGE_FAME_REQUIREMENT.toLocaleString()} Fame met)`
                            : `Prestige Preview: ${cls.prestigeName} (Requires ${PRESTIGE_FAME_REQUIREMENT.toLocaleString()} Fame)`
                        }
                        className={`px-1.5 py-1 border transition-colors shrink-0 ${
                          isPrestiged
                            ? 'bg-orange-950/70 border-orange-400/80 text-orange-300 cursor-default'
                            : canPrestige
                            ? 'bg-orange-500/20 border-orange-400 text-orange-300 hover:bg-orange-500/35 cursor-pointer'
                            : 'bg-[#1a130b] border-orange-500/70 text-orange-400 hover:bg-orange-950/60 hover:border-orange-300 cursor-pointer'
                        }`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isPrestiged || showPrestigePreview ? 'fill-orange-400 text-orange-300' : 'text-orange-400'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Equipped Gear Strip */}
                  <div className="grid grid-cols-5 gap-1 bg-[#090b10] border border-[#1f2434] p-1">
                    {equipItems.map((item, sIdx) => (
                      <div
                        key={sIdx}
                        className="h-7 bg-[#10131c] border border-[#22283a] flex items-center justify-center"
                        title={item ? `${item.name} (${item.tier})` : 'Empty slot'}
                      >
                        {item ? (
                          <img
                            src={sprites.dataUrls[item.spriteId]}
                            alt={item.name}
                            className="w-5 h-5 pixelated"
                          />
                        ) : (
                          <span className="text-[9px] font-mono text-slate-700">—</span>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayCharacter(char)}
                    className="w-full py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Play Character
                  </button>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-[#222738] text-xs font-mono text-slate-400 tabular-nums">
            <div>
              {bestFame > 0
                ? `Best Fame Record: ${bestFame.toLocaleString()}`
                : 'Progression Mode · Death clears carried gear & 10% Fame'}
            </div>
            <div>Click Play on a saved hero or Create a Character</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 sm:p-6">
      <div className="w-full max-w-3xl max-h-[94vh] overflow-y-auto bg-[#141722] border border-[#343b52] p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Header + Username Selection */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#252b3d] pb-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setStep('ROSTER')}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Characters ({roster.length}/{MAX_CHARACTER_SLOTS})
            </button>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Select a Class
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Choose 1 of 6 classes and enter a username for your new character.
            </p>
          </div>

          <div className="w-full sm:w-56 shrink-0">
            <label
              htmlFor="player-username"
              className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1"
            >
              Username
            </label>
            <input
              id="player-username"
              type="text"
              maxLength={16}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="PixelHero"
              className="w-full px-3 py-2 text-sm font-mono text-white bg-[#0b0d14] border border-[#3a425c] focus:border-amber-400 focus:outline-none placeholder:text-slate-600"
            />
          </div>
        </div>

        {/* 6 Character Class Cards (1 distinct procedural sprite model each) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {CLASS_LIST.map((cls) => {
            const isSelected = cls.id === selectedClass;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClass(cls.id)}
                className={`text-left p-3 border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-[#1b2030] border-amber-400 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.35)]'
                    : 'bg-[#0d1018] border-[#272d40] hover:border-slate-500 hover:bg-[#121622]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 shrink-0 flex items-center justify-center border ${
                      isSelected
                        ? 'bg-[#0a0c12] border-amber-400/60'
                        : 'bg-[#090b10] border-[#22283a]'
                    }`}
                  >
                    <img
                      src={sprites.dataUrls[`${cls.spritePrefix}_down_0`]}
                      alt={`${cls.name} sprite`}
                      className="w-9 h-9 pixelated"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white leading-tight truncate">
                      {cls.name}
                    </div>
                    <div
                      className="text-[11px] font-mono leading-tight mt-0.5 truncate"
                      style={{ color: cls.accentColor }}
                    >
                      {cls.role}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] leading-snug">
                  <div className="text-slate-300 truncate">{cls.weaponDesc}</div>
                  <div className="text-slate-400 font-mono truncate">
                    Space: <span className="text-slate-200">{cls.abilityName}</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1 pt-1 border-t border-[#1e2436] text-[10px] font-mono tabular-nums text-slate-400">
                  <div>
                    HP <span className="text-slate-200">{cls.startingStats.maxHp}</span>
                  </div>
                  <div>
                    ATT <span className="text-slate-200">{cls.startingStats.att}</span>
                  </div>
                  <div>
                    DEF <span className="text-slate-200">{cls.startingStats.def}</span>
                  </div>
                  <div>
                    SPD <span className="text-slate-200">{cls.startingStats.spd}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Class Ability & Controls Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#0d1018] border border-[#272d40] p-3.5">
          <div className="space-y-1">
            <div className="font-semibold text-amber-300">
              {activeCls.name} Ability — {activeCls.abilityName}
            </div>
            <p className="text-slate-300 leading-relaxed">{activeCls.abilityDesc}</p>
          </div>
          <div className="space-y-1 font-mono text-slate-300">
            <div className="font-sans font-semibold text-sky-300">Controls</div>
            <div>WASD Move · Click Shoot · Space Ability</div>
            <div>C Off-Center · R Nexus · 1/2 Pots · F Interact</div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            Creating {resolvedName} · Level 1 {activeCls.name} (Slot {roster.length + 1}/{MAX_CHARACTER_SLOTS})
          </div>
          <div className="flex items-center gap-2 shrink-0 justify-end">
            <button
              type="button"
              onClick={() => onStartNewCharacter(selectedClass, resolvedName, true)}
              className="px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-[#1c2030] border border-[#343b52] hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Skip Tutorial
            </button>
            <button
              type="button"
              onClick={() => onStartNewCharacter(selectedClass, resolvedName, false)}
              className="px-6 py-2.5 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Create &amp; Enter Tutorial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
