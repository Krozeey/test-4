import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Coins,
  FlaskConical,
  Hammer,
  Heart,
  Home,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALCHEMY_RECIPES,
  AlchemyRecipe,
  getItem,
  getItemGoldValue,
  getRareGlowClass,
  HOUSING_TIERS,
  MATERIAL_DEFS,
} from '../game/items';
import { getSpriteBank } from '../game/sprites';
import {
  formatDurationMs,
  getPetDef,
  getPetDefByEggItemId,
  isPetEggItem,
  OwnedPetEntry,
  PetIncubatorSlot,
} from '../game/pets';
import { ItemDefinition, MaterialId, MaterialsSatchel } from '../game/types';

export type HousingStationTab =
  | 'housing_chest'
  | 'pet_home'
  | 'potion_station'
  | 'housing_upgrade';

interface HousingModalProps {
  isOpen: boolean;
  initialTab: HousingStationTab;
  onClose: () => void;
  gold: number;
  housingTier: number;
  housingChest: (string | null)[];
  materials: MaterialsSatchel;
  housingUpgradeTargetTier: number;
  housingUpgradeCompletesAtMs: number;
  inventory: (ItemDefinition | null)[];
  onDepositChest: (invIdx: number, chestIdx: number) => Promise<void>;
  onWithdrawChest: (chestIdx: number, invIdx: number) => Promise<void>;
  onBrewAlchemy: (recipe: AlchemyRecipe) => Promise<void>;
  onStartHousingUpgrade: (targetTier: number) => Promise<void>;
  onCompleteHousingUpgrade: () => Promise<void>;
  ownedPets?: OwnedPetEntry[];
  petIncubators?: (PetIncubatorSlot | null)[];
  equippedPetId?: string | null;
  onStartIncubateEgg?: (invIdx: number, slotIndex: number) => Promise<void>;
  onHatchEgg?: (slotIndex: number, target: 'equip' | 'storage') => Promise<void>;
  onEquipPet?: (petId: string | null) => Promise<void>;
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

function formatRemainingTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function slotUnlockTierLabel(idx: number): string {
  if (idx < 8) return 'Tier 2';
  if (idx < 10) return 'Tier 3';
  if (idx < 12) return 'Tier 4';
  return 'Tier 5';
}

const ALCHEMY_DISPLAY_MATS: MaterialId[] = [
  'wild_berry',
  'sun_berry',
  'moon_berry',
  'arcane_dust',
  'iron_ingot',
  'boss_core',
];

export const HousingModal: React.FC<HousingModalProps> = ({
  isOpen,
  initialTab,
  onClose,
  gold,
  housingTier,
  housingChest,
  materials,
  housingUpgradeTargetTier,
  housingUpgradeCompletesAtMs,
  inventory,
  onDepositChest,
  onWithdrawChest,
  onBrewAlchemy,
  onStartHousingUpgrade,
  onCompleteHousingUpgrade,
  ownedPets = [],
  petIncubators = [null, null, null, null],
  equippedPetId = null,
  onStartIncubateEgg,
  onHatchEgg,
  onEquipPet,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [hoveredItem, setHoveredItem] = useState<ItemDefinition | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [petTab, setPetTab] = useState<'incubators' | 'collection'>('incubators');
  const [petDrag, setPetDrag] = useState<{
    kind: 'egg' | 'pet' | 'active';
    slotIndex?: number;
    petId: string;
    spriteUrl: string;
  } | null>(null);
  const [petDropOver, setPetDropOver] = useState<'pet_slot' | 'pet_storage' | null>(null);
  const petGhostRef = React.useRef<HTMLDivElement | null>(null);
  const petDragStartRef = React.useRef<{ x: number; y: number } | null>(null);

  const startPetPointerDrag = (
    payload: { kind: 'egg' | 'pet' | 'active'; slotIndex?: number; petId: string; spriteUrl: string },
    e: React.PointerEvent
  ) => {
    if (e.button !== 0 || busy) return;
    e.preventDefault();
    petDragStartRef.current = { x: e.clientX, y: e.clientY };
    let started = false;
    let overKey: 'pet_slot' | 'pet_storage' | null = null;

    const findPetTarget = (x: number, y: number): 'pet_slot' | 'pet_storage' | null => {
      const el = document.elementFromPoint(x, y)?.closest?.('[data-pet-drop]') as HTMLElement | null;
      const val = el?.getAttribute('data-pet-drop');
      return val === 'pet_slot' || val === 'pet_storage' ? val : null;
    };

    const onMove = (ev: PointerEvent) => {
      if (!started) {
        const s = petDragStartRef.current;
        if (!s || Math.hypot(ev.clientX - s.x, ev.clientY - s.y) < 4) return;
        started = true;
        setPetDrag(payload);
      }
      if (petGhostRef.current) {
        petGhostRef.current.style.transform = `translate3d(${ev.clientX - 20}px, ${ev.clientY - 20}px, 0)`;
      }
      const key = findPetTarget(ev.clientX, ev.clientY);
      if (key !== overKey) {
        overKey = key;
        setPetDropOver(key);
      }
    };

    const onUp = async (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const target = findPetTarget(ev.clientX, ev.clientY);
      setPetDrag(null);
      setPetDropOver(null);
      if (!started || !target) return;

      const petDef = getPetDef(payload.petId);
      setBusy(true);
      setNotice(null);
      try {
        if (payload.kind === 'egg' && payload.slotIndex !== undefined && onHatchEgg) {
          if (target === 'pet_slot') {
            await onHatchEgg(payload.slotIndex, 'equip');
            setNotice({
              kind: 'ok',
              text: `${petDef?.name ?? 'Pet'} hatched & equipped! It is now following you.`,
            });
          } else {
            await onHatchEgg(payload.slotIndex, 'storage');
            setNotice({
              kind: 'ok',
              text: `${petDef?.name ?? 'Pet'} hatched & moved into Sanctuary Storage!`,
            });
          }
        } else if (payload.kind === 'pet' && target === 'pet_slot' && onEquipPet) {
          await onEquipPet(payload.petId);
          setNotice({
            kind: 'ok',
            text: `${petDef?.name ?? 'Pet'} is now following you!`,
          });
        } else if (payload.kind === 'active' && target === 'pet_storage' && onEquipPet) {
          await onEquipPet(null);
          setNotice({
            kind: 'ok',
            text: `${petDef?.name ?? 'Pet'} stored safely in Sanctuary Storage.`,
          });
        }
      } catch (err) {
        setNotice({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Pet action failed.',
        });
      } finally {
        setBusy(false);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  useEffect(() => {
    if (isOpen) {
      setNotice(null);
      setHoveredItem(null);
      setNowMs(Date.now());
    }
  }, [isOpen, initialTab]);

  const hasActiveIncubator = petIncubators.some((s) => Boolean(s));
  useEffect(() => {
    if (!isOpen || (housingUpgradeTargetTier < 2 && !hasActiveIncubator)) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen, housingUpgradeTargetTier, hasActiveIncubator]);

  if (!isOpen) return null;

  const station = initialTab;
  const clampedTier = Math.max(1, Math.min(5, housingTier));
  const currentTierDef = HOUSING_TIERS[clampedTier - 1] ?? HOUSING_TIERS[0];
  const unlockedChestSlots = currentTierDef.chestSlots;
  const upgradeInProgress = housingUpgradeTargetTier >= 2;
  const remainingUpgradeMs = Math.max(0, housingUpgradeCompletesAtMs - nowMs);
  const upgradeReady = upgradeInProgress && remainingUpgradeMs <= 0;

  const stationMeta: Record<
    HousingStationTab,
    { title: string; subtitle: string; icon: React.ReactNode; borderAccent: string }
  > = {
    housing_chest: {
      title: `Homestead Storage Chest · Tier ${clampedTier} ${currentTierDef.name}`,
      subtitle: `${unlockedChestSlots} / 16 storage slots unlocked · Items persist safely across characters`,
      icon: <Archive className="w-5 h-5 text-amber-400" />,
      borderAccent: 'border-amber-500/40',
    },
    potion_station: {
      title: `Alchemy Bench · Tier ${clampedTier} ${currentTierDef.name}`,
      subtitle: 'Brew healing & stat potions from foraged Realm berries and arcane reagents',
      icon: <FlaskConical className="w-5 h-5 text-emerald-400" />,
      borderAccent: 'border-emerald-500/40',
    },
    pet_home: {
      title: `Pet Sanctuary · Tier ${clampedTier} ${currentTierDef.name}`,
      subtitle: currentTierDef.rareEggHatchery
        ? `${currentTierDef.incubatorSlots} Incubators · Rare Egg Hatchery UNLOCKED`
        : `${currentTierDef.incubatorSlots} Incubator${currentTierDef.incubatorSlots > 1 ? 's' : ''} · Rare Egg Hatchery unlocks at Tier 3`,
      icon: <Heart className="w-5 h-5 text-pink-400" />,
      borderAccent: 'border-pink-500/40',
    },
    housing_upgrade: {
      title: `Architect Bram · Homestead Upgrades (Tier ${clampedTier}/5)`,
      subtitle: 'Expand storage capacity, unlock Rare Egg Hatchery, and advance alchemy tiers',
      icon: <Home className="w-5 h-5 text-emerald-400" />,
      borderAccent: 'border-emerald-500/40',
    },
  };

  const activeMeta = stationMeta[station];

  const handleDepositChest = async (invIdx: number) => {
    if (busy || !inventory[invIdx]) return;
    if (isPetEggItem(inventory[invIdx])) {
      setNotice({
        kind: 'err',
        text: 'Pet Eggs can only be stored in your Pet Sanctuary!',
      });
      return;
    }
    let openIdx = -1;
    for (let i = 0; i < unlockedChestSlots; i++) {
      if (!housingChest[i]) {
        openIdx = i;
        break;
      }
    }
    if (openIdx === -1) {
      setNotice({
        kind: 'err',
        text: `All ${unlockedChestSlots} unlocked chest slots are full! Upgrade your Homestead for more slots.`,
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await onDepositChest(invIdx, openIdx);
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to store item.' });
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawChest = async (chestIdx: number) => {
    if (busy || chestIdx >= unlockedChestSlots || !housingChest[chestIdx]) return;
    const openInv = inventory.findIndex((x) => x === null);
    if (openInv === -1) {
      setNotice({ kind: 'err', text: 'Your character inventory is full!' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await onWithdrawChest(chestIdx, openInv);
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to withdraw item.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBrewRecipe = async (recipe: AlchemyRecipe) => {
    if (busy) return;
    if (clampedTier < recipe.minHousingTier) {
      setNotice({
        kind: 'err',
        text: `Requires Homestead Tier ${recipe.minHousingTier} (${HOUSING_TIERS[recipe.minHousingTier - 1]?.name ?? ''}).`,
      });
      return;
    }
    if (!inventory.some((x) => x === null)) {
      setNotice({ kind: 'err', text: 'Free 1 inventory slot to hold the brewed potion.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await onBrewAlchemy(recipe);
      setNotice({ kind: 'ok', text: `Brewed ${recipe.name}! Placed in your inventory.` });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Alchemy failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleStartUpgrade = async (targetTier: number) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await onStartHousingUpgrade(targetTier);
      const spec = HOUSING_TIERS.find((t) => t.tier === targetTier);
      setNotice({
        kind: 'ok',
        text: `Construction started for Tier ${targetTier} · ${spec?.name ?? 'Upgrade'}! (${spec?.durationLabel ?? ''})`,
      });
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not start upgrade.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteUpgrade = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await onCompleteHousingUpgrade();
      setNotice({
        kind: 'ok',
        text: `Homestead upgraded! New chest slots and station tiers are now active.`,
      });
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not complete upgrade yet.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-3xl max-h-[90vh] bg-[#141722] border border-[#363d54] shadow-2xl flex flex-col overflow-hidden">
        {/* Header (Isolated to active station) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0e1018] border-b border-[#262c3f] shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 bg-[#171b29] border ${activeMeta.borderAccent} flex items-center justify-center`}
            >
              {activeMeta.icon}
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">{activeMeta.title}</h2>
              <p className="text-[11px] font-mono text-slate-400">{activeMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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

        {notice && (
          <div
            className={`mx-5 mt-3 px-3 py-1.5 text-xs font-mono border shrink-0 ${
              notice.kind === 'ok'
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                : 'bg-red-950/60 border-red-700/60 text-red-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="p-5 overflow-y-auto flex-1">
          {/* HOMESTEAD STORAGE CHEST (4 -> 8 -> 10 -> 12 -> 16 SLOTS) */}
          {station === 'housing_chest' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Homestead Chest ({unlockedChestSlots}/16 Slots)
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Click to withdraw
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {Array.from({ length: 16 }, (_, idx) => {
                      const unlocked = idx < unlockedChestSlots;
                      if (!unlocked) {
                        return (
                          <div
                            key={`chest_locked_${idx}`}
                            title={`Unlocks at Homestead ${slotUnlockTierLabel(idx)}`}
                            className="aspect-square bg-[#080a0f] border border-[#1f2434] flex flex-col items-center justify-center opacity-60"
                          >
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            <span className="text-[8px] font-mono text-slate-500 mt-0.5">
                              {slotUnlockTierLabel(idx)}
                            </span>
                          </div>
                        );
                      }
                      const itemId = housingChest[idx];
                      const item = itemId ? getItem(itemId) ?? null : null;
                      const glowClass = getRareGlowClass(item?.tier);
                      return (
                        <button
                          key={`chest_${idx}`}
                          type="button"
                          disabled={!item || busy}
                          onClick={() => void handleWithdrawChest(idx)}
                          onMouseEnter={() => setHoveredItem(item)}
                          onMouseLeave={() => setHoveredItem(null)}
                          className={`relative aspect-square border flex items-center justify-center ${
                            item
                              ? `bg-[#121622] border-amber-500/60 hover:border-sky-400 cursor-pointer ${glowClass}`
                              : 'bg-[#090b10] border-[#262d40] cursor-default'
                          }`}
                        >
                          {item ? (
                            <>
                              <img
                                src={sprites.dataUrls[item.spriteId]}
                                alt={item.name}
                                className="relative z-10 w-7 h-7 pixelated"
                              />
                              <span
                                className={`relative z-10 absolute bottom-0.5 right-1 text-[8px] font-mono font-bold ${tierColor(
                                  item.tier
                                )}`}
                              >
                                {item.tier}
                              </span>
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-slate-700">{idx + 1}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Character Inventory
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Click to store
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {inventory.map((item, idx) => {
                      const glowClass = getRareGlowClass(item?.tier);
                      return (
                        <button
                          key={`hc_inv_${idx}`}
                          type="button"
                          disabled={!item || busy}
                          onClick={() => void handleDepositChest(idx)}
                          onMouseEnter={() => setHoveredItem(item)}
                          onMouseLeave={() => setHoveredItem(null)}
                          className={`relative aspect-square border flex items-center justify-center ${
                            item
                              ? `bg-[#121622] border-[#2e354a] hover:border-amber-400 cursor-pointer ${glowClass}`
                              : 'bg-[#090b10] border-[#1f2434] cursor-default'
                          }`}
                        >
                          {item ? (
                            <>
                              <img
                                src={sprites.dataUrls[item.spriteId]}
                                alt={item.name}
                                className="relative z-10 w-7 h-7 pixelated"
                              />
                              <span
                                className={`relative z-10 absolute bottom-0.5 right-1 text-[8px] font-mono font-bold ${tierColor(
                                  item.tier
                                )}`}
                              >
                                {item.tier}
                              </span>
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-slate-700">{idx + 1}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="h-[52px] overflow-hidden bg-[#0b0d14] border border-[#23293c] px-3 py-2 flex items-center justify-between text-xs">
                {hoveredItem ? (
                  <>
                    <span className={`font-semibold truncate ${tierColor(hoveredItem.tier)}`}>
                      {hoveredItem.name} ({hoveredItem.tier}) —{' '}
                      <span className="font-normal text-slate-300">{hoveredItem.description}</span>
                    </span>
                    <span className="font-mono text-amber-300 font-bold shrink-0 ml-2">
                      {getItemGoldValue(hoveredItem)}g
                    </span>
                  </>
                ) : (
                  <span className="font-mono text-slate-500">
                    Your {unlockedChestSlots} chest slots persist across runs. Speak with Architect Bram near the entrance to expand up to 16 slots.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* PET SANCTUARY & RARE EGG HATCHERY */}
          {station === 'pet_home' && (
            <div className="space-y-4">
              {/* Sub-tabs: Egg Incubators | My Pets */}
              <div className="flex items-center justify-between gap-2 border-b border-[#252b3d] pb-2">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPetTab('incubators')}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      petTab === 'incubators'
                        ? 'bg-pink-950/60 border-pink-400 text-pink-200'
                        : 'bg-[#0d1018] border-[#262c3f] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Egg Incubators
                  </button>
                  <button
                    type="button"
                    onClick={() => setPetTab('collection')}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      petTab === 'collection'
                        ? 'bg-pink-950/60 border-pink-400 text-pink-200'
                        : 'bg-[#0d1018] border-[#262c3f] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    My Pets ({ownedPets.length})
                  </button>
                </div>
                <span className="text-[11px] font-mono text-emerald-300">
                  Permanent · Never Lost on Death
                </span>
              </div>

              {/* Always-visible Active Pet Slot & Sanctuary Storage drop targets */}
              {(() => {
                const activePetDef = getPetDef(equippedPetId);
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div
                      data-pet-drop="pet_slot"
                      onPointerDown={(e) => {
                        if (!activePetDef) return;
                        startPetPointerDrag(
                          {
                            kind: 'active',
                            petId: activePetDef.id,
                            spriteUrl: sprites.dataUrls[activePetDef.spriteId] ?? '',
                          },
                          e
                        );
                      }}
                      className={`p-3 border flex items-center gap-3 transition-colors select-none ${
                        petDropOver === 'pet_slot'
                          ? 'bg-emerald-950/60 border-emerald-300 ring-2 ring-emerald-300'
                          : activePetDef
                          ? 'bg-pink-950/35 border-pink-400/80 cursor-grab'
                          : 'bg-[#090b10] border-dashed border-pink-500/45'
                      }`}
                    >
                      <div className="w-11 h-11 bg-[#121622] border border-pink-500/50 flex items-center justify-center shrink-0">
                        {activePetDef ? (
                          <img
                            src={sprites.dataUrls[activePetDef.spriteId]}
                            alt={activePetDef.name}
                            draggable={false}
                            className="w-8 h-8 pixelated pointer-events-none"
                          />
                        ) : (
                          <span className="text-[10px] font-mono text-pink-300/70">PET</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-pink-200 truncate">
                          {activePetDef ? `Active: ${activePetDef.name} (${activePetDef.tier})` : 'Active Pet Slot'}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {activePetDef
                            ? 'Drag to Storage to unequip · Drop ready egg here to swap'
                            : 'Pull a hatched egg or pet here to spawn it on you'}
                        </div>
                      </div>
                    </div>

                    <div
                      data-pet-drop="pet_storage"
                      onClick={() => setPetTab('collection')}
                      className={`p-3 border flex items-center gap-3 transition-colors cursor-pointer select-none ${
                        petDropOver === 'pet_storage'
                          ? 'bg-sky-950/60 border-sky-300 ring-2 ring-sky-300'
                          : 'bg-[#090b10] border-dashed border-sky-500/45 hover:border-sky-300'
                      }`}
                    >
                      <div className="w-11 h-11 bg-[#121622] border border-sky-500/50 flex items-center justify-center shrink-0">
                        <Archive className="w-5 h-5 text-sky-300 pointer-events-none" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-sky-200">
                          Pet Storage ({ownedPets.length} / 64)
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          Drop hatched eggs or your active pet here to store safely
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {petTab === 'incubators' && (
                <div className="space-y-3">
                  <div className="bg-[#0d1018] border border-[#252b3d] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-pink-300">
                          Egg Incubators
                        </h3>
                        <p className="text-xs text-slate-400">
                          When ready, pull the hatched egg up to your Active Pet Slot or Pet Storage.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 text-[11px] font-mono bg-[#181c2a] border border-pink-500/30 text-pink-200">
                        {currentTierDef.incubatorSlots} / 4 Unlocked
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {Array.from({ length: 4 }, (_, idx) => {
                        const slotNum = idx + 1;
                        const unlocked = slotNum <= currentTierDef.incubatorSlots;
                        const unlockTier = slotNum === 2 ? 2 : slotNum === 3 ? 4 : slotNum === 4 ? 5 : 1;
                        const inc = petIncubators[idx] ?? null;
                        const incPet = inc ? getPetDef(inc.petId) : null;
                        const msLeft = inc ? Math.max(0, inc.completesAtMs - nowMs) : 0;
                        const ready = Boolean(inc && msLeft <= 0);
                        const progressPct =
                          inc && incPet
                            ? Math.min(
                                100,
                                Math.max(
                                  0,
                                  ((nowMs - inc.startedAtMs) / Math.max(1, inc.completesAtMs - inc.startedAtMs)) *
                                    100
                                )
                              )
                            : 0;

                        return (
                          <div
                            key={slotNum}
                            onPointerDown={(e) => {
                              if (!ready || !inc || !incPet) return;
                              if ((e.target as HTMLElement).closest('button')) return;
                              startPetPointerDrag(
                                {
                                  kind: 'egg',
                                  slotIndex: idx,
                                  petId: incPet.id,
                                  spriteUrl: sprites.dataUrls[incPet.eggSpriteId] ?? '',
                                },
                                e
                              );
                            }}
                            className={`p-3.5 border space-y-2 select-none ${
                              !unlocked
                                ? 'bg-[#080a0f] border-[#1f2434] opacity-55'
                                : ready
                                ? 'bg-emerald-950/35 border-emerald-400 cursor-grab hover:border-yellow-300'
                                : inc
                                ? 'bg-[#090b10] border-pink-500/50'
                                : 'bg-[#090b10] border-dashed border-pink-500/35'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 bg-[#121622] border border-[#2a3147] flex items-center justify-center shrink-0">
                                {!unlocked ? (
                                  <Lock className="w-4 h-4 text-slate-500" />
                                ) : inc && incPet ? (
                                  <img
                                    src={sprites.dataUrls[incPet.eggSpriteId]}
                                    alt={incPet.eggName}
                                    draggable={false}
                                    className={`w-8 h-8 pixelated pointer-events-none ${ready ? 'animate-bounce' : ''}`}
                                  />
                                ) : (
                                  <Sparkles className="w-5 h-5 text-pink-400/75" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-200 truncate">
                                  {inc && incPet ? incPet.eggName : `Incubator #${slotNum}`}
                                </div>
                                <div className="text-[11px] font-mono text-slate-400">
                                  {!unlocked
                                    ? `Unlocks at Homestead Tier ${unlockTier}`
                                    : inc && incPet
                                    ? ready
                                      ? `READY! Drag ${incPet.eggName} to Pet Slot or Storage`
                                      : `${formatDurationMs(msLeft)} remaining`
                                    : 'Empty — click an egg below to incubate'}
                                </div>
                              </div>
                            </div>

                            {inc && incPet && (
                              <div className="space-y-1.5">
                                <div className="w-full h-1.5 bg-[#121622] overflow-hidden border border-[#262c3f]">
                                  <div
                                    className={`h-full transition-all ${
                                      ready ? 'bg-emerald-400' : 'bg-pink-400'
                                    }`}
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                                {ready && (
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={async () => {
                                        if (!onHatchEgg || busy) return;
                                        setBusy(true);
                                        setNotice(null);
                                        try {
                                          await onHatchEgg(idx, 'equip');
                                          setNotice({
                                            kind: 'ok',
                                            text: `Hatched & equipped ${incPet.name}!`,
                                          });
                                        } catch (err) {
                                          setNotice({
                                            kind: 'err',
                                            text: err instanceof Error ? err.message : 'Failed to hatch egg.',
                                          });
                                        } finally {
                                          setBusy(false);
                                        }
                                      }}
                                      className="py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 text-white cursor-pointer disabled:opacity-50"
                                    >
                                      → Pet Slot
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={async () => {
                                        if (!onHatchEgg || busy) return;
                                        setBusy(true);
                                        setNotice(null);
                                        try {
                                          await onHatchEgg(idx, 'storage');
                                          setNotice({
                                            kind: 'ok',
                                            text: `Hatched & stored ${incPet.name} in Pet Storage!`,
                                          });
                                        } catch (err) {
                                          setNotice({
                                            kind: 'err',
                                            text: err instanceof Error ? err.message : 'Failed to store pet.',
                                          });
                                        } finally {
                                          setBusy(false);
                                        }
                                      }}
                                      className="py-1 text-[11px] font-bold bg-sky-700 hover:bg-sky-600 border border-sky-300 text-white cursor-pointer disabled:opacity-50"
                                    >
                                      → Storage
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Inventory Pet Eggs Picker */}
                  <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-amber-300">
                      Pet Eggs in Your Inventory
                    </div>
                    {(() => {
                      const eggEntries = inventory
                        .map((item, idx) => ({ item, idx }))
                        .filter(({ item }) => isPetEggItem(item));
                      if (eggEntries.length === 0) {
                        return (
                          <div className="text-xs font-mono text-slate-400 py-2">
                            No Pet Eggs in inventory. Hunt Realm mobs, Dungeons, Raids, and the Kraken World Boss for rare egg drops!
                          </div>
                        );
                      }
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {eggEntries.map(({ item, idx }) => {
                            if (!item) return null;
                            const petDef = getPetDefByEggItemId(item.id);
                            const openSlot = Array.from(
                              { length: currentTierDef.incubatorSlots },
                              (_, i) => i
                            ).find((i) => !petIncubators[i]);
                            return (
                              <button
                                key={`${item.id}_${idx}`}
                                type="button"
                                disabled={busy || openSlot === undefined}
                                onClick={async () => {
                                  if (!onStartIncubateEgg || openSlot === undefined || busy) return;
                                  setBusy(true);
                                  setNotice(null);
                                  try {
                                    await onStartIncubateEgg(idx, openSlot);
                                    setNotice({
                                      kind: 'ok',
                                      text: `Started incubating ${item.name} in Incubator #${openSlot + 1}!`,
                                    });
                                  } catch (err) {
                                    setNotice({
                                      kind: 'err',
                                      text: err instanceof Error ? err.message : 'Could not incubate egg.',
                                    });
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className={`flex items-center gap-2.5 p-2 text-left bg-[#090b10] border border-[#2e354a] hover:border-pink-400 cursor-pointer disabled:opacity-50 ${getRareGlowClass(
                                  item.tier
                                )}`}
                              >
                                <img
                                  src={sprites.dataUrls[item.spriteId]}
                                  alt={item.name}
                                  className="w-8 h-8 pixelated shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold text-slate-100 truncate">
                                    {item.name}
                                  </div>
                                  <div className="text-[10px] font-mono text-pink-300">
                                    {openSlot !== undefined
                                      ? `Click to incubate (${petDef?.incubateLabel ?? '?'}) → Slot #${openSlot + 1}`
                                      : 'All unlocked incubators are busy'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {petTab === 'collection' && (
                <div className="space-y-3">
                  <div className="bg-[#0d1018] border border-[#252b3d] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-pink-300">
                          Stored Sanctuary Pets ({ownedPets.length} / 64)
                        </h3>
                        <p className="text-xs text-slate-400">
                          Account-wide permanent companions. Equip any pet to follow you and activate its perks.
                        </p>
                      </div>
                      {equippedPetId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            if (!onEquipPet || busy) return;
                            setBusy(true);
                            setNotice(null);
                            try {
                              await onEquipPet(null);
                              setNotice({ kind: 'ok', text: 'Pet stored safely in your Sanctuary.' });
                            } catch (err) {
                              setNotice({
                                kind: 'err',
                                text: err instanceof Error ? err.message : 'Could not unequip pet.',
                              });
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#181c2a] hover:bg-[#23293d] border border-slate-500 text-slate-200 cursor-pointer disabled:opacity-50"
                        >
                          Unequip Active
                        </button>
                      )}
                    </div>

                    {ownedPets.length === 0 ? (
                      <div className="py-6 text-center text-xs font-mono text-slate-400 bg-[#090b10] border border-dashed border-[#2b3248]">
                        You haven&apos;t hatched any pets yet. Find Pet Eggs from mobs, Dungeons, Raids, or the Kraken and hatch them in the Egg Incubators tab!
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                        {ownedPets.map((entry) => {
                          const def = getPetDef(entry.petId);
                          if (!def) return null;
                          const isEquipped = equippedPetId === entry.petId;
                          return (
                            <div
                              key={entry.instanceId}
                              onPointerDown={(e) => {
                                if ((e.target as HTMLElement).closest('button')) return;
                                startPetPointerDrag(
                                  {
                                    kind: isEquipped ? 'active' : 'pet',
                                    petId: entry.petId,
                                    spriteUrl: sprites.dataUrls[def.spriteId] ?? '',
                                  },
                                  e
                                );
                              }}
                              className={`p-3 border space-y-2 select-none cursor-grab ${getRareGlowClass(def.tier)} ${
                                isEquipped
                                  ? 'bg-pink-950/35 border-pink-400'
                                  : 'bg-[#090b10] border-[#293044]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <div className="w-11 h-11 bg-[#121622] border border-[#2a3147] flex items-center justify-center shrink-0">
                                  <img
                                    src={sprites.dataUrls[def.spriteId]}
                                    alt={def.name}
                                    className="w-8 h-8 pixelated"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-slate-100 truncate">
                                      {def.name}
                                    </span>
                                    <span className={`text-[10px] font-mono font-bold ${tierColor(def.tier)}`}>
                                      {def.tier}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 line-clamp-2">
                                    {def.description}
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-0.5 text-[10px] font-mono text-emerald-300 bg-[#0d111a] border border-[#1f2638] px-2 py-1.5">
                                {def.perkLines.map((line) => (
                                  <div key={line}>• {line}</div>
                                ))}
                              </div>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  if (!onEquipPet || busy) return;
                                  setBusy(true);
                                  setNotice(null);
                                  try {
                                    await onEquipPet(isEquipped ? null : entry.petId);
                                    setNotice({
                                      kind: 'ok',
                                      text: isEquipped
                                        ? `${def.name} returned to the Sanctuary.`
                                        : `${def.name} is now following you!`,
                                    });
                                  } catch (err) {
                                    setNotice({
                                      kind: 'err',
                                      text: err instanceof Error ? err.message : 'Failed to update pet.',
                                    });
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className={`w-full py-1 text-xs font-bold border cursor-pointer disabled:opacity-50 ${
                                  isEquipped
                                    ? 'bg-[#1a1f2e] hover:bg-[#252c40] border-pink-400 text-pink-200'
                                    : 'bg-pink-700 hover:bg-pink-600 border-pink-400 text-white'
                                }`}
                              >
                                {isEquipped ? 'Equipped · Unequip' : 'Equip Pet'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="bg-[#090b10] border border-[#22273a] px-3.5 py-2 text-[11px] font-mono text-slate-400">
                Pet Eggs &amp; Companions belong exclusively to the Pet Sanctuary and cannot be stored in Vault or House chests. Upgrade with <strong className="text-emerald-300">Architect Bram</strong> for extra incubators.
              </div>
              {petDrag && petDrag.spriteUrl && (
                <div
                  ref={petGhostRef}
                  className="fixed left-0 top-0 z-[9999] pointer-events-none w-10 h-10 bg-[#0d1018]/95 border-2 border-pink-400 shadow-2xl flex items-center justify-center"
                  style={{
                    transform: `translate3d(${(petDragStartRef.current?.x ?? -100) - 20}px, ${
                      (petDragStartRef.current?.y ?? -100) - 20
                    }px, 0)`,
                    willChange: 'transform',
                  }}
                >
                  <img src={petDrag.spriteUrl} alt="" className="w-8 h-8 pixelated" />
                </div>
              )}
            </div>
          )}

          {/* ALCHEMY BENCH (BERRY POTION CRAFTING) */}
          {station === 'potion_station' && (
            <div className="space-y-3">
              {/* Foraged Berry & Reagent Satchel Strip */}
              <div className="bg-[#0d1018] border border-[#252b3d] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>Your Foraged Berries &amp; Reagents</span>
                  <span>Brews placed into Character Inventory</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {ALCHEMY_DISPLAY_MATS.map((matId) => {
                    const def = MATERIAL_DEFS[matId];
                    const count = materials[matId] ?? 0;
                    return (
                      <div
                        key={matId}
                        title={def.sourceHint}
                        className="flex items-center gap-1.5 bg-[#090b10] border border-[#22283a] px-2 py-1"
                      >
                        <img
                          src={sprites.dataUrls[def.spriteId]}
                          alt={def.name}
                          className="w-5 h-5 pixelated shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[9px] font-mono text-slate-400 truncate">
                            {def.name.replace(' Berry', '')}
                          </div>
                          <div
                            className={`text-xs font-mono font-bold tabular-nums ${
                              count > 0 ? 'text-slate-100' : 'text-slate-600'
                            }`}
                          >
                            {count}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {ALCHEMY_RECIPES.map((recipe) => {
                  const outItem = getItem(recipe.outputItemId);
                  const tierLocked = clampedTier < recipe.minHousingTier;
                  const entries = Object.entries(recipe.materials) as [MaterialId, number][];
                  const hasMats = entries.every(([id, qty]) => (materials[id] ?? 0) >= qty);
                  const hasGold = gold >= recipe.goldCost;
                  const canCraft = !busy && !tierLocked && hasMats && hasGold;

                  return (
                    <div
                      key={recipe.id}
                      className={`border p-3 flex flex-wrap items-center justify-between gap-3 ${
                        tierLocked
                          ? 'bg-[#090b10] border-[#202638] opacity-75'
                          : 'bg-[#0d1018] border-[#252b3d]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {outItem && (
                          <img
                            src={sprites.dataUrls[outItem.spriteId]}
                            alt={recipe.name}
                            className="w-9 h-9 pixelated bg-[#090b10] border border-[#2c334a] p-1 shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white">{recipe.name}</span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-mono border ${
                                tierLocked
                                  ? 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                                  : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                              }`}
                            >
                              Tier {recipe.minHousingTier}+
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">{recipe.notes}</div>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {entries.map(([matId, reqQty]) => {
                              const def = MATERIAL_DEFS[matId];
                              const owned = materials[matId] ?? 0;
                              const ok = owned >= reqQty;
                              return (
                                <span
                                  key={matId}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono border tabular-nums ${
                                    ok
                                      ? 'bg-[#121826] border-emerald-600/40 text-emerald-200'
                                      : 'bg-[#121622] border-red-500/40 text-red-300'
                                  }`}
                                >
                                  <img
                                    src={sprites.dataUrls[def.spriteId]}
                                    alt={def.name}
                                    className="w-3.5 h-3.5 pixelated"
                                  />
                                  {def.name} {owned}/{reqQty}
                                </span>
                              );
                            })}
                            {recipe.goldCost > 0 && (
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono border tabular-nums ${
                                  hasGold
                                    ? 'bg-[#121622] border-amber-500/40 text-amber-300'
                                    : 'bg-[#121622] border-red-500/40 text-red-300'
                                }`}
                              >
                                <Coins className="w-3 h-3" />
                                {recipe.goldCost}g
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canCraft}
                        onClick={() => void handleBrewRecipe(recipe)}
                        className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-[#1e2332] disabled:text-slate-500 text-white cursor-pointer disabled:cursor-not-allowed shrink-0 flex items-center gap-1.5"
                      >
                        {tierLocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Tier {recipe.minHousingTier}
                          </>
                        ) : recipe.goldCost > 0 ? (
                          `Brew (${recipe.goldCost}g)`
                        ) : (
                          'Brew'
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* HOUSING UPGRADE NPC (ARCHITECT BRAM — 5 TIME-GATED TIERS) */}
          {station === 'housing_upgrade' && (
            <div className="space-y-3.5">
              <div className="bg-[#0d1018] border border-emerald-500/30 p-3 flex items-center gap-3">
                <img
                  src={
                    sprites.dataUrls[`npc_architect_t${clampedTier}`] ??
                    sprites.dataUrls['npc_architect']
                  }
                  alt="Architect Bram"
                  className="w-10 h-10 pixelated bg-[#090b10] border border-[#2a3147] p-1 shrink-0"
                />
                <div className="text-xs text-slate-300 leading-relaxed">
                  <span className="font-bold text-emerald-300">Architect Bram:</span>{' '}
                  &ldquo;Homesteads must be built tier by tier using hard-earned Gold and monster-dropped or gathered materials. Great estates take hours of real construction!&rdquo;
                </div>
              </div>

              {upgradeInProgress && (
                <div
                  className={`p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                    upgradeReady
                      ? 'bg-emerald-950/45 border-emerald-400'
                      : 'bg-amber-950/35 border-amber-500/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {upgradeReady ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="w-5 h-5 text-amber-400 shrink-0" />
                    )}
                    <div>
                      <div className="text-xs font-bold text-white">
                        {upgradeReady
                          ? `Tier ${housingUpgradeTargetTier} · ${
                              HOUSING_TIERS[housingUpgradeTargetTier - 1]?.name ?? 'Upgrade'
                            } Construction Complete!`
                          : `Constructing Tier ${housingUpgradeTargetTier} · ${
                              HOUSING_TIERS[housingUpgradeTargetTier - 1]?.name ?? 'Upgrade'
                            }`}
                      </div>
                      <div className="text-[11px] font-mono text-slate-300 tabular-nums">
                        {upgradeReady
                          ? 'Click Complete Upgrade to claim your expanded Homestead!'
                          : `Time Remaining: ${formatRemainingTime(remainingUpgradeMs)}`}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || !upgradeReady}
                    onClick={() => void handleCompleteUpgrade()}
                    className="px-4 py-2 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:bg-[#1e2332] disabled:text-slate-400 text-slate-950 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {upgradeReady ? 'Complete Upgrade!' : 'In Progress...'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5">
                {HOUSING_TIERS.map((tierDef) => {
                  const isOwned = clampedTier >= tierDef.tier;
                  const isCurrent = clampedTier === tierDef.tier;
                  const isTarget = housingUpgradeTargetTier === tierDef.tier;
                  const isNext = tierDef.tier === clampedTier + 1;
                  const matEntries = Object.entries(tierDef.materialsCost) as [
                    MaterialId,
                    number,
                  ][];
                  const hasGold = gold >= tierDef.goldCost;
                  const hasMats = matEntries.every(
                    ([id, qty]) => (materials[id] ?? 0) >= qty
                  );
                  const canStart = isNext && !upgradeInProgress && hasGold && hasMats && !busy;

                  return (
                    <div
                      key={tierDef.tier}
                      className={`p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-emerald-950/30 border-emerald-500/70'
                          : isOwned
                          ? 'bg-[#0b1116] border-emerald-700/40 opacity-85'
                          : isTarget
                          ? 'bg-amber-950/25 border-amber-500/70'
                          : 'bg-[#0d1018] border-[#2b3248]'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1 min-w-[260px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <Hammer
                            className={`w-4 h-4 ${
                              isOwned
                                ? 'text-emerald-400'
                                : tierDef.tier >= 5
                                ? 'text-yellow-300'
                                : tierDef.tier >= 4
                                ? 'text-purple-300'
                                : 'text-amber-300'
                            }`}
                          />
                          <span className="text-sm font-bold text-white">
                            Tier {tierDef.tier} · {tierDef.name}
                          </span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 text-[10px] font-mono bg-emerald-500/20 border border-emerald-400/50 text-emerald-200">
                              ACTIVE
                            </span>
                          )}
                          {!isCurrent && isOwned && (
                            <span className="px-2 py-0.5 text-[10px] font-mono bg-emerald-900/40 border border-emerald-700/40 text-emerald-300">
                              UNLOCKED
                            </span>
                          )}
                          {tierDef.durationMs > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono bg-[#121622] border border-[#2d354d] text-sky-300">
                              <Clock className="w-3 h-3" />
                              {tierDef.durationLabel}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-300">{tierDef.perks.join(' · ')}</p>

                        {!isOwned && (
                          <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-mono">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 border tabular-nums ${
                                hasGold
                                  ? 'bg-[#121622] border-amber-500/45 text-amber-300'
                                  : 'bg-[#121622] border-red-500/45 text-red-300'
                              }`}
                            >
                              <Coins className="w-3 h-3" />
                              {tierDef.goldCost.toLocaleString()}g
                            </span>

                            {matEntries.map(([matId, reqQty]) => {
                              const def = MATERIAL_DEFS[matId];
                              const owned = materials[matId] ?? 0;
                              const ok = owned >= reqQty;
                              return (
                                <span
                                  key={matId}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 border tabular-nums ${
                                    ok
                                      ? 'bg-[#121622] border-emerald-600/45 text-emerald-200'
                                      : 'bg-[#121622] border-[#333c57] text-slate-300'
                                  }`}
                                >
                                  <img
                                    src={sprites.dataUrls[def.spriteId]}
                                    alt={def.name}
                                    className="w-3.5 h-3.5 pixelated"
                                  />
                                  {def.name} {owned}/{reqQty}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {!isOwned && (
                        <button
                          type="button"
                          disabled={!canStart}
                          onClick={() => void handleStartUpgrade(tierDef.tier)}
                          className={`px-3.5 py-2 text-xs font-mono font-bold shrink-0 flex items-center gap-1.5 border ${
                            canStart
                              ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white cursor-pointer'
                              : 'bg-[#1a1f2e] border-[#2d354d] text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {isTarget ? (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-300" />
                              {upgradeReady ? 'Ready Above' : 'Building...'}
                            </>
                          ) : isNext ? (
                            <>
                              <Hammer className="w-3.5 h-3.5" />
                              Start Upgrade
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              Requires Tier {tierDef.tier - 1}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
