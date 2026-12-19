import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Sliders,
  Home,
  ZoomIn,
  ZoomOut,
  Users,
  Coins,
  Globe,
  UserPlus,
  Pickaxe,
  Trees,
  Sparkles,
  Shield,
  Lock,
  Hammer,
  Fish,
  Star,
  KeyRound,
  Trash2,
} from 'lucide-react';
import { canClassEquip, CLASS_LIST, CLASSES } from '../game/classes';
import {
  createDefaultProfessions,
  createEmptyMaterials,
  getItem,
  getItemGoldValue,
  getRareGlowClass,
  isKeyItem,
  MATERIAL_DEFS,
  MATERIAL_IDS,
  PROFESSION_DEFS,
  PROFESSION_RECIPES,
  ProfessionRecipe,
  professionXpForLevel,
} from '../game/items';
import { getPetDef, PetDefinition } from '../game/pets';
import { getSpriteBank } from '../game/sprites';
import {
  EquipmentLoadout,
  HudSnapshot,
  ItemDefinition,
  MaterialId,
  MaterialsSatchel,
  ProfessionId,
  ProfessionsState,
} from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  minimapZoom: number;
  onZoomChange: (delta: number) => void;
  onUseHpPot: () => void;
  onUseMpPot: () => void;
  onClickInventory: (idx: number) => void;
  onDropInventory: (idx: number) => void;
  onUnequip: (slot: keyof EquipmentLoadout) => void;
  onPickupBagItem: (idx: number) => string | null | void;
  onTakeAllBag: () => string | null | void;
  onTeleportNexus: () => void;
  onOpenFriends: () => void;
  onOpenWorld: () => void;
  onlinePlayerCount: number;
  pendingInviteCount: number;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onReturnToCharacters: () => void;
  materials?: MaterialsSatchel | null;
  professions?: ProfessionsState | null;
  onCraftProfessionRecipe?: (recipe: ProfessionRecipe) => Promise<void>;
  autoFireKey?: string;
  abilityKey?: string;
  onSwapInventory?: (fromIdx: number, toIdx: number) => void;
  onEquipFromInventory?: (invIdx: number, slot: keyof EquipmentLoadout) => void;
  onUnequipToInventory?: (slot: keyof EquipmentLoadout, invIdx: number) => void;
  onDropEquip?: (slot: keyof EquipmentLoadout) => void;
  onPickupBagToSlot?: (bagIdx: number, invIdx: number) => string | null | void;
  onPickupBagToEquip?: (bagIdx: number, slot: keyof EquipmentLoadout) => string | null | void;
  onPickupBagToKeyPouch?: (bagIdx: number, pouchIdx?: number) => string | null | void;
  onMoveKeyInvToPouch?: (invIdx: number, pouchIdx?: number) => string | null | void;
  onMoveKeyPouchToInv?: (pouchIdx: number, invIdx?: number) => string | null | void;
  onSwapKeyPouch?: (fromIdx: number, toIdx: number) => void;
  onDropKeyPouch?: (pouchIdx: number) => void;
  onStoreAllKeys?: () => number | void;
  onUnequipPet?: () => void;
  isVipUnlocked?: boolean;
  chatOpen?: boolean;
  onLinkItemToChat?: (item: ItemDefinition) => boolean;
}

type DragPayload =
  | { kind: 'inv'; idx: number }
  | { kind: 'equip'; slot: keyof EquipmentLoadout }
  | { kind: 'bag'; idx: number }
  | { kind: 'pouch'; idx: number };

const BAG_LABELS: Record<string, { label: string; border: string; text: string }> = {
  brown: { label: 'Brown Loot Bag', border: 'border-amber-700', text: 'text-amber-400' },
  purple: { label: 'Purple Loot Bag', border: 'border-purple-600', text: 'text-purple-300' },
  blue: { label: 'Blue Potion Bag', border: 'border-sky-500', text: 'text-sky-300' },
  crimson: { label: 'Crimson Rare Bag', border: 'border-rose-500', text: 'text-rose-300' },
  gold: { label: 'Gold Treasury Bag', border: 'border-yellow-400', text: 'text-yellow-300' },
};

