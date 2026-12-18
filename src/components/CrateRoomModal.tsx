import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Coins, KeyRound, PackageOpen, Sparkles, Trophy, X } from 'lucide-react';
import { retroAudio } from '../game/audio';
import {
  buildCrateReelEntries,
  CRATE_DEFS,
  CRATE_ORDER,
  CrateProgressionContext,
  CrateReward,
  getCrateGoldMultiplier,
  getCrateGoldRange,
  getItem,
  rollCrateReward,
} from '../game/items';
import { getSpriteBank } from '../game/sprites';
import { ClassId, CrateTierId, ItemDefinition } from '../game/types';

interface KeyLocation {
  kind: 'inv' | 'vault';
  idx: number;
}

interface CrateRoomModalProps {
  isOpen: boolean;
  initialCrateId?: CrateTierId;
  onClose: () => void;
  gold: number;
  level: number;
  housingTier: number;
  maxProfTier: number;
  classId: ClassId;
  inventory: (ItemDefinition | null)[];
  vaultItems: (string | null)[];
  vaultSlotsUnlocked: number;
  onConsumeKey: (source: KeyLocation) => Promise<void> | void;
  onAwardReward: (reward: CrateReward) => Promise<void>;
}

const CARD_W = 128;
const CARD_GAP = 8;
const STEP = CARD_W + CARD_GAP;
const TOTAL_CARDS = 42;
const WIN_INDEX = 33;
const SPIN_DURATION_MS = 4200;

function tierBadgeStyle(tier: string): string {
  if (tier === 'G') return 'border-yellow-400 text-yellow-200 bg-yellow-950/75';
  if (tier === 'MR') return 'border-fuchsia-400 text-fuchsia-200 bg-fuchsia-950/75';
  if (tier === 'UR' || tier === 'UT') return 'border-cyan-400 text-cyan-200 bg-cyan-950/75';
  if (tier === 'R') return 'border-emerald-400 text-emerald-200 bg-emerald-950/75';
  if (tier === 'T8') return 'border-pink-400 text-pink-200 bg-pink-950/75';
  if (tier === 'T7') return 'border-red-400 text-red-200 bg-red-950/75';
  if (tier === 'T6') return 'border-orange-400 text-orange-200 bg-orange-950/75';
  if (tier === 'T5') return 'border-indigo-400 text-indigo-200 bg-indigo-950/75';
  if (tier === 'T4') return 'border-rose-400 text-rose-200 bg-rose-950/75';
  if (tier === 'T3') return 'border-purple-400 text-purple-200 bg-purple-950/75';
  return 'border-sky-400 text-sky-200 bg-sky-950/75';
}

function cardBorderStyle(entry: CrateReward): string {
  if (entry.kind === 'gold') {
    return entry.isJackpot
      ? 'border-amber-300 bg-amber-950/55 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
      : 'border-amber-500/60 bg-[#1a150b]';
  }
  const t = entry.item.tier;
  if (t === 'G') return 'border-yellow-300 bg-yellow-950/55 shadow-[0_0_16px_rgba(250,204,21,0.4)]';
  if (t === 'MR') return 'border-fuchsia-400 bg-fuchsia-950/50';
  if (t === 'UR' || t === 'UT') return 'border-cyan-400 bg-cyan-950/50';
  if (t === 'R') return 'border-emerald-400 bg-emerald-950/50';
  if (t === 'T8' || t === 'T7') return 'border-rose-400/80 bg-rose-950/40';
  if (t === 'T6' || t === 'T5') return 'border-indigo-400/80 bg-indigo-950/40';
  return 'border-[#333d58] bg-[#121624]';
}

