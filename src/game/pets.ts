import { ItemDefinition, ItemStatBonuses } from './types';

export type PetTier =
  | 'T1'
  | 'T2'
  | 'T3'
  | 'T4'
  | 'T5'
  | 'T6'
  | 'T7'
  | 'T8'
  | 'R'
  | 'UR'
  | 'MR'
  | 'G';

export interface PetPerks {
  goldMult?: number;        // e.g. 0.08 => +8% gold found
  resourceMult?: number;    // e.g. 0.12 => +12% forage & mob material yield
  xpMult?: number;          // e.g. 0.10 => +10% XP earned
  luckMult?: number;        // e.g. 0.20 => +20% rare loot drop luck
  potionDropBonus?: number; // e.g. 0.15 => +15% potion drop chance
  regenMult?: number;       // e.g. 0.15 => +15% HP/MP regen
  statBonuses?: ItemStatBonuses;
}

export interface PetDefinition {
  id: string;
  name: string;
  tier: PetTier;
  tierLabel: string;
  eggItemId: string;
  eggName: string;
  eggSpriteId: string;
  spriteId: string;
  accentColor: string;
  glowColor: string;
  incubateMs: number;
  incubateLabel: string;
  description: string;
  perks: PetPerks;
  perkLines: string[];
  rarityHint: string;
}

export interface OwnedPetEntry {
  instanceId: string;
  petId: string;
  hatchedAtMs: number;
}

export interface PetIncubatorSlot {
  slot: number; // 1..4
  eggItemId: string;
  petId: string;
  startedAtMs: number;
  completesAtMs: number;
}

export interface PetCollectionEntry {
  eggFoundAtMs: number;
  hatchedAtMs?: number;
}

export type PetCollectionState = Record<string, PetCollectionEntry>;

const HOUR_MS = 60 * 60 * 1000;

