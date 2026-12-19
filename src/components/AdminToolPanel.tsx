import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Compass,
  Crown,
  Heart,
  Home,
  Navigation,
  Package,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  UserX,
  X,
} from 'lucide-react';
import {
  getAllLootForTier,
  getItem,
  getItemGoldValue,
  HOUSING_TIERS,
  ITEMS,
  TIER_ORDER,
} from '../game/items';
import { PET_LIST } from '../game/pets';
import { getSpriteBank } from '../game/sprites';
import {
  BagTier,
  FortressInfo,
  ItemCategory,
  ItemDefinition,
  MapId,
  RemotePlayerVitals,
  RoomPlayerEntry,
  WorldBossId,
} from '../game/types';

type AdminTab = 'items' | 'teleport' | 'gold';

interface AdminToolPanelProps {
  isOpen: boolean;
  onClose: () => void;
  gold: number;
  fame: number;
  housingTier: number;
  myUid?: string;
  worldPlayers: RoomPlayerEntry[];
  getRemoteVitals: () => RemotePlayerVitals[];
  currentMapId: MapId;
  getPlayerTile: () => { tx: number; ty: number };
  getFortresses: () => FortressInfo[];
  godMode: boolean;
  onToggleGodMode: (enabled: boolean) => void;
  onGiveItem: (item: ItemDefinition) => void;
  onSpawnBag: (tier: BagTier, items: ItemDefinition[]) => void;
  onTeleport: (opts: {
    mapId: MapId;
    tileX?: number;
    tileY?: number;
    realmZone?: 'BEACH' | 'LOWLANDS' | 'HIGHLANDS' | 'GODLANDS';
    fortressIndex?: number;
  }) => void;
  onTeleportToPlayer: (target: { uid: string; username: string }) => void;
  onResetPlayerAccount?: (
    target: { uid: string; username: string },
    options: { wipeProfile: boolean }
  ) => Promise<void> | void;
  onAdjustGold: (delta: number) => Promise<void>;
  onAddFame: (amount: number) => void;
  onSetHousingTier?: (tier: number) => Promise<void>;
  onUnlockAllVip?: () => Promise<void>;
  onRefillAll: () => void;
  onLevelUp: (levels: number) => void;
  onResetLevel: () => void;
  onResetProfessions: () => Promise<void> | void;
  onWarpToBeachGate?: (bossId?: WorldBossId) => void;
  onWorldBossAction?: (mode: 'AUTO' | 'GATE_WAIT' | 'BRIDGE_OPEN' | 'ARENA_COUNTDOWN') => void;
  onForceWorldBoss?: (bossId: WorldBossId | 'RANDOM') => void;
  onInstantHatchEggs?: () => Promise<void> | void;
  onEquipGodGear?: () => void;
}

const ALL_ITEMS_SORTED: ItemDefinition[] = Object.values(ITEMS).sort(
  (a, b) => (TIER_ORDER[b.tier] ?? 0) - (TIER_ORDER[a.tier] ?? 0)
);
const ITEM_SEARCH_INDEX = new Map<string, string>(
  ALL_ITEMS_SORTED.map((item) => [item.id, `${item.name.toLowerCase()} ${item.id.toLowerCase()}`])
);
const ITEM_GOLD_VALUES = new Map<string, number>(
  ALL_ITEMS_SORTED.map((item) => [item.id, getItemGoldValue(item)])
);
const ITEMS_PAGE_SIZE = 60;

function tierBadgeClass(tier: string): string {
  if (tier === 'G') return 'text-yellow-300 border-yellow-500/60 bg-yellow-950/50';
  if (tier === 'MR') return 'text-fuchsia-300 border-fuchsia-500/60 bg-fuchsia-950/50';
  if (tier === 'UR' || tier === 'UT') return 'text-cyan-300 border-cyan-500/50 bg-cyan-950/50';
  if (tier === 'R') return 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50';
  if (tier === 'T8') return 'text-pink-300 border-pink-500/50 bg-pink-950/50';
  if (tier === 'T7') return 'text-red-300 border-red-500/50 bg-red-950/50';
  if (tier === 'T6') return 'text-orange-300 border-orange-500/50 bg-orange-950/50';
  if (tier === 'T5') return 'text-indigo-300 border-indigo-500/50 bg-indigo-950/50';
  if (tier === 'T4') return 'text-rose-300 border-rose-500/50 bg-rose-950/50';
  if (tier === 'T3') return 'text-purple-300 border-purple-500/50 bg-purple-950/50';
  if (tier === 'T2') return 'text-sky-300 border-sky-500/50 bg-sky-950/50';
  if (tier === 'T1') return 'text-amber-300 border-amber-500/50 bg-amber-950/50';
  if (tier === 'KEY') return 'text-amber-300 border-amber-500/60 bg-amber-950/50';
  if (tier === 'POT') return 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50';
  return 'text-slate-300 border-slate-600 bg-slate-900/60';
}

interface ItemCatalogRowProps {
  item: ItemDefinition;
  spriteUrl?: string;
  goldValue: number;
  onGive: (item: ItemDefinition) => void;
  onStage: (item: ItemDefinition) => void;
}

