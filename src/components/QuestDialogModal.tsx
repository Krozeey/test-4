import React, { useEffect, useMemo, useState } from 'react';
import { Check, Coins, ScrollText, Shield, Sparkles, Sword, X } from 'lucide-react';
import { CLASSES } from '../game/classes';
import { getItem } from '../game/items';
import {
  computeSmartGearUpgradeReward,
  getDefaultT1ChoicesForClass,
  getOfferedQuestsForPlayer,
  getT1AbilityChoices,
  getT1ArmorChoices,
  getT1WeaponChoices,
  isQuestActive,
  isQuestCompleted,
  isQuestReadyToTurnIn,
  MAX_ACTIVE_QUESTS,
  QUEST_REGISTRY,
  QuestDifficulty,
  TUTORIAL_QUEST_ID,
} from '../game/quests';
import { getSpriteBank } from '../game/sprites';
import { CharacterQuestState, ClassId, EquipmentLoadout, ItemDefinition } from '../game/types';

export type QuestDialogMode = 'start' | 'turnin';

interface QuestDialogModalProps {
  isOpen: boolean;
  mode: QuestDialogMode;
  questId: string;
  classId: ClassId;
  level: number;
  prestiged: boolean;
  tutorialCleared: boolean;
  equipment: EquipmentLoadout;
  questState: CharacterQuestState;
  onAccept: (questId: string) => void;
  onClaim: (
    questId: string,
    choices?: { weaponId: string; armorId: string; abilityId: string }
  ) => void;
  onClose: () => void;
}

function summarizeItemStat(item: ItemDefinition): string {
  if (item.category === 'weapon') {
    return `${item.minDmg ?? 0}–${item.maxDmg ?? 0} dmg`;
  }
  const parts: string[] = [];
  if (item.bonuses?.def) parts.push(`+${item.bonuses.def} DEF`);
  if (item.bonuses?.att) parts.push(`+${item.bonuses.att} ATT`);
  if (item.bonuses?.maxHp) parts.push(`+${item.bonuses.maxHp} HP`);
  if (item.bonuses?.maxMp) parts.push(`+${item.bonuses.maxMp} MP`);
  if (item.bonuses?.dex) parts.push(`+${item.bonuses.dex} DEX`);
  if (item.bonuses?.wis) parts.push(`+${item.bonuses.wis} WIS`);
  if (item.mpCost) parts.push(`${item.mpCost} MP`);
  return parts.slice(0, 2).join(' · ') || item.tier;
}

function difficultyBadge(diff: QuestDifficulty): { label: string; cls: string } {
  if (diff === 'easy') {
    return {
      label: 'EASY',
      cls: 'border-emerald-400/70 bg-emerald-950/65 text-emerald-300',
    };
  }
  if (diff === 'medium') {
    return {
      label: 'MEDIUM',
      cls: 'border-amber-400/70 bg-amber-950/65 text-amber-300',
    };
  }
  if (diff === 'hard') {
    return {
      label: 'HARD',
      cls: 'border-rose-400/70 bg-rose-950/65 text-rose-300',
    };
  }
  return {
    label: 'TRIAL',
    cls: 'border-sky-400/70 bg-sky-950/65 text-sky-300',
  };
}