export const PET_DEFS: Record<string, PetDefinition> = {
  copper_pup: {
    id: 'copper_pup',
    name: 'Copper Pup',
    tier: 'T1',
    tierLabel: 'T1',
    eggItemId: 'pet_egg_t1',
    eggName: 'Pet Egg (T1)',
    eggSpriteId: 'item_pet_egg_t1',
    spriteId: 'pet_copper_pup',
    accentColor: '#d97706',
    glowColor: 'rgba(217, 119, 6, 0.28)',
    incubateMs: 1 * HOUR_MS,
    incubateLabel: '1h',
    description: 'A loyal brass-collared hound that sniffs out loose coins.',
    perks: {
      goldMult: 0.08,
    },
    perkLines: ['+8% Gold Find'],
    rarityHint: 'Very rare drop from Beach & Lowlands mobs',
  },
  moss_slime: {
    id: 'moss_slime',
    name: 'Moss Slime',
    tier: 'T2',
    tierLabel: 'T2',
    eggItemId: 'pet_egg_t2',
    eggName: 'Pet Egg (T2)',
    eggSpriteId: 'item_pet_egg_t2',
    spriteId: 'pet_moss_slime',
    accentColor: '#4ade80',
    glowColor: 'rgba(74, 222, 128, 0.28)',
    incubateMs: 2 * HOUR_MS,
    incubateLabel: '2h',
    description: 'A bouncy forest droplet soaked in rich mineral dew.',
    perks: {
      resourceMult: 0.12,
    },
    perkLines: ['+12% Resource Yield (Forage & Mob Drops)'],
    rarityHint: 'Very rare drop from Beach & Lowlands mobs',
  },
  beach_crab: {
    id: 'beach_crab',
    name: 'Coral Pinchy',
    tier: 'T3',
    tierLabel: 'T3',
    eggItemId: 'pet_egg_t3',
    eggName: 'Pet Egg (T3)',
    eggSpriteId: 'item_pet_egg_t3',
    spriteId: 'pet_beach_crab',
    accentColor: '#fb7185',
    glowColor: 'rgba(251, 113, 133, 0.28)',
    incubateMs: 3 * HOUR_MS,
    incubateLabel: '3h',
    description: 'A cheerful tide-scuttler hoarding shells and shiny doubloons.',
    perks: {
      goldMult: 0.15,
      resourceMult: 0.1,
    },
    perkLines: ['+15% Gold Find', '+10% Resource Yield'],
    rarityHint: 'Rare drop from Lowlands & early Dungeons',
  },
  ember_beetle: {
    id: 'ember_beetle',
    name: 'Ember Beetle',
    tier: 'T4',
    tierLabel: 'T4',
    eggItemId: 'pet_egg_t4',
    eggName: 'Pet Egg (T4)',
    eggSpriteId: 'item_pet_egg_t4',
    spriteId: 'pet_ember_beetle',
    accentColor: '#fb923c',
    glowColor: 'rgba(251, 146, 60, 0.3)',
    incubateMs: 4 * HOUR_MS,
    incubateLabel: '4h',
    description: 'A glowing cinder scarab that fuels swift battle mastery.',
    perks: {
      xpMult: 0.12,
      goldMult: 0.12,
    },
    perkLines: ['+12% XP Gain', '+12% Gold Find'],
    rarityHint: 'Rare drop from Highlands & Dungeons',
  },
  frost_owl: {
    id: 'frost_owl',
    name: 'Frost Owl',
    tier: 'T5',
    tierLabel: 'T5',
    eggItemId: 'pet_egg_t5',
    eggName: 'Pet Egg (T5)',
    eggSpriteId: 'item_pet_egg_t5',
    spriteId: 'pet_frost_owl',
    accentColor: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.32)',
    incubateMs: 5 * HOUR_MS,
    incubateLabel: '5h',
    description: 'A crisp winter owlet with an eye for alchemical flasks.',
    perks: {
      potionDropBonus: 0.18,
      xpMult: 0.14,
      regenMult: 0.1,
    },
    perkLines: ['+18% Potion Drop Rate', '+14% XP Gain', '+10% HP/MP Regen'],
    rarityHint: 'Rare drop from Highlands & mid Dungeons',
  },
  sand_fox: {
    id: 'sand_fox',
    name: 'Dune Fox',
    tier: 'T6',
    tierLabel: 'T6',
    eggItemId: 'pet_egg_t6',
    eggName: 'Pet Egg (T6)',
    eggSpriteId: 'item_pet_egg_t6',
    spriteId: 'pet_sand_fox',
    accentColor: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.32)',
    incubateMs: 6 * HOUR_MS,
    incubateLabel: '6h',
    description: 'A nimble desert kitsune swift enough to outrun any storm.',
    perks: {
      goldMult: 0.2,
      resourceMult: 0.18,
      statBonuses: { spd: 3 },
    },
    perkLines: ['+20% Gold Find', '+18% Resource Yield', '+3 SPD'],
    rarityHint: 'Rare drop from Godlands & Lair/Forge Dungeons',
  },
  storm_hawk: {
    id: 'storm_hawk',
    name: 'Storm Hawk',
    tier: 'T7',
    tierLabel: 'T7',
    eggItemId: 'pet_egg_t7',
    eggName: 'Pet Egg (T7)',
    eggSpriteId: 'item_pet_egg_t7',
    spriteId: 'pet_storm_hawk',
    accentColor: '#60a5fa',
    glowColor: 'rgba(96, 165, 250, 0.35)',
    incubateMs: 7 * HOUR_MS,
    incubateLabel: '7h',
    description: 'A thunder-winged raptor that spots hidden treasure glints.',
    perks: {
      xpMult: 0.22,
      goldMult: 0.18,
      luckMult: 0.12,
    },
    perkLines: ['+22% XP Gain', '+18% Gold Find', '+12% Loot Luck'],
    rarityHint: 'Rare drop from Godlands & Sanctum Dungeons',
  },
  shadow_panther: {
    id: 'shadow_panther',
    name: 'Shadow Panther',
    tier: 'T8',
    tierLabel: 'T8',
    eggItemId: 'pet_egg_t8',
    eggName: 'Pet Egg (T8)',
    eggSpriteId: 'item_pet_egg_t8',
    spriteId: 'pet_shadow_panther',
    accentColor: '#a78bfa',
    glowColor: 'rgba(167, 139, 250, 0.36)',
    incubateMs: 8 * HOUR_MS,
    incubateLabel: '8h',
    description: 'A twilight stalker that sharpens fangs and fortune alike.',
    perks: {
      goldMult: 0.25,
      resourceMult: 0.25,
      luckMult: 0.18,
      statBonuses: { att: 4, dex: 4 },
    },
    perkLines: ['+25% Gold Find', '+25% Resource Yield', '+18% Loot Luck', '+4 ATT · +4 DEX'],
    rarityHint: 'Rare drop from Godlands, Sanctum & Raids',
  },
  arcane_griffin: {
    id: 'arcane_griffin',
    name: 'Arcane Griffin',
    tier: 'R',
    tierLabel: 'R',
    eggItemId: 'pet_egg_r',
    eggName: 'Rare Pet Egg (R)',
    eggSpriteId: 'item_pet_egg_r',
    spriteId: 'pet_arcane_griffin',
    accentColor: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.48)',
    incubateMs: 10 * HOUR_MS,
    incubateLabel: '10h',
    description: 'A rune-feathered Rare guardian radiating arcane bounty.',
    perks: {
      goldMult: 0.32,
      resourceMult: 0.3,
      luckMult: 0.25,
      regenMult: 0.2,
      statBonuses: { att: 6, def: 4, spd: 3 },
    },
    perkLines: [
      '+32% Gold Find',
      '+30% Resource Yield',
      '+25% Loot Luck',
      '+20% HP/MP Regen',
      '+6 ATT · +4 DEF · +3 SPD',
    ],
    rarityHint: 'Rare Dungeon Boss & World Boss egg',
  },
  astral_phoenix: {
    id: 'astral_phoenix',
    name: 'Astral Phoenix',
    tier: 'UR',
    tierLabel: 'UR',
    eggItemId: 'pet_egg_ur',
    eggName: 'Ultra Rare Pet Egg (UR)',
    eggSpriteId: 'item_pet_egg_ur',
    spriteId: 'pet_astral_phoenix',
    accentColor: '#f472b6',
    glowColor: 'rgba(244, 114, 182, 0.52)',
    incubateMs: 12 * HOUR_MS,
    incubateLabel: '12h',
    description: 'A star-plumed Ultra Rare firebird reborn in shimmering luck.',
    perks: {
      goldMult: 0.42,
      resourceMult: 0.4,
      luckMult: 0.38,
      xpMult: 0.28,
      regenMult: 0.28,
      statBonuses: { att: 8, def: 6, spd: 5, dex: 5 },
    },
    perkLines: [
      '+42% Gold Find',
      '+40% Resource Yield',
      '+38% Loot Luck',
      '+28% XP Gain',
      '+28% HP/MP Regen',
      '+8 ATT · +6 DEF · +5 SPD · +5 DEX',
    ],
    rarityHint: 'High-tier Dungeon Boss, Raid & World Boss egg',
  },
  abyssal_dragon: {
    id: 'abyssal_dragon',
    name: 'Abyssal Dragon',
    tier: 'MR',
    tierLabel: 'MR',
    eggItemId: 'pet_egg_mr',
    eggName: 'Mega Rare Pet Egg (MR)',
    eggSpriteId: 'item_pet_egg_mr',
    spriteId: 'pet_abyssal_dragon',
    accentColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.55)',
    incubateMs: 16 * HOUR_MS,
    incubateLabel: '16h',
    description: 'A fierce Mythic Rare wyrmling steeped in crimson treasure.',
    perks: {
      goldMult: 0.55,
      resourceMult: 0.55,
      luckMult: 0.55,
      xpMult: 0.38,
      potionDropBonus: 0.25,
      regenMult: 0.35,
      statBonuses: { maxHp: 60, att: 12, def: 8, vit: 6, wis: 6 },
    },
    perkLines: [
      '+55% Gold · +55% Resources',
      '+55% Loot Luck',
      '+38% XP Gain',
      '+25% Potion Drops · +35% Regen',
      '+60 HP · +12 ATT · +8 DEF · +6 VIT · +6 WIS',
    ],
    rarityHint: 'Sanctum, Crimson Raid & World Boss mythic egg',
  },
  celestial_seraph: {
    id: 'celestial_seraph',
    name: 'Celestial Seraph',
    tier: 'G',
    tierLabel: 'G',
    eggItemId: 'pet_egg_g',
    eggName: 'God Pet Egg (G)',
    eggSpriteId: 'item_pet_egg_g',
    spriteId: 'pet_celestial_seraph',
    accentColor: '#fef08a',
    glowColor: 'rgba(254, 240, 138, 0.68)',
    incubateMs: 24 * HOUR_MS,
    incubateLabel: '24h',
    description: 'A radiant God-tier companion blessing every swing, step, and drop.',
    perks: {
      goldMult: 0.75,
      resourceMult: 0.75,
      luckMult: 1.0,
      xpMult: 0.5,
      potionDropBonus: 0.35,
      regenMult: 0.5,
      statBonuses: {
        maxHp: 100,
        maxMp: 100,
        att: 10,
        def: 10,
        spd: 8,
        dex: 8,
        vit: 10,
        wis: 10,
      },
    },
    perkLines: [
      '+100% ALL Loot Luck (2x Rare Chance)',
      '+75% Gold Find · +75% Resource Yield',
      '+50% XP Gain · +35% Potion Drops',
      '+50% HP/MP Regen',
      '+100 HP/MP · +10 ATT/DEF/VIT/WIS · +8 SPD/DEX',
    ],
    rarityHint: 'Ultra-rare God Egg from Crimson Raid & Abyssal Kraken',
  },
};