const ItemCatalogRow = React.memo<ItemCatalogRowProps>(
  ({ item, spriteUrl, goldValue, onGive, onStage }) => (
    <div className="flex items-center justify-between gap-2 px-2 py-1.5 hover:bg-[#121623]">
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={spriteUrl}
          alt={item.name}
          decoding="async"
          className="w-6 h-6 pixelated shrink-0 bg-[#101420] border border-[#262d42] p-0.5"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-100 truncate">{item.name}</span>
            <span
              className={`text-[9px] font-mono px-1 border shrink-0 ${tierBadgeClass(item.tier)}`}
            >
              {item.tier}
            </span>
          </div>
          <div className="text-[10px] font-mono text-slate-400 truncate">
            {item.id} · {goldValue}g
            {item.minDmg !== undefined ? ` · ${item.minDmg}-${item.maxDmg} dmg` : ''}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onGive(item)}
          className="px-2 py-1 text-[10px] font-semibold bg-amber-600/80 hover:bg-amber-500 text-slate-950 cursor-pointer"
        >
          +Inv
        </button>
        <button
          type="button"
          onClick={() => onStage(item)}
          className="px-2 py-1 text-[10px] font-semibold bg-[#1a2033] hover:bg-[#252d46] border border-[#323b57] text-slate-200 cursor-pointer"
        >
          +Bag
        </button>
      </div>
    </div>
  )
);
ItemCatalogRow.displayName = 'ItemCatalogRow';

