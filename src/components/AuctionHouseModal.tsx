import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Coins, Gavel, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import {
  buyoutAuction,
  cancelOrReclaimAuction,
  claimPendingRefunds,
  claimSoldAuctionGold,
  claimWonAuctionItem,
  createAuctionListing,
  fetchActiveAuctions,
  fetchMyAuctions,
  fetchMyBids,
  placeAuctionBid,
} from '../firebase';
import { canClassEquip, CLASS_LIST } from '../game/classes';
import { getItem, getItemGoldValue, getRareGlowClass, TIER_ORDER } from '../game/items';
import { getSpriteBank } from '../game/sprites';
import {
  AuctionDurationHours,
  AuctionListing,
  ClassId,
  ItemCategory,
  ItemDefinition,
} from '../game/types';

interface AuctionHouseModalProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  username: string;
  gold: number;
  inventory: (ItemDefinition | null)[];
  vaultSlotsUnlocked: number;
  vaultItems: (string | null)[];
  onGoldChange: (nextGold: number) => void;
  onRemoveInventorySlot: (idx: number) => void;
  onDepositItemToVaultOrInventory: (item: ItemDefinition) => Promise<'inventory' | 'vault'>;
  onRemoveVaultSlot: (vaultIdx: number) => Promise<void>;
}

type AhTab = 'BROWSE' | 'CREATE' | 'MY_AUCTIONS';
type SortMode = 'ENDING_SOON' | 'LOWEST_BID' | 'LOWEST_BUYOUT' | 'HIGHEST_TIER';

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

