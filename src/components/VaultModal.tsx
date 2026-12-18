import React, { useEffect, useMemo, useState } from 'react';
import { GripHorizontal, Lock, Shield, X } from 'lucide-react';
import { getItem, getItemGoldValue, getRareGlowClass } from '../game/items';
import { isPetEggItem } from '../game/pets';
import { getSpriteBank } from '../game/sprites';
import { ItemDefinition } from '../game/types';
import { useDraggablePanel } from '../hooks/useDraggablePanel';

interface VaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  vaultSlotsUnlocked: number;
  vaultItems: (string | null)[];
  inventory: (ItemDefinition | null)[];
  onDepositFromInventory: (invIdx: number, vaultIdx: number) => Promise<void>;
  onWithdrawToInventory: (vaultIdx: number, invIdx: number) => Promise<void>;
}

function tierColor(tier: string): string {
  if (tier === 'G') return 'text-yellow-300';
  if (tier === 'MR') return 'text-fuchsia-300';
  if (tier === 'UR' || tier === 'UT') return 'text-cyan-300';
  if (tier === 'R') return 'text-emerald-300';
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

export const VaultModal: React.FC<VaultModalProps> = ({
  isOpen,
  onClose,
  vaultSlotsUnlocked,
  vaultItems,
  inventory,
  onDepositFromInventory,
  onWithdrawToInventory,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [hoveredItem, setHoveredItem] = useState<ItemDefinition | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  useEffect(() => {
    if (isOpen) {
      setHoveredItem(null);
      setBusy(false);
      setNotice(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const unlockedCount = Math.min(10, Math.max(6, vaultSlotsUnlocked));
  const usedUnlockedCount = vaultItems
    .slice(0, unlockedCount)
    .filter((id) => typeof id === 'string' && id.length > 0).length;

  const handleDeposit = async (invIdx: number) => {
    if (busy || !inventory[invIdx]) return;
    if (isPetEggItem(inventory[invIdx])) {
      setNotice('Pet Eggs can only be placed in your Homestead Pet Sanctuary!');
      return;
    }
    const openVaultIdx = vaultItems.findIndex((id, i) => i < unlockedCount && !id);
    if (openVaultIdx === -1) {
      setNotice('All unlocked Vault slots are full!');
      return;
    }
    setNotice(null);
    setBusy(true);
    try {
      await onDepositFromInventory(invIdx, openVaultIdx);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not store item in Vault.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (vaultIdx: number) => {
    if (busy || vaultIdx >= unlockedCount || !vaultItems[vaultIdx]) return;
    const openInvIdx = inventory.findIndex((x) => x === null);
    if (openInvIdx === -1) {
      setNotice('Your character inventory is full!');
      return;
    }
    setNotice(null);
    setBusy(true);
    try {
      await onWithdrawToInventory(vaultIdx, openInvIdx);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not withdraw item from Vault.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      ref={panelRef}
      style={containerStyle}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-40 w-[640px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] bg-[#141722] border border-[#363d54] shadow-2xl flex flex-col overflow-hidden resize text-slate-100"
    >
      {/* Draggable Header */}
      <div
        onMouseDown={onHeaderMouseDown}
        title="Click and drag to move window"
        className="flex items-center justify-between px-5 py-3.5 bg-[#0e1018] border-b border-[#262c3f] cursor-move select-none"
      >
        <div className="flex items-center gap-3">
          <GripHorizontal className="w-4 h-4 text-slate-500" />
          <div className="w-9 h-9 bg-[#171b29] border border-amber-500/40 flex items-center justify-center">
            <Shield className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white leading-tight">
              Universal Account Vault
            </h2>
            <p className="text-xs font-mono text-slate-400">
              Shared across characters ({usedUnlockedCount}/{unlockedCount} active slots)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-white bg-[#1a1e2c] border border-[#2d3348] hover:border-slate-400 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {notice && (
          <div className="px-3 py-2 text-xs font-mono bg-amber-950/70 border border-amber-500/70 text-amber-200">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Vault Slots */}
          <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Account Vault
              </span>
              <span className="text-[11px] font-mono text-slate-400">Click to withdraw</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 10 }).map((_, idx) => {
                const isUnlocked = idx < unlockedCount;
                const itemId = vaultItems[idx];
                const item = itemId ? getItem(itemId) : null;
                const glow = getRareGlowClass(item?.tier);

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isUnlocked || busy || !item}
                    onClick={() => void handleWithdraw(idx)}
                    onMouseEnter={() => setHoveredItem(item)}
                    onMouseLeave={() => setHoveredItem(null)}
                    className={`relative aspect-square border flex items-center justify-center transition-colors ${glow} ${
                      !isUnlocked
                        ? 'bg-[#090b10] border-slate-800 text-slate-700 opacity-50 cursor-not-allowed'
                        : item
                        ? 'bg-[#121622] border-[#323a52] hover:border-amber-400 cursor-pointer'
                        : 'bg-[#0b0e16] border-[#202638] text-slate-600'
                    }`}
                  >
                    {!isUnlocked ? (
                      <Lock className="w-4 h-4 text-slate-600" />
                    ) : item ? (
                      <>
                        <img
                          src={sprites.dataUrls[item.spriteId]}
                          alt={item.name}
                          className="w-7 h-7 pixelated relative z-10"
                        />
                        <span
                          className={`absolute bottom-0.5 right-1 text-[9px] font-mono font-bold z-10 ${tierColor(
                            item.tier
                          )}`}
                        >
                          {item.tier}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-600">V{idx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Character Inventory */}
          <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                Character Inventory
              </span>
              <span className="text-[11px] font-mono text-slate-400">Click to deposit</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {inventory.map((item, idx) => {
                const glow = getRareGlowClass(item?.tier);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy || !item}
                    onClick={() => void handleDeposit(idx)}
                    onMouseEnter={() => setHoveredItem(item)}
                    onMouseLeave={() => setHoveredItem(null)}
                    className={`relative aspect-square border flex items-center justify-center transition-colors ${glow} ${
                      item
                        ? 'bg-[#121622] border-[#323a52] hover:border-sky-400 cursor-pointer'
                        : 'bg-[#0b0e16] border-[#202638] text-slate-600'
                    }`}
                  >
                    {item ? (
                      <>
                        <img
                          src={sprites.dataUrls[item.spriteId]}
                          alt={item.name}
                          className="w-7 h-7 pixelated relative z-10"
                        />
                        <span
                          className={`absolute bottom-0.5 right-1 text-[9px] font-mono font-bold z-10 ${tierColor(
                            item.tier
                          )}`}
                        >
                          {item.tier}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-600">{idx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hover Inspector */}
        <div className="bg-[#0b0e16] border border-[#252b3d] p-3 flex items-center gap-3">
          {hoveredItem ? (
            <>
              <div className="w-9 h-9 bg-[#141824] border border-[#323a52] flex items-center justify-center shrink-0">
                <img
                  src={sprites.dataUrls[hoveredItem.spriteId]}
                  alt={hoveredItem.name}
                  className="w-7 h-7 pixelated"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold">
                  <span className={tierColor(hoveredItem.tier)}>{hoveredItem.name}</span>
                  <span className="font-mono text-[11px] text-slate-400 ml-2">
                    {hoveredItem.tier} · {hoveredItem.category.toUpperCase()}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {hoveredItem.description}
                </div>
              </div>
              <div className="text-xs font-mono font-bold text-amber-300 shrink-0 tabular-nums">
                {getItemGoldValue(hoveredItem)}g
              </div>
            </>
          ) : (
            <div className="text-xs font-mono text-slate-500">
              Hover an item to inspect details, or click to transfer between Inventory and Vault.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