export const PET_LIST: PetDefinition[] = Object.values(PET_DEFS);

export const PET_EGG_ITEM_IDS = new Set<string>(PET_LIST.map((p) => p.eggItemId));

const PET_BY_EGG_ID: Record<string, PetDefinition> = {};
for (const p of PET_LIST) {
  PET_BY_EGG_ID[p.eggItemId] = p;
}

export function getPetDef(petId: string | null | undefined): PetDefinition | null {
  if (!petId) return null;
  return PET_DEFS[petId] ?? null;
}

export function getPetDefByEggItemId(eggItemId: string | null | undefined): PetDefinition | null {
  if (!eggItemId) return null;
  return PET_BY_EGG_ID[eggItemId] ?? null;
}

export function isPetEggItem(item: ItemDefinition | null | undefined): boolean {
  if (!item) return false;
  return Boolean(item.isPetEgg) || PET_EGG_ITEM_IDS.has(item.id);
}

export function buildPetEggItems(): Record<string, ItemDefinition> {
  const out: Record<string, ItemDefinition> = {};
  for (const pet of PET_LIST) {
    out[pet.eggItemId] = {
      id: pet.eggItemId,
      name: pet.eggName,
      category: 'consumable',
      tier: pet.tier,
      spriteId: pet.eggSpriteId,
      description: `Mystery ${pet.tierLabel} Pet Egg. Incubate in your Homestead Pet Sanctuary (${pet.incubateLabel}) to discover what hatches inside! Cannot be placed in Vault or House chests.`,
      isPetEgg: true,
      petId: pet.id,
      goldValue: 0,
    };
  }
  return out;
}

