import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Coins,
  Crown,
  GripHorizontal,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getItem,
  MATERIAL_DEFS,
  PROFESSION_DEFS,
  PROFESSION_RECIPES,
  PROFESSION_TRAINER_TIERS,
  professionXpForLevel,
} from '../game/items';
import { getSpriteBank } from '../game/sprites';
import { MaterialId, ProfessionId, ProfessionsState } from '../game/types';
import { useDraggablePanel } from '../hooks/useDraggablePanel';

interface ProfessionHallModalProps {
  isOpen: boolean;
  professionId: ProfessionId;
  onClose: () => void;
  gold: number;
  professions: ProfessionsState;
  onUnlockOrUpgrade: (professionId: ProfessionId) => Promise<void>;
  onPurchaseRecipeBook: (recipeId: string) => Promise<void>;
  isVipUnlocked?: boolean;
}

const TRAINER_SPRITE_BY_PROF: Record<ProfessionId, string> = {
  mining: 'npc_miner',
  woodcutting: 'npc_woodcutter',
  enchanting: 'npc_enchanter',
  smithing: 'npc_smith',
  fishing: 'npc_angler',
};

export const ProfessionHallModal: React.FC<ProfessionHallModalProps> = ({
  isOpen,
  professionId,
  onClose,
  gold,
  professions,
  onUnlockOrUpgrade,
  onPurchaseRecipeBook,
  isVipUnlocked = false,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [activeProfId, setActiveProfId] = useState<ProfessionId>(professionId);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  useEffect(() => {
    if (isOpen) {
      setActiveProfId(professionId);
      setNotice(null);
      setBusy(false);
    }
  }, [isOpen, professionId]);

  if (!isOpen) return null;

  const def = PROFESSION_DEFS[activeProfId];
  const prog = professions?.[activeProfId] ?? {
    unlocked: false,
    tier: 0,
    level: 1,
    xp: 0,
    unlockedRecipes: [],
  };
  const spriteId = TRAINER_SPRITE_BY_PROF[activeProfId];
  const neededXp = professionXpForLevel(prog.level);
  const xpPct = Math.min(100, (prog.xp / Math.max(1, neededXp)) * 100);

  const nextTier = prog.unlocked ? prog.tier + 1 : 1;
  const nextTierSpec =
    nextTier <= 4 ? PROFESSION_TRAINER_TIERS.find((t) => t.tier === nextTier) ?? null : null;
  const currentTierSpec =
    prog.unlocked && prog.tier >= 1
      ? PROFESSION_TRAINER_TIERS.find((t) => t.tier === prog.tier) ?? null
      : null;

  const profRecipes = PROFESSION_RECIPES.filter((r) => r.profession === activeProfId);

  const isLockedByVip = def.vipLocked && !isVipUnlocked;

  const handleTrainRank = async () => {
    if (busy || isLockedByVip || !nextTierSpec) return;
    setBusy(true);
    setNotice(null);
    try {
      await onUnlockOrUpgrade(activeProfId);
      setNotice({
        kind: 'ok',
        text:
          nextTier === 1
            ? `Learned ${def.name}! Starter Tier 1 recipes are now in your Professions tab.`
            : `Promoted to ${def.name} Tier ${nextTier} (${nextTierSpec.title})!`,
      });
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Training failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBuyBook = async (recipeId: string, recipeName: string) => {
    if (busy || isLockedByVip) return;
    setBusy(true);
    setNotice(null);
    try {
      await onPurchaseRecipeBook(recipeId);
      setNotice({
        kind: 'ok',
        text: `Studied Tome: ${recipeName}! Recipe unlocked in your Professions tab.`,
      });
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to purchase recipe book.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      ref={panelRef}
      style={containerStyle}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-40 w-[700px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] bg-[#131622] border border-[#323a52] shadow-2xl flex flex-col overflow-hidden resize text-slate-100"
    >
      {/* Draggable Header */}
      <div
        onMouseDown={onHeaderMouseDown}
        title="Click and drag to move window"
        className="flex items-center justify-between px-4 py-3 border-b border-[#252b3d] bg-[#0f121c] cursor-move select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-500" />
          <img
            src={sprites.dataUrls[spriteId]}
            alt={def.trainerName}
            className="w-9 h-9 pixelated bg-[#090b10] border border-[#2a3147] p-1 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white truncate">
                {def.trainerName} — {def.trainerTitle}
              </h2>
              {def.vipLocked && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-mono border flex items-center gap-1 ${
                    isVipUnlocked
                      ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                      : 'bg-amber-950/80 border-amber-500/60 text-amber-300'
                  }`}
                >
                  <Crown className="w-3 h-3" />
                  {isVipUnlocked ? 'VIP UNLOCKED' : 'VIP'}
                </span>
              )}
            </div>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {def.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#181c2b] border border-amber-500/40 text-xs font-mono font-bold text-amber-300 tabular-nums">
            <Coins className="w-3.5 h-3.5" />
            {gold.toLocaleString()}g
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white hover:bg-[#1e2436] cursor-pointer"
            aria-label="Close Trainer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-4 py-2 bg-[#0c0e17] border-b border-[#252b3d] overflow-x-auto">
        {(['mining', 'woodcutting', 'enchanting', 'smithing', 'fishing'] as ProfessionId[]).map(
          (pid) => {
            const pDef = PROFESSION_DEFS[pid];
            const pProg = professions?.[pid];
            const selected = activeProfId === pid;
            return (
              <button
                key={pid}
                type="button"
                disabled={busy}
                onClick={() => {
                  setActiveProfId(pid);
                  setNotice(null);
                }}
                className={`px-2.5 py-1 text-[11px] font-mono border shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                  selected
                    ? 'bg-teal-950/75 border-teal-400 text-teal-200 font-bold'
                    : 'bg-[#121624] border-[#252b3d] text-slate-400 hover:text-slate-200 hover:border-[#39425e]'
                }`}
              >
                <span>{pDef.name}</span>
                {pDef.vipLocked && !isVipUnlocked ? (
                  <Lock className="w-2.5 h-2.5 text-amber-400" />
                ) : pProg?.unlocked ? (
                  <span className="text-[10px] text-emerald-400">Lv{pProg.level}</span>
                ) : (
                  <span className="text-[10px] text-rose-400">New</span>
                )}
              </button>
            );
          }
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {notice && (
          <div
            className={`px-3 py-2 text-xs font-mono border ${
              notice.kind === 'ok'
                ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200'
                : 'bg-red-950/60 border-red-600/60 text-red-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {isLockedByVip ? (
          <div className="bg-amber-950/25 border border-amber-500/50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
              <Lock className="w-4 h-4" />
              {def.name} Is Reserved for Future VIP Unlock
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {def.description}
            </p>
          </div>
        ) : (
          <>
            <div className="bg-[#0d1018] border border-[#242a3d] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white flex items-center gap-2">
                    <span>{def.name} Training</span>
                    {prog.unlocked && currentTierSpec ? (
                      <span className="px-2 py-0.5 text-[10px] font-mono bg-emerald-950/70 border border-emerald-500/50 text-emerald-300">
                        Tier {prog.tier} · {currentTierSpec.title}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-mono bg-rose-950/60 border border-rose-600/50 text-rose-300">
                        Not Yet Learned
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {def.description}
                  </p>
                </div>

                {prog.unlocked && (
                  <div className="text-right font-mono">
                    <div className="text-xs font-bold text-amber-300 tabular-nums">
                      Level {prog.level}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {prog.xp} / {neededXp} XP
                    </div>
                  </div>
                )}
              </div>

              {prog.unlocked && (
                <div className="h-2.5 bg-[#090b10] border border-[#1f2433] overflow-hidden">
                  <div className="h-full bg-teal-500" style={{ width: `${xpPct}%` }} />
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 pt-1">
                {PROFESSION_TRAINER_TIERS.map((tierSpec) => {
                  const owned = prog.unlocked && prog.tier >= tierSpec.tier;
                  const isNext = nextTierSpec?.tier === tierSpec.tier;
                  return (
                    <div
                      key={tierSpec.tier}
                      className={`p-2 border text-[10px] font-mono space-y-0.5 ${
                        owned
                          ? 'bg-emerald-950/35 border-emerald-600/60 text-emerald-200'
                          : isNext
                          ? 'bg-[#121829] border-amber-500/60 text-amber-100'
                          : 'bg-[#090b10] border-[#1f2536] text-slate-500'
                      }`}
                    >
                      <div className="font-bold flex items-center justify-between">
                        <span>Tier {tierSpec.tier}</span>
                        {owned && <Check className="w-3 h-3 text-emerald-400" />}
                      </div>
                      <div>{tierSpec.title}</div>
                      <div className="text-[9px] opacity-80">
                        Req Lv {tierSpec.requiredLevel} ·{' '}
                        {tierSpec.goldCost > 0 ? `${tierSpec.goldCost.toLocaleString()}g` : 'Free'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {nextTierSpec ? (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="text-[11px] font-mono text-slate-300">
                    {!prog.unlocked
                      ? `Learn ${def.name} to start gathering and unlock Tier 1 Starter Recipes.`
                      : `Next Rank: Tier ${nextTierSpec.tier} (${nextTierSpec.title})`}
                  </div>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      prog.level < nextTierSpec.requiredLevel ||
                      gold < nextTierSpec.goldCost
                    }
                    onClick={() => void handleTrainRank()}
                    className="px-3 py-1.5 text-xs font-mono font-bold bg-teal-600 hover:bg-teal-500 disabled:bg-[#1a1f2e] disabled:text-slate-500 text-white shrink-0 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {!prog.unlocked
                      ? `Learn ${def.name}`
                      : `Train Tier ${nextTierSpec.tier} (${nextTierSpec.goldCost.toLocaleString()}g)`}
                  </button>
                </div>
              ) : (
                <div className="text-[11px] font-mono text-emerald-300">
                  Master Rank (Tier 4) mastered!
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  Purchasable Recipe Tomes
                </div>
              </div>

              <div className="space-y-2">
                {profRecipes.length === 0 && (
                  <div className="p-3 bg-[#0d1018] border border-[#252b3d] text-[11px] font-mono text-slate-400">
                    {def.name} is unlocked for your account! Recipe tomes for this VIP profession are coming soon.
                  </div>
                )}
                {profRecipes.map((recipe) => {
                  const learned = prog.unlocked && prog.unlockedRecipes.includes(recipe.id);
                  const tierMet = prog.unlocked && prog.tier >= recipe.minTier;
                  const levelMet = prog.unlocked && prog.level >= recipe.minLevel;
                  const goldMet = gold >= recipe.bookCost;
                  const canBuy = !learned && tierMet && levelMet && goldMet && !busy;

                  const outSprite = recipe.outputItemId
                    ? getItem(recipe.outputItemId)?.spriteId
                    : recipe.outputMaterial
                    ? MATERIAL_DEFS[recipe.outputMaterial.id].spriteId
                    : undefined;
                  const inputs = Object.entries(recipe.inputs) as [MaterialId, number][];

                  return (
                    <div
                      key={recipe.id}
                      className={`p-3 border flex flex-wrap items-center justify-between gap-3 ${
                        learned
                          ? 'bg-emerald-950/25 border-emerald-700/50'
                          : 'bg-[#0d1018] border-[#252b3d]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        {outSprite && (
                          <img
                            src={sprites.dataUrls[outSprite]}
                            alt={recipe.name}
                            className="w-7 h-7 pixelated bg-[#090b10] border border-[#23293c] p-1 shrink-0 mt-0.5"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-white">
                              Tome: {recipe.name}
                            </span>
                            <span className="text-[10px] font-mono text-sky-300">
                              Tier {recipe.minTier} · Lv {recipe.minLevel}+
                            </span>
                            {learned && (
                              <span className="px-1.5 py-0.5 text-[9px] font-mono bg-emerald-900/50 border border-emerald-500/40 text-emerald-300">
                                LEARNED
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">{recipe.description}</p>
                          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-300">
                            {inputs.map(([matId, qty]) => (
                              <span
                                key={matId}
                                className="px-1.5 py-0.5 bg-[#090b10] border border-[#23293c]"
                              >
                                {qty}x {MATERIAL_DEFS[matId].name}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {!learned ? (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => void handleBuyBook(recipe.id, recipe.name)}
                          className="px-3 py-1.5 text-xs font-mono font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-[#1a1f2e] disabled:text-slate-500 text-slate-950 shrink-0 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5"
                        >
                          {!prog.unlocked ? (
                            <>
                              <Lock className="w-3 h-3" />
                              Learn {def.name}
                            </>
                          ) : !tierMet ? (
                            <>
                              <Lock className="w-3 h-3" />
                              Need Tier {recipe.minTier}
                            </>
                          ) : !levelMet ? (
                            <>
                              <Lock className="w-3 h-3" />
                              Need Lv {recipe.minLevel}
                            </>
                          ) : (
                            <>
                              <Coins className="w-3 h-3" />
                              {recipe.bookCost > 0
                                ? `Buy Tome (${recipe.bookCost.toLocaleString()}g)`
                                : 'Study Tome (Free)'}
                            </>
                          )}
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 text-xs font-mono font-bold text-emerald-400 shrink-0">
                          <Check className="w-4 h-4" />
                          In Tab
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