export const QuestDialogModal: React.FC<QuestDialogModalProps> = ({
  isOpen,
  mode,
  questId,
  classId,
  level,
  prestiged,
  tutorialCleared,
  equipment,
  questState,
  onAccept,
  onClaim,
  onClose,
}) => {
  const def = QUEST_REGISTRY[questId];
  const cls = CLASSES[classId];
  const spriteUrls = useMemo(() => getSpriteBank().dataUrls, []);

  const weapons = useMemo(() => getT1WeaponChoices(), []);
  const armors = useMemo(() => getT1ArmorChoices(), []);
  const abilities = useMemo(() => getT1AbilityChoices(), []);

  const defaults = useMemo(() => getDefaultT1ChoicesForClass(classId), [classId]);
  const [selectedWeaponId, setSelectedWeaponId] = useState(defaults.weaponId);
  const [selectedArmorId, setSelectedArmorId] = useState(defaults.armorId);
  const [selectedAbilityId, setSelectedAbilityId] = useState(defaults.abilityId);

  const offeredQuests = useMemo(
    () => getOfferedQuestsForPlayer(level, prestiged, questState),
    [level, prestiged, questState]
  );
  const [selectedOfferedId, setSelectedOfferedId] = useState<string>(offeredQuests[0]?.id ?? '');

  useEffect(() => {
    if (isOpen) {
      setSelectedWeaponId(defaults.weaponId);
      setSelectedArmorId(defaults.armorId);
      setSelectedAbilityId(defaults.abilityId);
    }
  }, [isOpen, defaults]);

  useEffect(() => {
    if (offeredQuests.length > 0 && !offeredQuests.some((q) => q.id === selectedOfferedId)) {
      setSelectedOfferedId(offeredQuests[0].id);
    }
  }, [offeredQuests, selectedOfferedId]);

  if (!isOpen || !def) return null;

  const tutorialActive = isQuestActive(questState, TUTORIAL_QUEST_ID);
  const tutorialDoneOrSkipped = tutorialCleared || isQuestCompleted(questState, TUTORIAL_QUEST_ID);
  const showNexusBountyBoard = mode === 'turnin' && tutorialDoneOrSkipped && !tutorialActive;
  const questLogFull = questState.active.length >= MAX_ACTIVE_QUESTS;

  const renderRewardPreview = (diff: 'easy' | 'medium' | 'hard', sackId: string) => {
    const upgrade = computeSmartGearUpgradeReward(classId, equipment, diff);
    const sackItem = getItem(sackId);
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex items-center gap-2.5 px-2.5 py-2 border border-sky-500/45 bg-[#0b1322]">
          <img
            src={spriteUrls[upgrade.rewardItem.spriteId]}
            alt={upgrade.rewardItem.name}
            className="w-8 h-8 object-contain shrink-0 bg-[#070b14] border border-[#25304a] p-0.5"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-bold text-sky-300 uppercase">
              Smart Upgrade · {upgrade.rewardItem.tier}
            </div>
            <div className="font-mono text-[11px] font-bold text-slate-100 truncate">
              {upgrade.rewardItem.name}
            </div>
            <div className="font-mono text-[9.5px] text-slate-400 truncate">
              {upgrade.reason}
            </div>
          </div>
        </div>
        {sackItem && (
          <div className="flex items-center gap-2.5 px-2.5 py-2 border border-amber-500/45 bg-[#19130a]">
            <img
              src={spriteUrls[sackItem.spriteId]}
              alt={sackItem.name}
              className="w-8 h-8 object-contain shrink-0 bg-[#0d0a05] border border-amber-700/50 p-0.5"
              style={{ imageRendering: 'pixelated' }}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold text-amber-300 uppercase">
                Mystery Gold Sack
              </div>
              <div className="font-mono text-[11px] font-bold text-amber-100 truncate">
                {sackItem.name}
              </div>
              <div className="font-mono text-[9.5px] text-amber-300/85 truncate tabular-nums">
                {sackItem.goldMin}–{sackItem.goldMax} Mystery Gold
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (showNexusBountyBoard) {
    const activeTurnInQuests = questState.active.filter(
      (rec) => QUEST_REGISTRY[rec.questId] && rec.questId !== TUTORIAL_QUEST_ID
    );
    const selectedOffer =
      offeredQuests.find((q) => q.id === selectedOfferedId) ?? offeredQuests[0] ?? null;
    const selectedOfferDiff = selectedOffer ? difficultyBadge(selectedOffer.difficulty) : null;

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-3xl bg-[#0d121d] border-2 border-amber-500/70 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#141c2c] border-b border-amber-500/35">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 border border-amber-400/60 bg-[#090d16] flex items-center justify-center shrink-0">
                <img
                  src={spriteUrls['npc_quest_commander']}
                  alt="Commander Vael"
                  className="w-9 h-9 object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold tracking-widest text-amber-300 uppercase">
                  NEXUS COMMANDER · LV {level} BOUNTY BOARD
                </div>
                <h2 className="font-mono text-base font-bold text-slate-50 leading-tight truncate">
                  Commander Vael — Realm Contracts ({questState.active.length}/{MAX_ACTIVE_QUESTS})
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4">
            {/* Active & Ready Turn-Ins */}
            {activeTurnInQuests.length > 0 && (
              <div className="space-y-2">
                <div className="font-mono text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  Your Active Contracts
                </div>
                <div className="space-y-2">
                  {activeTurnInQuests.map((rec) => {
                    const qDef = QUEST_REGISTRY[rec.questId];
                    if (!qDef) return null;
                    const qReady = isQuestReadyToTurnIn(questState, rec.questId);
                    const badge = difficultyBadge(qDef.difficulty);
                    return (
                      <div
                        key={rec.questId}
                        className={`border p-3 space-y-2.5 ${
                          qReady
                            ? 'border-emerald-400/75 bg-emerald-950/20'
                            : 'border-slate-700/80 bg-[#0b101b]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 border font-mono text-[9.5px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-100 truncate">
                              {qDef.title}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400 truncate">
                              · {qDef.zoneLabel}
                            </span>
                          </div>
                          {qReady ? (
                            <button
                              type="button"
                              onClick={() => onClaim(rec.questId)}
                              className="px-3 py-1.5 border border-emerald-400 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                            >
                              Claim Reward
                            </button>
                          ) : (
                            <span className="font-mono text-[10px] text-slate-400 shrink-0">
                              In Progress
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {qDef.objectives.map((obj) => {
                            const cur = Math.min(obj.target, rec.progress[obj.id] ?? 0);
                            const done = cur >= obj.target;
                            return (
                              <div
                                key={obj.id}
                                className={`flex items-center justify-between gap-2 px-2 py-1 border font-mono text-[10.5px] ${
                                  done
                                    ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                                    : 'border-slate-800 bg-[#090d16] text-slate-300'
                                }`}
                              >
                                <span className="truncate">{obj.label}</span>
                                <span className="font-bold tabular-nums shrink-0">
                                  {cur}/{obj.target}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        {qReady && qDef.reward.kind === 'smart_upgrade_and_sack' && (
                          <div className="pt-1 space-y-1.5">
                            <p className="font-mono text-[11px] text-emerald-200/95">
                              {qDef.turnInParagraphs[0]}
                            </p>
                            {renderRewardPreview(qDef.reward.difficulty, qDef.reward.goldSackId)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3 Offered Choices */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  Choose a Contract (3 Available)
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  Scaled for Level {level}{prestiged ? ' · Prestiged' : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {offeredQuests.map((q) => {
                  const badge = difficultyBadge(q.difficulty);
                  const isSel = selectedOffer?.id === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setSelectedOfferedId(q.id)}
                      className={`text-left p-3 border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        isSel
                          ? 'border-amber-400 bg-amber-500/12'
                          : 'border-slate-700/80 bg-[#0b101b] hover:border-slate-500'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 border font-mono text-[9px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <span className="font-mono text-[9.5px] text-slate-400 truncate">
                            {q.zoneLabel}
                          </span>
                        </div>
                        <div className="font-mono text-xs font-bold text-slate-100 leading-snug">
                          {q.title}
                        </div>
                        <p className="font-mono text-[10px] text-slate-400 leading-snug line-clamp-2">
                          {q.summary}
                        </p>
                      </div>
                      <div className="font-mono text-[9.5px] text-amber-300/90 flex items-center gap-1 pt-1 border-t border-slate-800/80">
                        <Coins className="w-3 h-3 shrink-0" />
                        <span>Smart Upgrade + Gold Sack</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedOffer && selectedOfferDiff && (
                <div className="border border-slate-700/80 bg-[#090d15] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 border font-mono text-[10px] font-bold ${selectedOfferDiff.cls}`}
                      >
                        {selectedOfferDiff.label}
                      </span>
                      <h3 className="font-mono text-sm font-bold text-amber-200 truncate">
                        {selectedOffer.title}
                      </h3>
                    </div>
                    <span className="font-mono text-[10.5px] text-slate-400 shrink-0">
                      {selectedOffer.zoneLabel}
                    </span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[12px] leading-relaxed text-slate-200">
                    {selectedOffer.introParagraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono text-[10.5px] font-bold text-amber-300 uppercase tracking-wider">
                      Objectives
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {selectedOffer.objectives.map((obj) => (
                        <div
                          key={obj.id}
                          className="flex items-center justify-between px-2.5 py-1.5 border border-slate-700/70 bg-[#0d1320] font-mono text-[11px] text-slate-200"
                        >
                          <span className="truncate">{obj.label}</span>
                          <span className="font-bold text-amber-300 tabular-nums shrink-0 ml-2">
                            0/{obj.target}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {selectedOffer.reward.kind === 'smart_upgrade_and_sack' && (
                    <div className="space-y-1.5">
                      <div className="font-mono text-[10.5px] font-bold text-sky-300 uppercase tracking-wider">
                        Guaranteed Rewards (Scanned From Your Gear)
                      </div>
                      {renderRewardPreview(
                        selectedOffer.reward.difficulty,
                        selectedOffer.reward.goldSackId
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="button"
                      disabled={questLogFull}
                      onClick={() => onAccept(selectedOffer.id)}
                      className="px-5 py-2 border border-amber-400 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-mono text-xs font-bold transition-colors cursor-pointer"
                    >
                      {questLogFull
                        ? `Quest Log Full (${MAX_ACTIVE_QUESTS}/${MAX_ACTIVE_QUESTS})`
                        : 'Accept Bounty'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end px-4 py-3 bg-[#141c2c] border-t border-slate-700/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-600 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-mono text-xs font-semibold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== TUTORIAL QUEST VIEW ====================
  const active = isQuestActive(questState, questId);
  const completed = isQuestCompleted(questState, questId);
  const ready = isQuestReadyToTurnIn(questState, questId);
  const rec = questState.active.find((q) => q.questId === questId);

  const npcName = mode === 'start' ? def.giverName : def.turnInName;
  const npcTitle = mode === 'start' ? def.giverTitle : def.turnInTitle;
  const npcSprite = mode === 'start' ? 'npc_quest_guide' : 'npc_quest_commander';
  const sackPreview =
    def.reward.kind === 't1_starter_choice' ? getItem(def.reward.goldSackId) : null;

  const paragraphs =
    mode === 'start'
      ? active
        ? def.inProgressParagraphs
        : completed
        ? [
            'The crypt passage stands clear because of your courage. May your blade stay sharp out in the Realm, hero.',
          ]
        : def.introParagraphs
      : ready
      ? def.turnInParagraphs
      : [
          active
            ? def.turnInReminder
            : 'Speak with Elder Rowan inside the Tutorial Crypt to accept your trial, then return to me once the Hollow Shadowlord falls.',
        ];

  const renderChoiceGroup = (
    title: string,
    icon: React.ReactNode,
    items: ItemDefinition[],
    selectedId: string,
    onSelect: (id: string) => void,
    matchesClass: (it: ItemDefinition) => boolean
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-300 uppercase tracking-wider">
        {icon}
        <span>{title}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {items.map((item) => {
          const isSelected = selectedId === item.id;
          const isMatch = matchesClass(item);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex items-center gap-2 p-2 border text-left transition-colors duration-150 cursor-pointer ${
                isSelected
                  ? 'border-amber-400 bg-amber-500/18 text-amber-50'
                  : 'border-slate-700/80 bg-[#0d1320]/85 hover:border-slate-500 text-slate-200'
              }`}
            >
              <img
                src={spriteUrls[item.spriteId]}
                alt={item.name}
                className="w-7 h-7 object-contain shrink-0"
                style={{ imageRendering: 'pixelated' }}
              />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-bold leading-tight truncate">
                  {item.name}
                </div>
                <div className="font-mono text-[9.5px] text-slate-400 truncate mt-0.5">
                  {summarizeItemStat(item)}
                  {isMatch ? ' · Match' : ''}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#0d121d] border-2 border-amber-500/70 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#141c2c] border-b border-amber-500/35">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 border border-amber-400/60 bg-[#090d16] flex items-center justify-center shrink-0">
              <img
                src={spriteUrls[npcSprite]}
                alt={npcName}
                className="w-9 h-9 object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold tracking-widest text-amber-300 uppercase">
                {npcTitle}
              </div>
              <h2 className="font-mono text-base font-bold text-slate-50 leading-tight truncate">
                {npcName} — {def.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Story Copy */}
          <div className="space-y-2.5 font-mono text-[12.5px] leading-relaxed text-slate-200 border border-slate-700/70 bg-[#090d15] p-3.5">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          {/* Quest Objectives Checklist */}
          <div className="space-y-1.5 border border-slate-700/70 bg-[#101624]/80 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-300 uppercase tracking-wider">
              <ScrollText className="w-3.5 h-3.5" />
              <span>Objectives</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
              {def.objectives.map((obj) => {
                const current = completed
                  ? obj.target
                  : Math.min(obj.target, rec?.progress[obj.id] ?? 0);
                const done = current >= obj.target;
                return (
                  <div
                    key={obj.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border font-mono text-[11px] ${
                      done
                        ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-700/70 bg-[#0b101b] text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-3.5 h-3.5 border shrink-0 flex items-center justify-center ${
                          done
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-500'
                        }`}
                      >
                        {done && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className="truncate">{obj.label}</span>
                    </span>
                    <span className="font-bold tabular-nums shrink-0">
                      {current}/{obj.target}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selectable T1 Reward Picker + Mystery Gold Sack */}
          {mode === 'turnin' && ready && def.reward.kind === 't1_starter_choice' && (
            <div className="space-y-3 border border-amber-500/45 bg-[#121826]/90 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono text-xs font-bold text-amber-200">
                  Choose Your Tier 1 Starter Arsenal
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {cls.name} matches pre-selected
                </span>
              </div>
              {renderChoiceGroup(
                '1. T1 Weapon',
                <Sword className="w-3.5 h-3.5" />,
                weapons,
                selectedWeaponId,
                setSelectedWeaponId,
                (it) => it.weaponKind === cls.weaponKind
              )}
              {renderChoiceGroup(
                '2. T1 Armor',
                <Shield className="w-3.5 h-3.5" />,
                armors,
                selectedArmorId,
                setSelectedArmorId,
                (it) => it.armorKind === cls.armorKind
              )}
              {renderChoiceGroup(
                '3. T1 Ability',
                <Sparkles className="w-3.5 h-3.5" />,
                abilities,
                selectedAbilityId,
                setSelectedAbilityId,
                (it) => it.abilityKind === cls.abilityKind
              )}
              {sackPreview && (
                <div className="flex items-center gap-2.5 px-2.5 py-2 border border-amber-500/45 bg-[#19130a]">
                  <img
                    src={spriteUrls[sackPreview.spriteId]}
                    alt={sackPreview.name}
                    className="w-7 h-7 object-contain shrink-0"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <div className="font-mono text-[11px] text-amber-200">
                    + Bonus <span className="font-bold">{sackPreview.name}</span> ({sackPreview.goldMin}–{sackPreview.goldMax} Mystery Gold)
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 px-4 py-3 bg-[#141c2c] border-t border-slate-700/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-600 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-mono text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>

          {mode === 'start' && !active && !completed && (
            <button
              type="button"
              disabled={questLogFull}
              onClick={() => {
                onAccept(questId);
                onClose();
              }}
              className="px-5 py-2 border border-amber-400 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-mono text-xs font-bold transition-colors cursor-pointer"
            >
              {questLogFull ? 'Quest Log Full (3/3)' : def.acceptButtonLabel}
            </button>
          )}

          {mode === 'turnin' && ready && (
            <button
              type="button"
              onClick={() => {
                onClaim(questId, {
                  weaponId: selectedWeaponId,
                  armorId: selectedArmorId,
                  abilityId: selectedAbilityId,
                });
                onClose();
              }}
              className="px-5 py-2 border border-emerald-400 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-xs font-bold transition-colors cursor-pointer"
            >
              {def.claimButtonLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