export function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

/**
 * Rolls a very rare pet egg drop scaled cleanly by enemy zone, dungeon tier, raid, or world boss.
 * `luckMult` is the equipped pet's luck bonus (e.g. 0.25 => 1.25x egg chance).
 */
export function rollPetEggForKill(opts: {
  kind: string;
  zone: string;
  dungeonId?: string;
  isDungeonBoss?: boolean;
  isRaid?: boolean;
  dungeonDifficulty?: number;
  isElder?: boolean;
  luckMult?: number;
}): PetDefinition | null {
  const luckScale = 1 + Math.max(0, opts.luckMult ?? 0);
  const check = (baseChance: number) => Math.random() < Math.min(0.4, baseChance * luckScale);

  // World Boss Kraken: generous boss egg roll with tiny God pet chance
  if (opts.kind === 'world_boss_kraken') {
    if (check(0.004)) return PET_DEFS.celestial_seraph;
    if (check(0.011)) return PET_DEFS.abyssal_dragon;
    if (check(0.024)) return PET_DEFS.astral_phoenix;
    if (check(0.04)) return PET_DEFS.arcane_griffin;
    if (check(0.06)) return PET_DEFS.shadow_panther;
    if (check(0.08)) return PET_DEFS.storm_hawk;
    return null;
  }

  // Crimson Raid Boss: best chance for God Pet Egg
  if (opts.isRaid && opts.isDungeonBoss) {
    if (check(0.007)) return PET_DEFS.celestial_seraph;
    if (check(0.018)) return PET_DEFS.abyssal_dragon;
    if (check(0.036)) return PET_DEFS.astral_phoenix;
    if (check(0.06)) return PET_DEFS.arcane_griffin;
    if (check(0.08)) return PET_DEFS.shadow_panther;
    return null;
  }

  // Raid trash mobs
  if (opts.isRaid) {
    if (check(0.0012)) return PET_DEFS.abyssal_dragon;
    if (check(0.003)) return PET_DEFS.astral_phoenix;
    if (check(0.006)) return PET_DEFS.arcane_griffin;
    if (check(0.008)) return PET_DEFS.shadow_panther;
    if (check(0.008)) return PET_DEFS.storm_hawk;
    return null;
  }

  // Dungeon bosses: noticeably better chance for Rares & higher tiers
  if (opts.isDungeonBoss) {
    const diff = opts.dungeonDifficulty ?? 1;
    if (diff >= 5) {
      if (check(0.009)) return PET_DEFS.abyssal_dragon;
      if (check(0.025)) return PET_DEFS.astral_phoenix;
      if (check(0.045)) return PET_DEFS.arcane_griffin;
      if (check(0.065)) return PET_DEFS.shadow_panther;
      if (check(0.07)) return PET_DEFS.storm_hawk;
    } else if (diff >= 3) {
      if (check(0.015)) return PET_DEFS.astral_phoenix;
      if (check(0.035)) return PET_DEFS.arcane_griffin;
      if (check(0.055)) return PET_DEFS.sand_fox;
      if (check(0.065)) return PET_DEFS.frost_owl;
    } else {
      if (check(0.024)) return PET_DEFS.arcane_griffin;
      if (check(0.05)) return PET_DEFS.ember_beetle;
      if (check(0.065)) return PET_DEFS.beach_crab;
    }
    return null;
  }

  // Regular dungeon mobs
  if (opts.dungeonId) {
    const diff = opts.dungeonDifficulty ?? 1;
    if (diff >= 5) {
      if (check(0.0025)) return PET_DEFS.arcane_griffin;
      if (check(0.0045)) return PET_DEFS.shadow_panther;
      if (check(0.006)) return PET_DEFS.storm_hawk;
    } else if (diff >= 3) {
      if (check(0.002)) return PET_DEFS.arcane_griffin;
      if (check(0.0045)) return PET_DEFS.sand_fox;
      if (check(0.0055)) return PET_DEFS.frost_owl;
    } else {
      if (check(0.0015)) return PET_DEFS.arcane_griffin;
      if (check(0.004)) return PET_DEFS.ember_beetle;
      if (check(0.005)) return PET_DEFS.beach_crab;
    }
    return null;
  }

  // World mobs: very rare, scaling strictly with zone difficulty
  const elderBoost = opts.isElder ? 2.2 : 1.0;
  if (opts.zone === 'BEACH') {
    if (check(0.0012 * elderBoost)) return PET_DEFS.moss_slime;
    if (check(0.0026 * elderBoost)) return PET_DEFS.copper_pup;
  } else if (opts.zone === 'LOWLANDS') {
    if (check(0.0007 * elderBoost)) return PET_DEFS.ember_beetle;
    if (check(0.0016 * elderBoost)) return PET_DEFS.beach_crab;
    if (check(0.0024 * elderBoost)) return PET_DEFS.moss_slime;
  } else if (opts.zone === 'HIGHLANDS') {
    if (check(0.0004 * elderBoost)) return PET_DEFS.arcane_griffin;
    if (check(0.001 * elderBoost)) return PET_DEFS.sand_fox;
    if (check(0.0016 * elderBoost)) return PET_DEFS.frost_owl;
    if (check(0.0024 * elderBoost)) return PET_DEFS.ember_beetle;
  } else if (opts.zone === 'GODLANDS') {
    if (check(0.0003 * elderBoost)) return PET_DEFS.astral_phoenix;
    if (check(0.0007 * elderBoost)) return PET_DEFS.arcane_griffin;
    if (check(0.0012 * elderBoost)) return PET_DEFS.shadow_panther;
    if (check(0.0018 * elderBoost)) return PET_DEFS.storm_hawk;
    if (check(0.0024 * elderBoost)) return PET_DEFS.sand_fox;
  }

  return null;
}
