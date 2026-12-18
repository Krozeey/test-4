import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Clock, Coins, ShieldAlert, X } from 'lucide-react';
import { getItem, getRareGlowClass } from '../game/items';
import { getSpriteBank } from '../game/sprites';
import { ItemDefinition, TradeSession } from '../game/types';

interface TradeModalProps {
  trade: TradeSession | null;
  myUid: string;
  playerGold: number;
  inventory: (ItemDefinition | null)[];
  onUpdateOffer: (offerSlots: number[], offerItemIds: string[], offerGold: number) => Promise<void>;
  onSetAccept: (accept: boolean) => Promise<void>;
  onCancel: () => Promise<void>;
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

export const TradeModal: React.FC<TradeModalProps> = ({
  trade,
  myUid,
  playerGold,
  inventory,
  onUpdateOffer,
  onSetAccept,
  onCancel,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [goldDraft, setGoldDraft] = useState<string>('0');
  const [hoverInfo, setHoverInfo] = useState<{
    item: ItemDefinition;
    x: number;
    y: number;
  } | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  const amFrom = trade ? trade.fromUid === myUid : true;
  const myOfferGold = trade ? (amFrom ? trade.fromOfferGold : trade.toOfferGold) : 0;

  useEffect(() => {
    setGoldDraft(String(myOfferGold));
  }, [trade?.id, myOfferGold]);

  useLayoutEffect(() => {
    if (!hoverInfo || !tooltipRef.current) return;
    const rect = tooltipRef.current.getBoundingClientRect();
    const pad = 12;
    let left = hoverInfo.x + 14;
    if (left + rect.width > window.innerWidth - pad) {
      left = hoverInfo.x - rect.width - 14;
    }
    left = Math.max(pad, Math.min(window.innerWidth - rect.width - pad, left));

    let top = hoverInfo.y + 14;
    if (top + rect.height > window.innerHeight - pad) {
      top = hoverInfo.y - rect.height - 14;
    }
    top = Math.max(pad, Math.min(window.innerHeight - rect.height - pad, top));
    setTooltipPos({ left, top });
  }, [hoverInfo]);

  if (!trade || (trade.status !== 'pending' && trade.status !== 'active')) {
    return null;
  }

  // Only show the pending waiting screen for the initiator; receiver sees an accept/decline card in top-left stack
  if (trade.status === 'pending' && trade.fromUid !== myUid) {
    return null;
  }

  const partnerName = amFrom ? trade.toUsername : trade.fromUsername;
  const myOfferSlots = amFrom ? trade.fromOfferSlots : trade.toOfferSlots;
  const partnerOfferItemIds = amFrom ? trade.toOfferItemIds : trade.fromOfferItemIds;
  const partnerOfferGold = amFrom ? trade.toOfferGold : trade.fromOfferGold;
  const myAccepted = amFrom ? trade.fromAccepted : trade.toAccepted;
  const partnerAccepted = amFrom ? trade.toAccepted : trade.fromAccepted;

  const offeredSlotSet = new Set(myOfferSlots);
  const myOfferItems = myOfferSlots
    .map((slotIdx) => ({ slotIdx, item: inventory[slotIdx] ?? null }))
    .filter((x): x is { slotIdx: number; item: ItemDefinition } => x.item !== null);

  const partnerOfferItems = partnerOfferItemIds
    .map((id) => getItem(id))
    .filter((x): x is ItemDefinition => x !== null);

  const myOccupiedCount = inventory.filter((x) => x !== null).length;
  const keptCount = Math.max(0, myOccupiedCount - myOfferSlots.length);
  const freeSlotsAfterRemoval = 8 - keptCount;
  const missingSpace = Math.max(0, partnerOfferItems.length - freeSlotsAfterRemoval);
  const hasEnoughSpace = missingSpace === 0;
  const parsedDraftGold = Math.max(0, Math.min(playerGold, Math.floor(Number(goldDraft) || 0)));
  const goldDirty = parsedDraftGold !== myOfferGold;
  const hasEnoughGold = myOfferGold <= playerGold;

  const runAction = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Trade action failed.');
    } finally {
      setBusy(false);
    }
  };