export const CrateRoomModal: React.FC<CrateRoomModalProps> = ({
  isOpen,
  initialCrateId = 'cove',
  onClose,
  gold,
  level,
  housingTier,
  maxProfTier,
  classId,
  inventory,
  vaultItems,
  vaultSlotsUnlocked,
  onConsumeKey,
  onAwardReward,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [selectedCrate, setSelectedCrate] = useState<CrateTierId>(initialCrateId);
  const [spinning, setSpinning] = useState(false);
  const [reelEntries, setReelEntries] = useState<CrateReward[]>([]);
  const [landedReward, setLandedReward] = useState<CrateReward | null>(null);
  const [claimStatus, setClaimStatus] = useState<'idle' | 'claiming' | 'claimed' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const progCtx: CrateProgressionContext = useMemo(
    () => ({ level, housingTier, maxProfTier, classId }),
    [level, housingTier, maxProfTier, classId]
  );

  // Build idle preview strip whenever modal opens or user picks a different crate
  useEffect(() => {
    if (!isOpen) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setSpinning(false);
      setLandedReward(null);
      setClaimStatus('idle');
      setErrorMsg(null);
      return;
    }
    setSelectedCrate(initialCrateId);
    setLandedReward(null);
    setClaimStatus('idle');
    setErrorMsg(null);
  }, [isOpen, initialCrateId]);

  useEffect(() => {
    if (!isOpen || spinning || landedReward) return;
    const previewWinner = rollCrateReward(selectedCrate, progCtx);
    const preview = buildCrateReelEntries(selectedCrate, previewWinner, progCtx, 18, 8);
    setReelEntries(preview);
    requestAnimationFrame(() => {
      if (stripRef.current && viewportRef.current) {
        const vw = viewportRef.current.clientWidth || 560;
        const startX = vw / 2 - (3 * STEP + CARD_W / 2);
        stripRef.current.style.transform = `translate3d(${startX}px, 0, 0)`;
      }
    });
  }, [isOpen, selectedCrate, landedReward]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const keyCounts = useMemo(() => {
    const out: Record<CrateTierId, { total: number; firstSource: KeyLocation | null }> = {
      cove: { total: 0, firstSource: null },
      crypt: { total: 0, firstSource: null },
      lair: { total: 0, firstSource: null },
      forge: { total: 0, firstSource: null },
      sanctum: { total: 0, firstSource: null },
    };
    for (const id of CRATE_ORDER) {
      const keyItemId = CRATE_DEFS[id].keyItemId;
      for (let i = 0; i < inventory.length; i++) {
        if (inventory[i]?.id === keyItemId) {
          out[id].total++;
          if (!out[id].firstSource) out[id].firstSource = { kind: 'inv', idx: i };
        }
      }
      for (let v = 0; v < vaultSlotsUnlocked && v < vaultItems.length; v++) {
        if (vaultItems[v] === keyItemId) {
          out[id].total++;
          if (!out[id].firstSource) out[id].firstSource = { kind: 'vault', idx: v };
        }
      }
    }
    return out;
  }, [inventory, vaultItems, vaultSlotsUnlocked]);

  if (!isOpen) return null;

  const crateDef = CRATE_DEFS[selectedCrate];
  const keyItemDef = getItem(crateDef.keyItemId);
  const ownedInfo = keyCounts[selectedCrate];
  const [minGold, maxGold] = getCrateGoldRange(selectedCrate, progCtx);
  const goldMult = getCrateGoldMultiplier(progCtx);

  const deliverReward = async (reward: CrateReward) => {
    setClaimStatus('claiming');
    setErrorMsg(null);
    try {
      await onAwardReward(reward);
      setClaimStatus('claimed');
    } catch (err) {
      setClaimStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Failed delivering crate reward.');
    }
  };

  const handleOpenCrate = async () => {
    if (spinning || claimStatus === 'claiming' || !ownedInfo.firstSource) return;
    setErrorMsg(null);
    setLandedReward(null);
    setClaimStatus('idle');

    const keySource = ownedInfo.firstSource;
    try {
      await onConsumeKey(keySource);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not consume Crate Key.');
      return;
    }

    const winner = rollCrateReward(selectedCrate, progCtx);
    const entries = buildCrateReelEntries(
      selectedCrate,
      winner,
      progCtx,
      TOTAL_CARDS,
      WIN_INDEX
    );
    setReelEntries(entries);
    setSpinning(true);

    const vw = viewportRef.current?.clientWidth || 560;
    const startX = vw / 2 - (2 * STEP + CARD_W / 2);
    const jitter = (Math.random() - 0.5) * 44;
    const targetX = vw / 2 - (WIN_INDEX * STEP + CARD_W / 2) + jitter;

    const startTime = performance.now();
    let lastTickIdx = -1;

    const tickFrame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / SPIN_DURATION_MS);
      const ease = 1 - Math.pow(1 - t, 4);
      const curX = startX + (targetX - startX) * ease;

      if (stripRef.current) {
        stripRef.current.style.transform = `translate3d(${curX}px, 0, 0)`;
      }

      const centerIdx = Math.floor((vw / 2 - curX) / STEP);
      if (centerIdx !== lastTickIdx && centerIdx >= 0 && centerIdx < TOTAL_CARDS) {
        lastTickIdx = centerIdx;
        retroAudio.playCrateTick();
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tickFrame);
      } else {
        rafRef.current = null;
        setSpinning(false);
        setLandedReward(winner);
        retroAudio.playCrateJackpot(winner.isJackpot);
        void deliverReward(winner);
      }
    };

    rafRef.current = requestAnimationFrame(tickFrame);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-3xl bg-[#10121c] border border-amber-500/60 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0a0c13] border-b border-amber-500/35">
          <div className="flex items-center gap-3">
            <img
              src={sprites.dataUrls[crateDef.spriteId]}
              alt={crateDef.name}
              className="w-10 h-10 pixelated bg-[#161a28] border border-amber-400/60 p-1 shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white leading-tight">
                  Vaultmaster&apos;s Crate Opening Room
                </h2>
                <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase bg-amber-950/75 border border-amber-500/50 text-amber-300">
                  5 Dungeon Crates
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400">
                Each key opens 1 Crate for a single progression-scaled Armor, Relic, or Gold Jackpot!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-2.5 py-1 bg-[#141826] border border-amber-500/40 text-xs font-mono text-amber-300 flex items-center gap-1.5 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{gold.toLocaleString()}g</span>
            </div>
            <button
              type="button"
              disabled={spinning}
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white bg-[#171c2b] border border-[#2d344c] hover:border-amber-400 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Close Crate Room"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5 Crate Tier Selector Tabs */}
        <div className="grid grid-cols-5 gap-1.5 px-4 py-3 bg-[#0d1018] border-b border-[#22283d]">
          {CRATE_ORDER.map((cid) => {
            const def = CRATE_DEFS[cid];
            const active = selectedCrate === cid;
            const keysOwned = keyCounts[cid].total;
            return (
              <button
                key={cid}
                type="button"
                disabled={spinning}
                onClick={() => {
                  setSelectedCrate(cid);
                  setLandedReward(null);
                  setErrorMsg(null);
                }}
                className={`p-2 border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#1a2033] border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                    : 'bg-[#121623] border-[#262e45] hover:border-slate-500 opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <img
                    src={sprites.dataUrls[def.spriteId]}
                    alt={def.name}
                    className="w-7 h-7 pixelated shrink-0"
                  />
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border tabular-nums ${
                      keysOwned > 0
                        ? 'bg-emerald-950/75 border-emerald-400/70 text-emerald-300'
                        : 'bg-[#090b10] border-[#2a3147] text-slate-500'
                    }`}
                  >
                    {keysOwned} Key{keysOwned === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-100 truncate">
                  T{def.rank} {def.name.replace(' Crate', '')}
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate">
                  {def.tierWeights.map((t) => t.tier).join(' · ')}
                </div>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Crate Info + Progression Scaling Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0d14] border border-[#252d44] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {keyItemDef && (
                <img
                  src={sprites.dataUrls[keyItemDef.spriteId]}
                  alt={keyItemDef.name}
                  className="w-7 h-7 pixelated bg-[#141826] border border-[#2f3954] p-0.5 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-200 truncate">
                  {crateDef.name} · Requires {keyItemDef?.name ?? 'Crate Key'}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  Drops inside {crateDef.dungeonLabel} · {crateDef.nicheSummary}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] font-mono text-emerald-300 font-semibold tabular-nums">
                {goldMult}x Scaling (Lv {level} · Home T{housingTier} · Prof T{maxProfTier})
              </div>
              <div className="text-[10px] font-mono text-amber-300 tabular-nums">
                Gold Jackpot Range: {minGold.toLocaleString()}g – {maxGold.toLocaleString()}g
              </div>
            </div>
          </div>

          {/* Rolling Crate Reel Viewport */}
          <div className="relative">
            {/* Center Selector Needle */}
            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center justify-between">
              <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[10px] border-l-transparent border-r-transparent border-t-amber-400" />
              <div className="w-[2px] flex-1 bg-amber-400/90 shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
              <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-b-[10px] border-l-transparent border-r-transparent border-b-amber-400" />
            </div>

            {/* Side Fade Vignette */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#090b10] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#090b10] to-transparent z-10" />

            <div
              ref={viewportRef}
              className="relative h-36 overflow-hidden bg-[#080a10] border-2 border-[#2b344e] flex items-center"
            >
              <div
                ref={stripRef}
                className="flex items-center gap-2 will-change-transform"
              >
                {reelEntries.map((entry, idx) => (
                  <div
                    key={idx}
                    className={`w-[128px] h-[112px] shrink-0 border-2 p-2 flex flex-col items-center justify-between text-center ${cardBorderStyle(
                      entry
                    )}`}
                  >
                    <div className="w-full flex items-center justify-between">
                      <span
                        className={`text-[9px] font-mono font-bold px-1 border ${
                          entry.kind === 'gold'
                            ? 'border-amber-400 text-amber-200 bg-amber-950/75'
                            : tierBadgeStyle(entry.item.tier)
                        }`}
                      >
                        {entry.kind === 'gold' ? 'GOLD' : entry.item.tier}
                      </span>
                      {entry.isJackpot && (
                        <Sparkles className="w-3 h-3 text-yellow-300 shrink-0" />
                      )}
                    </div>

                    {entry.kind === 'gold' ? (
                      <div className="w-10 h-10 bg-amber-950/50 border border-amber-500/50 flex items-center justify-center">
                        <Coins className="w-6 h-6 text-amber-300" />
                      </div>
                    ) : (
                      <img
                        src={sprites.dataUrls[entry.item.spriteId]}
                        alt={entry.item.name}
                        className="w-10 h-10 pixelated"
                      />
                    )}

                    <div className="text-[10px] font-semibold text-slate-100 leading-tight line-clamp-2 w-full">
                      {entry.kind === 'gold'
                        ? `${entry.amount.toLocaleString()}g`
                        : entry.item.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Jackpot Winner Popup Overlay inside Modal */}
            {landedReward && !spinning && (
              <div className="mt-3 p-3.5 bg-gradient-to-r from-amber-950/80 via-[#1b1609] to-amber-950/80 border-2 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.28)] flex items-center justify-between gap-4 animate-pulse-once">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 shrink-0 bg-[#120e07] border-2 border-amber-300 flex items-center justify-center">
                    {landedReward.kind === 'gold' ? (
                      <Coins className="w-7 h-7 text-amber-300" />
                    ) : (
                      <img
                        src={sprites.dataUrls[landedReward.item.spriteId]}
                        alt={landedReward.item.name}
                        className="w-9 h-9 pixelated"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-amber-300">
                      <Trophy className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                      <span>
                        {landedReward.isJackpot ? 'JACKPOT WINNER!' : 'CRATE REWARD UNLOCKED!'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      {landedReward.kind === 'gold'
                        ? `+${landedReward.amount.toLocaleString()} Gold Lump`
                        : `${landedReward.item.name} (${landedReward.item.tier})`}
                    </div>
                    <div className="text-[11px] font-mono text-slate-300 truncate">
                      {landedReward.kind === 'gold'
                        ? 'Added straight to your Account Treasury.'
                        : landedReward.item.description}
                    </div>
                  </div>
                </div>
                {claimStatus === 'claiming' ? (
                  <span className="px-2.5 py-1 text-[11px] font-mono font-bold bg-amber-950/80 border border-amber-400/70 text-amber-200 shrink-0">
                    Delivering...
                  </span>
                ) : claimStatus === 'error' ? (
                  <button
                    type="button"
                    onClick={() => void deliverReward(landedReward)}
                    className="px-2.5 py-1 text-[11px] font-mono font-bold bg-red-900/80 hover:bg-red-800 border border-red-400 text-red-100 shrink-0 cursor-pointer"
                  >
                    Retry Claim
                  </button>
                ) : (
                  <span className="px-2.5 py-1 text-[11px] font-mono font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300 shrink-0">
                    Claimed!
                  </span>
                )}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="px-3 py-2 text-xs font-mono bg-red-950/70 border border-red-500/70 text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Owned {keyItemDef?.name ?? 'Keys'}:{' '}
                <strong className={ownedInfo.total > 0 ? 'text-emerald-300' : 'text-red-400'}>
                  {ownedInfo.total}
                </strong>
                <span className="text-slate-500"> (checks Inventory &amp; Vault)</span>
              </span>
            </div>

            <button
              type="button"
              disabled={spinning || claimStatus === 'claiming' || ownedInfo.total <= 0}
              onClick={() => void handleOpenCrate()}
              className="px-5 py-2.5 text-sm font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-[#1d2233] disabled:text-slate-500 text-slate-950 border border-amber-300 disabled:border-[#2c344d] cursor-pointer disabled:cursor-not-allowed flex items-center gap-2 shadow-lg"
            >
              <PackageOpen className="w-4 h-4" />
              <span>
                {spinning
                  ? 'Rolling Crate...'
                  : ownedInfo.total > 0
                  ? landedReward
                    ? 'Roll Another Crate (1 Key)'
                    : 'Open Crate (1 Key)'
                  : `Need ${keyItemDef?.name ?? 'Crate Key'}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