const AdminToolPanelInner: React.FC<AdminToolPanelProps> = ({
  isOpen,
  onClose,
  gold,
  fame,
  housingTier,
  myUid,
  worldPlayers,
  getRemoteVitals,
  currentMapId,
  getPlayerTile,
  getFortresses,
  godMode,
  onToggleGodMode,
  onGiveItem,
  onSpawnBag,
  onTeleport,
  onTeleportToPlayer,
  onResetPlayerAccount,
  onAdjustGold,
  onAddFame,
  onSetHousingTier,
  onUnlockAllVip,
  onRefillAll,
  onLevelUp,
  onResetLevel,
  onResetProfessions,
  onWarpToBeachGate,
  onWorldBossAction,
  onForceWorldBoss,
  onInstantHatchEggs,
  onEquipGodGear,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [tab, setTab] = useState<AdminTab>('items');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [catFilter, setCatFilter] = useState<'all' | ItemCategory>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(ITEMS_PAGE_SIZE);
  const [bagTier, setBagTier] = useState<BagTier>('crimson');
  const [stagedBagItems, setStagedBagItems] = useState<ItemDefinition[]>([]);

  const [selectedPlayerUid, setSelectedPlayerUid] = useState<string>('');
  const [confirmResetUid, setConfirmResetUid] = useState<string>('');
  const [resetWipeProfile, setResetWipeProfile] = useState<boolean>(true);
  const [busyResetAccount, setBusyResetAccount] = useState<boolean>(false);
  const [selectedEggId, setSelectedEggId] = useState<string>(PET_LIST[0]?.eggItemId ?? 'pet_egg_t1');
  const [busyHatch, setBusyHatch] = useState(false);
  const [busyHouse, setBusyHouse] = useState(false);
  const [busyVip, setBusyVip] = useState(false);
  const [tpX, setTpX] = useState<string>('320');
  const [tpY, setTpY] = useState<string>('320');
  const [customGold, setCustomGold] = useState<string>('5000');
  const [customFame, setCustomFame] = useState<string>('500');
  const [busyGold, setBusyGold] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busyReset, setBusyReset] = useState(false);

  // Sample live engine state lazily only while the Teleport tab is open
  const [playerTile, setPlayerTile] = useState<{ tx: number; ty: number }>({ tx: 0, ty: 0 });
  const [fortresses, setFortresses] = useState<FortressInfo[]>([]);
  const [onlineTargets, setOnlineTargets] = useState<
    { uid: string; username: string; label: string }[]
  >([]);

  const refreshTeleportData = useCallback(() => {
    const t = getPlayerTile();
    setPlayerTile((prev) => (prev.tx === t.tx && prev.ty === t.ty ? prev : t));
    const forts = getFortresses();
    setFortresses((prev) => (prev.length === forts.length ? prev : forts));

    const remoteVitals = getRemoteVitals();
    const byUid = new Map<string, { uid: string; username: string; label: string }>();
    for (const p of worldPlayers) {
      if (!p.uid || p.uid === myUid) continue;
      const roleTag = p.role !== 'player' ? ` [${p.role.toUpperCase()}]` : '';
      const loc = p.region || p.zone;
      byUid.set(p.uid, {
        uid: p.uid,
        username: p.username,
        label: `${p.username}${roleTag} — ${loc} (${p.tx}, ${p.ty})`,
      });
    }
    for (const rv of remoteVitals) {
      if (!rv.uid || rv.uid === myUid || byUid.has(rv.uid)) continue;
      const tx = Math.floor(rv.x / 32);
      const ty = Math.floor(rv.y / 32);
      byUid.set(rv.uid, {
        uid: rv.uid,
        username: rv.username,
        label: `${rv.username} — ${rv.region || rv.zone} (${tx}, ${ty})`,
      });
    }
    const nextTargets = Array.from(byUid.values()).sort((a, b) =>
      a.username.localeCompare(b.username, undefined, { sensitivity: 'base' })
    );
    setOnlineTargets(nextTargets);
  }, [getPlayerTile, getFortresses, getRemoteVitals, worldPlayers, myUid]);

  useEffect(() => {
    if (!isOpen || tab !== 'teleport') return;
    refreshTeleportData();
    const id = window.setInterval(refreshTeleportData, 1500);
    return () => window.clearInterval(id);
  }, [isOpen, tab, refreshTeleportData]);

  useEffect(() => {
    setVisibleLimit(ITEMS_PAGE_SIZE);
  }, [deferredSearch, catFilter, tierFilter]);

  const activeTargetUid = onlineTargets.some((t) => t.uid === selectedPlayerUid)
    ? selectedPlayerUid
    : (onlineTargets[0]?.uid ?? '');

  const filteredItems = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q && catFilter === 'all' && tierFilter === 'all') {
      return ALL_ITEMS_SORTED;
    }
    return ALL_ITEMS_SORTED.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
      if (q && !(ITEM_SEARCH_INDEX.get(item.id) ?? '').includes(q)) return false;
      return true;
    });
  }, [deferredSearch, catFilter, tierFilter]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleLimit),
    [filteredItems, visibleLimit]
  );

  const stageForBag = useCallback((item: ItemDefinition) => {
    setStagedBagItems((prev) => (prev.length >= 8 ? prev : [...prev, item]));
  }, []);

  if (!isOpen) return null;



  const handleGrantGold = async (delta: number) => {
    if (busyGold || !Number.isFinite(delta) || delta === 0) return;
    setBusyGold(true);
    try {
      await onAdjustGold(delta);
    } finally {
      setBusyGold(false);
    }
  };

  const spawnPresetCrimsonBag = () => {
    const pool = [...getAllLootForTier('UR')].filter(Boolean);
    const chosen: ItemDefinition[] = [];
    for (let i = 0; i < 8 && pool.length > 0; i++) {
      chosen.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    onSpawnBag('crimson', chosen);
  };

  const spawnPresetGodBag = () => {
    const pool = [...getAllLootForTier('G'), ...getAllLootForTier('MR')].filter(Boolean);
    const chosen: ItemDefinition[] = [];
    for (let i = 0; i < 8 && pool.length > 0; i++) {
      chosen.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    onSpawnBag('gold', chosen);
  };

  const spawnPresetT8Bag = () => {
    const pool = [...getAllLootForTier('T8'), ...getAllLootForTier('R')].filter(Boolean);
    const chosen: ItemDefinition[] = [];
    for (let i = 0; i < 8 && pool.length > 0; i++) {
      chosen.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    onSpawnBag('blue', chosen);
  };

  const spawnPresetKeysBag = () => {
    const keys = [
      getItem('key_cove'),
      getItem('key_crypt'),
      getItem('key_lair'),
      getItem('key_forge'),
      getItem('key_sanctum'),
      getItem('raid_key_citadel'),
      getItem('raid_key_abyss'),
      getItem('raid_key_pantheon'),
    ].filter((x): x is ItemDefinition => x !== null);
    onSpawnBag('gold', keys);
  };

  const spawnPresetCrateKeysBag = () => {
    const keys = [
      getItem('crate_key_cove'),
      getItem('crate_key_crypt'),
      getItem('crate_key_lair'),
      getItem('crate_key_forge'),
      getItem('crate_key_sanctum'),
    ].filter((x): x is ItemDefinition => x !== null);
    onSpawnBag('blue', keys);
  };

  const spawnPresetPotBag = () => {
    const pots = [
      getItem('stat_pot_att'),
      getItem('stat_pot_def'),
      getItem('stat_pot_spd'),
      getItem('stat_pot_dex'),
      getItem('greater_hp_potion'),
      getItem('greater_mp_potion'),
      getItem('elixir_renewal'),
      getItem('hp_potion'),
    ].filter((x): x is ItemDefinition => x !== null);
    onSpawnBag('blue', pots);
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      style={{ contain: 'layout paint style', transform: 'translateZ(0)' }}
      className="fixed top-3 left-3 z-40 w-[390px] max-w-[calc(100vw-324px)] max-h-[calc(100vh-24px)] flex flex-col bg-[#0c0f18] border border-amber-500/70 shadow-2xl text-slate-100 select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#141826] border-b border-amber-500/35">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-bold tracking-wide text-amber-300 uppercase">
            Krozeey Admin Inspector
          </span>
          <span className="text-[10px] font-mono text-slate-400">[F9]</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close Admin Panel [F9]"
          className="p-1 text-slate-400 hover:text-white bg-[#1b2032] border border-[#2d344c] hover:border-slate-400 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-[#22283a] bg-[#101420] text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab('items')}
          className={`py-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            tab === 'items'
              ? 'border-amber-400 text-amber-300 bg-[#151a2a]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          Items & Bags
        </button>
        <button
          type="button"
          onClick={() => setTab('teleport')}
          className={`py-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            tab === 'teleport'
              ? 'border-sky-400 text-sky-300 bg-[#151a2a]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          Teleport
        </button>
        <button
          type="button"
          onClick={() => setTab('gold')}
          className={`py-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            tab === 'gold'
              ? 'border-emerald-400 text-emerald-300 bg-[#151a2a]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          Gold & Hero
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
        {tab === 'items' && (
          <>
            {onEquipGodGear && (
              <button
                type="button"
                onClick={onEquipGodGear}
                className="w-full py-2 px-2.5 text-xs font-mono font-bold bg-gradient-to-r from-amber-600/90 via-yellow-500/90 to-amber-600/90 hover:from-amber-500 hover:via-yellow-400 hover:to-amber-500 border border-yellow-200 text-slate-950 flex items-center justify-center gap-1.5 shadow cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                Quick Equip God Gear (Current Class)
              </button>
            )}
            {/* One-Click Preset Bag Spawners */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={spawnPresetGodBag}
                className="px-2 py-1.5 text-[11px] font-semibold bg-yellow-950/50 hover:bg-yellow-900/60 border border-yellow-400/70 text-yellow-200 cursor-pointer"
              >
                Gold Bag (G/MR)
              </button>
              <button
                type="button"
                onClick={spawnPresetCrimsonBag}
                className="px-2 py-1.5 text-[11px] font-semibold bg-rose-950/60 hover:bg-rose-900/70 border border-rose-400/70 text-rose-200 cursor-pointer"
              >
                Crimson (UR)
              </button>
              <button
                type="button"
                onClick={spawnPresetT8Bag}
                className="px-2 py-1.5 text-[11px] font-semibold bg-sky-950/60 hover:bg-sky-900/70 border border-sky-500/60 text-sky-200 cursor-pointer"
              >
                T8 / Rare Bag
              </button>
              <button
                type="button"
                onClick={spawnPresetKeysBag}
                className="px-2 py-1.5 text-[11px] font-semibold bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/60 text-amber-200 cursor-pointer"
              >
                Dungeon Keys
              </button>
              <button
                type="button"
                onClick={spawnPresetCrateKeysBag}
                className="px-2 py-1.5 text-[11px] font-semibold bg-teal-950/60 hover:bg-teal-900/70 border border-teal-500/60 text-teal-200 cursor-pointer"
              >
                Crate Keys
              </button>
              <button
                type="button"
                onClick={spawnPresetPotBag}
                className="px-2 py-1.5 text-[11px] font-semibold bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/60 text-emerald-200 cursor-pointer"
              >
                Potions Bag
              </button>
            </div>

            {/* Search & Filters */}
            <div className="space-y-1.5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item name or ID..."
                className="w-full px-2.5 py-1.5 text-xs bg-[#090b12] border border-[#2a3044] focus:border-amber-400 outline-none text-slate-100"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value as 'all' | ItemCategory)}
                  className="px-2 py-1 text-xs bg-[#090b12] border border-[#2a3044] text-slate-200 outline-none"
                >
                  <option value="all">All Categories</option>
                  <option value="weapon">Weapons</option>
                  <option value="ability">Abilities</option>
                  <option value="armor">Armor</option>
                  <option value="neck">Necklaces</option>
                  <option value="ring">Rings</option>
                  <option value="consumable">Consumables</option>
                </select>
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                  className="px-2 py-1 text-xs bg-[#090b12] border border-[#2a3044] text-slate-200 outline-none"
                >
                  <option value="all">All Tiers</option>
                  <option value="G">G (God Set)</option>
                  <option value="MR">MR (Mega Rare)</option>
                  <option value="UR">UR (Ultra Rare)</option>
                  <option value="R">R (Rare)</option>
                  <option value="T8">T8</option>
                  <option value="T7">T7</option>
                  <option value="T6">T6</option>
                  <option value="T5">T5</option>
                  <option value="T4">T4</option>
                  <option value="T3">T3</option>
                  <option value="T2">T2</option>
                  <option value="T1">T1</option>
                  <option value="T0">T0</option>
                  <option value="KEY">KEY (Keys)</option>
                  <option value="POT">POT</option>
                </select>
              </div>
            </div>

            {/* Item Catalog List (capped & memoized for instant smooth scrolling/dropdowns) */}
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5">
              <span>
                Showing {visibleItems.length} of {filteredItems.length} items
              </span>
              {filteredItems.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + ITEMS_PAGE_SIZE)}
                  className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                >
                  Show +{Math.min(ITEMS_PAGE_SIZE, filteredItems.length - visibleLimit)} more
                </button>
              )}
            </div>
            <div
              style={{ contain: 'content' }}
              className="max-h-[230px] overflow-y-auto border border-[#22283a] bg-[#080a10] divide-y divide-[#171b29]"
            >
              {visibleItems.map((item) => (
                <ItemCatalogRow
                  key={item.id}
                  item={item}
                  spriteUrl={sprites.dataUrls[item.spriteId]}
                  goldValue={ITEM_GOLD_VALUES.get(item.id) ?? 0}
                  onGive={onGiveItem}
                  onStage={stageForBag}
                />
              ))}
              {filteredItems.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + ITEMS_PAGE_SIZE)}
                  className="w-full py-2 text-[11px] font-mono font-semibold text-amber-300 hover:bg-[#121623] cursor-pointer"
                >
                  Load more ({filteredItems.length - visibleLimit} remaining)
                </button>
              )}
              {filteredItems.length === 0 && (
                <div className="py-6 text-center text-xs font-mono text-slate-500">
                  No matching items.
                </div>
              )}
            </div>

            {/* Custom Bag Builder */}
            <div className="border border-[#242b3f] bg-[#101420] p-2 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">
                  Custom Bag Tray ({stagedBagItems.length}/8)
                </span>
                <div className="flex items-center gap-1">
                  {(['brown', 'purple', 'blue', 'crimson', 'gold'] as BagTier[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBagTier(t)}
                      className={`px-1.5 py-0.5 text-[10px] font-mono uppercase border cursor-pointer ${
                        bagTier === t
                          ? 'border-amber-400 text-amber-200 bg-amber-950/40'
                          : 'border-[#2c334a] text-slate-400 bg-[#0b0e16]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-8 gap-1">
                {Array.from({ length: 8 }).map((_, i) => {
                  const it = stagedBagItems[i];
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        if (!it) return;
                        setStagedBagItems((prev) => prev.filter((_, idx) => idx !== i));
                      }}
                      title={it ? `Remove ${it.name}` : 'Empty bag slot'}
                      className="aspect-square bg-[#080a10] border border-[#262d42] hover:border-red-400 flex items-center justify-center cursor-pointer"
                    >
                      {it && (
                        <img
                          src={sprites.dataUrls[it.spriteId]}
                          alt={it.name}
                          className="w-5 h-5 pixelated"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={stagedBagItems.length === 0}
                  onClick={() => {
                    onSpawnBag(bagTier, stagedBagItems);
                    setStagedBagItems([]);
                  }}
                  className="flex-1 py-1.5 text-xs font-bold bg-sky-600 hover:bg-sky-500 disabled:bg-[#1a2030] disabled:text-slate-500 text-white cursor-pointer disabled:cursor-not-allowed"
                >
                  Drop {bagTier.toUpperCase()} Bag at Feet
                </button>
                <button
                  type="button"
                  onClick={() => setStagedBagItems([])}
                  className="px-2.5 py-1.5 text-xs bg-[#191e2e] hover:bg-[#232a40] border border-[#2e364f] text-slate-300 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'teleport' && (
          <div className="space-y-3">
            <div className="text-[11px] font-mono text-slate-400 bg-[#080a10] border border-[#202638] px-2.5 py-1.5 flex items-center justify-between">
              <span>Map: {currentMapId}</span>
              <span className="tabular-nums">
                Tile ({playerTile.tx}, {playerTile.ty})
              </span>
            </div>

            <div className="bg-[#0b0e17] border border-sky-500/40 p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-sky-300">
                <span className="flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-sky-400" />
                  Teleport to Player
                </span>
                <span className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                  {onlineTargets.length} online
                  <button
                    type="button"
                    onClick={refreshTeleportData}
                    title="Refresh online players"
                    className="p-0.5 text-slate-400 hover:text-sky-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={activeTargetUid}
                  onChange={(e) => setSelectedPlayerUid(e.target.value)}
                  disabled={onlineTargets.length === 0}
                  className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-[#090b12] border border-[#2a3044] focus:border-sky-400 text-slate-100 outline-none disabled:opacity-50"
                >
                  {onlineTargets.length === 0 ? (
                    <option value="">No other players online</option>
                  ) : (
                    onlineTargets.map((t) => (
                      <option key={t.uid} value={t.uid}>
                        {t.label}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  disabled={!activeTargetUid}
                  onClick={() => {
                    const target = onlineTargets.find((t) => t.uid === activeTargetUid);
                    if (target) {
                      onTeleportToPlayer({ uid: target.uid, username: target.username });
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-bold bg-sky-600 hover:bg-sky-500 disabled:bg-[#1a2030] disabled:text-slate-500 text-white shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  Teleport
                </button>
              </div>
            </div>

            {onResetPlayerAccount && (
              <div className="bg-[#140a0e] border border-red-500/45 p-2 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-red-300">
                  <span className="flex items-center gap-1.5">
                    <UserX className="w-3.5 h-3.5 text-red-400" />
                    Reset Player Account (Live Kick)
                  </span>
                  <span className="text-[10px] font-mono text-red-300/75">
                    Kicks to Char Select
                  </span>
                </div>
                <label className="flex items-start gap-2 text-[10.5px] font-mono text-slate-300 cursor-pointer select-none leading-snug">
                  <input
                    type="checkbox"
                    checked={resetWipeProfile}
                    onChange={(e) => setResetWipeProfile(e.target.checked)}
                    className="accent-red-500 mt-0.5 shrink-0"
                  />
                  <span>
                    Full wipe: housing, vault, bank, gold, pets, keys, materials &amp; relock all professions (keeps login)
                  </span>
                </label>
                <div className="flex items-center gap-1.5">
                  {confirmResetUid && confirmResetUid === activeTargetUid ? (
                    <>
                      <button
                        type="button"
                        disabled={busyResetAccount}
                        onClick={async () => {
                          const target = onlineTargets.find((t) => t.uid === activeTargetUid);
                          if (!target) return;
                          setBusyResetAccount(true);
                          try {
                            await onResetPlayerAccount(
                              { uid: target.uid, username: target.username },
                              { wipeProfile: resetWipeProfile }
                            );
                          } finally {
                            setBusyResetAccount(false);
                            setConfirmResetUid('');
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white cursor-pointer"
                      >
                        {busyResetAccount ? 'Resetting...' : 'Confirm Live Reset'}
                      </button>
                      <button
                        type="button"
                        disabled={busyResetAccount}
                        onClick={() => setConfirmResetUid('')}
                        className="px-2.5 py-1.5 text-xs bg-[#191e2e] hover:bg-[#232a40] border border-[#2e364f] text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!activeTargetUid || busyResetAccount}
                      onClick={() => setConfirmResetUid(activeTargetUid)}
                      className="w-full px-3 py-1.5 text-xs font-bold bg-red-900/75 hover:bg-red-700 border border-red-500/60 disabled:bg-[#1a2030] disabled:border-[#2a3044] disabled:text-slate-500 text-red-100 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {activeTargetUid
                        ? `Reset ${onlineTargets.find((t) => t.uid === activeTargetUid)?.username ?? 'Player'}`
                        : 'Select an Online Player Above'}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] font-semibold text-slate-300 mb-1.5">Rooms & Hub</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['NEXUS', 'Nexus Hub'],
                    ['VAULT', 'Vault'],
                    ['AUCTION', 'Auction Hall'],
                    ['BANK', 'Royal Bank'],
                    ['HOUSING', 'Housing'],
                    ['PROFESSIONS', 'Profession Hall'],
                    ['CASINO', 'Crate Room'],
                    ['TUTORIAL', 'Tutorial'],
                  ] as [MapId, string][]
                ).map(([mapId, label]) => (
                  <button
                    key={mapId}
                    type="button"
                    onClick={() => onTeleport({ mapId })}
                    className="px-2 py-1.5 text-xs font-medium bg-[#131827] hover:bg-[#1c2338] border border-[#2c344d] hover:border-sky-400 text-slate-100 cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-300 mb-1.5">Realm Biomes</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['BEACH', 'Beach Spawn'],
                    ['LOWLANDS', 'Lowlands'],
                    ['HIGHLANDS', 'Highlands'],
                    ['GODLANDS', 'Godlands Core'],
                  ] as ['BEACH' | 'LOWLANDS' | 'HIGHLANDS' | 'GODLANDS', string][]
                ).map(([z, label]) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => onTeleport({ mapId: 'REALM', realmZone: z })}
                    className="px-2.5 py-1.5 text-xs font-medium bg-[#131827] hover:bg-[#1c2338] border border-[#2c344d] hover:border-amber-400 text-slate-100 cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-300 mb-1.5">Dungeons (Direct Warp)</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['DUNGEON_COVE', 'Pirate Cove (T1)'],
                    ['DUNGEON_CRYPT', 'Undead Crypt (T2)'],
                    ['DUNGEON_LAIR', 'Venomous Lair (T3)'],
                    ['DUNGEON_FORGE', 'Molten Forge (T4)'],
                    ['DUNGEON_SANCTUM', 'Astral Sanctum (T5)'],
                    ['RAID_CITADEL', 'Crimson Citadel (Raid)'],
                  ] as [MapId, string][]
                ).map(([mapId, label]) => (
                  <button
                    key={mapId}
                    type="button"
                    onClick={() => onTeleport({ mapId })}
                    className="px-2 py-1.5 text-[11px] font-medium bg-indigo-950/45 hover:bg-indigo-900/60 border border-indigo-500/50 hover:border-indigo-300 text-indigo-100 text-left truncate cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {(onWarpToBeachGate || onWorldBossAction || onForceWorldBoss) && (
              <div className="bg-[#120d1d] border border-fuchsia-500/50 p-2 space-y-1.5">
                <div className="text-[11px] font-semibold text-fuchsia-300">
                  World Bosses · Rotating Hourly (Testing)
                </div>
                {onWarpToBeachGate && (
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => onWarpToBeachGate('kraken')}
                      className="px-1.5 py-1.5 text-[10px] font-semibold bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/60 text-cyan-100 cursor-pointer"
                    >
                      Kraken Gate
                    </button>
                    <button
                      type="button"
                      onClick={() => onWarpToBeachGate('iron_golem')}
                      className="px-1.5 py-1.5 text-[10px] font-semibold bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/60 text-amber-100 cursor-pointer"
                    >
                      Colosseum Gate
                    </button>
                    <button
                      type="button"
                      onClick={() => onWarpToBeachGate('giant_spider')}
                      className="px-1.5 py-1.5 text-[10px] font-semibold bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/60 text-emerald-100 cursor-pointer"
                    >
                      Spider Lair Gate
                    </button>
                  </div>
                )}
                {onForceWorldBoss && (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => onForceWorldBoss('RANDOM')}
                      className="px-2 py-1 text-[10px] font-semibold bg-purple-950/70 hover:bg-purple-900/70 border border-purple-400/60 text-purple-100 cursor-pointer"
                    >
                      Roll Random Boss
                    </button>
                    <button
                      type="button"
                      onClick={() => onForceWorldBoss('kraken')}
                      className="px-2 py-1 text-[10px] font-semibold bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-500/50 text-cyan-200 cursor-pointer"
                    >
                      Spawn Kraken
                    </button>
                    <button
                      type="button"
                      onClick={() => onForceWorldBoss('iron_golem')}
                      className="px-2 py-1 text-[10px] font-semibold bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/50 text-amber-200 cursor-pointer"
                    >
                      Spawn Iron Golem
                    </button>
                    <button
                      type="button"
                      onClick={() => onForceWorldBoss('giant_spider')}
                      className="px-2 py-1 text-[10px] font-semibold bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/50 text-emerald-200 cursor-pointer"
                    >
                      Spawn Giant Spider
                    </button>
                  </div>
                )}
                {onWorldBossAction && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onWorldBossAction('GATE_WAIT')}
                      className="px-2 py-1.5 text-[11px] font-semibold bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/60 text-amber-200 cursor-pointer"
                    >
                      Start 5m Wait
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldBossAction('BRIDGE_OPEN')}
                      className="px-2 py-1.5 text-[11px] font-semibold bg-sky-950/60 hover:bg-sky-900/70 border border-sky-500/60 text-sky-200 cursor-pointer"
                    >
                      Open Gate Now
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldBossAction('ARENA_COUNTDOWN')}
                      className="col-span-2 px-2 py-1.5 text-[11px] font-semibold bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/60 text-rose-200 cursor-pointer"
                    >
                      Start 30s Arena Countdown
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldBossAction('AUTO')}
                      className="col-span-2 px-2 py-1 text-[10px] font-mono bg-[#151828] hover:bg-[#1e2338] border border-[#2f3650] text-slate-300 cursor-pointer"
                    >
                      Reset to Hourly Auto Schedule
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="bg-[#160f1a] border border-pink-500/50 p-2 space-y-1.5">
              <div className="text-[11px] font-semibold text-pink-300">
                Pet Sanctuary · Instant Egg Hatch (Testing)
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedEggId}
                  onChange={(e) => setSelectedEggId(e.target.value)}
                  className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-[#0b0d14] border border-[#2c344d] text-slate-100"
                >
                  {PET_LIST.map((pet) => (
                    <option key={pet.eggItemId} value={pet.eggItemId}>
                      [{pet.tier}] {pet.eggName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const egg = getItem(selectedEggId);
                    if (egg) onGiveItem(egg);
                  }}
                  className="px-2 py-1 text-[11px] font-semibold bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/60 text-amber-200 cursor-pointer shrink-0"
                >
                  Give Egg
                </button>
              </div>
              {onInstantHatchEggs && (
                <button
                  type="button"
                  disabled={busyHatch}
                  onClick={async () => {
                    setBusyHatch(true);
                    try {
                      await onInstantHatchEggs();
                    } finally {
                      setBusyHatch(false);
                    }
                  }}
                  className="w-full px-2 py-1.5 text-[11px] font-bold bg-pink-700/80 hover:bg-pink-600 border border-pink-300 text-white cursor-pointer disabled:opacity-50"
                >
                  {busyHatch ? 'Finishing...' : 'Instant Finish All Incubating Eggs'}
                </button>
              )}
            </div>

            {fortresses.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                  Godlands Fortresses
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {fortresses.map((f, idx) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => onTeleport({ mapId: 'REALM', fortressIndex: idx })}
                      className="px-2 py-1.5 text-[11px] font-medium bg-rose-950/35 hover:bg-rose-900/50 border border-rose-700/50 hover:border-rose-400 text-rose-100 text-left truncate cursor-pointer"
                    >
                      {f.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-[#202638] pt-2.5">
              <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                Custom Coordinates ({currentMapId})
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={tpX}
                  onChange={(e) => setTpX(e.target.value)}
                  placeholder="Tile X"
                  className="w-24 px-2 py-1 text-xs font-mono bg-[#090b12] border border-[#2a3044] text-slate-100"
                />
                <input
                  type="number"
                  value={tpY}
                  onChange={(e) => setTpY(e.target.value)}
                  placeholder="Tile Y"
                  className="w-24 px-2 py-1 text-xs font-mono bg-[#090b12] border border-[#2a3044] text-slate-100"
                />
                <button
                  type="button"
                  onClick={() =>
                    onTeleport({
                      mapId: currentMapId,
                      tileX: Number(tpX) || 0,
                      tileY: Number(tpY) || 0,
                    })
                  }
                  className="flex-1 py-1 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                >
                  Teleport
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'gold' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-[#080a10] border border-[#22283a] px-3 py-2">
              <span className="text-xs text-slate-400">Account Gold</span>
              <span className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                {gold.toLocaleString()}g
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[100, 1000, 10000, 100000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={busyGold}
                  onClick={() => void handleGrantGold(amt)}
                  className="py-1.5 text-xs font-mono font-bold bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/60 text-amber-200 cursor-pointer disabled:opacity-50"
                >
                  +{amt >= 1000 ? `${amt / 1000}k` : amt}g
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                value={customGold}
                onChange={(e) => setCustomGold(e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-[#090b12] border border-[#2a3044] text-slate-100"
                placeholder="Custom Gold"
              />
              <button
                type="button"
                disabled={busyGold}
                onClick={() => void handleGrantGold(Math.round(Number(customGold) || 0))}
                className="px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer disabled:opacity-50"
              >
                Give Gold
              </button>
              <button
                type="button"
                disabled={busyGold || gold <= 0}
                onClick={() => void handleGrantGold(-gold)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-red-950/60 hover:bg-red-900/70 border border-red-700/60 text-red-200 cursor-pointer disabled:opacity-50"
              >
                Reset 0
              </button>
            </div>

            <div className="border-t border-[#202638] pt-2.5 space-y-2">
              <div className="flex items-center justify-between bg-[#080a10] border border-[#22283a] px-3 py-2">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-orange-400" />
                  Character Fame
                </span>
                <span className="text-sm font-mono font-bold text-orange-300 tabular-nums">
                  {fame.toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[100, 1000, 10000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onAddFame(amt)}
                    className="py-1.5 text-xs font-mono font-bold bg-orange-500/20 hover:bg-orange-500/35 border border-orange-500/60 text-orange-200 cursor-pointer"
                  >
                    +{amt >= 1000 ? `${amt / 1000}k` : amt} Fame
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={customFame}
                  onChange={(e) => setCustomFame(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-[#090b12] border border-[#2a3044] text-slate-100"
                  placeholder="Custom Fame"
                />
                <button
                  type="button"
                  onClick={() => {
                    const amt = Math.round(Number(customFame) || 0);
                    if (amt > 0) onAddFame(amt);
                  }}
                  className="px-3 py-1.5 text-xs font-bold bg-orange-500 hover:bg-orange-400 text-slate-950 cursor-pointer"
                >
                  Add Fame
                </button>
              </div>
            </div>

            {(onSetHousingTier || onUnlockAllVip) && (
              <div className="border-t border-[#202638] pt-2.5 space-y-2">
                {onSetHousingTier && (
                  <div className="bg-[#0d111a] border border-teal-500/40 p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-teal-300 flex items-center gap-1.5">
                        <Home className="w-3.5 h-3.5" />
                        Homestead Tier Upgrade
                      </span>
                      <span className="font-mono text-teal-200 font-bold">
                        T{housingTier}/5 ·{' '}
                        {HOUSING_TIERS.find((h) => h.tier === housingTier)?.name ?? 'Cottage'}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {[1, 2, 3, 4, 5].map((tierNum) => (
                        <button
                          key={tierNum}
                          type="button"
                          disabled={busyHouse || housingTier === tierNum}
                          onClick={async () => {
                            setBusyHouse(true);
                            try {
                              await onSetHousingTier(tierNum);
                            } finally {
                              setBusyHouse(false);
                            }
                          }}
                          className={`py-1.5 text-[11px] font-mono font-bold border cursor-pointer disabled:cursor-default ${
                            housingTier === tierNum
                              ? 'bg-teal-600 border-teal-300 text-white'
                              : 'bg-[#121826] hover:bg-teal-950/60 border-[#2c344d] hover:border-teal-400 text-slate-200 disabled:opacity-50'
                          }`}
                        >
                          T{tierNum}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={busyHouse || housingTier >= 5}
                        onClick={async () => {
                          setBusyHouse(true);
                          try {
                            await onSetHousingTier(5);
                          } finally {
                            setBusyHouse(false);
                          }
                        }}
                        className="py-1.5 text-[10px] font-mono font-bold bg-emerald-700/80 hover:bg-emerald-600 border border-emerald-400/70 text-white cursor-pointer disabled:opacity-40 disabled:cursor-default"
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                )}

                {onUnlockAllVip && (
                  <div className="bg-[#14101d] border border-amber-500/45 p-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5" />
                        Admin VIP Unlocks
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        Smithing &amp; Fishing + all VIP perks
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyVip}
                      onClick={async () => {
                        setBusyVip(true);
                        try {
                          await onUnlockAllVip();
                        } finally {
                          setBusyVip(false);
                        }
                      }}
                      className="px-2.5 py-1.5 text-[10px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {busyVip ? 'Unlocking...' : 'Unlock All VIP'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="border-t border-[#202638] pt-2.5 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300">Testing Cheats</div>

              <button
                type="button"
                onClick={() => onToggleGodMode(!godMode)}
                className={`w-full py-2 px-3 flex items-center justify-between text-xs font-semibold border cursor-pointer ${
                  godMode
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                    : 'bg-[#121624] border-[#2c344d] text-slate-300 hover:border-slate-400'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Heart className="w-3.5 h-3.5" />
                  Godmode (Invulnerable)
                </span>
                <span className="font-mono">{godMode ? 'ON' : 'OFF'}</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onRefillAll}
                  className="py-1.5 text-xs font-semibold bg-[#131827] hover:bg-[#1c2338] border border-[#2c344d] hover:border-emerald-400 text-emerald-200 cursor-pointer"
                >
                  Full HP/MP/Pots
                </button>
                <button
                  type="button"
                  onClick={() => onLevelUp(1)}
                  className="py-1.5 text-xs font-semibold bg-[#131827] hover:bg-[#1c2338] border border-[#2c344d] hover:border-amber-400 text-amber-200 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  +1 Level
                </button>
                <button
                  type="button"
                  onClick={() => onLevelUp(20)}
                  className="py-1.5 text-xs font-semibold bg-[#131827] hover:bg-[#1c2338] border border-[#2c344d] hover:border-amber-400 text-amber-200 cursor-pointer"
                >
                  Max Lv 20
                </button>
                <button
                  type="button"
                  onClick={onResetLevel}
                  className="py-1.5 text-xs font-semibold bg-red-950/60 hover:bg-red-900/70 border border-red-700/60 hover:border-red-400 text-red-200 cursor-pointer"
                >
                  Reset Lv 1
                </button>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  disabled={busyReset}
                  onClick={() => setConfirmReset(true)}
                  className="w-full py-1.5 text-xs font-semibold bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 cursor-pointer disabled:opacity-50"
                >
                  Reset Professions &amp; Account to Starter
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyReset}
                    onClick={async () => {
                      setBusyReset(true);
                      try {
                        await onResetProfessions();
                        setConfirmReset(false);
                      } finally {
                        setBusyReset(false);
                      }
                    }}
                    className="flex-1 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 border border-red-300 text-white cursor-pointer disabled:opacity-50"
                  >
                    {busyReset ? 'Resetting Account...' : 'Confirm Full Starter Reset'}
                  </button>
                  <button
                    type="button"
                    disabled={busyReset}
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1.5 text-xs bg-[#181d2c] hover:bg-[#232a3f] border border-[#303852] text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminToolPanel = React.memo(AdminToolPanelInner);