function formatTimeLeft(expiresAtMs: number, nowMs: number): string {
  const diff = expiresAtMs - nowMs;
  if (diff <= 0) return 'Expired';
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export const AuctionHouseModal: React.FC<AuctionHouseModalProps> = ({
  isOpen,
  onClose,
  uid,
  username,
  gold,
  inventory,
  vaultSlotsUnlocked,
  vaultItems,
  onGoldChange,
  onRemoveInventorySlot,
  onDepositItemToVaultOrInventory,
  onRemoveVaultSlot,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [tab, setTab] = useState<AhTab>('BROWSE');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [activeListings, setActiveListings] = useState<AuctionListing[]>([]);
  const [myListings, setMyListings] = useState<AuctionListing[]>([]);
  const [myBids, setMyBids] = useState<AuctionListing[]>([]);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [classFilter, setClassFilter] = useState<'ALL' | ClassId>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'KEYS' | ItemCategory>('ALL');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('ENDING_SOON');

  // Selected listing in Browse
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bidInput, setBidInput] = useState<string>('');

  // Create auction state
  const [createSource, setCreateSource] = useState<{
    from: 'inventory' | 'vault';
    idx: number;
    item: ItemDefinition;
  } | null>(null);
  const [startingBidInput, setStartingBidInput] = useState<string>('25');
  const [useBuyout, setUseBuyout] = useState<boolean>(true);
  const [buyoutInput, setBuyoutInput] = useState<string>('60');
  const [durationHours, setDurationHours] = useState<AuctionDurationHours>(8);

  const loadAll = async (claimRefunds = false) => {
    setLoading(true);
    try {
      if (claimRefunds) {
        const refRes = await claimPendingRefunds(uid);
        if (refRes.totalGold > 0) {
          onGoldChange(refRes.newGold);
          setFeedback({
            kind: 'ok',
            text: `Returned ${refRes.totalGold.toLocaleString()}g from outbid auction refunds.`,
          });
        }
      }
      const [active, mine, bids] = await Promise.all([
        fetchActiveAuctions(),
        fetchMyAuctions(uid),
        fetchMyBids(uid),
      ]);
      setActiveListings(active);
      setMyListings(mine);
      setMyBids(bids);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed loading Auction House listings.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    void loadAll(true);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [isOpen, uid]);

  const filteredListings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = activeListings.filter((l) => {
      if (l.expiresAtMs <= nowMs) return false;
      if (q && !l.itemName.toLowerCase().includes(q) && !l.sellerName.toLowerCase().includes(q)) {
        return false;
      }
      if (categoryFilter === 'KEYS') {
        if (l.tier !== 'KEY') return false;
      } else if (categoryFilter !== 'ALL' && l.category !== categoryFilter) {
        return false;
      }
      if (tierFilter !== 'ALL' && l.tier !== tierFilter) return false;
      if (classFilter !== 'ALL') {
        if (l.category !== 'consumable' && !l.usableClasses.includes(classFilter)) {
          return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'ENDING_SOON') return a.expiresAtMs - b.expiresAtMs;
      if (sortMode === 'LOWEST_BID') {
        const ab = a.currentBid > 0 ? a.currentBid + 1 : a.startingBid;
        const bb = b.currentBid > 0 ? b.currentBid + 1 : b.startingBid;
        return ab - bb;
      }
      if (sortMode === 'LOWEST_BUYOUT') {
        const ab = a.buyoutPrice ?? Number.MAX_SAFE_INTEGER;
        const bb = b.buyoutPrice ?? Number.MAX_SAFE_INTEGER;
        return ab - bb;
      }
      return (TIER_ORDER[b.tier] ?? 0) - (TIER_ORDER[a.tier] ?? 0);
    });
    return list;
  }, [activeListings, nowMs, searchText, classFilter, categoryFilter, tierFilter, sortMode]);

  const selectedListing = useMemo(
    () => filteredListings.find((l) => l.id === selectedId) ?? null,
    [filteredListings, selectedId]
  );

  useEffect(() => {
    if (selectedListing) {
      const minBid =
        selectedListing.currentBid > 0
          ? selectedListing.currentBid + 1
          : selectedListing.startingBid;
      setBidInput(String(minBid));
    }
  }, [selectedListing?.id, selectedListing?.currentBid]);

  if (!isOpen) return null;

  const unlockedCount = Math.min(10, Math.max(6, vaultSlotsUnlocked));
  const hasFreeSpace =
    inventory.some((x) => x === null) ||
    vaultItems.slice(0, unlockedCount).some((x) => !x);

  const handleSelectItemForCreate = (
    from: 'inventory' | 'vault',
    idx: number,
    item: ItemDefinition
  ) => {
    const val = Math.max(2, getItemGoldValue(item));
    setCreateSource({ from, idx, item });
    setStartingBidInput(String(Math.max(5, val)));
    setBuyoutInput(String(Math.max(15, val * 2)));
    setFeedback(null);
  };

  const handlePostAuction = async () => {
    if (!createSource || busy) return;
    const startBid = Math.max(1, Math.round(Number(startingBidInput) || 0));
    const buyVal = useBuyout ? Math.max(startBid, Math.round(Number(buyoutInput) || 0)) : null;

    if (useBuyout && (buyVal === null || buyVal < startBid)) {
      setFeedback({ kind: 'err', text: 'Buyout price must be at least the starting bid.' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await createAuctionListing({
        uid,
        sellerName: username,
        item: createSource.item,
        startingBid: startBid,
        buyoutPrice: buyVal,
        durationHours,
      });

      if (createSource.from === 'inventory') {
        onRemoveInventorySlot(createSource.idx);
      } else {
        await onRemoveVaultSlot(createSource.idx);
      }

      setCreateSource(null);
      setFeedback({
        kind: 'ok',
        text: `Listed ${createSource.item.name} for ${durationHours} hours!`,
      });
      await loadAll(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to post auction.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceBid = async () => {
    if (!selectedListing || busy) return;
    const amount = Math.round(Number(bidInput) || 0);
    setBusy(true);
    setFeedback(null);
    try {
      const res = await placeAuctionBid({
        auctionId: selectedListing.id,
        bidderUid: uid,
        bidderName: username,
        bidAmount: amount,
      });
      onGoldChange(res.newGold);
      setFeedback({
        kind: 'ok',
        text: `Bid ${amount.toLocaleString()}g placed on ${selectedListing.itemName}!`,
      });
      await loadAll(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not place bid.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBuyout = async () => {
    if (!selectedListing || !selectedListing.buyoutPrice || busy) return;
    if (!hasFreeSpace) {
      setFeedback({
        kind: 'err',
        text: 'Make room in your Inventory or Vault before buying out an item.',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await buyoutAuction({
        auctionId: selectedListing.id,
        buyerUid: uid,
        buyerName: username,
      });
      onGoldChange(res.newGold);
      const item = getItem(res.itemId);
      let dest = 'inventory';
      if (item) {
        dest = await onDepositItemToVaultOrInventory(item);
      }
      setSelectedId(null);
      setFeedback({
        kind: 'ok',
        text: `Bought out ${selectedListing.itemName} and placed it in your ${dest}!`,
      });
      await loadAll(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Buyout failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSellerCancelOrReclaim = async (listing: AuctionListing) => {
    if (busy) return;
    if (!hasFreeSpace) {
      setFeedback({ kind: 'err', text: 'Free a slot in Inventory or Vault first.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await cancelOrReclaimAuction(listing.id, uid);
      const item = getItem(res.itemId);
      const dest = item ? await onDepositItemToVaultOrInventory(item) : 'inventory';
      setFeedback({
        kind: 'ok',
        text: `Returned ${listing.itemName} to your ${dest}.`,
      });
      await loadAll(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to reclaim item.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSellerClaimGold = async (listing: AuctionListing) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await claimSoldAuctionGold(listing.id, uid);
      onGoldChange(res.newGold);
      setFeedback({
        kind: 'ok',
        text: `Collected ${res.goldEarned.toLocaleString()}g from ${listing.itemName}!`,
      });
      await loadAll(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed claiming Gold.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleWinnerClaimItem = async (listing: AuctionListing) => {
    if (busy) return;
    if (!hasFreeSpace) {
      setFeedback({ kind: 'err', text: 'Free a slot in Inventory or Vault first.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await claimWonAuctionItem(listing.id, uid);
      const dest = await onDepositItemToVaultOrInventory(res.item);
      setFeedback({
        kind: 'ok',
        text: `Claimed won item ${res.item.name} into your ${dest}!`,
      });
      await loadAll(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed claiming item.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-[2px] p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-[#141722] border border-[#3a425b] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#0d1017] border-b border-[#262c3f]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#171b29] border border-purple-500/50 flex items-center justify-center">
              <Gavel className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                Grand Auction House
              </h2>
              <p className="text-[11px] font-mono text-slate-400">
                Auctioneer Vance · Player-to-Player Realm Marketplace
              </p>
            </div>
          </div>

          {/* Nav Tabs */}
          <div className="flex items-center gap-1 bg-[#090b10] border border-[#23293c] p-1">
            {(['BROWSE', 'CREATE', 'MY_AUCTIONS'] as AhTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setFeedback(null);
                }}
                className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t === 'BROWSE'
                  ? 'Browse'
                  : t === 'CREATE'
                  ? 'Auctions (Sell)'
                  : `My Auctions & Bids (${myListings.filter((l) => !l.sellerClaimed).length + myBids.filter((l) => !l.bidderClaimed).length})`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1 bg-[#181c2a] border border-amber-500/40 flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              {gold.toLocaleString()}g
            </div>
            <button
              type="button"
              onClick={() => void loadAll(true)}
              disabled={loading}
              title="Refresh listings"
              className="p-1.5 text-slate-300 hover:text-white bg-[#1a1e2c] border border-[#2d3348] hover:border-purple-400 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white bg-[#1a1e2c] border border-[#2d3348] hover:border-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`px-5 py-2 text-xs font-mono border-b ${
              feedback.kind === 'ok'
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                : 'bg-red-950/60 border-red-700/60 text-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: BROWSE */}
        {tab === 'BROWSE' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[220px_1fr] overflow-hidden">
            {/* WoW-style Filter Sidebar */}
            <aside className="bg-[#0e1018] border-b md:border-b-0 md:border-r border-[#262c3f] p-3.5 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                  Search Item / Seller
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Staff, Doom Bow..."
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono text-white bg-[#090b10] border border-[#2e354a] focus:border-purple-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                  Class Filter
                </label>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value as 'ALL' | ClassId)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono text-white bg-[#090b10] border border-[#2e354a] focus:border-purple-400 focus:outline-none"
                >
                  <option value="ALL">All Classes</option>
                  {CLASS_LIST.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                  Equipment & Category
                </label>
                <div className="space-y-1">
                  {(
                    [
                      ['ALL', 'All Categories'],
                      ['KEYS', 'Dungeon & Raid Keys'],
                      ['weapon', 'Weapons'],
                      ['ability', 'Abilities'],
                      ['armor', 'Armor'],
                      ['neck', 'Necklaces'],
                      ['ring', 'Rings'],
                      ['consumable', 'Potions & Keys'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCategoryFilter(val)}
                      className={`w-full text-left px-2.5 py-1 text-xs font-mono border transition-colors cursor-pointer ${
                        categoryFilter === val
                          ? 'bg-purple-950/60 border-purple-500 text-purple-200'
                          : 'bg-[#121520] border-[#23283a] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                    Tier
                  </label>
                  <select
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono text-white bg-[#090b10] border border-[#2e354a] focus:border-purple-400 focus:outline-none"
                  >
                    <option value="ALL">All</option>
                    <option value="G">G</option>
                    <option value="MR">MR</option>
                    <option value="UR">UR</option>
                    <option value="R">R</option>
                    <option value="T8">T8</option>
                    <option value="T7">T7</option>
                    <option value="T6">T6</option>
                    <option value="T5">T5</option>
                    <option value="T4">T4</option>
                    <option value="T3">T3</option>
                    <option value="T2">T2</option>
                    <option value="T1">T1</option>
                    <option value="T0">T0</option>
                    <option value="KEY">KEY</option>
                    <option value="POT">POT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                    Sort
                  </label>
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="w-full px-2 py-1.5 text-xs font-mono text-white bg-[#090b10] border border-[#2e354a] focus:border-purple-400 focus:outline-none"
                  >
                    <option value="ENDING_SOON">Time Left</option>
                    <option value="LOWEST_BID">Lowest Bid</option>
                    <option value="LOWEST_BUYOUT">Lowest Buyout</option>
                    <option value="HIGHEST_TIER">Highest Tier</option>
                  </select>
                </div>
              </div>
            </aside>

            {/* Right Column: Listings Table + Bid/Buyout Bar */}
            <div className="flex flex-col min-h-0 overflow-hidden bg-[#10131c]">
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-[#0b0d14] border-b border-[#262c3f] text-[10px] font-mono uppercase tracking-wider text-slate-400 z-10">
                    <tr>
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-2">Type</th>
                      <th className="py-2 px-2">Time Left</th>
                      <th className="py-2 px-2">Seller</th>
                      <th className="py-2 px-2 text-right">Current Bid</th>
                      <th className="py-2 px-3 text-right">Buyout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1d2232] text-xs">
                    {filteredListings.map((l) => {
                      const def = getItem(l.itemId);
                      const isSelected = l.id === selectedId;
                      const isMine = l.sellerId === uid;
                      const isHighBidder = l.highestBidderId === uid;
                      const shownBid = l.currentBid > 0 ? l.currentBid : l.startingBid;
                      return (
                        <tr
                          key={l.id}
                          onClick={() => setSelectedId(l.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-purple-950/45'
                              : 'hover:bg-[#171b28]'
                          }`}
                        >
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 bg-[#090b10] border border-[#2a3147] flex items-center justify-center shrink-0 ${getRareGlowClass(l.tier)}`}>
                                {def && (
                                  <img
                                    src={sprites.dataUrls[def.spriteId]}
                                    alt={l.itemName}
                                    className="relative z-10 w-6 h-6 pixelated"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className={`font-semibold truncate ${tierColor(l.tier)}`}>
                                  {l.itemName}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400">
                                  {l.tier}
                                  {isMine && (
                                    <span className="ml-1.5 text-amber-300">(Yours)</span>
                                  )}
                                  {isHighBidder && (
                                    <span className="ml-1.5 text-emerald-300">(High Bidder)</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-300 capitalize">
                            {l.category}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
                            {formatTimeLeft(l.expiresAtMs, nowMs)}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-400 truncate max-w-[110px]">
                            {l.sellerName}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            <span className={l.currentBid > 0 ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                              {shownBid.toLocaleString()}g
                            </span>
                            <div className="text-[9px] text-slate-500">
                              {l.currentBid > 0 ? 'Current bid' : 'Min bid'}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {l.buyoutPrice !== null ? (
                              <span className="text-emerald-300 font-bold">
                                {l.buyoutPrice.toLocaleString()}g
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}

                    {filteredListings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs font-mono text-slate-500">
                          {loading
                            ? 'Scanning Grand Auction Hall...'
                            : 'No active auctions match your current filters.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Selected Auction Action Footer */}
              <div className="border-t border-[#262c3f] bg-[#0c0e15] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                {selectedListing ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white flex items-center gap-2">
                        <span className={tierColor(selectedListing.tier)}>
                          {selectedListing.itemName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          ({selectedListing.tier}) · Seller: {selectedListing.sellerName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {getItem(selectedListing.itemId)?.description ?? ''}
                      </p>
                    </div>

                    {selectedListing.sellerId === uid ? (
                      <div className="text-xs font-mono text-amber-300">
                        You own this listing · Manage it in &quot;My Auctions &amp; Bids&quot;
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={
                            selectedListing.currentBid > 0
                              ? selectedListing.currentBid + 1
                              : selectedListing.startingBid
                          }
                          value={bidInput}
                          onChange={(e) => setBidInput(e.target.value)}
                          className="w-24 px-2.5 py-1.5 text-xs font-mono text-white bg-[#090b10] border border-[#3a425b] focus:border-purple-400 focus:outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={busy || selectedListing.highestBidderId === uid}
                          onClick={handlePlaceBid}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-purple-600 hover:bg-purple-500 disabled:bg-[#222636] disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {selectedListing.highestBidderId === uid ? 'Highest Bidder' : 'Bid'}
                        </button>
                        {selectedListing.buyoutPrice !== null && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleBuyout}
                            className="px-4 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-[#222636] disabled:text-slate-500 text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
                          >
                            Buyout{' '}
                            {(selectedListing.highestBidderId === uid
                              ? Math.max(0, selectedListing.buyoutPrice - selectedListing.currentBid)
                              : selectedListing.buyoutPrice
                            ).toLocaleString()}
                            g
                          </button>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-xs font-mono text-slate-500">
                    Select any auction row above to inspect stats, place a bid, or buyout instantly.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CREATE AUCTION */}
        {tab === 'CREATE' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[#10131c]">
            {/* Item Picker */}
            <div className="bg-[#0d1018] border border-[#252b3d] p-4 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Character Inventory
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {inventory.map((item, idx) => {
                    const selected =
                      createSource?.from === 'inventory' && createSource.idx === idx;
                    return (
                      <button
                        key={`ah_inv_${idx}`}
                        type="button"
                        disabled={!item}
                        onClick={() => item && handleSelectItemForCreate('inventory', idx, item)}
                        className={`relative aspect-square border flex items-center justify-center ${getRareGlowClass(item?.tier)} ${
                          !item
                            ? 'bg-[#090b10] border-[#1f2434] cursor-default'
                            : selected
                            ? 'bg-purple-950/60 border-purple-400 cursor-pointer'
                            : 'bg-[#121622] border-[#2e354a] hover:border-purple-300 cursor-pointer'
                        }`}
                      >
                        {item && (
                          <>
                            <img
                              src={sprites.dataUrls[item.spriteId]}
                              alt={item.name}
                              className="relative z-10 w-7 h-7 pixelated"
                            />
                            <span className={`relative z-10 absolute bottom-0.5 right-1 text-[8px] font-mono font-bold ${tierColor(item.tier)}`}>
                              {item.tier}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2">
                  Vault Items ({unlockedCount} Unlocked Slots)
                </h3>
                <div className="grid grid-cols-6 gap-1.5">
                  {vaultItems.slice(0, unlockedCount).map((id, idx) => {
                    const item = id ? getItem(id) ?? null : null;
                    const selected =
                      createSource?.from === 'vault' && createSource.idx === idx;
                    return (
                      <button
                        key={`ah_vault_${idx}`}
                        type="button"
                        disabled={!item}
                        onClick={() => item && handleSelectItemForCreate('vault', idx, item)}
                        className={`relative aspect-square border flex items-center justify-center ${getRareGlowClass(item?.tier)} ${
                          !item
                            ? 'bg-[#090b10] border-[#1f2434] cursor-default'
                            : selected
                            ? 'bg-purple-950/60 border-purple-400 cursor-pointer'
                            : 'bg-[#121622] border-[#2e354a] hover:border-amber-300 cursor-pointer'
                        }`}
                      >
                        {item && (
                          <>
                            <img
                              src={sprites.dataUrls[item.spriteId]}
                              alt={item.name}
                              className="relative z-10 w-6 h-6 pixelated"
                            />
                            <span className={`relative z-10 absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold ${tierColor(item.tier)}`}>
                              {item.tier}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Listing Configuration */}
            <div className="bg-[#0d1018] border border-[#252b3d] p-4 flex flex-col justify-between space-y-4">
              {createSource ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 bg-[#131724] border border-[#2c3349] p-3">
                    <div className={`w-11 h-11 bg-[#090b10] border border-[#262c3f] flex items-center justify-center shrink-0 ${getRareGlowClass(createSource.item.tier)}`}>
                      <img
                        src={sprites.dataUrls[createSource.item.spriteId]}
                        alt={createSource.item.name}
                        className="relative z-10 w-8 h-8 pixelated"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-bold ${tierColor(createSource.item.tier)}`}>
                        {createSource.item.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {createSource.item.tier} · Merchant Value: {getItemGoldValue(createSource.item)}g
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        Classes:{' '}
                        {createSource.item.category === 'consumable'
                          ? 'All'
                          : CLASS_LIST.filter((c) => canClassEquip(c.id, createSource.item))
                              .map((c) => c.name)
                              .join(', ')}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-slate-400 mb-1">
                        Starting Bid (Gold)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={startingBidInput}
                        onChange={(e) => setStartingBidInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono text-white bg-[#090b10] border border-[#3a425b] focus:border-purple-400 focus:outline-none tabular-nums"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-mono text-slate-400">
                          Buyout Price (Gold)
                        </label>
                        <label className="flex items-center gap-1 text-[10px] font-mono text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={useBuyout}
                            onChange={(e) => setUseBuyout(e.target.checked)}
                          />
                          Enabled
                        </label>
                      </div>
                      <input
                        type="number"
                        min={1}
                        disabled={!useBuyout}
                        value={buyoutInput}
                        onChange={(e) => setBuyoutInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono text-white bg-[#090b10] border border-[#3a425b] focus:border-purple-400 focus:outline-none disabled:opacity-40 tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 mb-1.5">
                      <Clock className="w-3.5 h-3.5 text-purple-300" />
                      Auction Duration
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([2, 8, 24] as AuctionDurationHours[]).map((hrs) => (
                        <button
                          key={hrs}
                          type="button"
                          onClick={() => setDurationHours(hrs)}
                          className={`py-2 text-xs font-mono font-bold border transition-colors cursor-pointer ${
                            durationHours === hrs
                              ? 'bg-purple-600 border-purple-400 text-white'
                              : 'bg-[#121622] border-[#2e354a] text-slate-300 hover:border-purple-400/60'
                          }`}
                        >
                          {hrs} Hours
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs font-mono text-slate-500">
                  Select an item from your Inventory or Vault on the left to configure your auction.
                </div>
              )}

              <button
                type="button"
                disabled={!createSource || busy}
                onClick={handlePostAuction}
                className="w-full py-2.5 text-sm font-bold bg-purple-600 hover:bg-purple-500 disabled:bg-[#1e2332] disabled:text-slate-500 text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {busy
                  ? 'Creating Auction...'
                  : createSource
                  ? `Create ${durationHours}h Auction`
                  : 'Select an Item to Auction'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: MY AUCTIONS & BIDS */}
        {tab === 'MY_AUCTIONS' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 bg-[#10131c]">
            {/* Seller Listings */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Your Listed Auctions
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Claim Gold from sales or reclaim unsold items
                </span>
              </div>

              <div className="bg-[#0d1018] border border-[#252b3d] divide-y divide-[#1c2130]">
                {myListings.map((l) => {
                  const def = getItem(l.itemId);
                  const expired = l.expiresAtMs <= nowMs;
                  const hasBids = l.highestBidderId !== null;
                  const canClaimGold =
                    !l.sellerClaimed && (l.status === 'sold' || (l.status === 'active' && expired && hasBids));
                  const canReclaim = !l.sellerClaimed && l.status === 'active' && !hasBids;

                  return (
                    <div
                      key={l.id}
                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {def && (
                          <img
                            src={sprites.dataUrls[def.spriteId]}
                            alt={l.itemName}
                            className="w-7 h-7 pixelated bg-[#090b10] border border-[#282f44] p-0.5"
                          />
                        )}
                        <div className="min-w-0">
                          <div className={`font-semibold truncate ${tierColor(l.tier)}`}>
                            {l.itemName} ({l.tier})
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            {l.status === 'sold'
                              ? `Sold for ${l.currentBid.toLocaleString()}g`
                              : l.status === 'cancelled'
                              ? 'Cancelled'
                              : expired
                              ? hasBids
                                ? `Won for ${l.currentBid.toLocaleString()}g`
                                : 'Expired (No bids)'
                              : `Active · ${formatTimeLeft(l.expiresAtMs, nowMs)} left · ${
                                  hasBids
                                    ? `Bid ${l.currentBid}g (${l.highestBidderName})`
                                    : `Start ${l.startingBid}g`
                                }`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {canClaimGold && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSellerClaimGold(l)}
                            className="px-3 py-1 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                          >
                            Claim {l.currentBid.toLocaleString()}g
                          </button>
                        )}
                        {canReclaim && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSellerCancelOrReclaim(l)}
                            className="px-3 py-1 text-xs font-semibold bg-[#1b2030] border border-[#3a425b] hover:border-amber-400 text-slate-200 cursor-pointer"
                          >
                            {expired ? 'Reclaim Item' : 'Cancel Auction'}
                          </button>
                        )}
                        {l.sellerClaimed && (
                          <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            Settled
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                {myListings.length === 0 && (
                  <div className="py-6 text-center text-xs font-mono text-slate-500">
                    You have not listed any auctions yet.
                  </div>
                )}
              </div>
            </div>

            {/* Bidder Active & Won Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                  Your Active Bids & Won Items
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Outbid gold is automatically refunded when you open the Auction House
                </span>
              </div>

              <div className="bg-[#0d1018] border border-[#252b3d] divide-y divide-[#1c2130]">
                {myBids.map((l) => {
                  const def = getItem(l.itemId);
                  const expired = l.expiresAtMs <= nowMs;
                  const canClaimItem =
                    !l.bidderClaimed &&
                    (l.status === 'sold' || (l.status === 'active' && expired));
                  return (
                    <div
                      key={`bid_${l.id}`}
                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {def && (
                          <img
                            src={sprites.dataUrls[def.spriteId]}
                            alt={l.itemName}
                            className="w-7 h-7 pixelated bg-[#090b10] border border-[#282f44] p-0.5"
                          />
                        )}
                        <div className="min-w-0">
                          <div className={`font-semibold truncate ${tierColor(l.tier)}`}>
                            {l.itemName} ({l.tier})
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            Your Bid: {l.currentBid.toLocaleString()}g ·{' '}
                            {l.bidderClaimed
                              ? 'Item Claimed'
                              : expired || l.status === 'sold'
                              ? 'Auction Won!'
                              : `Leading · ${formatTimeLeft(l.expiresAtMs, nowMs)} left`}
                          </div>
                        </div>
                      </div>

                      <div>
                        {canClaimItem ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleWinnerClaimItem(l)}
                            className="px-3 py-1 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                          >
                            Claim Won Item
                          </button>
                        ) : l.bidderClaimed ? (
                          <span className="text-[11px] font-mono text-emerald-400">Claimed</span>
                        ) : (
                          <span className="text-[11px] font-mono text-emerald-300">
                            Highest Bidder
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                {myBids.length === 0 && (
                  <div className="py-6 text-center text-xs font-mono text-slate-500">
                    You have no active bids or unclaimed won auctions.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