  const buildOfferPayload = () => {
    const validSlots: number[] = [];
    const validIds: string[] = [];
    for (const idx of myOfferSlots) {
      const it = inventory[idx];
      if (it) {
        validSlots.push(idx);
        validIds.push(it.id);
      }
    }
    return { validSlots, validIds };
  };

  const toggleInventorySlot = (slotIdx: number) => {
    const item = inventory[slotIdx];
    if (!item && !offeredSlotSet.has(slotIdx)) return;

    const nextSlots = offeredSlotSet.has(slotIdx)
      ? myOfferSlots.filter((s) => s !== slotIdx)
      : [...myOfferSlots, slotIdx].slice(0, 8);

    const validSlots: number[] = [];
    const validIds: string[] = [];
    for (const idx of nextSlots) {
      const it = inventory[idx];
      if (it) {
        validSlots.push(idx);
        validIds.push(it.id);
      }
    }
    void runAction(() => onUpdateOffer(validSlots, validIds, parsedDraftGold));
  };

  const commitGoldOffer = (nextAmount: number) => {
    const clamped = Math.max(0, Math.min(playerGold, Math.floor(nextAmount)));
    setGoldDraft(String(clamped));
    const { validSlots, validIds } = buildOfferPayload();
    void runAction(() => onUpdateOffer(validSlots, validIds, clamped));
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center p-4">
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="pointer-events-auto w-full max-w-2xl bg-[#141722]/96 border border-[#3a425c] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#252b3d] bg-[#10131d]">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Trade with {partnerName}
            </h2>
            <span className="hidden sm:inline text-[10px] font-mono text-slate-400 bg-[#181c2b] border border-[#2c334a] px-1.5 py-0.5">
              WASD to move · Stay within 10 tiles
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => onCancel())}
            className="p-1 text-slate-400 hover:text-white hover:bg-[#1e2436] cursor-pointer"
            aria-label="Cancel Trade"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {trade.status === 'pending' ? (
          <div className="p-8 text-center space-y-4">
            <div className="flex items-center justify-center gap-2 text-sm font-mono text-amber-200">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Waiting for {partnerName} to accept your trade request...</span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => onCancel())}
              className="px-4 py-1.5 text-xs font-mono bg-[#1e2334] hover:bg-[#2a3147] text-slate-200 border border-[#3a425c] cursor-pointer"
            >
              Cancel Request
            </button>
          </div>
        ) : (
          <>
            <div className="px-4 py-2 border-b border-[#202638] bg-[#11141e] text-[11px] font-mono text-slate-400 flex items-center justify-between gap-2">
              <span>Click items or set Gold to offer</span>
              <span>Both confirmations reset if any offer changes</span>
            </div>

            {errorMsg && (
              <div className="mx-4 mt-3 px-3 py-1.5 bg-red-950/60 border border-red-700 text-xs font-mono text-red-200">
                {errorMsg}
              </div>
            )}

            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left: Your Offer + Gold Offer + Clickable Inventory */}
              <div className="bg-[#0e111a] border border-[#282f44] p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-emerald-300">
                    Your Offer ({myOfferItems.length})
                  </span>
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      myAccepted ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {myAccepted ? 'Confirmed' : 'Selecting...'}
                  </span>
                </div>

                {/* Your Offered Slots */}
                <div className="grid grid-cols-4 gap-1.5">
                  {Array.from({ length: 8 }).map((_, idx) => {
                    const entry = myOfferItems[idx] ?? null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={busy || !entry}
                        onClick={() => entry && toggleInventorySlot(entry.slotIdx)}
                        onMouseMove={(e) => {
                          if (entry) {
                            setHoverInfo({ item: entry.item, x: e.clientX, y: e.clientY });
                          }
                        }}
                        onMouseLeave={() => setHoverInfo(null)}
                        className={`relative h-12 border flex items-center justify-center transition-colors ${getRareGlowClass(entry?.item.tier)} ${
                          entry
                            ? 'bg-[#141e1a] border-emerald-500/70 hover:border-red-400 cursor-pointer'
                            : 'bg-[#090b12] border-[#1f2436] cursor-default'
                        }`}
                      >
                        {entry ? (
                          <>
                            <img
                              src={sprites.dataUrls[entry.item.spriteId]}
                              alt={entry.item.name}
                              className="relative z-10 w-8 h-8 pixelated"
                            />
                            <span className={`relative z-10 absolute bottom-0.5 right-1 text-[9px] font-mono font-bold ${tierColor(entry.item.tier)}`}>
                              {entry.item.tier}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] font-mono text-slate-700">Empty</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Your Gold Offer */}
                <div className="bg-[#121624] border border-[#242b40] p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="flex items-center gap-1 text-amber-300 font-semibold">
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      Offer Gold
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      Balance: {playerGold.toLocaleString()}g
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={playerGold}
                      value={goldDraft}
                      onChange={(e) => setGoldDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitGoldOffer(parsedDraftGold);
                          e.currentTarget.blur();
                        }
                      }}
                      className="flex-1 min-w-0 px-2 py-1 text-xs font-mono bg-[#090b12] border border-[#2e354c] focus:border-amber-400 outline-none text-amber-200 tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={busy || !goldDirty}
                      onClick={() => commitGoldOffer(parsedDraftGold)}
                      className={`px-2.5 py-1 text-[11px] font-mono font-semibold border cursor-pointer disabled:opacity-40 ${
                        goldDirty
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#1a2032] text-slate-300 border-[#2e354c]'
                      }`}
                    >
                      Set
                    </button>
                    {myOfferGold > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => commitGoldOffer(0)}
                        className="px-2 py-1 text-[11px] font-mono bg-[#1a2032] hover:bg-[#252d45] text-slate-300 border border-[#2e354c] cursor-pointer"
                      >
                        0g
                      </button>
                    )}
                  </div>
                </div>

                {/* Your Inventory Deposit Picker */}
                <div className="pt-2 border-t border-[#1e2436] space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-400">
                    Your Inventory (click to deposit/withdraw)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {inventory.map((item, slotIdx) => {
                      const isOffered = offeredSlotSet.has(slotIdx);
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          disabled={busy || (!item && !isOffered)}
                          onClick={() => toggleInventorySlot(slotIdx)}
                          onMouseMove={(e) => {
                            if (item) {
                              setHoverInfo({ item, x: e.clientX, y: e.clientY });
                            }
                          }}
                          onMouseLeave={() => setHoverInfo(null)}
                          className={`relative h-12 border flex items-center justify-center transition-colors ${getRareGlowClass(item?.tier)} ${
                            isOffered
                              ? 'bg-emerald-950/50 border-emerald-400 cursor-pointer'
                              : item
                              ? 'bg-[#121624] border-[#2d354c] hover:border-amber-400 cursor-pointer'
                              : 'bg-[#090b12] border-[#1c2030] cursor-default'
                          }`}
                        >
                          {item ? (
                            <>
                              <img
                                src={sprites.dataUrls[item.spriteId]}
                                alt={item.name}
                                className={`relative z-10 w-8 h-8 pixelated ${isOffered ? 'opacity-45' : ''}`}
                              />
                              <span className={`relative z-10 absolute bottom-0.5 right-1 text-[9px] font-mono font-bold ${tierColor(item.tier)}`}>
                                {item.tier}
                              </span>
                              {isOffered && (
                                <span className="relative z-10 absolute top-0.5 left-1 text-[9px] font-mono font-bold text-emerald-300">
                                  IN
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-slate-700">#{slotIdx + 1}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Partner Offer */}
              <div className="bg-[#0e111a] border border-[#282f44] p-3 flex flex-col justify-between space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-sky-300">
                      {partnerName}'s Offer ({partnerOfferItems.length})
                    </span>
                    <span
                      className={`text-[11px] font-mono font-semibold flex items-center gap-1 ${
                        partnerAccepted ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {partnerAccepted && <Check className="w-3 h-3" />}
                      {partnerAccepted ? 'Confirmed' : 'Selecting...'}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: 8 }).map((_, idx) => {
                      const item = partnerOfferItems[idx] ?? null;
                      return (
                        <div
                          key={idx}
                          onMouseMove={(e) => {
                            if (item) {
                              setHoverInfo({ item, x: e.clientX, y: e.clientY });
                            }
                          }}
                          onMouseLeave={() => setHoverInfo(null)}
                          className={`relative h-12 border flex items-center justify-center ${getRareGlowClass(item?.tier)} ${
                            item
                              ? 'bg-[#121a28] border-sky-500/70'
                              : 'bg-[#090b12] border-[#1f2436]'
                          }`}
                        >
                          {item ? (
                            <>
                              <img
                                src={sprites.dataUrls[item.spriteId]}
                                alt={item.name}
                                className="relative z-10 w-8 h-8 pixelated"
                              />
                              <span className={`relative z-10 absolute bottom-0.5 right-1 text-[9px] font-mono font-bold ${tierColor(item.tier)}`}>
                                {item.tier}
                              </span>
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-slate-700">Empty</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between bg-[#121624] border border-[#242b40] px-2.5 py-2 text-xs font-mono">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      {partnerName}'s Gold
                    </span>
                    <span className="font-bold text-amber-300 tabular-nums">
                      {partnerOfferGold.toLocaleString()}g
                    </span>
                  </div>
                </div>

                <div className="bg-[#121624] border border-[#23293c] p-2.5 text-[11px] font-mono space-y-1">
                  <div className="text-slate-300">
                    Space after swap:{' '}
                    <span className={hasEnoughSpace ? 'text-emerald-300' : 'text-red-300'}>
                      {freeSlotsAfterRemoval} free / {partnerOfferItems.length} incoming
                    </span>
                  </div>
                  <div className="text-slate-300">
                    Gold exchange:{' '}
                    <span className="text-amber-300 tabular-nums">
                      -{myOfferGold.toLocaleString()}g / +{partnerOfferGold.toLocaleString()}g
                    </span>
                  </div>
                  <div className="text-slate-400">
                    Trade completes automatically once both players click Confirm Trade.
                  </div>
                </div>
              </div>
            </div>

            {(!hasEnoughSpace || !hasEnoughGold || goldDirty) && (
              <div className="mx-4 mb-2 px-3 py-1.5 bg-red-950/60 border border-red-700 text-xs font-mono text-red-200 flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>
                  {!hasEnoughSpace
                    ? `Free up or offer ${missingSpace} more item(s) to fit ${partnerName}'s offer.`
                    : !hasEnoughGold
                    ? 'Offered Gold exceeds your current Gold balance.'
                    : 'Click "Set" to apply your updated Gold offer before confirming.'}
                </span>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-[#252b3d] bg-[#10131d]">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => onCancel())}
                className="px-3.5 py-1.5 text-xs font-mono bg-[#1e2334] hover:bg-[#2a3147] text-slate-200 border border-[#3a425c] cursor-pointer"
              >
                Cancel Trade
              </button>

              <button
                type="button"
                disabled={busy || (!myAccepted && (!hasEnoughSpace || !hasEnoughGold || goldDirty))}
                onClick={() => void runAction(() => onSetAccept(!myAccepted))}
                className={`px-4 py-1.5 text-xs font-mono font-semibold border flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                  myAccepted
                    ? 'bg-amber-900/70 hover:bg-amber-800 border-amber-500 text-amber-100'
                    : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-white'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {myAccepted
                  ? 'Unconfirm'
                  : partnerAccepted
                  ? 'Confirm & Complete Trade'
                  : 'Confirm Trade'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Clamped Fixed Item Hover Tooltip */}
      {hoverInfo && (
        <div
          ref={tooltipRef}
          style={{ left: tooltipPos.left, top: tooltipPos.top }}
          className="fixed z-50 pointer-events-none w-56 bg-[#0d1018]/95 border border-[#3d4663] p-2.5 shadow-2xl text-xs"
        >
          <div className={`font-semibold ${tierColor(hoverInfo.item.tier)}`}>
            {hoverInfo.item.name} ({hoverInfo.item.tier})
          </div>
          <div className="text-[11px] text-slate-300 mt-1">{hoverInfo.item.description}</div>
          {hoverInfo.item.bonuses && (
            <div className="text-[10px] font-mono text-emerald-300 mt-1">
              {Object.entries(hoverInfo.item.bonuses)
                .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
                .join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
