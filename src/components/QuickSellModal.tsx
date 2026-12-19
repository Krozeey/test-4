import React, { useEffect, useMemo, useState } from 'react';
import { Coins, Sparkles, Store, X } from 'lucide-react';
import { getItem, getItemGoldValue, getRareGlowClass } from '../game/items';
import { isPetEggItem } from '../game/pets';
import { getSpriteBank } from '../game/sprites';
import { ItemDefinition } from '../game/types';

interface QuickSellModalProps {
  isOpen: boolean;
  onClose: () => void;
  gold: number;
  inventory: (ItemDefinition | null)[];
  hpPotions: number;
  mpPotions: number;
  onSellItems: (params: {
    inventoryIndices: number[];
    beltHpCount: number;
    beltMpCount: number;
    totalGold: number;
  }) => Promise<void>;
}

function tierColor(tier: string): string {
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
  if (tier === 'T1') return 'text-amber-300';
  return 'text-slate-300';
}

export const QuickSellModal: React.FC<QuickSellModalProps> = ({
  isOpen,
  onClose,
  gold,
  inventory,
  hpPotions,
  mpPotions,
  onSellItems,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [stagedIndices, setStagedIndices] = useState<number[]>([]);
  const [stagedBeltHp, setStagedBeltHp] = useState(0);
  const [stagedBeltMp, setStagedBeltMp] = useState(0);
  const [hoveredItem, setHoveredItem] = useState<ItemDefinition | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStagedIndices([]);
      setStagedBeltHp(0);
      setStagedBeltMp(0);
      setHoveredItem(null);
      setBusy(false);
      setStatusMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const hpPotDef = getItem('hp_potion');
  const mpPotDef = getItem('mp_potion');
  const hpPotVal = getItemGoldValue(hpPotDef);
  const mpPotVal = getItemGoldValue(mpPotDef);

  const stagedSet = new Set(stagedIndices);

  const invSellGold = stagedIndices.reduce((sum, idx) => {
    const item = inventory[idx];
    return sum + getItemGoldValue(item);
  }, 0);
  const totalSellGold = invSellGold + stagedBeltHp * hpPotVal + stagedBeltMp * mpPotVal;
  const totalCount = stagedIndices.length + stagedBeltHp + stagedBeltMp;

  const toggleInventorySlot = (idx: number) => {
    if (!inventory[idx] || busy) return;
    if (isPetEggItem(inventory[idx])) {
      setStatusMsg({
        kind: 'err',
        text: 'Pet Eggs cannot be sold — hatch them in your Pet Sanctuary!',
      });
      return;
    }
    if (inventory[idx]?.goldMin !== undefined) {
      setStatusMsg({
        kind: 'err',
        text: 'Open Gold Sacks directly from your inventory for Mystery Gold!',
      });
      return;
    }
    setStatusMsg(null);
    setStagedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const stageLowTier = () => {
    if (busy) return;
    setStatusMsg(null);
    const low: number[] = [];
    inventory.forEach((item, idx) => {
      if (item && !isPetEggItem(item) && (item.tier === 'T0' || item.tier === 'T1')) {
        low.push(idx);
      }
    });
    setStagedIndices(low);
    if (low.length === 0) {
      setStatusMsg({ kind: 'err', text: 'No T0 or T1 items found in your inventory.' });
    }
  };

  const clearOffer = () => {
    if (busy) return;
    setStagedIndices([]);
    setStagedBeltHp(0);
    setStagedBeltMp(0);
    setStatusMsg(null);
  };

  const handleConfirmSell = async () => {
    if (totalCount === 0 || busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await onSellItems({
        inventoryIndices: stagedIndices,
        beltHpCount: stagedBeltHp,
        beltMpCount: stagedBeltMp,
        totalGold: totalSellGold,
      });
      setStagedIndices([]);
      setStagedBeltHp(0);
      setStagedBeltMp(0);
      setStatusMsg({
        kind: 'ok',
        text: `Sold ${totalCount} item${totalCount > 1 ? 's' : ''} for ${totalSellGold}g!`,
      });
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to complete sale.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-2xl bg-[#141722] border border-[#363d54] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0e1018] border-b border-[#262c3f]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#171b29] border border-amber-500/40 flex items-center justify-center">
              <Store className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                Barnaby&apos;s Quick-Sell Stall
              </h2>
              <p className="text-xs font-mono text-slate-400">
                Place unwanted gear or potions into the trade tray for instant Gold
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-2.5 py-1 bg-[#181c2a] border border-amber-500/40 flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              {gold.toLocaleString()}g
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white bg-[#1a1e2c] border border-[#2d3348] hover:border-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Player Inventory */}
          <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Your Inventory
              </span>
              <button
                type="button"
                onClick={stageLowTier}
                className="px-2 py-1 text-[11px] font-mono bg-[#181d2c] border border-[#323a52] hover:border-amber-400/70 text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                Select T0–T1
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {inventory.map((item, idx) => {
                const isStaged = stagedSet.has(idx);
                const val = getItemGoldValue(item);
                const glowClass = getRareGlowClass(item?.tier);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!item || busy}
                    onClick={() => toggleInventorySlot(idx)}
                    onMouseEnter={() => setHoveredItem(item)}
                    onMouseLeave={() => setHoveredItem(null)}
                    className={`relative aspect-square border flex flex-col items-center justify-center transition-colors ${glowClass} ${
                      !item
                        ? 'bg-[#090b10] border-[#1f2434] cursor-default'
                        : isStaged
                        ? 'bg-amber-950/35 border-amber-400 cursor-pointer'
                        : 'bg-[#121622] border-[#2e354a] hover:border-amber-300 cursor-pointer'
                    }`}
                  >
                    {item ? (
                      <>
                        <img
                          src={sprites.dataUrls[item.spriteId]}
                          alt={item.name}
                          className={`relative z-10 w-7 h-7 pixelated ${isStaged ? 'opacity-45' : ''}`}
                        />
                        <span className={`relative z-10 absolute top-0.5 left-1 text-[9px] font-mono font-bold ${tierColor(item.tier)}`}>
                          {item.tier}
                        </span>
                        <span className="relative z-10 absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-amber-300 tabular-nums">
                          {val}g
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-700">{idx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Belt Potions Quick-Stage */}
            <div className="pt-2 border-t border-[#1e2436] space-y-1.5">
              <div className="text-[11px] font-mono text-slate-400">
                Potion Belt ({hpPotVal}g each)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center justify-between bg-[#121622] border border-[#282f44] px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <img src={sprites.dataUrls['item_hp_pot']} alt="HP" className="w-5 h-5 pixelated" />
                    <span className="text-xs font-mono text-slate-200 tabular-nums">
                      HP ({hpPotions - stagedBeltHp})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={hpPotions - stagedBeltHp <= 0 || busy}
                    onClick={() => {
                      setStatusMsg(null);
                      setStagedBeltHp((c) => Math.min(hpPotions, c + 1));
                    }}
                    className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-600/20 border border-amber-500/50 text-amber-300 hover:bg-amber-600/35 disabled:opacity-40 cursor-pointer"
                  >
                    +Sell
                  </button>
                </div>

                <div className="flex items-center justify-between bg-[#121622] border border-[#282f44] px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <img src={sprites.dataUrls['item_mp_pot']} alt="MP" className="w-5 h-5 pixelated" />
                    <span className="text-xs font-mono text-slate-200 tabular-nums">
                      MP ({mpPotions - stagedBeltMp})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={mpPotions - stagedBeltMp <= 0 || busy}
                    onClick={() => {
                      setStatusMsg(null);
                      setStagedBeltMp((c) => Math.min(mpPotions, c + 1));
                    }}
                    className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-600/20 border border-amber-500/50 text-amber-300 hover:bg-amber-600/35 disabled:opacity-40 cursor-pointer"
                  >
                    +Sell
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* NPC Offer Tray */}
          <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 flex flex-col justify-between space-y-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Merchant Offer Tray ({totalCount})
                </span>
                {totalCount > 0 && (
                  <button
                    type="button"
                    onClick={clearOffer}
                    className="text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
                  >
                    Return All
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5 min-h-[124px] bg-[#080a0f] border border-[#1f2434] p-2 content-start">
                {stagedIndices.map((idx) => {
                  const item = inventory[idx];
                  if (!item) return null;
                  const glowClass = getRareGlowClass(item.tier);
                  return (
                    <button
                      key={`offer_${idx}`}
                      type="button"
                      onClick={() => toggleInventorySlot(idx)}
                      onMouseEnter={() => setHoveredItem(item)}
                      onMouseLeave={() => setHoveredItem(null)}
                      title={`Remove ${item.name} from sale`}
                      className={`relative aspect-square bg-[#141926] border border-amber-500/60 hover:border-red-400 flex items-center justify-center cursor-pointer ${glowClass}`}
                    >
                      <img
                        src={sprites.dataUrls[item.spriteId]}
                        alt={item.name}
                        className="relative z-10 w-7 h-7 pixelated"
                      />
                      <span className="relative z-10 absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-amber-300 tabular-nums">
                        {getItemGoldValue(item)}g
                      </span>
                    </button>
                  );
                })}

                {stagedBeltHp > 0 && (
                  <button
                    type="button"
                    onClick={() => setStagedBeltHp((c) => Math.max(0, c - 1))}
                    title="Click to return 1 HP Potion"
                    className="relative aspect-square bg-[#141926] border border-amber-500/60 hover:border-red-400 flex items-center justify-center cursor-pointer"
                  >
                    <img src={sprites.dataUrls['item_hp_pot']} alt="HP" className="w-7 h-7 pixelated" />
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-white">
                      x{stagedBeltHp}
                    </span>
                    <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-amber-300 tabular-nums">
                      {stagedBeltHp * hpPotVal}g
                    </span>
                  </button>
                )}

                {stagedBeltMp > 0 && (
                  <button
                    type="button"
                    onClick={() => setStagedBeltMp((c) => Math.max(0, c - 1))}
                    title="Click to return 1 MP Potion"
                    className="relative aspect-square bg-[#141926] border border-amber-500/60 hover:border-red-400 flex items-center justify-center cursor-pointer"
                  >
                    <img src={sprites.dataUrls['item_mp_pot']} alt="MP" className="w-7 h-7 pixelated" />
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-white">
                      x{stagedBeltMp}
                    </span>
                    <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-amber-300 tabular-nums">
                      {stagedBeltMp * mpPotVal}g
                    </span>
                  </button>
                )}

                {totalCount === 0 && (
                  <div className="col-span-4 py-8 text-center text-xs font-mono text-slate-500">
                    Click items on the left to add them to the shop tray.
                  </div>
                )}
              </div>

              {/* Hovered item info */}
              <div className="h-[52px] overflow-hidden bg-[#0a0c12] border border-[#202638] px-2.5 py-2 text-xs">
                {hoveredItem ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className={`font-semibold ${tierColor(hoveredItem.tier)}`}>
                        {hoveredItem.name}
                      </span>
                      <span className="text-slate-400 font-mono text-[11px] ml-1.5">
                        ({hoveredItem.tier})
                      </span>
                      <p className="text-[11px] text-slate-400 truncate">
                        {hoveredItem.description}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-300 shrink-0 tabular-nums">
                      +{getItemGoldValue(hoveredItem)}g
                    </span>
                  </div>
                ) : (
                  <div className="text-[11px] font-mono text-slate-500">
                    Hover over any item to inspect its Gold payout.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#1e2436]">
              {statusMsg && (
                <div
                  className={`text-xs font-mono px-2.5 py-1.5 border ${
                    statusMsg.kind === 'ok'
                      ? 'text-emerald-300 bg-emerald-950/50 border-emerald-700/60'
                      : 'text-red-200 bg-red-950/60 border-red-700/70'
                  }`}
                >
                  {statusMsg.text}
                </div>
              )}

              <div className="flex items-center justify-between text-sm font-mono">
                <span className="text-slate-400">Total Payout</span>
                <span className="text-base font-bold text-amber-300 tabular-nums">
                  +{totalSellGold.toLocaleString()}g
                </span>
              </div>

              <button
                type="button"
                disabled={totalCount === 0 || busy}
                onClick={handleConfirmSell}
                className="w-full py-2.5 text-sm font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-[#1e2332] disabled:text-slate-500 text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Coins className="w-4 h-4" />
                {busy
                  ? 'Selling...'
                  : totalCount > 0
                  ? `Sell ${totalCount} Item${totalCount > 1 ? 's' : ''} for ${totalSellGold.toLocaleString()}g`
                  : 'Select Items to Sell'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