function tierTextColor(tier: string): string {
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

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  minimapRef,
  minimapZoom,
  onZoomChange,
  onUseHpPot,
  onUseMpPot,
  onClickInventory,
  onDropInventory,
  onUnequip,
  onPickupBagItem,
  onTakeAllBag,
  onTeleportNexus,
  onOpenFriends,
  onOpenWorld,
  onlinePlayerCount,
  pendingInviteCount,
  onOpenSettings,
  onToggleMute,
  onReturnToCharacters,
  materials,
  professions,
  onCraftProfessionRecipe,
  autoFireKey = 'T',
  abilityKey = 'Space',
  onSwapInventory,
  onEquipFromInventory,
  onUnequipToInventory,
  onDropEquip,
  onPickupBagToSlot,
  onPickupBagToEquip,
  onPickupBagToKeyPouch,
  onMoveKeyInvToPouch,
  onMoveKeyPouchToInv,
  onSwapKeyPouch,
  onDropKeyPouch,
  onStoreAllKeys,
  onUnequipPet,
  isVipUnlocked = false,
  chatOpen = false,
  onLinkItemToChat,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [rightTab, setRightTab] = useState<'character' | 'stats' | 'keys' | 'professions'>('character');
  const [profFilter, setProfFilter] = useState<'all' | ProfessionId>('all');
  const [craftBusyId, setCraftBusyId] = useState<string | null>(null);
  const [craftMsg, setCraftMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [hoveredItem, setHoveredItem] = useState<ItemDefinition | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [tooltipCoords, setTooltipCoords] = useState<{ left: number; top: number }>({ left: -9999, top: -9999 });
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [bagNotice, setBagNotice] = useState<string | null>(null);
  const [pouchNotice, setPouchNotice] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragSpriteUrl, setDragSpriteUrl] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const bagNoticeTimerRef = useRef<number | null>(null);
  const pouchNoticeTimerRef = useRef<number | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const activeDragRef = useRef<{
    payload: DragPayload;
    spriteUrl: string;
    startX: number;
    startY: number;
    active: boolean;
    overKey: string | null;
  } | null>(null);

  const keyPouch = hud.keyPouch ?? [null, null, null, null];
  const storedKeyCount = keyPouch.filter(Boolean).length;
  const invKeyCount = hud.inventory.filter((it) => isKeyItem(it)).length;

  const showPouchNotice = (msg: string | null | void) => {
    if (typeof msg !== 'string' || !msg.trim()) return;
    setPouchNotice(msg);
    if (pouchNoticeTimerRef.current !== null) {
      window.clearTimeout(pouchNoticeTimerRef.current);
    }
    pouchNoticeTimerRef.current = window.setTimeout(() => {
      setPouchNotice(null);
      pouchNoticeTimerRef.current = null;
    }, 2600);
  };

  const latestCallbacksRef = useRef({
    onEquipFromInventory,
    onPickupBagToEquip,
    onSwapInventory,
    onUnequipToInventory,
    onPickupBagToSlot,
    onMoveKeyPouchToInv,
    onSwapKeyPouch,
    onMoveKeyInvToPouch,
    onPickupBagToKeyPouch,
    onDropInventory,
    onDropEquip,
    onDropKeyPouch,
    showBagNotice: (m: string | null | void) => showBagNotice(m),
    showPouchNotice: (m: string | null | void) => showPouchNotice(m),
  });
  latestCallbacksRef.current = {
    onEquipFromInventory,
    onPickupBagToEquip,
    onSwapInventory,
    onUnequipToInventory,
    onPickupBagToSlot,
    onMoveKeyPouchToInv,
    onSwapKeyPouch,
    onMoveKeyInvToPouch,
    onPickupBagToKeyPouch,
    onDropInventory,
    onDropEquip,
    onDropKeyPouch,
    showBagNotice: (m: string | null | void) => showBagNotice(m),
    showPouchNotice: (m: string | null | void) => showPouchNotice(m),
  };

  const executePointerDrop = (p: DragPayload, targetKey: string | null, outsideHud: boolean) => {
    const cb = latestCallbacksRef.current;
    if (targetKey === 'drop_ground' || (!targetKey && outsideHud)) {
      if (p.kind === 'inv') cb.onDropInventory(p.idx);
      else if (p.kind === 'equip') cb.onDropEquip?.(p.slot);
      else if (p.kind === 'pouch') cb.onDropKeyPouch?.(p.idx);
      return;
    }
    if (!targetKey) return;
    if (targetKey.startsWith('equip_')) {
      const slot = targetKey.slice(6) as keyof EquipmentLoadout;
      if (p.kind === 'inv') cb.onEquipFromInventory?.(p.idx, slot);
      else if (p.kind === 'bag') cb.showBagNotice(cb.onPickupBagToEquip?.(p.idx, slot));
    } else if (targetKey.startsWith('inv_')) {
      const invIdx = Number(targetKey.slice(4));
      if (!Number.isInteger(invIdx)) return;
      if (p.kind === 'inv') {
        if (p.idx !== invIdx) cb.onSwapInventory?.(p.idx, invIdx);
      } else if (p.kind === 'equip') cb.onUnequipToInventory?.(p.slot, invIdx);
      else if (p.kind === 'bag') cb.showBagNotice(cb.onPickupBagToSlot?.(p.idx, invIdx));
      else if (p.kind === 'pouch') cb.showPouchNotice(cb.onMoveKeyPouchToInv?.(p.idx, invIdx));
    } else if (targetKey.startsWith('pouch_')) {
      const pouchIdx = Number(targetKey.slice(6));
      if (!Number.isInteger(pouchIdx)) return;
      if (p.kind === 'pouch') {
        if (p.idx !== pouchIdx) cb.onSwapKeyPouch?.(p.idx, pouchIdx);
      } else if (p.kind === 'inv') cb.showPouchNotice(cb.onMoveKeyInvToPouch?.(p.idx, pouchIdx));
      else if (p.kind === 'bag') cb.showPouchNotice(cb.onPickupBagToKeyPouch?.(p.idx, pouchIdx));
    }
  };

  const cleanupPointerListenersRef = useRef<(() => void) | null>(null);

  const beginPointerDrag = (
    payload: DragPayload,
    item: ItemDefinition | null,
    e: React.PointerEvent
  ) => {
    if (!item || e.button !== 0 || e.shiftKey) return;
    const spriteUrl = sprites.dataUrls[item.spriteId] ?? '';
    cleanupPointerListenersRef.current?.();

    const state = {
      payload,
      spriteUrl,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      overKey: null as string | null,
    };
    activeDragRef.current = state;

    const findTarget = (x: number, y: number): { key: string | null; outsideHud: boolean } => {
      const el = document.elementFromPoint(x, y);
      const dropEl = el?.closest?.('[data-drop-target]') as HTMLElement | null;
      const key = dropEl?.getAttribute('data-drop-target') ?? null;
      const insideHud = Boolean(asideRef.current && el && asideRef.current.contains(el));
      return { key, outsideHud: !insideHud };
    };

    const onMove = (ev: PointerEvent) => {
      const cur = activeDragRef.current;
      if (!cur) return;
      if (!cur.active) {
        if (Math.hypot(ev.clientX - cur.startX, ev.clientY - cur.startY) < 4) return;
        cur.active = true;
        setHoveredItem(null);
        setDragPayload(cur.payload);
        setDragSpriteUrl(cur.spriteUrl);
      }
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate3d(${ev.clientX - 18}px, ${ev.clientY - 18}px, 0)`;
      }
      const { key, outsideHud } = findTarget(ev.clientX, ev.clientY);
      const visualKey = key ?? (outsideHud ? 'drop_ground' : null);
      if (visualKey !== cur.overKey) {
        cur.overKey = visualKey;
        setDragOverKey(visualKey);
      }
    };

    const onUp = (ev: PointerEvent) => {
      cleanupPointerListenersRef.current?.();
      cleanupPointerListenersRef.current = null;
      const cur = activeDragRef.current;
      activeDragRef.current = null;
      if (cur?.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        const { key, outsideHud } = findTarget(ev.clientX, ev.clientY);
        executePointerDrop(cur.payload, key, outsideHud);
      }
      setDragPayload(null);
      setDragSpriteUrl(null);
      setDragOverKey(null);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    cleanupPointerListenersRef.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  };

  useEffect(() => {
    return () => {
      cleanupPointerListenersRef.current?.();
      if (pouchNoticeTimerRef.current !== null) {
        window.clearTimeout(pouchNoticeTimerRef.current);
      }
    };
  }, []);

  const activeMats = materials ?? createEmptyMaterials();
  const activeProfs = professions ?? createDefaultProfessions();

  const showBagNotice = (msg: string | null | void) => {
    if (typeof msg !== 'string' || !msg.trim()) return;
    setBagNotice(msg);
    if (bagNoticeTimerRef.current !== null) {
      window.clearTimeout(bagNoticeTimerRef.current);
    }
    bagNoticeTimerRef.current = window.setTimeout(() => {
      setBagNotice(null);
      bagNoticeTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    if (!hud.nearbyBag) {
      setBagNotice(null);
    }
  }, [hud.nearbyBag]);

  useEffect(() => {
    return () => {
      if (bagNoticeTimerRef.current !== null) {
        window.clearTimeout(bagNoticeTimerRef.current);
      }
    };
  }, []);

  const handleCraftRecipe = async (recipe: ProfessionRecipe) => {
    if (!onCraftProfessionRecipe || craftBusyId) return;
    setCraftBusyId(recipe.id);
    setCraftMsg(null);
    try {
      await onCraftProfessionRecipe(recipe);
      setCraftMsg({ kind: 'ok', text: `Crafted ${recipe.name} (+${recipe.xpReward} XP)` });
    } catch (err) {
      setCraftMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Crafting failed.',
      });
    } finally {
      setCraftBusyId(null);
    }
  };

  const handleSlotEnter = (item: ItemDefinition | null, e: React.MouseEvent) => {
    setHoveredItem(item);
    setCursorPos({ x: e.clientX, y: e.clientY });
  };

  const handleSlotMove = (item: ItemDefinition | null, e: React.MouseEvent) => {
    if (!item) return;
    setCursorPos({ x: e.clientX, y: e.clientY });
  };

  const handleSlotLeave = () => {
    setHoveredItem(null);
  };

  useLayoutEffect(() => {
    if (!hoveredItem) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = tooltipRef.current?.getBoundingClientRect();
    const tw = rect?.width ?? 256;
    const th = rect?.height ?? 140;
    const pad = 8;
    const offset = 14;

    let left = cursorPos.x + offset;
    if (left + tw > vw - pad) {
      left = cursorPos.x - tw - offset;
    }
    left = Math.max(pad, Math.min(vw - tw - pad, left));

    let top = cursorPos.y + offset;
    if (top + th > vh - pad) {
      top = cursorPos.y - th - offset;
    }
    top = Math.max(pad, Math.min(vh - th - pad, top));

    setTooltipCoords({ left, top });
  }, [hoveredItem, cursorPos]);

  const xpPct = hud.level >= 20 ? 100 : Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100);
  const hpPct = Math.min(100, Math.max(0, (hud.hp / Math.max(1, hud.totalStats.maxHp)) * 100));
  const mpPct = Math.min(100, Math.max(0, (hud.mp / Math.max(1, hud.totalStats.maxMp)) * 100));

  const isUsableByClass = (item: ItemDefinition | null): boolean => {
    if (!item || item.category === 'consumable') return true;
    return canClassEquip(hud.classId, item);
  };

  const getUsableClassesText = (item: ItemDefinition): string => {
    const names = CLASS_LIST.filter((c) => canClassEquip(c.id, item)).map((c) => c.name);
    return names.join(', ');
  };

  const renderStatRow = (label: string, key: keyof typeof hud.baseStats) => {
    const base = hud.baseStats[key];
    const total = hud.totalStats[key];
    const bonus = total - base;
    return (
      <div className="flex items-center justify-between text-xs font-mono tabular-nums px-1.5 py-0.5 bg-[#12151e] border border-[#232838]">
        <span className="text-slate-400">{label}</span>
        <span>
          <span className={bonus > 0 ? 'text-emerald-400 font-semibold' : 'text-slate-100 font-semibold'}>
            {total}
          </span>
          {bonus > 0 && <span className="text-emerald-500 text-[10px] ml-1">(+{bonus})</span>}
        </span>
      </div>
    );
  };

  const renderEquipSlot = (
    slot: keyof EquipmentLoadout,
    placeholder: string,
    item: ItemDefinition | null
  ) => {
    const glowClass = getRareGlowClass(item?.tier);
    const over = dragOverKey === `equip_${slot}`;
    return (
      <button
        type="button"
        data-drop-target={`equip_${slot}`}
        onPointerDown={(e) => beginPointerDrag({ kind: 'equip', slot }, item, e)}
        onClick={(e) => {
          if (suppressClickRef.current) return;
          if (e.shiftKey && item) onDropEquip?.(slot);
          else onUnequip(slot);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (item && onLinkItemToChat?.(item)) {
            e.stopPropagation();
          }
        }}
        onMouseEnter={(e) => !dragPayload && handleSlotEnter(item, e)}
        onMouseMove={(e) => !dragPayload && handleSlotMove(item, e)}
        onMouseLeave={handleSlotLeave}
        title={item ? undefined : placeholder}
        className={`relative w-9 h-9 bg-[#11131b] border flex items-center justify-center transition-colors touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${glowClass} ${
          over
            ? 'border-amber-400 bg-amber-950/40 ring-1 ring-amber-400'
            : 'border-[#2e3447] hover:border-slate-400 hover:bg-[#181c28]'
        }`}
      >
        {item ? (
          <>
            <img
              src={sprites.dataUrls[item.spriteId]}
              alt={item.name}
              draggable={false}
              className="relative z-10 w-6 h-6 pixelated pointer-events-none"
            />
            <span className={`relative z-10 absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold ${tierTextColor(item.tier)}`}>
              {item.tier}
            </span>
          </>
        ) : (
          <span className="text-[9px] font-mono text-slate-600">{placeholder}</span>
        )}
      </button>
    );
  };

  return (
    <aside ref={asideRef} className="w-[300px] shrink-0 h-full bg-[#181b24] border-l border-[#2a2f3d] flex flex-col justify-between select-none overflow-y-auto">
      <div className="p-2 space-y-1.5">
        {/* Top-Right Mini-Map */}
        <div className="bg-[#0e1017] border border-[#2a2f3d] p-1">
          <div className="relative w-full h-[116px] bg-[#07090e] overflow-hidden border border-[#1f2433]">
            <canvas
              ref={minimapRef}
              width={262}
              height={116}
              className="w-full h-full block pixelated"
            />
            <div className="absolute top-1 right-1 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => onZoomChange(0.4)}
                title="Zoom In Minimap"
                className="w-5 h-5 bg-[#181b24]/90 border border-[#32384b] text-slate-200 hover:bg-[#252a38] flex items-center justify-center"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(-0.4)}
                title="Zoom Out Minimap"
                className="w-5 h-5 bg-[#181b24]/90 border border-[#32384b] text-slate-200 hover:bg-[#252a38] flex items-center justify-center"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
            </div>
            <div className="absolute bottom-1 left-1.5 text-[10px] font-mono text-slate-300 bg-[#090b10]/80 px-1.5 py-0.5 tabular-nums">
              {hud.roomLabel} · {minimapZoom.toFixed(1)}x
            </div>
          </div>
        </div>

        {/* Character Identity + Gold + Fame */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={sprites.dataUrls[`${CLASSES[hud.classId].spritePrefix}${hud.prestiged ? '_prestige' : ''}_down_0`]}
              alt={hud.className}
              className="w-8 h-8 pixelated bg-[#11131b] border border-[#2d3346] p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-semibold text-slate-100 leading-tight truncate">
                  {hud.username}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-bold text-amber-300 tabular-nums shrink-0">
                  <Coins className="w-3 h-3 text-amber-400" />
                  {hud.gold.toLocaleString()}g
                </span>
              </div>
              <div
                className="text-[11px] font-mono text-slate-300 leading-tight tabular-nums truncate flex items-center gap-1"
                style={hud.prestiged ? { color: CLASSES[hud.classId].prestigeAccentColor } : undefined}
              >
                {hud.prestiged && <Star className="w-3 h-3 fill-orange-400 text-orange-300 shrink-0" />}
                <span className="truncate">
                  {hud.className} · Lv {hud.level}
                </span>
                {hud.cloaked && <span className="text-violet-300 ml-0.5">· Cloaked</span>}
              </div>
              <div className="text-[11px] font-mono text-amber-400 tabular-nums leading-tight">
                Fame {hud.fame}
              </div>
              <div className="text-[11px] font-mono text-amber-400 tabular-nums leading-tight">
                Best {hud.bestFame}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onTeleportNexus}
            title="Teleport to Nexus [R]"
            className="px-2.5 py-1.5 text-xs font-medium bg-sky-700 hover:bg-sky-600 text-white border border-sky-500 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
            Nexus [R]
          </button>
        </div>

        {/* Top-Right HUD Tab Bar: Character · Stats · Key Pouch · Professions */}
        <div className="grid grid-cols-4 gap-0.5 bg-[#0e1017] border border-[#252a38] p-0.5">
          <button
            type="button"
            onClick={() => setRightTab('character')}
            className={`py-1 text-[10px] font-mono font-semibold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              rightTab === 'character'
                ? 'bg-[#1c2233] text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Shield className="w-3 h-3 shrink-0" />
            Char
          </button>
          <button
            type="button"
            onClick={() => {
              setRightTab('stats');
              setHoveredItem(null);
            }}
            className={`py-1 text-[10px] font-mono font-semibold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              rightTab === 'stats'
                ? 'bg-[#1c2233] text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Stats
          </button>
          <button
            type="button"
            onClick={() => {
              setRightTab('keys');
              setHoveredItem(null);
            }}
            className={`py-1 text-[10px] font-mono font-semibold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              rightTab === 'keys'
                ? 'bg-[#1c2233] text-yellow-300 border border-yellow-500/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <KeyRound className="w-3 h-3 shrink-0" />
            Keys{storedKeyCount > 0 ? ` (${storedKeyCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => {
              setRightTab('professions');
              setHoveredItem(null);
            }}
            className={`py-1 text-[10px] font-mono font-semibold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              rightTab === 'professions'
                ? 'bg-[#1c2233] text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Pickaxe className="w-3 h-3 shrink-0" />
            Profs
          </button>
        </div>

        {rightTab === 'keys' ? (
          /* KEY POUCH TAB (4 Account-Wide Key Slots + Quick Drag Inventory/Bag) */
          <div className="space-y-2">
            <div className="bg-[#11141d] border border-amber-500/45 p-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-300">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Key Pouch ({storedKeyCount}/4)</span>
                </div>
                <button
                  type="button"
                  disabled={invKeyCount === 0 || storedKeyCount >= 4}
                  onClick={() => {
                    const n = onStoreAllKeys?.() ?? 0;
                    if (n > 0) showPouchNotice(`Stored ${n} key${n > 1 ? 's' : ''}!`);
                  }}
                  className="px-2 py-0.5 text-[9px] font-mono font-semibold bg-amber-700/80 hover:bg-amber-600 text-amber-100 border border-amber-500/60 disabled:opacity-40 cursor-pointer"
                >
                  Store Keys
                </button>
              </div>
              <div className="text-[10px] font-mono text-slate-400 leading-snug">
                Safe across deaths & characters. Keys here unlock Dungeon & Raid doors directly.
              </div>
              {pouchNotice && (
                <div className="px-2 py-1 bg-amber-950/85 border border-amber-500/60 text-[10px] font-mono text-amber-200">
                  {pouchNotice}
                </div>
              )}
              <div className="grid grid-cols-4 gap-1.5 bg-[#0b0d14] border border-[#2a2f3d] p-1.5">
                {keyPouch.map((item, idx) => {
                  const over = dragOverKey === `pouch_${idx}`;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-drop-target={`pouch_${idx}`}
                      onPointerDown={(e) => beginPointerDrag({ kind: 'pouch', idx }, item, e)}
                      onClick={(e) => {
                        if (suppressClickRef.current || !item) return;
                        if (e.shiftKey) onDropKeyPouch?.(idx);
                        else showPouchNotice(onMoveKeyPouchToInv?.(idx));
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (item && onLinkItemToChat?.(item)) {
                          e.stopPropagation();
                        }
                      }}
                      onMouseEnter={(e) => !dragPayload && handleSlotEnter(item, e)}
                      onMouseMove={(e) => !dragPayload && handleSlotMove(item, e)}
                      onMouseLeave={handleSlotLeave}
                      className={`relative w-full aspect-square border flex items-center justify-center transition-colors touch-none ${
                        over
                          ? 'border-yellow-300 bg-amber-900/40 ring-1 ring-yellow-300'
                          : item
                          ? 'border-amber-500/60 bg-[#171321] hover:border-amber-300'
                          : 'border-[#2c3244] bg-[#0e1017] hover:border-amber-500/50'
                      }`}
                    >
                      {item ? (
                        <>
                          <img
                            src={sprites.dataUrls[item.spriteId]}
                            alt={item.name}
                            className="w-6 h-6 pixelated pointer-events-none"
                          />
                          <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono font-bold text-amber-300">
                            KEY
                          </span>
                        </>
                      ) : (
                        <KeyRound className="w-4 h-4 text-slate-700 pointer-events-none" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="text-[9px] font-mono text-slate-500 text-center">
                Click or drag keys between Inventory, Bags & Pouch
              </div>
            </div>

            {/* Compact Inventory mirror so players can drag/click keys straight into the Key Pouch */}
            <div>
              <div className="text-[10px] font-medium text-slate-400 mb-0.5 flex items-center justify-between">
                <span>Inventory</span>
                <span className="font-mono text-[9px] text-amber-300/80">Click or drag key up</span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-[#12151e] border border-[#262b3b] p-1.5">
                {hud.inventory.map((item, idx) => {
                  const isKey = isKeyItem(item);
                  const over = dragOverKey === `inv_${idx}`;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-drop-target={`inv_${idx}`}
                      onPointerDown={(e) => beginPointerDrag({ kind: 'inv', idx }, item, e)}
                      onClick={(e) => {
                        if (suppressClickRef.current || !item) return;
                        if (e.shiftKey) onDropInventory(idx);
                        else if (isKey) showPouchNotice(onMoveKeyInvToPouch?.(idx));
                        else onClickInventory(idx);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (item && onLinkItemToChat?.(item)) {
                          e.stopPropagation();
                        }
                      }}
                      onMouseEnter={(e) => !dragPayload && handleSlotEnter(item, e)}
                      onMouseMove={(e) => !dragPayload && handleSlotMove(item, e)}
                      onMouseLeave={handleSlotLeave}
                      className={`relative w-full aspect-square border flex items-center justify-center transition-colors touch-none ${
                        over
                          ? 'border-sky-400 bg-sky-950/40 ring-1 ring-sky-400'
                          : isKey
                          ? 'border-amber-500/70 bg-amber-950/30 hover:border-yellow-300'
                          : 'border-[#2c3244] bg-[#0e1017] opacity-60'
                      }`}
                    >
                      {item ? (
                        <>
                          <img
                            src={sprites.dataUrls[item.spriteId]}
                            alt={item.name}
                            className="w-6 h-6 pixelated pointer-events-none"
                          />
                          <span
                            className={`absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold ${tierTextColor(
                              item.tier
                            )}`}
                          >
                            {item.tier}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-700">{idx + 1}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {dragPayload && (
              <div
                data-drop-target="drop_ground"
                className={`py-1.5 border border-dashed text-[10px] font-mono flex items-center justify-center gap-1.5 transition-colors ${
                  dragOverKey === 'drop_ground'
                    ? 'border-rose-400 bg-rose-950/60 text-rose-200'
                    : 'border-rose-700/60 bg-rose-950/25 text-rose-300/80'
                }`}
              >
                <Trash2 className="w-3 h-3 pointer-events-none" />
                Release on Map or Here to Drop
              </div>
            )}
          </div>
        ) : rightTab === 'stats' ? (
          /* DEDICATED STATS TAB */
          <div className="space-y-2">
            <div className="bg-[#11141d] border border-[#252a38] p-2 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-sky-300">
                <span>Combat Stats</span>
                <span className="text-[10px] text-slate-400">Lv {hud.level}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {renderStatRow('ATT', 'att')}
                {renderStatRow('DEF', 'def')}
                {renderStatRow('SPD', 'spd')}
                {renderStatRow('DEX', 'dex')}
                {renderStatRow('VIT', 'vit')}
                {renderStatRow('WIS', 'wis')}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#23293a] text-[10px] font-mono">
                <div className="bg-[#0e1017] border border-[#262b3b] px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">MAX HP</span>
                  <span className="text-red-300 font-bold tabular-nums">{hud.totalStats.maxHp}</span>
                </div>
                <div className="bg-[#0e1017] border border-[#262b3b] px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">MAX MP</span>
                  <span className="text-sky-300 font-bold tabular-nums">{hud.totalStats.maxMp}</span>
                </div>
                <div className="bg-[#0e1017] border border-[#262b3b] px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">FAME</span>
                  <span className="text-amber-300 font-bold tabular-nums">{hud.fame}</span>
                </div>
                <div className="bg-[#0e1017] border border-[#262b3b] px-2 py-1 flex items-center justify-between">
                  <span className="text-slate-400">BEST</span>
                  <span className="text-amber-300 font-bold tabular-nums">{hud.bestFame}</span>
                </div>
              </div>
            </div>
          </div>
        ) : rightTab === 'character' ? (
          <>
            {/* XP, HP, MP Bars */}
            <div className="space-y-1.5">
              {/* XP */}
              <div className="relative h-4 bg-[#10121a] border border-[#2a2f3d] overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-150"
                  style={{ width: `${xpPct}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-mono font-semibold text-white tabular-nums drop-shadow">
                  <span>XP</span>
                  <span>{hud.level >= 20 ? 'MAX LV 20' : `${hud.xp} / ${hud.xpToNext}`}</span>
                </div>
              </div>

              {/* HP */}
              <div className="relative h-5 bg-[#10121a] border border-[#2a2f3d] overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-75"
                  style={{ width: `${hpPct}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-between px-2 text-[11px] font-mono font-bold text-white tabular-nums drop-shadow">
                  <span>HP</span>
                  <span>
                    {hud.hp} / {hud.totalStats.maxHp}
                  </span>
                </div>
              </div>

              {/* MP */}
              <div className="relative h-5 bg-[#10121a] border border-[#2a2f3d] overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-75"
                  style={{ width: `${mpPct}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-between px-2 text-[11px] font-mono font-bold text-white tabular-nums drop-shadow">
                  <span>MP</span>
                  <span>
                    {hud.mp} / {hud.totalStats.maxMp}
                  </span>
                </div>
              </div>
            </div>

            {/* 6 Core Combat Stats moved to the Stats tab so loot bags & chests stay visible without scrolling */}

            {/* 6 Equipment Slots (including permanent account PET slot) */}
            <div>
              <div className="text-[11px] font-medium text-slate-400 mb-1 flex items-center justify-between">
                <span>Equipment</span>
                <span className="font-mono text-[10px] text-slate-500">Click slot to swap</span>
              </div>
              <div className="grid grid-cols-6 gap-1 justify-items-center bg-[#12151e] border border-[#262b3b] p-1.5">
                {renderEquipSlot('weapon', 'WPN', hud.equipment.weapon)}
                {renderEquipSlot('ability', 'ABL', hud.equipment.ability)}
                {renderEquipSlot('armor', 'ARM', hud.equipment.armor)}
                {renderEquipSlot('neck', 'NCK', hud.equipment.neck)}
                {renderEquipSlot('ring', 'RNG', hud.equipment.ring)}
                {(() => {
                  const petDef: PetDefinition | null = getPetDef(hud.equippedPetId);
                  const glowClass = getRareGlowClass(petDef?.tier);
                  const petPseudoItem: ItemDefinition | null = petDef
                    ? {
                        id: `equipped_pet_${petDef.id}`,
                        name: petDef.name,
                        category: 'consumable',
                        tier: petDef.tier,
                        spriteId: petDef.spriteId,
                        description: `${petDef.description} Perks: ${petDef.perkLines.join(' · ')}. Permanent companion — never lost on death. Click slot to unequip.`,
                        isPetEgg: false,
                        petId: petDef.id,
                      }
                    : null;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (petDef) onUnequipPet?.();
                      }}
                      onMouseEnter={(e) => handleSlotEnter(petPseudoItem, e)}
                      onMouseMove={(e) => handleSlotMove(petPseudoItem, e)}
                      onMouseLeave={handleSlotLeave}
                      title={petDef ? undefined : 'Pet Slot (Equip in Homestead Pet Sanctuary)'}
                      className={`relative w-9 h-9 bg-[#11131b] border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 ${glowClass} ${
                        petDef
                          ? 'border-pink-500/60 hover:border-pink-300 hover:bg-[#181c28]'
                          : 'border-[#2e3447] hover:border-slate-500'
                      }`}
                    >
                      {petDef ? (
                        <>
                          <img
                            src={sprites.dataUrls[petDef.spriteId]}
                            alt={petDef.name}
                            className="relative z-10 w-6 h-6 pixelated pointer-events-none"
                          />
                          <span
                            className={`relative z-10 absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold ${tierTextColor(
                              petDef.tier
                            )}`}
                          >
                            {petDef.tier}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-600">PET</span>
                      )}
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* Potion Belt [1] & [2] */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onUseHpPot}
                className="flex items-center justify-between px-2 py-1.5 bg-[#12151e] border border-[#2d3346] hover:border-red-500/70 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <img src={sprites.dataUrls['item_hp_pot']} alt="HP" className="w-5 h-5 pixelated" />
                  <span className="text-xs font-mono text-slate-200">[1] HP</span>
                </div>
                <span className="text-xs font-mono font-bold text-red-400 tabular-nums">
                  {hud.hpPotions}/{hud.maxPotions}
                </span>
              </button>

              <button
                type="button"
                onClick={onUseMpPot}
                className="flex items-center justify-between px-2 py-1.5 bg-[#12151e] border border-[#2d3346] hover:border-blue-500/70 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <img src={sprites.dataUrls['item_mp_pot']} alt="MP" className="w-5 h-5 pixelated" />
                  <span className="text-xs font-mono text-slate-200">[2] MP</span>
                </div>
                <span className="text-xs font-mono font-bold text-blue-400 tabular-nums">
                  {hud.mpPotions}/{hud.maxPotions}
                </span>
              </button>
            </div>

            {/* 8-Slot Inventory Grid (Click or Drag!) */}
            <div>
              <div className="text-[10px] font-medium text-slate-400 mb-0.5 flex items-center justify-between">
                <span>Inventory</span>
                <span className={`font-mono text-[9px] ${chatOpen ? 'text-sky-300' : 'text-slate-500'}`}>
                  {chatOpen ? 'R-Click link · Shift drop' : 'Click/Drag · Shift drop'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-[#12151e] border border-[#262b3b] p-1.5">
                {hud.inventory.map((item, idx) => {
                  const unusable = item !== null && !isUsableByClass(item);
                  const glowClass = getRareGlowClass(item?.tier);
                  const over = dragOverKey === `inv_${idx}`;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-drop-target={`inv_${idx}`}
                      onPointerDown={(e) => beginPointerDrag({ kind: 'inv', idx }, item, e)}
                      onClick={(e) => {
                        if (suppressClickRef.current) return;
                        if (e.shiftKey) onDropInventory(idx);
                        else onClickInventory(idx);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (item && onLinkItemToChat?.(item)) {
                          e.stopPropagation();
                        }
                      }}
                      onMouseEnter={(e) => !dragPayload && handleSlotEnter(item, e)}
                      onMouseMove={(e) => !dragPayload && handleSlotMove(item, e)}
                      onMouseLeave={handleSlotLeave}
                      className={`relative w-full aspect-square border flex items-center justify-center transition-colors touch-none ${glowClass} ${
                        over
                          ? 'border-sky-400 bg-sky-950/40 ring-1 ring-sky-400'
                          : unusable
                          ? 'bg-red-950/65 border-red-700/80 hover:border-red-400 hover:bg-red-900/70'
                          : 'bg-[#0e1017] border-[#2c3244] hover:border-slate-400 hover:bg-[#161a26]'
                      }`}
                    >
                      {item ? (
                        <>
                          <img
                            src={sprites.dataUrls[item.spriteId]}
                            alt={item.name}
                            className={`relative z-10 w-6 h-6 pixelated pointer-events-none ${
                              unusable ? 'opacity-75' : ''
                            }`}
                          />
                          {unusable && (
                            <span className="absolute inset-0 bg-red-600/35 pointer-events-none" />
                          )}
                          <span
                            className={`z-10 absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold ${
                              unusable ? 'text-red-200' : tierTextColor(item.tier)
                            }`}
                          >
                            {item.tier}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] font-mono text-slate-700">{idx + 1}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {dragPayload && (
                <div
                  data-drop-target="drop_ground"
                  className={`mt-1 py-1.5 border border-dashed text-[10px] font-mono flex items-center justify-center gap-1.5 transition-colors ${
                    dragOverKey === 'drop_ground'
                      ? 'border-rose-400 bg-rose-950/60 text-rose-200'
                      : 'border-rose-700/60 bg-rose-950/25 text-rose-300/80'
                  }`}
                >
                  <Trash2 className="w-3 h-3 pointer-events-none" />
                  Release on Map or Here to Drop
                </div>
              )}
            </div>

            {/* Interactive Loot Bag Panel (shown when standing over a bag) */}
            {hud.nearbyBag && (
              <div
                className={`bg-[#11141d] border ${
                  BAG_LABELS[hud.nearbyBag.tier].border
                } p-1.5 space-y-1`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-[11px] font-semibold truncate ${BAG_LABELS[hud.nearbyBag.tier].text}`}>
                    {BAG_LABELS[hud.nearbyBag.tier].label}
                    {(hud.nearbyBag.nearbyBagCount ?? 1) > 1 && (
                      <span className="text-slate-300 font-mono text-[10px] ml-1">
                        ({hud.nearbyBag.nearbyBagCount} Bags)
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      {Math.ceil(hud.nearbyBag.ttl)}s
                    </span>
                    <button
                      type="button"
                      onClick={() => showBagNotice(onTakeAllBag())}
                      className="px-2 py-0.5 text-[10px] font-medium bg-slate-700 hover:bg-slate-600 text-white border border-slate-500"
                    >
                      Take All
                    </button>
                  </div>
                </div>
                {bagNotice && (
                  <div className="px-2 py-1 bg-amber-950/85 border border-amber-500/70 text-[10px] font-mono text-amber-200 leading-tight">
                    {bagNotice}
                  </div>
                )}
                <div className="grid grid-cols-4 gap-1 max-h-[172px] overflow-y-auto pr-0.5">
                  {hud.nearbyBag.items.map((item, idx) => {
                    const unusable = item !== null && !isUsableByClass(item);
                    const glowClass = getRareGlowClass(item?.tier);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onPointerDown={(e) => beginPointerDrag({ kind: 'bag', idx }, item, e)}
                        onClick={() => {
                          if (suppressClickRef.current) return;
                          showBagNotice(onPickupBagItem(idx));
                        }}
                        onMouseEnter={(e) => !dragPayload && handleSlotEnter(item, e)}
                        onMouseMove={(e) => !dragPayload && handleSlotMove(item, e)}
                        onMouseLeave={handleSlotLeave}
                        className={`relative w-full aspect-square border flex items-center justify-center transition-colors touch-none ${glowClass} ${
                          unusable
                            ? 'bg-red-950/65 border-red-700/80 hover:border-red-400 hover:bg-red-900/70'
                            : 'bg-[#0b0d14] border-[#2c3244] hover:border-amber-400 hover:bg-[#151824]'
                        }`}
                      >
                        {item && (
                          <>
                            <img
                              src={sprites.dataUrls[item.spriteId]}
                              alt={item.name}
                              className={`relative z-10 w-6 h-6 pixelated pointer-events-none ${
                                unusable ? 'opacity-75' : ''
                              }`}
                            />
                            {unusable && (
                              <span className="absolute inset-0 bg-red-600/35 pointer-events-none" />
                            )}
                            <span
                              className={`z-10 absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold ${
                                unusable ? 'text-red-200' : tierTextColor(item.tier)
                              }`}
                            >
                              {item.tier}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          /* PROFESSIONS TAB (Mining, Woodcutting, Enchanting, Satchel & Recipes) */
          <div className="space-y-2">
            {/* Skill Levels & XP Bars */}
            <div className="space-y-1">
              {(
                [
                  {
                    id: 'mining' as ProfessionId,
                    label: 'Mining',
                    color: 'bg-sky-600',
                    icon: <Pickaxe className="w-3 h-3 text-sky-300" />,
                  },
                  {
                    id: 'woodcutting' as ProfessionId,
                    label: 'Woodcutting',
                    color: 'bg-amber-600',
                    icon: <Trees className="w-3 h-3 text-amber-300" />,
                  },
                  {
                    id: 'enchanting' as ProfessionId,
                    label: 'Enchanting',
                    color: 'bg-purple-600',
                    icon: <Sparkles className="w-3 h-3 text-purple-300" />,
                  },
                  {
                    id: 'smithing' as ProfessionId,
                    label: 'Smithing',
                    color: 'bg-orange-600',
                    icon: <Hammer className="w-3 h-3 text-orange-300" />,
                  },
                  {
                    id: 'fishing' as ProfessionId,
                    label: 'Fishing',
                    color: 'bg-cyan-600',
                    icon: <Fish className="w-3 h-3 text-cyan-300" />,
                  },
                ] as const
              ).map((sk) => {
                const def = PROFESSION_DEFS[sk.id];
                const prog = activeProfs[sk.id];
                const needed = professionXpForLevel(prog.level);
                const pct = Math.min(100, (prog.xp / Math.max(1, needed)) * 100);

                if (def.vipLocked && !isVipUnlocked) {
                  return (
                    <div
                      key={sk.id}
                      className="bg-[#0d1018] border border-amber-800/40 px-2 py-1.5 flex items-center justify-between gap-2 opacity-80"
                    >
                      <span className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 font-semibold">
                        {sk.icon}
                        {sk.label}
                      </span>
                      <span className="flex items-center gap-1 text-[9px] font-mono text-amber-300 font-semibold">
                        <Lock className="w-2.5 h-2.5" />
                        VIP Unlock
                      </span>
                    </div>
                  );
                }

                if (!prog.unlocked) {
                  return (
                    <div
                      key={sk.id}
                      className="bg-[#0d1018] border border-[#252b3d] px-2 py-1.5 space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="flex items-center gap-1.5 text-slate-400 font-semibold">
                          {sk.icon}
                          {sk.label}
                        </span>
                        <span className="flex items-center gap-1 text-[9px] text-rose-300 font-semibold">
                          <Lock className="w-2.5 h-2.5" />
                          Locked
                        </span>
                      </div>
                      <div className="text-[9px] font-mono text-slate-500 leading-tight">
                        Learn from {def.trainerName} in the Profession Hall (SE Nexus).
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={sk.id}
                    className="bg-[#11141d] border border-[#252b3d] px-2 py-1.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
                        {sk.icon}
                        {sk.label}
                      </span>
                      <span className="text-amber-300 tabular-nums font-bold">
                        T{prog.tier} · Lv {prog.level}
                      </span>
                    </div>
                    <div className="relative h-2.5 bg-[#090b10] border border-[#1f2433] overflow-hidden">
                      <div className={`h-full ${sk.color}`} style={{ width: `${pct}%` }} />
                      <div className="absolute inset-0 flex items-center justify-end pr-1 text-[8px] font-mono text-white/90 tabular-nums">
                        {prog.xp}/{needed} XP
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Material Satchel */}
            <div className="bg-[#11141d] border border-[#252b3d] p-1.5 space-y-1">
              <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between px-0.5">
                <span>Material Satchel</span>
                <span>Hover for source</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {MATERIAL_IDS.map((matId) => {
                  const def = MATERIAL_DEFS[matId];
                  const qty = activeMats[matId] ?? 0;
                  return (
                    <div
                      key={matId}
                      title={`${def.name}: ${def.sourceHint}`}
                      className="flex flex-col items-center justify-center bg-[#090b10] border border-[#202638] py-1 px-0.5"
                    >
                      <img
                        src={sprites.dataUrls[def.spriteId]}
                        alt={def.name}
                        className="w-4 h-4 pixelated"
                      />
                      <span
                        className={`text-[10px] font-mono font-bold tabular-nums leading-tight mt-0.5 ${
                          qty > 0 ? 'text-slate-100' : 'text-slate-600'
                        }`}
                      >
                        {qty}
                      </span>
                      <span className="text-[8px] font-mono text-slate-400 truncate max-w-full leading-none">
                        {def.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Learned Craft Recipes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Learned Recipes
                </span>
                <div className="flex items-center gap-0.5">
                  {(['all', 'mining', 'woodcutting', 'enchanting'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setProfFilter(f)}
                      className={`px-1.5 py-0.5 text-[9px] font-mono border cursor-pointer ${
                        profFilter === f
                          ? 'bg-emerald-900/60 border-emerald-500 text-emerald-200'
                          : 'bg-[#10131c] border-[#252b3d] text-slate-400 hover:text-white'
                      }`}
                    >
                      {f === 'all' ? 'All' : f === 'woodcutting' ? 'Wood' : f === 'mining' ? 'Mine' : 'Ench'}
                    </button>
                  ))}
                </div>
              </div>

              {craftMsg && (
                <div
                  className={`px-2 py-1 text-[10px] font-mono border ${
                    craftMsg.kind === 'ok'
                      ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                      : 'bg-red-950/60 border-red-700/60 text-red-200'
                  }`}
                >
                  {craftMsg.text}
                </div>
              )}

              {(() => {
                const learnedRecipes = PROFESSION_RECIPES.filter((r) => {
                  if (profFilter !== 'all' && r.profession !== profFilter) return false;
                  const prog = activeProfs[r.profession];
                  return (
                    prog.unlocked &&
                    prog.tier >= r.minTier &&
                    prog.level >= r.minLevel &&
                    prog.unlockedRecipes.includes(r.id)
                  );
                });

                if (learnedRecipes.length === 0) {
                  const anyUnlocked = (['mining', 'woodcutting', 'enchanting'] as ProfessionId[]).some(
                    (id) => activeProfs[id].unlocked
                  );
                  return (
                    <div className="bg-[#11141d] border border-[#252b3d] p-2.5 text-[10px] font-mono text-slate-400 leading-relaxed">
                      {!anyUnlocked
                        ? 'No professions learned yet. Visit the Profession Hall (SE Nexus) to learn Mining, Woodcutting, or Enchanting.'
                        : 'No learned recipes match this filter yet. Visit your Profession Trainer in the Profession Hall to train higher tiers and study Recipe Tomes.'}
                    </div>
                  );
                }

                return (
                  <div className="space-y-1">
                    {learnedRecipes.map((recipe) => {
                      const inputs = Object.entries(recipe.inputs) as [MaterialId, number][];
                      const matsOk = inputs.every(([id, q]) => (activeMats[id] ?? 0) >= q);
                      const invFull = Boolean(recipe.outputItemId) && !hud.inventory.some((x) => x === null);
                      const canCraft = Boolean(onCraftProfessionRecipe) && matsOk && !invFull && !craftBusyId;
                      const outSprite = recipe.outputItemId
                        ? getItem(recipe.outputItemId)?.spriteId
                        : recipe.outputMaterial
                        ? MATERIAL_DEFS[recipe.outputMaterial.id].spriteId
                        : undefined;

                      return (
                        <div
                          key={recipe.id}
                          className="bg-[#11141d] border border-[#252b3d] p-1.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {outSprite && (
                                <img
                                  src={sprites.dataUrls[outSprite]}
                                  alt={recipe.name}
                                  className="w-5 h-5 pixelated bg-[#090b10] border border-[#23293c] p-0.5 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-[11px] font-semibold text-slate-100 truncate">
                                  {recipe.name}
                                </div>
                                <div className="text-[9px] font-mono text-slate-400">
                                  {PROFESSION_DEFS[recipe.profession].name} · +{recipe.xpReward} XP
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!canCraft}
                              onClick={() => void handleCraftRecipe(recipe)}
                              className="px-2 py-1 text-[10px] font-mono font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#1a1f2e] disabled:text-slate-500 text-white cursor-pointer disabled:cursor-not-allowed shrink-0"
                            >
                              {craftBusyId === recipe.id
                                ? '...'
                                : invFull
                                ? 'Inv Full'
                                : 'Craft'}
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {inputs.map(([matId, qty]) => {
                              const mDef = MATERIAL_DEFS[matId];
                              const owned = activeMats[matId] ?? 0;
                              return (
                                <span
                                  key={matId}
                                  className={`inline-flex items-center gap-0.5 px-1 py-0.5 text-[9px] font-mono border tabular-nums ${
                                    owned >= qty
                                      ? 'bg-[#090b10] border-emerald-700/40 text-emerald-300'
                                      : 'bg-[#090b10] border-red-700/40 text-red-300'
                                  }`}
                                >
                                  {mDef.shortLabel} {owned}/{qty}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

      </div>

      {/* Fixed Viewport-Clamped Item Tooltip Overlay (Zero Layout Shift) */}
      {hoveredItem && (
        <div
          ref={tooltipRef}
          style={{ left: `${tooltipCoords.left}px`, top: `${tooltipCoords.top}px` }}
          className="fixed z-50 pointer-events-none w-[256px] bg-[#0d1018]/98 border border-slate-500 shadow-2xl p-2.5 text-xs space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`font-semibold ${tierTextColor(hoveredItem.tier)}`}>
              {hoveredItem.name}
            </span>
            <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
              <span className="text-amber-300 tabular-nums">{getItemGoldValue(hoveredItem)}g</span>
              <span className="text-slate-400">{hoveredItem.tier}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">{hoveredItem.description}</p>
          {!isUsableByClass(hoveredItem) && (
            <div className="text-[11px] font-mono text-red-400 font-semibold">
              Cannot equip as {hud.className} · For: {getUsableClassesText(hoveredItem)}
            </div>
          )}
          {hoveredItem.minDmg !== undefined && (
            <div className="text-[11px] font-mono text-amber-300 tabular-nums">
              Damage: {hoveredItem.minDmg}–{hoveredItem.maxDmg} · Range {hoveredItem.range}
            </div>
          )}
          {hoveredItem.category === 'ability' && (
            <div className="text-[11px] font-mono text-purple-300 tabular-nums">
              {hoveredItem.abilityKind === 'cloak' && hoveredItem.cloakDuration
                ? `Cloak ${hoveredItem.cloakDuration.toFixed(1)}s · MP ${hoveredItem.mpCost ?? 0}`
                : hoveredItem.abilityKind === 'tome' && hoveredItem.healAmount
                ? `Heal +${hoveredItem.healAmount} · Burst ${hoveredItem.spellMinDmg}–${hoveredItem.spellMaxDmg} · MP ${hoveredItem.mpCost ?? 0}`
                : `Ability: ${hoveredItem.spellProjectiles ?? 1}x ${hoveredItem.spellMinDmg ?? 0}–${hoveredItem.spellMaxDmg ?? 0} · MP ${hoveredItem.mpCost ?? 0}`}
            </div>
          )}
          {hoveredItem.goldMin !== undefined && hoveredItem.goldMax !== undefined && (
            <div className="text-[11px] font-mono text-amber-300 tabular-nums">
              Contains {hoveredItem.goldMin.toLocaleString()}–{hoveredItem.goldMax.toLocaleString()} Mystery Gold (Click to open)
            </div>
          )}
          {hoveredItem.bonuses && (
            <div className="text-[11px] font-mono text-emerald-400 tabular-nums">
              {Object.entries(hoveredItem.bonuses)
                .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
                .join(' · ')}
            </div>
          )}
        </div>
      )}

      {/* Bottom Utility Controls */}
      <div className="p-2.5 border-t border-[#262b3b] bg-[#13161f] space-y-2">
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={onToggleMute}
            title={hud.muted ? 'Unmute Sound' : 'Mute Sound'}
            className={`px-1.5 py-1.5 text-[11px] border flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              hud.muted
                ? 'bg-[#1a1d28] border-[#2e3447] text-slate-400'
                : 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
            }`}
          >
            {hud.muted ? <VolumeX className="w-3.5 h-3.5 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
            SFX
          </button>
          <button
            type="button"
            onClick={onOpenFriends}
            title="Friends, Party & Raid Invites"
            className={`relative px-1.5 py-1.5 text-[11px] border flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              pendingInviteCount > 0
                ? 'bg-amber-950/50 border-amber-500/80 text-amber-200 hover:bg-amber-900/60'
                : 'bg-[#1a1d28] border-[#2e3447] text-slate-200 hover:border-sky-400 hover:text-sky-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Friends</span>
            {pendingInviteCount > 0 && (
              <span className="ml-0.5 text-[10px] font-mono font-bold text-amber-300 tabular-nums">
                ({pendingInviteCount})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenWorld}
            title="World Online Players"
            className="px-1.5 py-1.5 text-[11px] bg-[#1a1d28] border border-[#2e3447] text-slate-200 hover:border-emerald-400 hover:text-emerald-200 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>World</span>
            {onlinePlayerCount > 0 && (
              <span className="text-[10px] font-mono text-emerald-300 tabular-nums">
                {onlinePlayerCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Game Settings & Optimisations"
            className="px-1.5 py-1.5 text-[11px] bg-[#1a1d28] border border-[#2e3447] text-slate-300 hover:border-amber-400 hover:text-amber-300 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Opt
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="text-[10px] font-mono text-slate-400 leading-relaxed flex flex-wrap items-center gap-x-1.5">
            <span>WASD Move</span>
            <span>·</span>
            <span>Click Shoot</span>
            <span>·</span>
            <span>[{abilityKey}] {CLASSES[hud.classId].abilityName.split(' ')[0]}</span>
            <span>·</span>
            <span className={hud.autoFire ? 'text-amber-400 font-bold' : ''}>[{autoFireKey}] Auto</span>
          </div>
          <button
            type="button"
            onClick={onReturnToCharacters}
            title="Save & Return to Character Roster"
            className="px-2 py-1 text-[10px] font-mono bg-[#1a1d28] border border-[#2e3447] text-slate-300 hover:border-amber-400/70 hover:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-3 h-3" />
            Chars
          </button>
        </div>
      </div>
      {dragPayload && dragSpriteUrl && (
        <div
          ref={ghostRef}
          className="fixed left-0 top-0 z-[9999] pointer-events-none w-9 h-9 bg-[#0e1017]/90 border border-amber-400 shadow-2xl flex items-center justify-center"
          style={{
            transform: `translate3d(${(activeDragRef.current?.startX ?? -100) - 18}px, ${
              (activeDragRef.current?.startY ?? -100) - 18
            }px, 0)`,
            willChange: 'transform',
          }}
        >
          <img src={dragSpriteUrl} alt="" className="w-7 h-7 pixelated" />
        </div>
      )}
    </aside>
  );
};
