import {
  BreakableWall,
  DungeonDoor,
  EnemyKind,
  FortressInfo,
  MapId,
  WorldBossId,
  WorldChest,
  WorldGatherNode,
  ZoneId,
} from './types';

export const TILE_SIZE = 32;
export const NEXUS_SIZE = 44;
export const REALM_SIZE = 640;

export const enum TileKind {
  VOID = 0,
  WATER = 1,
  SAND = 2,
  LOWLAND_GRASS = 3,
  LOWLAND_PATH = 4,
  HIGHLAND_GRASS = 5,
  HIGHLAND_STONE = 6,
  GODLAND_ASH = 7,
  GODLAND_LAVA = 8,
  NEXUS_STONE = 9,
  NEXUS_CARPET = 10,
  NEXUS_BORDER = 11,
  TUTORIAL_FLOOR = 12,
  TUTORIAL_WALL = 13,
  NEXUS_DAIS = 14,
  FORTRESS_FLOOR = 15,
  FORTRESS_WALL = 16,
  FORTRESS_ALTAR = 17,
  HOUSING_WOOD = 18,
  HOUSING_RUG = 19,
  HOUSING_COBBLE = 20,
  HOUSING_ROYAL_RUG = 21,
  HOUSING_ARCANE_FLOOR = 22,
  HOUSING_ARCANE_RUG = 23,
  HOUSING_CITADEL_FLOOR = 24,
  HOUSING_CITADEL_RUG = 25,
  HOUSING_WALL_STONE = 26,
  HOUSING_WALL_ARCANE = 27,
  HOUSING_WALL_GOLD = 28,
}

export interface WorldProp {
  x: number; // tile x
  y: number; // tile y
  spriteId: string;
  solid: boolean;
  radius: number;
}

export interface WorldPortal {
  id: string;
  x: number; // world px
  y: number; // world px
  label: string;
  targetMapId: MapId;
  spritePrefix: string;
  color: string;
  glowColor: string;
}

export type NpcActionId =
  | 'quick_sell'
  | 'vault'
  | 'auction'
  | 'housing_chest'
  | 'pet_home'
  | 'potion_station'
  | 'housing_upgrade'
  | 'prof_mining'
  | 'prof_woodcutting'
  | 'prof_enchanting'
  | 'prof_smithing'
  | 'prof_fishing'
  | 'crate_cove'
  | 'crate_crypt'
  | 'crate_lair'
  | 'crate_forge'
  | 'crate_sanctum'
  | 'crate_keeper'
  | 'leaderboard'
  | 'bank'
  | 'quest_tutorial_start'
  | 'quest_nexus_turnin';

export interface WorldNpc {
  id: string;
  name: string;
  title: string;
  x: number; // world px
  y: number; // world px
  spriteId: string;
  actionId: NpcActionId;
  prompt: string;
  accentColor: string;
  questId?: string;
}

export interface DungeonConfig {
  mapId: MapId;
  label: string;
  biomeCode: number;
  biomeZone: ZoneId;
  keyItemId: string;
  keyName: string;
  doorSpriteId: string;
  recommendedLevel: number;
  difficulty: number; // 1..5 dungeons, 6+ raids
  isRaid?: boolean;
  accentColor: string;
  floorTile: TileKind;
  wallTile: TileKind;
  altarTile: TileKind;
  pillarSprite: string;
  mobKind: EnemyKind;
  mobName: string;
  bossKind: EnemyKind;
  bossName: string;
  goldMin: number;
  goldMax: number;
}

export const DUNGEON_CONFIGS: Record<string, DungeonConfig> = {
  DUNGEON_COVE: {
    mapId: 'DUNGEON_COVE',
    label: 'Pirate Cove',
    biomeCode: 1,
    biomeZone: 'BEACH',
    keyItemId: 'key_cove',
    keyName: 'Pirate Cove Key',
    doorSpriteId: 'door_cove',
    recommendedLevel: 3,
    difficulty: 1,
    accentColor: '#2dd4bf',
    floorTile: TileKind.SAND,
    wallTile: TileKind.TUTORIAL_WALL,
    altarTile: TileKind.NEXUS_DAIS,
    pillarSprite: 'prop_palm',
    mobKind: 'cove_deckhand',
    mobName: 'Cove Cutthroat',
    bossKind: 'cove_captain',
    bossName: 'Dread Captain Vance',
    goldMin: 45,
    goldMax: 75,
  },
  DUNGEON_CRYPT: {
    mapId: 'DUNGEON_CRYPT',
    label: 'Undead Crypt',
    biomeCode: 2,
    biomeZone: 'LOWLANDS',
    keyItemId: 'key_crypt',
    keyName: 'Undead Crypt Key',
    doorSpriteId: 'door_crypt',
    recommendedLevel: 7,
    difficulty: 2,
    accentColor: '#c084fc',
    floorTile: TileKind.TUTORIAL_FLOOR,
    wallTile: TileKind.TUTORIAL_WALL,
    altarTile: TileKind.NEXUS_CARPET,
    pillarSprite: 'prop_grave',
    mobKind: 'crypt_skeleton',
    mobName: 'Crypt Boneguard',
    bossKind: 'crypt_lich',
    bossName: 'Archlich Malakor',
    goldMin: 75,
    goldMax: 120,
  },
  DUNGEON_LAIR: {
    mapId: 'DUNGEON_LAIR',
    label: 'Venomous Lair',
    biomeCode: 3,
    biomeZone: 'HIGHLANDS',
    keyItemId: 'key_lair',
    keyName: 'Venomous Lair Key',
    doorSpriteId: 'door_lair',
    recommendedLevel: 11,
    difficulty: 3,
    accentColor: '#4ade80',
    floorTile: TileKind.HIGHLAND_GRASS,
    wallTile: TileKind.FORTRESS_WALL,
    altarTile: TileKind.HIGHLAND_STONE,
    pillarSprite: 'prop_rock',
    mobKind: 'lair_spider',
    mobName: 'Venom Spinner',
    bossKind: 'lair_broodmother',
    bossName: 'Arachne Broodmother',
    goldMin: 110,
    goldMax: 165,
  },
  DUNGEON_FORGE: {
    mapId: 'DUNGEON_FORGE',
    label: 'Molten Forge',
    biomeCode: 4,
    biomeZone: 'HIGHLANDS',
    keyItemId: 'key_forge',
    keyName: 'Molten Forge Key',
    doorSpriteId: 'door_forge',
    recommendedLevel: 15,
    difficulty: 4,
    accentColor: '#fb923c',
    floorTile: TileKind.FORTRESS_FLOOR,
    wallTile: TileKind.FORTRESS_WALL,
    altarTile: TileKind.FORTRESS_ALTAR,
    pillarSprite: 'prop_hell_brazier',
    mobKind: 'forge_golem',
    mobName: 'Cinder Automaton',
    bossKind: 'forge_colossus',
    bossName: 'Ignis Forge Colossus',
    goldMin: 150,
    goldMax: 220,
  },
  DUNGEON_SANCTUM: {
    mapId: 'DUNGEON_SANCTUM',
    label: 'Astral Sanctum',
    biomeCode: 4,
    biomeZone: 'GODLANDS',
    keyItemId: 'key_sanctum',
    keyName: 'Astral Sanctum Key',
    doorSpriteId: 'door_sanctum',
    recommendedLevel: 18,
    difficulty: 5,
    accentColor: '#38bdf8',
    floorTile: TileKind.GODLAND_ASH,
    wallTile: TileKind.NEXUS_BORDER,
    altarTile: TileKind.NEXUS_DAIS,
    pillarSprite: 'prop_obsidian',
    mobKind: 'sanctum_acolyte',
    mobName: 'Astral Zealot',
    bossKind: 'sanctum_archon',
    bossName: 'High Archon Solarius',
    goldMin: 200,
    goldMax: 290,
  },
  RAID_CITADEL: {
    mapId: 'RAID_CITADEL',
    label: 'Crimson Citadel',
    biomeCode: 4,
    biomeZone: 'GODLANDS',
    keyItemId: 'raid_key_citadel',
    keyName: 'Crimson Citadel Raid Key',
    doorSpriteId: 'door_raid_citadel',
    recommendedLevel: 20,
    difficulty: 6,
    isRaid: true,
    accentColor: '#f43f5e',
    floorTile: TileKind.FORTRESS_FLOOR,
    wallTile: TileKind.FORTRESS_WALL,
    altarTile: TileKind.FORTRESS_ALTAR,
    pillarSprite: 'prop_hell_brazier',
    mobKind: 'raid_crimson_guard',
    mobName: 'Crimson Sentinel',
    bossKind: 'raid_crimson_overlord',
    bossName: 'Crimson Overlord Ignis',
    goldMin: 450,
    goldMax: 750,
  },
};

export function isDungeonMapId(id: MapId): boolean {
  return id.startsWith('DUNGEON_') || id.startsWith('RAID_');
}

export function isRaidMapId(id: MapId): boolean {
  return id.startsWith('RAID_');
}

export interface DungeonSpawnPoint {
  roomIndex: number;
  x: number;
  y: number;
  isBoss: boolean;
}

export interface GameMap {
  id: MapId;
  size: number;
  tiles: Uint8Array;
  biomes: Uint8Array; // 0=NEXUS, 1=BEACH, 2=LOWLANDS, 3=HIGHLANDS, 4=GODLANDS, 5=TUTORIAL
  solid: Uint8Array;
  explored: Uint8Array;
  props: WorldProp[];
  propIndex: Int32Array;
  portalX: number; // world px
  portalY: number; // world px
  extraPortals: WorldPortal[];
  npcs: WorldNpc[];
  spawnX: number; // world px
  spawnY: number; // world px
  fountains: { x: number; y: number }[];
  fortresses: FortressInfo[];
  dungeonDoors?: DungeonDoor[];
  worldChests?: WorldChest[];
  worldNodes?: WorldGatherNode[];
  breakableWalls?: BreakableWall[];
  bossChestTile?: { x: number; y: number };
  worldBossGate?: { x: number; y: number };
  worldBossGates?: Partial<
    Record<
      WorldBossId,
      { x: number; y: number; label: string; arenaName: string; biomeName: string }
    >
  >;
  worldBossId?: WorldBossId;
  arenaGateTiles?: { tx: number; ty: number }[];
  seed?: number;
  dungeonSpawns?: DungeonSpawnPoint[];
}

function buildPropIndex(size: number, props: WorldProp[]): Int32Array {
  const index = new Int32Array(size * size);
  index.fill(-1);
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.x >= 0 && p.y >= 0 && p.x < size && p.y < size) {
      index[p.y * size + p.x] = i;
    }
  }
  return index;
}

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, seed: number): number {
  return (
    0.55 * smoothNoise(x, y, seed) +
    0.30 * smoothNoise(x * 2.1, y * 2.1, seed + 17) +
    0.15 * smoothNoise(x * 4.3, y * 4.3, seed + 53)
  );
}

export function biomeCodeToZone(code: number): ZoneId {
  switch (code) {
    case 0:
      return 'NEXUS';
    case 1:
      return 'BEACH';
    case 2:
      return 'LOWLANDS';
    case 3:
      return 'HIGHLANDS';
    case 4:
      return 'GODLANDS';
    case 5:
      return 'TUTORIAL';
    default:
      return 'GODLANDS';
  }
}

export function createTutorialMap(): GameMap {
  const size = 80;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  const props: WorldProp[] = [];

  tiles.fill(TileKind.VOID);
  biomes.fill(5);
  solid.fill(1);

  const carveRect = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * size + x;
        tiles[idx] = TileKind.TUTORIAL_FLOOR;
        solid[idx] = 0;
      }
    }
  };

  const paintRunnerH = (x0: number, x1: number, y: number) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      const idx = y * size + x;
      if (solid[idx] === 0) tiles[idx] = TileKind.NEXUS_CARPET;
    }
  };
  const paintRunnerV = (x: number, y0: number, y1: number) => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
      const idx = y * size + x;
      if (solid[idx] === 0) tiles[idx] = TileKind.NEXUS_CARPET;
    }
  };

  // === Winding Non-Linear Tutorial Crypt Layout (80x80) ===
  // 1) Entrance Chamber (southwest)
  carveRect(6, 54, 14, 62);
  // Hall 1 heading NORTH (breakable barricade teaches shooting walls)
  carveRect(9, 49, 11, 53);
  // 2) West Hall (slime skirmish #1)
  carveRect(6, 37, 16, 48);
  // Hall 2 winding further NORTH
  carveRect(9, 26, 12, 36);
  // 3) Upper Gallery curving EAST (slime skirmish #2 + side branch to Secret Alcove)
  carveRect(9, 18, 26, 25);
  // Secret Alcove branch NORTH off Upper Gallery (sealed behind breakable cracked walls)
  carveRect(17, 16, 19, 17);
  carveRect(15, 10, 21, 15);
  // Optional eastern dead-end lookout alcove off Upper Gallery for exploration flavor
  carveRect(27, 20, 31, 23);
  // Hall 3 switchback turning SOUTH
  carveRect(23, 26, 26, 39);
  // 4) Lower Central Junction (slime skirmish #3)
  carveRect(21, 40, 35, 50);
  // Small southern reliquary nook off Lower Central Junction
  carveRect(27, 51, 29, 53);
  carveRect(25, 54, 31, 57);
  // Hall 4 twisting EAST then NORTH into the Midway Elite wing
  carveRect(36, 44, 45, 47);
  carveRect(42, 32, 45, 43);
  // 5) Vanguard Vault (Midway Elite room + guard slimes)
  carveRect(37, 20, 50, 31);
  // Hall 5 Grand Approach winding EAST then SOUTH into the huge Demi-Boss Sanctum
  carveRect(51, 24, 63, 26);
  carveRect(61, 27, 63, 35);
  // 6) Grand Sanctum Arena (MASSIVE 24x23 Demi-Boss chamber + exit portal)
  carveRect(50, 36, 73, 58);

  // Subtle carpet runners guiding through the winding corridors
  paintRunnerV(10, 58, 22);
  paintRunnerH(10, 24, 22);
  paintRunnerV(24, 22, 45);
  paintRunnerH(24, 43, 45);
  paintRunnerV(43, 45, 25);
  paintRunnerH(43, 62, 25);
  paintRunnerV(62, 25, 55);

  // Border walls around all carved floor tiles
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      if (tiles[idx] !== TileKind.VOID) continue;
      let touchesFloor = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nIdx = (y + dy) * size + (x + dx);
          const nt = tiles[nIdx];
          if (nt === TileKind.TUTORIAL_FLOOR || nt === TileKind.NEXUS_CARPET) {
            touchesFloor = true;
          }
        }
      }
      if (touchesFloor) {
        tiles[idx] = TileKind.TUTORIAL_WALL;
        solid[idx] = 1;
      }
    }
  }

  // Breakable Cracked Walls:
  // 1) Barricade in Hall 1 heading north (teaches shooting walls down)
  // 2) Seal into Secret Treasure Alcove north of Upper Gallery
  const breakableWalls: BreakableWall[] = [];
  let nextWallId = 1;
  const addBreakableWall = (tx: number, ty: number, hp: number, hintText?: string) => {
    const idx = ty * size + tx;
    const floorTile = tiles[idx];
    solid[idx] = 1;
    breakableWalls.push({
      id: nextWallId++,
      tx,
      ty,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      hp,
      maxHp: hp,
      floorTile,
      spriteId: 'prop_cracked_wall',
      broken: false,
      hintText,
    });
  };

  addBreakableWall(9, 51, 65);
  addBreakableWall(10, 51, 65, 'SHOOT WALL TO BREAK');
  addBreakableWall(11, 51, 65);

  addBreakableWall(17, 17, 80);
  addBreakableWall(18, 17, 80, 'SECRET TREASURE');
  addBreakableWall(19, 17, 80);

  const worldChests: WorldChest[] = [
    {
      id: 9001,
      mapId: 'TUTORIAL',
      zone: 'TUTORIAL',
      x: 18.5 * TILE_SIZE,
      y: 12.5 * TILE_SIZE,
      kind: 'world',
      minGold: 25,
      maxGold: 45,
      opened: false,
      respawnAtMs: 0,
      label: 'Hidden Gold Treasure Chest',
    },
  ];

  // Decorative cover pillars & braziers throughout the winding halls & massive Sanctum
  const pillars: [number, number][] = [
    // West Hall
    [8, 40],
    [14, 40],
    [8, 46],
    [14, 46],
    // Upper Gallery
    [13, 20],
    [22, 20],
    // Lookout & Reliquary flavor rocks
    [30, 21],
    [26, 56],
    [30, 56],
    // Lower Central Junction
    [24, 42],
    [32, 42],
    [24, 48],
    [32, 48],
    // Vanguard Vault (Midway Elite)
    [39, 22],
    [48, 22],
    [39, 29],
    [48, 29],
    // Grand Sanctum Arena (Demi-Boss cover ring)
    [54, 40],
    [69, 40],
    [54, 53],
    [69, 53],
    [56, 46],
    [67, 46],
    [58, 40],
    [66, 40],
  ];
  for (const [px, py] of pillars) {
    props.push({ x: px, y: py, spriteId: 'prop_rock', solid: true, radius: 12 });
    solid[py * size + px] = 1;
  }

  // Sanctum flanking braziers for dramatic demi-boss atmosphere
  const braziers: [number, number][] = [
    [59, 37],
    [65, 37],
    [59, 55],
    [64, 55],
    [52, 46],
    [71, 46],
  ];
  for (const [bx, by] of braziers) {
    props.push({ x: bx, y: by, spriteId: 'prop_brazier', solid: true, radius: 11 });
    solid[by * size + bx] = 1;
  }

  const npcs: WorldNpc[] = [
    {
      id: 'npc_tutorial_guide',
      name: 'Elder Rowan',
      title: 'REALM GUIDE',
      x: 11.5 * TILE_SIZE,
      y: 55.5 * TILE_SIZE,
      spriteId: 'npc_quest_guide',
      actionId: 'quest_tutorial_start',
      prompt: 'Press [F] or Click to Speak with Elder Rowan',
      accentColor: '#facc15',
      questId: 'tutorial_awakening',
    },
  ];

  // Seal the Grand Sanctum Demi-Boss entrance (Hall 5 -> Arena at y=35, x=61..63) until all other foes are slain
  const arenaGateTiles: { tx: number; ty: number }[] = [
    { tx: 61, ty: 35 },
    { tx: 62, ty: 35 },
    { tx: 63, ty: 35 },
  ];
  for (const gt of arenaGateTiles) {
    solid[gt.ty * size + gt.tx] = 1;
  }

  return {
    id: 'TUTORIAL',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: 61.5 * TILE_SIZE,
    portalY: 55.5 * TILE_SIZE,
    extraPortals: [],
    npcs,
    spawnX: 8.5 * TILE_SIZE,
    spawnY: 58.5 * TILE_SIZE,
    fountains: [],
    fortresses: [],
    worldChests,
    breakableWalls,
    arenaGateTiles,
  };
}

export function createCrateRoomMap(): GameMap {
  const size = 32;
  const cx = 16;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;
      if (x < 4 || x > 28 || y < 5 || y > 26) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (x === 4 || x === 28 || y === 5 || y === 26) {
        tiles[idx] = TileKind.HOUSING_WALL_GOLD;
        solid[idx] = 1;
      } else if (
        // 5 Crate Display Dais Pedestals arranged in a grand arc
        (Math.abs(x - 8) <= 1 && Math.abs(y - 13) <= 1) ||
        (Math.abs(x - 12) <= 1 && Math.abs(y - 10) <= 1) ||
        (Math.abs(x - 16) <= 1 && Math.abs(y - 9) <= 1) ||
        (Math.abs(x - 20) <= 1 && Math.abs(y - 10) <= 1) ||
        (Math.abs(x - 24) <= 1 && Math.abs(y - 13) <= 1)
      ) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (
        (Math.abs(x - cx) <= 1 && y >= 11 && y <= 23) ||
        (Math.abs(y - 15) <= 1 && x >= 8 && x <= 24)
      ) {
        tiles[idx] = TileKind.HOUSING_CITADEL_RUG;
      } else {
        tiles[idx] = TileKind.HOUSING_CITADEL_FLOOR;
      }
    }
  }

  const decor: [number, number, string, boolean][] = [
    [6, 7, 'prop_brazier', true],
    [26, 7, 'prop_brazier', true],
    [6, 24, 'prop_brazier', true],
    [26, 24, 'prop_brazier', true],
    [10, 7, 'prop_gold_pillar', true],
    [22, 7, 'prop_gold_pillar', true],
    [9, 19, 'prop_gold_pillar', true],
    [23, 19, 'prop_gold_pillar', true],
    [14, 7, 'prop_banner', true],
    [18, 7, 'prop_banner', true],
    [6, 17, 'prop_bookshelf', true],
    [26, 17, 'prop_bookshelf', true],
  ];
  for (const [dx, dy, spriteId, isSolid] of decor) {
    props.push({ x: dx, y: dy, spriteId, solid: isSolid, radius: 11 });
    if (isSolid) solid[dy * size + dx] = 1;
  }

  return {
    id: 'CASINO',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (cx + 0.5) * TILE_SIZE,
    portalY: 23.5 * TILE_SIZE,
    extraPortals: [],
    npcs: [
      {
        id: 'npc_crate_keeper',
        name: 'Vaultmaster Locke',
        title: 'CRATE OPENING VAULT',
        x: (cx + 0.5) * TILE_SIZE,
        y: 14.5 * TILE_SIZE,
        spriteId: 'npc_crate_keeper',
        actionId: 'crate_keeper',
        prompt: 'Press [F] or Click to Open Crate Room Vault',
        accentColor: '#facc15',
      },
      {
        id: 'crate_station_cove',
        name: 'Pirate Cove Crate',
        title: 'TIER I CRATE · COVE KEY',
        x: 8.5 * TILE_SIZE,
        y: 13.5 * TILE_SIZE,
        spriteId: 'prop_crate_cove',
        actionId: 'crate_cove',
        prompt: 'Press [F] or Click to Open Pirate Cove Crate',
        accentColor: '#2dd4bf',
      },
      {
        id: 'crate_station_crypt',
        name: 'Undead Crypt Crate',
        title: 'TIER II CRATE · CRYPT KEY',
        x: 12.5 * TILE_SIZE,
        y: 10.5 * TILE_SIZE,
        spriteId: 'prop_crate_crypt',
        actionId: 'crate_crypt',
        prompt: 'Press [F] or Click to Open Undead Crypt Crate',
        accentColor: '#c084fc',
      },
      {
        id: 'crate_station_lair',
        name: 'Venomous Lair Crate',
        title: 'TIER III CRATE · LAIR KEY',
        x: 16.5 * TILE_SIZE,
        y: 9.5 * TILE_SIZE,
        spriteId: 'prop_crate_lair',
        actionId: 'crate_lair',
        prompt: 'Press [F] or Click to Open Venomous Lair Crate',
        accentColor: '#4ade80',
      },
      {
        id: 'crate_station_forge',
        name: 'Molten Forge Crate',
        title: 'TIER IV CRATE · FORGE KEY',
        x: 20.5 * TILE_SIZE,
        y: 10.5 * TILE_SIZE,
        spriteId: 'prop_crate_forge',
        actionId: 'crate_forge',
        prompt: 'Press [F] or Click to Open Molten Forge Crate',
        accentColor: '#fb923c',
      },
      {
        id: 'crate_station_sanctum',
        name: 'Astral Sanctum Crate',
        title: 'TIER V CRATE · SANCTUM KEY',
        x: 24.5 * TILE_SIZE,
        y: 13.5 * TILE_SIZE,
        spriteId: 'prop_crate_sanctum',
        actionId: 'crate_sanctum',
        prompt: 'Press [F] or Click to Open Astral Sanctum Crate',
        accentColor: '#38bdf8',
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: 20.5 * TILE_SIZE,
    fountains: [],
    fortresses: [],
  };
}

export const createCasinoMap = createCrateRoomMap;

export function createNexusMap(): GameMap {
  const size = NEXUS_SIZE;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];
  const fountains: { x: number; y: number }[] = [];

  const cx = Math.floor(size / 2); // 22
  const cy = Math.floor(size / 2); // 22

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;

      const dx = Math.abs(x - cx);
      const dy = Math.abs(y - cy);
      const octDist = dx + dy;

      // Grand Octagonal Citadel outer silhouette
      if (dx >= 17 || dy >= 17 || octDist >= 29) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (dx === 16 || dy === 16 || octDist === 28) {
        tiles[idx] = TileKind.NEXUS_BORDER;
        solid[idx] = 1;
      } else if (
        // North Realm Portal Dais
        (dx <= 3 && y >= cy - 12 && y <= cy - 8) ||
        // NW Vault Portal Dais
        (Math.abs(x - (cx - 9)) <= 2 && Math.abs(y - (cy - 5)) <= 2) ||
        // NE Auction House Portal Dais
        (Math.abs(x - (cx + 9)) <= 2 && Math.abs(y - (cy - 5)) <= 2) ||
        // SW Personal Housing Portal Dais
        (Math.abs(x - (cx - 9)) <= 2 && Math.abs(y - (cy + 6)) <= 2) ||
        // SE Profession Hall Portal Dais (underneath Auction House, opposite Personal Housing)
        (Math.abs(x - (cx + 9)) <= 2 && Math.abs(y - (cy + 6)) <= 2) ||
        // South Casino Lounge Portal Dais (very south of Nexus)
        (dx <= 2 && y >= cy + 12 && y <= cy + 15) ||
        // Central Spawn Sanctuary Medallion
        (dx <= 3 && Math.abs(y - (cy + 3)) <= 3 && dx + Math.abs(y - (cy + 3)) <= 4) ||
        // Quick-Sell Merchant Plaza Pad
        (x >= cx - 5 && x <= cx - 2 && y >= cy && y <= cy + 2) ||
        // Hall of Legends Leaderboard Plaza Pad (Opposite Quick-Sell Shop)
        (x >= cx + 2 && x <= cx + 5 && y >= cy && y <= cy + 2) ||
        // Commander Vael Quest Post Dais (south of Southern Wing carpet, spaced clear of Quick-Sell)
        (x >= cx - 4 && x <= cx - 2 && y >= cy + 7 && y <= cy + 9) ||
        // West Royal Bank Entrance Dais Apron
        (x >= cx - 15 && x <= cx - 11 && y >= cy - 1 && y <= cy + 2)
      ) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (
        // Main Royal Carpet Avenue (North-South down to Casino Dais)
        (dx <= 1 && y >= cy - 9 && y <= cy + 12) ||
        // Cross Avenue toward Vault & Auction portals
        (Math.abs(y - (cy - 5)) <= 1 && x >= cx - 8 && x <= cx + 8) ||
        // Southern Wing Walkway toward Personal Housing & Profession Hall
        (Math.abs(y - (cy + 6)) <= 1 && x >= cx - 8 && x <= cx + 8) ||
        // West Walkway leading into the Royal Bank entrance
        (y >= cy && y <= cy + 1 && x >= cx - 11 && x <= cx - 6)
      ) {
        tiles[idx] = TileKind.NEXUS_CARPET;
      } else if (x >= cx + 8 && x <= cx + 14 && y >= cy - 1 && y <= cy + 2) {
        // East Combat Training Yard (shifted clear of SE Profession Hall portal)
        tiles[idx] =
          x === cx + 8 || x === cx + 14 || y === cy - 1 || y === cy + 2
            ? TileKind.NEXUS_DAIS
            : TileKind.NEXUS_STONE;
      } else {
        tiles[idx] = TileKind.NEXUS_STONE;
      }
    }
  }

  // Healing fountains flanking the northern avenue
  const fountainPositions = [
    { x: cx - 4, y: cy - 2 },
    { x: cx + 4, y: cy - 2 },
  ];
  for (const fp of fountainPositions) {
    props.push({ x: fp.x, y: fp.y, spriteId: 'prop_fountain', solid: true, radius: 13 });
    solid[fp.y * size + fp.x] = 1;
    fountains.push({ x: (fp.x + 0.5) * TILE_SIZE, y: (fp.y + 0.5) * TILE_SIZE });
  }

  // Quick-Sell Merchant Stall right behind Merchant Barnaby
  props.push({ x: cx - 4, y: cy, spriteId: 'prop_stall', solid: true, radius: 12 });
  solid[cy * size + (cx - 4)] = 1;

  // Grand Marble Pillars framing the Realm dais, side portal alcoves & spawn
  const pillars = [
    [cx - 3, cy - 8],
    [cx + 3, cy - 8],
    [cx - 3, cy - 12],
    [cx + 3, cy - 12],
    [cx - 11, cy - 7],
    [cx - 7, cy - 7],
    [cx + 7, cy - 7],
    [cx + 11, cy - 7],
    [cx - 11, cy + 8],
    [cx - 7, cy + 8],
    [cx + 7, cy + 8],
    [cx + 11, cy + 8],
    [cx - 4, cy + 6],
    [cx + 4, cy + 6],
    [cx - 15, cy - 1],
    [cx - 15, cy + 2],
  ];
  for (const [px, py] of pillars) {
    props.push({ x: px, y: py, spriteId: 'prop_pillar', solid: true, radius: 12 });
    solid[py * size + px] = 1;
  }

  // Sanctuary Braziers
  const braziers = [
    [cx - 2, cy - 10],
    [cx + 2, cy - 10],
    [cx - 2, cy + 1],
    [cx + 2, cy + 1],
    [cx - 2, cy + 6],
    [cx + 2, cy + 6],
    [cx - 11, cy - 3],
    [cx + 11, cy - 3],
    [cx - 11, cy + 4],
    [cx + 11, cy + 4],
    [cx - 3, cy + 13],
    [cx + 3, cy + 13],
    [cx - 12, cy - 1],
    [cx - 12, cy + 2],
  ];
  for (const [bx, by] of braziers) {
    props.push({ x: bx, y: by, spriteId: 'prop_brazier', solid: true, radius: 11 });
    solid[by * size + bx] = 1;
  }

  // Royal Banners & Courtyard Flora
  const banners = [
    [cx - 1, cy - 13],
    [cx + 1, cy - 13],
    [cx - 9, cy - 8],
    [cx + 9, cy - 8],
  ];
  for (const [bx, by] of banners) {
    props.push({ x: bx, y: by, spriteId: 'prop_banner', solid: true, radius: 10 });
    solid[by * size + bx] = 1;
  }

  const gardenProps: [number, number, string, boolean][] = [
    [cx - 13, cy - 9, 'prop_pine', true],
    [cx + 13, cy - 9, 'prop_pine', true],
    [cx - 13, cy + 10, 'prop_pine', true],
    [cx - 5, cy - 11, 'prop_bush', false],
    [cx + 5, cy - 11, 'prop_bush', false],
    [cx - 5, cy + 10, 'prop_flower', false],
    [cx + 5, cy + 10, 'prop_flower', false],
  ];
  for (const [gx, gy, spriteId, isSolid] of gardenProps) {
    props.push({ x: gx, y: gy, spriteId, solid: isSolid, radius: 10 });
    if (isSolid) solid[gy * size + gx] = 1;
  }

  const portalTileX = cx;
  const portalTileY = cy - 10;

  const extraPortals: WorldPortal[] = [
    {
      id: 'portal_vault',
      x: (cx - 9 + 0.5) * TILE_SIZE,
      y: (cy - 5 + 0.5) * TILE_SIZE,
      label: 'VAULT PORTAL',
      targetMapId: 'VAULT',
      spritePrefix: 'prop_portal_vault',
      color: '#fbbf24',
      glowColor: 'rgba(245, 158, 11, 0.25)',
    },
    {
      id: 'portal_auction',
      x: (cx + 9 + 0.5) * TILE_SIZE,
      y: (cy - 5 + 0.5) * TILE_SIZE,
      label: 'AUCTION HOUSE',
      targetMapId: 'AUCTION',
      spritePrefix: 'prop_portal_auction',
      color: '#c084fc',
      glowColor: 'rgba(168, 85, 247, 0.25)',
    },
    {
      id: 'portal_housing',
      x: (cx - 9 + 0.5) * TILE_SIZE,
      y: (cy + 6 + 0.5) * TILE_SIZE,
      label: 'PERSONAL HOUSING',
      targetMapId: 'HOUSING',
      spritePrefix: 'prop_portal_housing',
      color: '#34d399',
      glowColor: 'rgba(16, 185, 129, 0.25)',
    },
    {
      id: 'portal_professions',
      x: (cx + 9 + 0.5) * TILE_SIZE,
      y: (cy + 6 + 0.5) * TILE_SIZE,
      label: 'PROFESSION HALL',
      targetMapId: 'PROFESSIONS',
      spritePrefix: 'prop_portal_professions',
      color: '#facc15',
      glowColor: 'rgba(250, 204, 21, 0.22)',
    },
    {
      id: 'portal_casino',
      x: (cx + 0.5) * TILE_SIZE,
      y: (cy + 14 + 0.5) * TILE_SIZE,
      label: 'CRATE ROOM',
      targetMapId: 'CASINO',
      spritePrefix: 'prop_portal_casino',
      color: '#facc15',
      glowColor: 'rgba(250, 204, 21, 0.28)',
    },
    {
      id: 'portal_bank',
      x: (cx - 14.5) * TILE_SIZE,
      y: (cy + 1.0) * TILE_SIZE,
      label: 'ROYAL BANK',
      targetMapId: 'BANK',
      spritePrefix: 'prop_portal_bank',
      color: '#34d399',
      glowColor: 'rgba(16, 185, 129, 0.28)',
    },
  ];

  const npcs: WorldNpc[] = [
    {
      id: 'npc_quick_sell',
      name: 'Barnaby',
      title: 'QUICK SELL SHOP',
      x: (cx - 3.5) * TILE_SIZE,
      y: (cy + 1.5) * TILE_SIZE,
      spriteId: 'npc_merchant',
      actionId: 'quick_sell',
      prompt: 'Press [F] or Click to Open Quick Sell Shop',
      accentColor: '#facc15',
    },
    {
      id: 'npc_leaderboard',
      name: 'Hall of Legends',
      title: 'LEADERBOARD SIGN',
      x: (cx + 4.5) * TILE_SIZE,
      y: (cy + 1.5) * TILE_SIZE,
      spriteId: 'prop_leaderboard_sign',
      actionId: 'leaderboard',
      prompt: 'Press [F] or Click to View Realms Leaderboard',
      accentColor: '#facc15',
    },
    {
      id: 'npc_quest_commander',
      name: 'Commander Vael',
      title: 'NEXUS COMMANDER',
      x: (cx - 3.0) * TILE_SIZE,
      y: (cy + 8.0) * TILE_SIZE,
      spriteId: 'npc_quest_commander',
      actionId: 'quest_nexus_turnin',
      prompt: 'Press [F] or Click to Speak with Commander Vael',
      accentColor: '#facc15',
      questId: 'tutorial_awakening',
    },
  ];

  return {
    id: 'NEXUS',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (portalTileX + 0.5) * TILE_SIZE,
    portalY: (portalTileY + 0.5) * TILE_SIZE,
    extraPortals,
    npcs,
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: (cy + 3.5) * TILE_SIZE,
    fountains,
    fortresses: [],
  };
}

export function createVaultMap(): GameMap {
  const size = 28;
  const cx = 14;
  const cy = 14;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;
      if (x < 6 || x > 22 || y < 6 || y > 22) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (x === 6 || x === 22 || y === 6 || y === 22) {
        tiles[idx] = TileKind.NEXUS_BORDER;
        solid[idx] = 1;
      } else if (Math.abs(x - cx) <= 2 && y >= 8 && y <= 12) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (Math.abs(x - cx) <= 1 && y >= 11 && y <= 20) {
        tiles[idx] = TileKind.NEXUS_CARPET;
      } else {
        tiles[idx] = TileKind.NEXUS_STONE;
      }
    }
  }

  const braziers: [number, number][] = [
    [11, 9],
    [17, 9],
    [11, 19],
    [17, 19],
  ];
  for (const [bx, by] of braziers) {
    props.push({ x: bx, y: by, spriteId: 'prop_brazier', solid: true, radius: 11 });
    solid[by * size + bx] = 1;
  }

  return {
    id: 'VAULT',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (cx + 0.5) * TILE_SIZE,
    portalY: 20.5 * TILE_SIZE,
    extraPortals: [],
    npcs: [
      {
        id: 'npc_vault_keeper',
        name: 'Keeper Aldric',
        title: 'UNIVERSAL VAULT',
        x: (cx + 0.5) * TILE_SIZE,
        y: 9.5 * TILE_SIZE,
        spriteId: 'npc_vault',
        actionId: 'vault',
        prompt: 'Press [F] or Click to Open Universal Vault',
        accentColor: '#fbbf24',
      },
      {
        id: 'vault_chest_1',
        name: 'Vault Chest I',
        title: 'STARTER CHEST 1 OF 4',
        x: 10.5 * TILE_SIZE,
        y: 12.5 * TILE_SIZE,
        spriteId: 'prop_chest',
        actionId: 'vault',
        prompt: 'Press [F] or Click to Open Vault Chest I',
        accentColor: '#fbbf24',
      },
      {
        id: 'vault_chest_2',
        name: 'Vault Chest II',
        title: 'STARTER CHEST 2 OF 4',
        x: 10.5 * TILE_SIZE,
        y: 15.5 * TILE_SIZE,
        spriteId: 'prop_chest',
        actionId: 'vault',
        prompt: 'Press [F] or Click to Open Vault Chest II',
        accentColor: '#fbbf24',
      },
      {
        id: 'vault_chest_3',
        name: 'Vault Chest III',
        title: 'STARTER CHEST 3 OF 4',
        x: 18.5 * TILE_SIZE,
        y: 12.5 * TILE_SIZE,
        spriteId: 'prop_chest',
        actionId: 'vault',
        prompt: 'Press [F] or Click to Open Vault Chest III',
        accentColor: '#fbbf24',
      },
      {
        id: 'vault_chest_4',
        name: 'Vault Chest IV',
        title: 'STARTER CHEST 4 OF 4',
        x: 18.5 * TILE_SIZE,
        y: 15.5 * TILE_SIZE,
        spriteId: 'prop_chest',
        actionId: 'vault',
        prompt: 'Press [F] or Click to Open Vault Chest IV',
        accentColor: '#fbbf24',
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: 18.5 * TILE_SIZE,
    fountains: [],
    fortresses: [],
  };
}

export function createAuctionMap(): GameMap {
  const size = 30;
  const cx = 15;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;
      if (x < 5 || x > 25 || y < 6 || y > 24) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (x === 5 || x === 25 || y === 6 || y === 24) {
        tiles[idx] = TileKind.NEXUS_BORDER;
        solid[idx] = 1;
      } else if (Math.abs(x - cx) <= 3 && y >= 8 && y <= 12) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (Math.abs(x - cx) <= 1 && y >= 11 && y <= 21) {
        tiles[idx] = TileKind.NEXUS_CARPET;
      } else {
        tiles[idx] = TileKind.NEXUS_STONE;
      }
    }
  }

  const pillars: [number, number][] = [
    [10, 10],
    [20, 10],
    [10, 15],
    [20, 15],
    [10, 20],
    [20, 20],
  ];
  for (const [px, py] of pillars) {
    props.push({ x: px, y: py, spriteId: 'prop_pillar', solid: true, radius: 12 });
    solid[py * size + px] = 1;
  }

  const braziers: [number, number][] = [
    [12, 9],
    [18, 9],
    [13, 19],
    [17, 19],
  ];
  for (const [bx, by] of braziers) {
    props.push({ x: bx, y: by, spriteId: 'prop_brazier', solid: true, radius: 11 });
    solid[by * size + bx] = 1;
  }

  return {
    id: 'AUCTION',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (cx + 0.5) * TILE_SIZE,
    portalY: 21.5 * TILE_SIZE,
    extraPortals: [],
    npcs: [
      {
        id: 'npc_auctioneer',
        name: 'Auctioneer Vance',
        title: 'AUCTION HOUSE',
        x: (cx + 0.5) * TILE_SIZE,
        y: 10.5 * TILE_SIZE,
        spriteId: 'npc_auctioneer',
        actionId: 'auction',
        prompt: 'Press [F] or Click to Open Auction House',
        accentColor: '#c084fc',
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: 19.5 * TILE_SIZE,
    fountains: [],
    fortresses: [],
  };
}

export function createBankMap(): GameMap {
  const size = 28;
  const cx = 14;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;
      if (x < 4 || x > 24 || y < 6 || y > 22) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (x === 4 || x === 24 || y === 6 || y === 22) {
        tiles[idx] = TileKind.NEXUS_BORDER;
        solid[idx] = 1;
      } else if (x >= 7 && x <= 21 && y >= 8 && y <= 11) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (
        (Math.abs(x - cx) <= 1 && y >= 11 && y <= 20) ||
        (y === 12 && x >= 8 && x <= 20)
      ) {
        tiles[idx] = TileKind.NEXUS_CARPET;
      } else {
        tiles[idx] = TileKind.NEXUS_STONE;
      }
    }
  }

  const pillars: [number, number][] = [
    [6, 13],
    [22, 13],
    [6, 18],
    [22, 18],
  ];
  for (const [px, py] of pillars) {
    props.push({ x: px, y: py, spriteId: 'prop_pillar', solid: true, radius: 12 });
    solid[py * size + px] = 1;
  }

  const braziers: [number, number][] = [
    [10, 9],
    [14, 9],
    [18, 9],
    [11, 19],
    [17, 19],
  ];
  for (const [bx, by] of braziers) {
    props.push({ x: bx, y: by, spriteId: 'prop_brazier', solid: true, radius: 11 });
    solid[by * size + bx] = 1;
  }

  const banners: [number, number][] = [
    [8, 7],
    [12, 7],
    [16, 7],
    [20, 7],
  ];
  for (const [bx, by] of banners) {
    props.push({ x: bx, y: by, spriteId: 'prop_banner', solid: true, radius: 10 });
    solid[by * size + bx] = 1;
  }

  const atmXs = [8, 12, 16, 20];
  const npcs: WorldNpc[] = atmXs.map((tx, i) => ({
    id: `bank_atm_${i + 1}`,
    name: `ATM #${i + 1}`,
    title: 'ROYAL BANK · 5%/4H',
    x: (tx + 0.5) * TILE_SIZE,
    y: 10.5 * TILE_SIZE,
    spriteId: 'prop_atm',
    actionId: 'bank',
    prompt: `Press [F] or Click to Use ATM #${i + 1} (5% Interest / 4h)`,
    accentColor: '#34d399',
  }));

  return {
    id: 'BANK',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (cx + 0.5) * TILE_SIZE,
    portalY: 20.5 * TILE_SIZE,
    extraPortals: [],
    npcs,
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: 17.5 * TILE_SIZE,
    fountains: [],
    fortresses: [],
  };
}

export function createHousingMap(housingTier = 1): GameMap {
  const tier = Math.max(1, Math.min(5, Math.round(housingTier)));
  const size = 34;
  const cx = 17;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];

  // Room dimensions expand with each tier!
  const halfW = tier === 1 ? 7 : tier === 2 ? 9 : tier === 3 ? 11 : tier === 4 ? 12 : 13;
  const minY = tier === 1 ? 9 : tier === 2 ? 7 : tier === 3 ? 6 : tier === 4 ? 5 : 4;
  const maxY = tier === 1 ? 23 : tier === 2 ? 25 : tier === 3 ? 26 : tier === 4 ? 27 : 28;
  const minX = cx - halfW;
  const maxX = cx + halfW;

  const wallTile =
    tier <= 2
      ? TileKind.TUTORIAL_WALL
      : tier === 3
      ? TileKind.HOUSING_WALL_STONE
      : tier === 4
      ? TileKind.HOUSING_WALL_ARCANE
      : TileKind.HOUSING_WALL_GOLD;

  const floorTile =
    tier <= 2
      ? TileKind.HOUSING_WOOD
      : tier === 3
      ? TileKind.HOUSING_COBBLE
      : tier === 4
      ? TileKind.HOUSING_ARCANE_FLOOR
      : TileKind.HOUSING_CITADEL_FLOOR;

  const rugTile =
    tier === 1
      ? TileKind.HOUSING_RUG
      : tier === 2 || tier === 3
      ? TileKind.HOUSING_ROYAL_RUG
      : tier === 4
      ? TileKind.HOUSING_ARCANE_RUG
      : TileKind.HOUSING_CITADEL_RUG;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;
      if (x < minX || x > maxX || y < minY || y > maxY) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (x === minX || x === maxX || y === minY || y === maxY) {
        tiles[idx] = wallTile;
        solid[idx] = 1;
      } else if (
        // Dais under central Alchemy Station in Tier 3+
        tier >= 3 &&
        Math.abs(x - cx) <= 2 &&
        y >= minY + 2 &&
        y <= minY + 5
      ) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (
        (tier === 1 && Math.abs(x - cx) <= 2 && Math.abs(y - 15) <= 2) ||
        (tier >= 2 &&
          ((Math.abs(x - cx) <= 1 && y >= minY + 4 && y <= maxY - 2) ||
            (Math.abs(y - 15) <= 1 && Math.abs(x - cx) <= halfW - 3)))
      ) {
        tiles[idx] = rugTile;
      } else {
        tiles[idx] = floorTile;
      }
    }
  }

  const decor: [number, number, string, boolean][] = [];
  if (tier === 1) {
    decor.push(
      [minX + 2, minY + 2, 'prop_brazier', true],
      [maxX - 2, minY + 2, 'prop_brazier', true],
      [minX + 2, maxY - 2, 'prop_flower', false],
      [maxX - 2, maxY - 2, 'prop_flower', false]
    );
  } else if (tier === 2) {
    decor.push(
      [minX + 2, minY + 2, 'prop_brazier', true],
      [maxX - 2, minY + 2, 'prop_brazier', true],
      [minX + 5, minY + 2, 'prop_bookshelf', true],
      [maxX - 5, minY + 2, 'prop_bookshelf', true],
      [minX + 2, maxY - 2, 'prop_oak_tree', true],
      [maxX - 2, maxY - 2, 'prop_oak_tree', true],
      [cx - 3, minY + 2, 'prop_banner', true],
      [cx + 3, minY + 2, 'prop_banner', true]
    );
  } else if (tier === 3) {
    decor.push(
      [minX + 2, minY + 2, 'prop_brazier', true],
      [maxX - 2, minY + 2, 'prop_brazier', true],
      [minX + 2, maxY - 2, 'prop_brazier', true],
      [maxX - 2, maxY - 2, 'prop_brazier', true],
      [cx - 4, minY + 3, 'prop_pillar', true],
      [cx + 4, minY + 3, 'prop_pillar', true],
      [cx - 4, maxY - 4, 'prop_pillar', true],
      [cx + 4, maxY - 4, 'prop_pillar', true],
      [minX + 5, minY + 2, 'prop_bookshelf', true],
      [maxX - 5, minY + 2, 'prop_bookshelf', true],
      [cx - 2, minY + 1, 'prop_banner', true],
      [cx + 2, minY + 1, 'prop_banner', true]
    );
  } else if (tier === 4) {
    decor.push(
      [minX + 2, minY + 2, 'prop_crystal_spire', true],
      [maxX - 2, minY + 2, 'prop_crystal_spire', true],
      [minX + 2, maxY - 2, 'prop_crystal_spire', true],
      [maxX - 2, maxY - 2, 'prop_crystal_spire', true],
      [cx - 5, minY + 3, 'prop_crystal_spire', true],
      [cx + 5, minY + 3, 'prop_crystal_spire', true],
      [cx - 4, maxY - 4, 'prop_brazier', true],
      [cx + 4, maxY - 4, 'prop_brazier', true],
      [minX + 4, 15, 'prop_bookshelf', true],
      [maxX - 4, 15, 'prop_bookshelf', true]
    );
  } else {
    // Tier 5 Sovereign Citadel
    decor.push(
      [minX + 2, minY + 2, 'prop_gold_pillar', true],
      [maxX - 2, minY + 2, 'prop_gold_pillar', true],
      [minX + 2, maxY - 2, 'prop_gold_pillar', true],
      [maxX - 2, maxY - 2, 'prop_gold_pillar', true],
      [cx - 5, minY + 3, 'prop_gold_pillar', true],
      [cx + 5, minY + 3, 'prop_gold_pillar', true],
      [cx - 5, maxY - 4, 'prop_gold_pillar', true],
      [cx + 5, maxY - 4, 'prop_gold_pillar', true],
      [cx - 3, minY + 2, 'prop_hell_brazier', true],
      [cx + 3, minY + 2, 'prop_hell_brazier', true],
      [cx - 3, maxY - 3, 'prop_hell_brazier', true],
      [cx + 3, maxY - 3, 'prop_hell_brazier', true],
      [minX + 4, minY + 5, 'prop_crystal_spire', true],
      [maxX - 4, minY + 5, 'prop_crystal_spire', true],
      [minX + 5, minY + 2, 'prop_bookshelf', true],
      [maxX - 5, minY + 2, 'prop_bookshelf', true]
    );
  }

  for (const [dx, dy, spriteId, isSolid] of decor) {
    if (dx > minX && dx < maxX && dy > minY && dy < maxY) {
      props.push({ x: dx, y: dy, spriteId, solid: isSolid, radius: 10 });
      if (isSolid) solid[dy * size + dx] = 1;
    }
  }

  const tierTitles = [
    'STARTER COTTAGE',
    'TIMBER MANOR',
    'STONEHOLD KEEP',
    'ARCANE ESTATE',
    'SOVEREIGN CITADEL',
  ];
  const tierColors = ['#fbbf24', '#34d399', '#38bdf8', '#e879f9', '#fde047'];
  const accent = tierColors[tier - 1] ?? '#34d399';
  const chestX = cx - Math.min(6, Math.max(4, halfW - 3));
  const petX = cx + Math.min(6, Math.max(4, halfW - 3));
  const archX = cx - 3;
  const portalY = maxY - 2;
  const spawnY = maxY - 4;
  const alchemyY = minY + 3;

  return {
    id: 'HOUSING',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (cx + 0.5) * TILE_SIZE,
    portalY: (portalY + 0.5) * TILE_SIZE,
    extraPortals: [],
    npcs: [
      {
        id: 'station_chest',
        name: 'Storage Chest',
        title: `HOMESTEAD VAULT · T${tier}`,
        x: (chestX + 0.5) * TILE_SIZE,
        y: 14.5 * TILE_SIZE,
        spriteId: `prop_chest_t${tier}`,
        actionId: 'housing_chest',
        prompt: 'Press [F] or Click to Open Storage Chest',
        accentColor: accent,
      },
      {
        id: 'station_potion',
        name: 'Potion Station',
        title: `ALCHEMY BENCH · ${tierTitles[tier - 1]}`,
        x: (cx + 0.5) * TILE_SIZE,
        y: (alchemyY + 0.5) * TILE_SIZE,
        spriteId: `prop_alchemy_t${tier}`,
        actionId: 'potion_station',
        prompt: 'Press [F] or Click to Use Potion Station',
        accentColor: '#34d399',
      },
      {
        id: 'station_pet',
        name: 'Pet Home',
        title: `PET SANCTUARY · T${tier}`,
        x: (petX + 0.5) * TILE_SIZE,
        y: 14.5 * TILE_SIZE,
        spriteId: `prop_pet_home_t${tier}`,
        actionId: 'pet_home',
        prompt: 'Press [F] or Click to Visit Pet Home',
        accentColor: '#f472b6',
      },
      {
        id: 'npc_housing_upgrade',
        name: 'Architect Bram',
        title: `ARCHITECT · ${tierTitles[tier - 1]}`,
        x: (archX + 0.5) * TILE_SIZE,
        y: (portalY - 1 + 0.5) * TILE_SIZE,
        spriteId: `npc_architect_t${tier}`,
        actionId: 'housing_upgrade',
        prompt: 'Press [F] or Click to Speak with Architect Bram',
        accentColor: accent,
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: (spawnY + 0.5) * TILE_SIZE,
    fountains: [],
    fortresses: [],
  };
}

export function createProfessionsMap(): GameMap {
  const size = 34;
  const cx = 17;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  explored.fill(1);
  const props: WorldProp[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      biomes[idx] = 0;
      if (x < 5 || x > 29 || y < 6 || y > 27) {
        tiles[idx] = TileKind.VOID;
        solid[idx] = 1;
      } else if (x === 5 || x === 29 || y === 6 || y === 27) {
        tiles[idx] = TileKind.NEXUS_BORDER;
        solid[idx] = 1;
      } else if (
        // Top 3 Active Trainer Alcoves (Mining, Woodcutting, Enchanting)
        (Math.abs(x - 10) <= 2 && Math.abs(y - 10) <= 2) ||
        (Math.abs(x - 17) <= 2 && Math.abs(y - 10) <= 2) ||
        (Math.abs(x - 24) <= 2 && Math.abs(y - 10) <= 2) ||
        // Lower 2 VIP Trainer Alcoves (Smithing, Fishing)
        (Math.abs(x - 10) <= 2 && Math.abs(y - 17) <= 2) ||
        (Math.abs(x - 24) <= 2 && Math.abs(y - 17) <= 2)
      ) {
        tiles[idx] = TileKind.NEXUS_DAIS;
      } else if (
        (Math.abs(x - cx) <= 1 && y >= 12 && y <= 24) ||
        (y >= 13 && y <= 14 && x >= 10 && x <= 24) ||
        (y >= 17 && y <= 18 && x >= 12 && x <= 22)
      ) {
        tiles[idx] = TileKind.NEXUS_CARPET;
      } else {
        tiles[idx] = TileKind.NEXUS_STONE;
      }
    }
  }

  const decor: [number, number, string, boolean][] = [
    [7, 8, 'prop_iron_vein', true],
    [13, 8, 'prop_pillar', true],
    [17, 7, 'prop_banner', true],
    [21, 8, 'prop_pillar', true],
    [27, 8, 'prop_alchemy', true],
    [7, 16, 'prop_brazier', true],
    [27, 16, 'prop_brazier', true],
    [13, 21, 'prop_brazier', true],
    [21, 21, 'prop_brazier', true],
    [8, 24, 'prop_oak_tree', true],
    [26, 24, 'prop_pine', true],
  ];
  for (const [dx, dy, spriteId, isSolid] of decor) {
    props.push({ x: dx, y: dy, spriteId, solid: isSolid, radius: 11 });
    if (isSolid) solid[dy * size + dx] = 1;
  }

  return {
    id: 'PROFESSIONS',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (cx + 0.5) * TILE_SIZE,
    portalY: 24.5 * TILE_SIZE,
    extraPortals: [],
    npcs: [
      {
        id: 'npc_prof_mining',
        name: 'Foreman Korin',
        title: 'MINING TRAINER',
        x: 10.5 * TILE_SIZE,
        y: 10.5 * TILE_SIZE,
        spriteId: 'npc_miner',
        actionId: 'prof_mining',
        prompt: 'Press [F] or Click to Train Mining with Foreman Korin',
        accentColor: '#38bdf8',
      },
      {
        id: 'npc_prof_woodcutting',
        name: 'Forester Lyra',
        title: 'WOODCUTTING TRAINER',
        x: 17.5 * TILE_SIZE,
        y: 10.5 * TILE_SIZE,
        spriteId: 'npc_woodcutter',
        actionId: 'prof_woodcutting',
        prompt: 'Press [F] or Click to Train Woodcutting with Forester Lyra',
        accentColor: '#4ade80',
      },
      {
        id: 'npc_prof_enchanting',
        name: 'Archmage Thalor',
        title: 'ENCHANTING TRAINER',
        x: 24.5 * TILE_SIZE,
        y: 10.5 * TILE_SIZE,
        spriteId: 'npc_enchanter',
        actionId: 'prof_enchanting',
        prompt: 'Press [F] or Click to Train Enchanting with Archmage Thalor',
        accentColor: '#c084fc',
      },
      {
        id: 'npc_prof_smithing',
        name: 'Master Forger Dorin',
        title: 'SMITHING (VIP LOCK)',
        x: 10.5 * TILE_SIZE,
        y: 17.5 * TILE_SIZE,
        spriteId: 'npc_smith',
        actionId: 'prof_smithing',
        prompt: 'Press [F] or Click to Inspect Smithing (VIP Lock)',
        accentColor: '#fb923c',
      },
      {
        id: 'npc_prof_fishing',
        name: 'Angler Marina',
        title: 'FISHING (VIP LOCK)',
        x: 24.5 * TILE_SIZE,
        y: 17.5 * TILE_SIZE,
        spriteId: 'npc_angler',
        actionId: 'prof_fishing',
        prompt: 'Press [F] or Click to Inspect Fishing (VIP Lock)',
        accentColor: '#22d3ee',
      },
    ],
    spawnX: (cx + 0.5) * TILE_SIZE,
    spawnY: 21.5 * TILE_SIZE,
    fountains: [],
    fortresses: [],
  };
}

export function createRealmMap(seed = Math.floor(Math.random() * 100000)): GameMap {
  const size = REALM_SIZE;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  const props: WorldProp[] = [];

  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = size * 0.46;

  // Pick a safe Beach spawn point on the southern coast
  let spawnTileX = Math.floor(cx);
  let spawnTileY = Math.floor(cy + maxRadius * 0.84);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const n = fbm(x * 0.018, y * 0.018, seed);
      const detail = fbm(x * 0.065, y * 0.065, seed + 301);

      const warpedDist = dist / maxRadius + (n - 0.5) * 0.22;

      if (warpedDist >= 0.96 || x <= 3 || y <= 3 || x >= size - 4 || y >= size - 4) {
        tiles[idx] = TileKind.WATER;
        biomes[idx] = 1;
        solid[idx] = 1;
      } else if (warpedDist >= 0.77) {
        tiles[idx] = TileKind.SAND;
        biomes[idx] = 1; // Beach
        if (detail > 0.75 && hash2D(x, y, seed + 9) > 0.84) {
          props.push({ x, y, spriteId: 'prop_palm', solid: true, radius: 11 });
          solid[idx] = 1;
        } else if (detail < 0.24 && hash2D(x, y, seed + 13) > 0.90) {
          props.push({ x, y, spriteId: 'prop_rock', solid: true, radius: 11 });
          solid[idx] = 1;
        }
      } else if (warpedDist >= 0.53) {
        biomes[idx] = 2; // Lowlands
        tiles[idx] = detail > 0.66 ? TileKind.LOWLAND_PATH : TileKind.LOWLAND_GRASS;
        if (detail > 0.76 && hash2D(x, y, seed + 21) > 0.86) {
          props.push({ x, y, spriteId: 'prop_pine', solid: true, radius: 11 });
          solid[idx] = 1;
        } else if (detail < 0.22 && hash2D(x, y, seed + 29) > 0.91) {
          props.push({ x, y, spriteId: 'prop_rock', solid: true, radius: 11 });
          solid[idx] = 1;
        }
      } else if (warpedDist >= 0.29) {
        biomes[idx] = 3; // Highlands
        tiles[idx] = detail > 0.64 ? TileKind.HIGHLAND_STONE : TileKind.HIGHLAND_GRASS;
        if (detail > 0.74 && hash2D(x, y, seed + 37) > 0.82) {
          props.push({ x, y, spriteId: 'prop_pine', solid: true, radius: 12 });
          solid[idx] = 1;
        } else if (detail < 0.25 && hash2D(x, y, seed + 43) > 0.87) {
          props.push({ x, y, spriteId: 'prop_rock', solid: true, radius: 12 });
          solid[idx] = 1;
        }
      } else {
        biomes[idx] = 4; // Godlands
        tiles[idx] = detail > 0.78 ? TileKind.GODLAND_LAVA : TileKind.GODLAND_ASH;
        if (detail < 0.22 && hash2D(x, y, seed + 59) > 0.85) {
          props.push({ x, y, spriteId: 'prop_obsidian', solid: true, radius: 12 });
          solid[idx] = 1;
        }
      }
    }
  }

  // Build 6 Godlands Fortresses (1 grand central citadel + 5 outer ring strongholds)
  const fortresses: FortressInfo[] = [];
  const fortressNames = [
    'Crimson Sanctum',
    'Obsidian Citadel',
    'Medusa Keep',
    'Beholder Bastion',
    'Ashen Fortress',
    'Dread Stronghold',
  ];
  const candidateCoords: { fx: number; fy: number; halfSize: number; name: string }[] = [
    {
      fx: Math.floor(cx + (hash2D(1, 2, seed + 700) - 0.5) * 14),
      fy: Math.floor(cy + (hash2D(3, 4, seed + 700) - 0.5) * 14),
      halfSize: 10,
      name: fortressNames[0],
    },
  ];
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5 + hash2D(i, 9, seed + 711) * 0.55;
    const rad = maxRadius * (0.14 + hash2D(i, 12, seed + 719) * 0.06);
    candidateCoords.push({
      fx: Math.floor(cx + Math.cos(ang) * rad),
      fy: Math.floor(cy + Math.sin(ang) * rad),
      halfSize: 8,
      name: fortressNames[i + 1],
    });
  }

  for (const cand of candidateCoords) {
    if (
      cand.fx - cand.halfSize < 12 ||
      cand.fy - cand.halfSize < 12 ||
      cand.fx + cand.halfSize >= size - 12 ||
      cand.fy + cand.halfSize >= size - 12
    ) {
      continue;
    }
    const tooClose = fortresses.some(
      (f) => Math.hypot(f.cx - cand.fx, f.cy - cand.fy) < f.halfSize + cand.halfSize + 18
    );
    if (tooClose) continue;

    fortresses.push({
      name: cand.name,
      cx: cand.fx,
      cy: cand.fy,
      halfSize: cand.halfSize,
    });
  }

  // Filter out random obstacles inside fortress footprints and around spawn
  const filteredProps = props.filter((p) => {
    if (Math.abs(p.x - spawnTileX) <= 2 && Math.abs(p.y - spawnTileY) <= 2) return false;
    for (const f of fortresses) {
      if (Math.abs(p.x - f.cx) <= f.halfSize + 2 && Math.abs(p.y - f.cy) <= f.halfSize + 2) {
        return false;
      }
    }
    return true;
  });

  // Carve fortress walls, gates, courtyards, central altars, and braziers
  for (const f of fortresses) {
    const hs = f.halfSize;
    for (let oy = -hs - 1; oy <= hs + 1; oy++) {
      for (let ox = -hs - 1; ox <= hs + 1; ox++) {
        const tx = f.cx + ox;
        const ty = f.cy + oy;
        const idx = ty * size + tx;
        const adx = Math.abs(ox);
        const ady = Math.abs(oy);

        // Approach ring right outside walls: flatten lava into walkable ash
        if (adx === hs + 1 || ady === hs + 1) {
          if (tiles[idx] === TileKind.GODLAND_LAVA) tiles[idx] = TileKind.GODLAND_ASH;
          solid[idx] = 0;
          continue;
        }

        const isWall = adx === hs || ady === hs;
        const isGate = (adx === hs && ady <= 1) || (ady === hs && adx <= 1);
        biomes[idx] = 4;

        if (isWall && !isGate) {
          tiles[idx] = TileKind.FORTRESS_WALL;
          solid[idx] = 1;
        } else if (adx <= 2 && ady <= 2) {
          tiles[idx] = TileKind.FORTRESS_ALTAR;
          solid[idx] = 0;
        } else {
          tiles[idx] = TileKind.FORTRESS_FLOOR;
          solid[idx] = 0;
        }
      }
    }

    // Corner Hellfire Braziers & Inner Altar Pillars
    const braziers: [number, number][] = [
      [f.cx - hs + 2, f.cy - hs + 2],
      [f.cx + hs - 2, f.cy - hs + 2],
      [f.cx - hs + 2, f.cy + hs - 2],
      [f.cx + hs - 2, f.cy + hs - 2],
    ];
    for (const [bx, by] of braziers) {
      filteredProps.push({ x: bx, y: by, spriteId: 'prop_hell_brazier', solid: true, radius: 11 });
      solid[by * size + bx] = 1;
    }

    const altarPillars: [number, number][] = [
      [f.cx - 3, f.cy - 3],
      [f.cx + 3, f.cy - 3],
      [f.cx - 3, f.cy + 3],
      [f.cx + 3, f.cy + 3],
    ];
    for (const [px, py] of altarPillars) {
      filteredProps.push({ x: px, y: py, spriteId: 'prop_obsidian', solid: true, radius: 12 });
      solid[py * size + px] = 1;
    }
  }

  // Spawn Random World Gold Chests and Dungeon Doors across Realm biomes
  const worldChests: WorldChest[] = [];
  const dungeonDoors: DungeonDoor[] = [];

  const findOpenBiomeTile = (
    targetBiome: number,
    seedOffset: number,
    minDistFromCenter = 0
  ): { tx: number; ty: number } | null => {
    for (let attempt = 0; attempt < 260; attempt++) {
      const rx = Math.floor(hash2D(attempt, seedOffset, seed + 881) * (size - 24)) + 12;
      const ry = Math.floor(hash2D(seedOffset, attempt, seed + 911) * (size - 24)) + 12;
      const idx = ry * size + rx;
      if (biomes[idx] !== targetBiome || solid[idx] !== 0) continue;
      if (tiles[idx] === TileKind.WATER || tiles[idx] === TileKind.GODLAND_LAVA) continue;
      if (Math.hypot(rx - spawnTileX, ry - spawnTileY) < 10) continue;
      if (minDistFromCenter > 0 && Math.hypot(rx - cx, ry - cy) < minDistFromCenter) continue;
      const tooCloseToFortress = fortresses.some(
        (f) => Math.abs(rx - f.cx) <= f.halfSize + 3 && Math.abs(ry - f.cy) <= f.halfSize + 3
      );
      if (tooCloseToFortress) continue;
      return { tx: rx, ty: ry };
    }
    return null;
  };

  const chestBands: { biome: number; zone: ZoneId; count: number; minG: number; maxG: number; label: string }[] = [
    { biome: 1, zone: 'BEACH', count: 8, minG: 2, maxG: 6, label: 'Washed-Up Chest' },
    { biome: 2, zone: 'LOWLANDS', count: 10, minG: 6, maxG: 14, label: 'Traveller Strongbox' },
    { biome: 3, zone: 'HIGHLANDS', count: 10, minG: 14, maxG: 28, label: 'Highland Coffer' },
    { biome: 4, zone: 'GODLANDS', count: 8, minG: 25, maxG: 52, label: 'Obsidian Treasure Chest' },
  ];

  let nextChestId = 1;
  for (const band of chestBands) {
    for (let i = 0; i < band.count; i++) {
      const spot = findOpenBiomeTile(band.biome, nextChestId * 17 + i);
      if (!spot) continue;
      const wx = (spot.tx + 0.5) * TILE_SIZE;
      const wy = (spot.ty + 0.5) * TILE_SIZE;
      if (worldChests.some((c) => Math.hypot(c.x - wx, c.y - wy) < 20 * TILE_SIZE)) continue;
      worldChests.push({
        id: nextChestId++,
        mapId: 'REALM',
        zone: band.zone,
        x: wx,
        y: wy,
        kind: 'world',
        minGold: band.minG,
        maxGold: band.maxG,
        opened: false,
        respawnAtMs: 0,
        label: band.label,
      });
    }
  }

  // Spawn Dungeon Doors frequently around matching Realm zones
  const doorPlan: { cfg: DungeonConfig; count: number }[] = [
    { cfg: DUNGEON_CONFIGS.DUNGEON_COVE, count: 6 },
    { cfg: DUNGEON_CONFIGS.DUNGEON_CRYPT, count: 6 },
    { cfg: DUNGEON_CONFIGS.DUNGEON_LAIR, count: 5 },
    { cfg: DUNGEON_CONFIGS.DUNGEON_FORGE, count: 4 },
    { cfg: DUNGEON_CONFIGS.DUNGEON_SANCTUM, count: 4 },
    { cfg: DUNGEON_CONFIGS.RAID_CITADEL, count: 3 },
  ];
  let doorSeq = 1;
  for (const plan of doorPlan) {
    const targetBiome =
      plan.cfg.mapId === 'DUNGEON_FORGE' ? 3 : plan.cfg.biomeCode;
    for (let i = 0; i < plan.count; i++) {
      const spot = findOpenBiomeTile(targetBiome, 4000 + doorSeq * 29 + i);
      if (!spot) continue;
      const wx = (spot.tx + 0.5) * TILE_SIZE;
      const wy = (spot.ty + 0.5) * TILE_SIZE;
      if (dungeonDoors.some((d) => Math.hypot(d.x - wx, d.y - wy) < 24 * TILE_SIZE)) continue;
      dungeonDoors.push({
        id: `door_${plan.cfg.mapId}_${doorSeq++}`,
        x: wx,
        y: wy,
        dungeonMapId: plan.cfg.mapId,
        label: plan.cfg.label,
        biomeZone: plan.cfg.biomeZone,
        keyItemId: plan.cfg.keyItemId,
        keyName: plan.cfg.keyName,
        spriteId: plan.cfg.doorSpriteId,
        openedUntilMs: 0,
        recommendedLevel: plan.cfg.recommendedLevel,
      });
    }
  }

  // Spawn gatherable Berry Bushes, Oak Trees, and Ore Veins across Realm biomes
  const worldNodes: WorldGatherNode[] = [];
  let nextNodeId = 1;
  const nodePlan: {
    biome: number;
    zone: ZoneId;
    kind: WorldGatherNode['kind'];
    spriteId: string;
    label: string;
    count: number;
    seedBase: number;
  }[] = [
    { biome: 1, zone: 'BEACH', kind: 'berry_wild', spriteId: 'prop_berry_bush_wild', label: 'Wild Berry Bush', count: 16, seedBase: 5100 },
    { biome: 2, zone: 'LOWLANDS', kind: 'berry_wild', spriteId: 'prop_berry_bush_wild', label: 'Wild Berry Bush', count: 14, seedBase: 5300 },
    { biome: 2, zone: 'LOWLANDS', kind: 'berry_sun', spriteId: 'prop_berry_bush_sun', label: 'Sun Berry Bush', count: 12, seedBase: 5500 },
    { biome: 3, zone: 'HIGHLANDS', kind: 'berry_sun', spriteId: 'prop_berry_bush_sun', label: 'Sun Berry Bush', count: 12, seedBase: 5700 },
    { biome: 3, zone: 'HIGHLANDS', kind: 'berry_moon', spriteId: 'prop_berry_bush_moon', label: 'Moon Berry Bush', count: 10, seedBase: 5900 },
    { biome: 4, zone: 'GODLANDS', kind: 'berry_moon', spriteId: 'prop_berry_bush_moon', label: 'Moon Berry Bush', count: 10, seedBase: 6100 },
    { biome: 1, zone: 'BEACH', kind: 'tree_oak', spriteId: 'prop_oak_tree', label: 'Coastal Oak Tree', count: 8, seedBase: 6200 },
    { biome: 2, zone: 'LOWLANDS', kind: 'tree_oak', spriteId: 'prop_oak_tree', label: 'Sturdy Oak Tree', count: 18, seedBase: 6300 },
    { biome: 3, zone: 'HIGHLANDS', kind: 'tree_oak', spriteId: 'prop_oak_tree', label: 'Ancient Oak Tree', count: 16, seedBase: 6500 },
    { biome: 1, zone: 'BEACH', kind: 'ore_stone', spriteId: 'prop_stone_vein', label: 'Stone Outcrop', count: 14, seedBase: 6600 },
    { biome: 2, zone: 'LOWLANDS', kind: 'ore_stone', spriteId: 'prop_stone_vein', label: 'Stone Outcrop', count: 18, seedBase: 6650 },
    { biome: 3, zone: 'HIGHLANDS', kind: 'ore_stone', spriteId: 'prop_stone_vein', label: 'Highland Stone Vein', count: 14, seedBase: 6680 },
    { biome: 1, zone: 'BEACH', kind: 'ore_iron', spriteId: 'prop_iron_vein', label: 'Coastal Iron Vein', count: 12, seedBase: 6700 },
    { biome: 2, zone: 'LOWLANDS', kind: 'ore_iron', spriteId: 'prop_iron_vein', label: 'Iron Ore Vein', count: 16, seedBase: 6900 },
    { biome: 3, zone: 'HIGHLANDS', kind: 'ore_iron', spriteId: 'prop_iron_vein', label: 'Highland Iron Vein', count: 10, seedBase: 7000 },
    { biome: 3, zone: 'HIGHLANDS', kind: 'ore_arcane', spriteId: 'prop_mithril_vein', label: 'Arcane Ore Vein', count: 14, seedBase: 7100 },
    { biome: 4, zone: 'GODLANDS', kind: 'ore_arcane', spriteId: 'prop_mithril_vein', label: 'Godlands Crystal Vein', count: 14, seedBase: 7300 },
  ];

  for (const plan of nodePlan) {
    for (let i = 0; i < plan.count; i++) {
      const spot = findOpenBiomeTile(plan.biome, plan.seedBase + i * 23);
      if (!spot) continue;
      const wx = (spot.tx + 0.5) * TILE_SIZE;
      const wy = (spot.ty + 0.5) * TILE_SIZE;
      if (worldNodes.some((n) => Math.hypot(n.x - wx, n.y - wy) < 4.5 * TILE_SIZE)) continue;
      if (worldChests.some((c) => Math.hypot(c.x - wx, c.y - wy) < 3 * TILE_SIZE)) continue;
      if (dungeonDoors.some((d) => Math.hypot(d.x - wx, d.y - wy) < 3 * TILE_SIZE)) continue;
      worldNodes.push({
        id: nextNodeId++,
        kind: plan.kind,
        x: wx,
        y: wy,
        zone: plan.zone,
        spriteId: plan.spriteId,
        label: plan.label,
        depletedUntilMs: 0,
      });
    }
  }

  // Place 3 distinct World Boss Gates in different areas of the Realm:
  // 1) Abyssal Kraken Gate — Southern Beach Coast (east of spawn)
  let gateTx = Math.min(size - 20, spawnTileX + 16);
  let gateTy = spawnTileY;
  for (let ty = spawnTileY + 18; ty >= spawnTileY - 24; ty--) {
    const idx = ty * size + gateTx;
    if (tiles[idx] === TileKind.SAND && tiles[Math.min(size - 1, ty + 2) * size + gateTx] === TileKind.WATER) {
      gateTy = ty - 2;
      break;
    }
  }

  // Helper to locate a walkable tile inside a target biome near a preferred anchor
  const findBiomeGateTile = (
    targetBiome: number,
    prefX: number,
    prefY: number
  ): { tx: number; ty: number } => {
    const sx = Math.max(20, Math.min(size - 20, Math.floor(prefX)));
    const sy = Math.max(20, Math.min(size - 20, Math.floor(prefY)));
    for (let r = 0; r <= 120; r += 3) {
      for (let angIdx = 0; angIdx < 16; angIdx++) {
        const a = (angIdx / 16) * Math.PI * 2;
        const tx = Math.max(16, Math.min(size - 16, Math.round(sx + Math.cos(a) * r)));
        const ty = Math.max(16, Math.min(size - 16, Math.round(sy + Math.sin(a) * r)));
        const b = biomes[ty * size + tx];
        const t = tiles[ty * size + tx];
        if (b === targetBiome && t !== TileKind.WATER && t !== TileKind.GODLAND_LAVA) {
          return { tx, ty };
        }
      }
    }
    return { tx: sx, ty: sy };
  };

  // 2) Iron Golem Colosseum Gate — North-East Highlands stone plateau
  const golemAnchor = findBiomeGateTile(3, cx + maxRadius * 0.34, cy - maxRadius * 0.24);
  // 3) Giant Spider Lair Gate — West Lowlands forest clearing
  const spiderAnchor = findBiomeGateTile(2, cx - maxRadius * 0.56, cy + maxRadius * 0.14);

  const carveGatePlaza = (
    gx: number,
    gy: number,
    floorTile: TileKind,
    biomeCode: number,
    onlyTopHalf = false
  ) => {
    for (let oy = -5; oy <= 5; oy++) {
      for (let ox = -6; ox <= 6; ox++) {
        if (onlyTopHalf && oy > 3) continue;
        const tx = gx + ox;
        const ty = gy + oy;
        if (tx < 5 || ty < 5 || tx >= size - 5 || ty >= size - 5) continue;
        const idx = ty * size + tx;
        tiles[idx] = floorTile;
        biomes[idx] = biomeCode;
        solid[idx] = 0;
      }
    }
  };

  carveGatePlaza(gateTx, gateTy, TileKind.SAND, 1, true);
  carveGatePlaza(golemAnchor.tx, golemAnchor.ty, TileKind.HIGHLAND_STONE, 3, false);
  carveGatePlaza(spiderAnchor.tx, spiderAnchor.ty, TileKind.LOWLAND_PATH, 2, false);

  // Clear solid props inside all 3 World Boss Gate plazas
  const isInsideAnyGatePlaza = (px: number, py: number) =>
    (Math.abs(px - gateTx) <= 6 && Math.abs(py - gateTy) <= 5) ||
    (Math.abs(px - golemAnchor.tx) <= 6 && Math.abs(py - golemAnchor.ty) <= 5) ||
    (Math.abs(px - spiderAnchor.tx) <= 6 && Math.abs(py - spiderAnchor.ty) <= 5);

  const plazaProps = filteredProps.filter((p) => !isInsideAnyGatePlaza(p.x, p.y));

  // Decorative approach braziers / pillars flanking each of the 3 World Boss Gates
  const addGateFlanks = (gx: number, gy: number, spriteId: string) => {
    const coords: [number, number][] = [
      [gx - 4, gy + 2],
      [gx + 4, gy + 2],
      [gx - 4, gy - 1],
      [gx + 4, gy - 1],
    ];
    for (const [bx, by] of coords) {
      if (bx < 3 || by < 3 || bx >= size - 3 || by >= size - 3) continue;
      plazaProps.push({ x: bx, y: by, spriteId, solid: true, radius: 11 });
      solid[by * size + bx] = 1;
    }
  };
  addGateFlanks(gateTx, gateTy, 'prop_hell_brazier');
  addGateFlanks(golemAnchor.tx, golemAnchor.ty, 'prop_brazier');
  addGateFlanks(spiderAnchor.tx, spiderAnchor.ty, 'prop_obsidian');

  const krakenGatePos = { x: (gateTx + 0.5) * TILE_SIZE, y: (gateTy + 0.5) * TILE_SIZE };
  const golemGatePos = { x: (golemAnchor.tx + 0.5) * TILE_SIZE, y: (golemAnchor.ty + 0.5) * TILE_SIZE };
  const spiderGatePos = { x: (spiderAnchor.tx + 0.5) * TILE_SIZE, y: (spiderAnchor.ty + 0.5) * TILE_SIZE };

  return {
    id: 'REALM',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props: plazaProps,
    propIndex: buildPropIndex(size, plazaProps),
    portalX: (spawnTileX + 0.5) * TILE_SIZE,
    portalY: (spawnTileY - 2.0) * TILE_SIZE, // Return-to-Nexus portal near beach spawn too!
    extraPortals: [],
    npcs: [],
    spawnX: (spawnTileX + 0.5) * TILE_SIZE,
    spawnY: (spawnTileY + 0.5) * TILE_SIZE,
    fountains: [],
    fortresses,
    dungeonDoors,
    worldChests,
    worldNodes,
    worldBossGate: krakenGatePos,
    worldBossGates: {
      kraken: {
        ...krakenGatePos,
        label: 'Abyssal Kraken Gate',
        arenaName: 'Abyssal Bridge',
        biomeName: 'Beach',
      },
      iron_golem: {
        ...golemGatePos,
        label: 'Iron Colosseum Gate',
        arenaName: 'Iron Colosseum',
        biomeName: 'Highlands',
      },
      giant_spider: {
        ...spiderGatePos,
        label: 'Spider Lair Gate',
        arenaName: 'Spider Lair',
        biomeName: 'Lowlands',
      },
    },
  };
}

export function createWorldBossMap(bossId: WorldBossId = 'kraken'): GameMap {
  if (bossId === 'iron_golem') {
    return createGolemColosseumMap();
  }
  if (bossId === 'giant_spider') {
    return createSpiderLairMap();
  }
  return createKrakenBossMap();
}

function createKrakenBossMap(): GameMap {
  const size = 110;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  const props: WorldProp[] = [];
  const dungeonSpawns: DungeonSpawnPoint[] = [];
  const arenaGateTiles: { tx: number; ty: number }[] = [];

  // Entire map is deep animated ocean water surrounding the bridge & arena
  tiles.fill(TileKind.WATER);
  biomes.fill(1);
  solid.fill(1);
  explored.fill(1); // Reveal arena layout cleanly on minimap

  // 1. South Landing Pier (where players warp in from the Beach Gate)
  for (let y = 92; y <= 101; y++) {
    for (let x = 49; x <= 61; x++) {
      const idx = y * size + x;
      const isEdge = x === 49 || x === 61 || y === 101;
      tiles[idx] = isEdge ? TileKind.NEXUS_BORDER : TileKind.HOUSING_WOOD;
      solid[idx] = isEdge ? 1 : 0;
    }
  }
  props.push({ x: 51, y: 94, spriteId: 'prop_hell_brazier', solid: true, radius: 10 });
  solid[94 * size + 51] = 1;
  props.push({ x: 59, y: 94, spriteId: 'prop_hell_brazier', solid: true, radius: 10 });
  solid[94 * size + 59] = 1;

  // 2. Long Ocean Bridge leading north to the World Boss Arena (y = 49..91)
  for (let y = 49; y <= 91; y++) {
    for (let x = 51; x <= 59; x++) {
      const idx = y * size + x;
      if (x === 51 || x === 59) {
        tiles[idx] = TileKind.NEXUS_BORDER;
        solid[idx] = 1;
      } else {
        tiles[idx] = (x + y) % 2 === 0 ? TileKind.HOUSING_WOOD : TileKind.HIGHLAND_STONE;
        solid[idx] = 0;
      }
    }
    // Decorative torches along bridge rails every 6 tiles
    if (y % 6 === 0 && y > 51 && y < 90) {
      props.push({ x: 52, y, spriteId: 'prop_brazier', solid: true, radius: 8 });
      solid[y * size + 52] = 1;
      props.push({ x: 58, y, spriteId: 'prop_brazier', solid: true, radius: 8 });
      solid[y * size + 58] = 1;
    }
  }

  // Spawn Mini Octopuses across the ocean bridge gauntlet
  const bridgeSpawnYs = [86, 82, 79, 75, 72, 68, 65, 61, 58, 54];
  bridgeSpawnYs.forEach((sy, i) => {
    const sx = i % 2 === 0 ? 54 : 56.5;
    dungeonSpawns.push({
      roomIndex: 1,
      x: (sx + 0.5) * TILE_SIZE,
      y: (sy + 0.5) * TILE_SIZE,
      isBoss: false,
    });
    // Add extra pair in upper half for fun group fighting
    if (sy <= 76 && i % 2 === 0) {
      dungeonSpawns.push({
        roomIndex: 1,
        x: (56.5 + 0.5) * TILE_SIZE,
        y: (sy - 1 + 0.5) * TILE_SIZE,
        isBoss: false,
      });
    }
  });

  // 3. Massive Circular World Boss Arena Island centered at (55, 29), radius 18 tiles
  const acx = 55;
  const acy = 29;
  const outerR = 19.2;
  const innerR = 17.5;
  for (let y = acy - 21; y <= acy + 21; y++) {
    for (let x = acx - 21; x <= acx + 21; x++) {
      const dist = Math.hypot(x - acx, y - acy);
      const idx = y * size + x;
      if (dist <= 3.5) {
        tiles[idx] = TileKind.FORTRESS_ALTAR;
        biomes[idx] = 4;
        solid[idx] = 0;
      } else if (dist <= 6.2) {
        tiles[idx] = TileKind.NEXUS_DAIS;
        biomes[idx] = 4;
        solid[idx] = 0;
      } else if (dist <= innerR) {
        tiles[idx] = (Math.floor(dist) % 3 === 0) ? TileKind.HIGHLAND_STONE : TileKind.SAND;
        biomes[idx] = 4;
        solid[idx] = 0;
      } else if (dist <= outerR) {
        tiles[idx] = TileKind.FORTRESS_WALL;
        biomes[idx] = 4;
        solid[idx] = 1;
      }
    }
  }

  // Ring of glowing braziers around the arena edge
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8 + Math.PI / 8;
    const bx = Math.round(acx + Math.cos(ang) * 14.5);
    const by = Math.round(acy + Math.sin(ang) * 14.5);
    props.push({ x: bx, y: by, spriteId: 'prop_hell_brazier', solid: true, radius: 10 });
    solid[by * size + bx] = 1;
  }

  // 4. Carve Arena Gate Entryway connecting bridge (y=49) to inside arena (y=45..48)
  for (let y = 45; y <= 49; y++) {
    for (let x = 52; x <= 58; x++) {
      const idx = y * size + x;
      tiles[idx] = y === 48 ? TileKind.NEXUS_DAIS : TileKind.HIGHLAND_STONE;
      solid[idx] = 0;
      if (y === 48) {
        arenaGateTiles.push({ tx: x, ty: y });
      }
    }
    // Thick gatehouse flank towers
    for (const tx of [49, 50, 51, 59, 60, 61]) {
      if (y >= 47 && y <= 48) {
        tiles[y * size + tx] = TileKind.FORTRESS_WALL;
        solid[y * size + tx] = 1;
      }
    }
  }

  return {
    id: 'WORLD_BOSS',
    worldBossId: 'kraken',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (55 + 0.5) * TILE_SIZE,
    portalY: (99.5 + 0.5) * TILE_SIZE, // Return-to-Realm exit portal at south dock
    extraPortals: [],
    npcs: [],
    spawnX: (55 + 0.5) * TILE_SIZE,
    spawnY: (96.5 + 0.5) * TILE_SIZE,
    fountains: [],
    fortresses: [],
    bossChestTile: { x: (acx + 0.5) * TILE_SIZE, y: (acy + 0.5) * TILE_SIZE },
    arenaGateTiles,
    dungeonSpawns,
  };
}

export function createGolemColosseumMap(): GameMap {
  const size = 110;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  const props: WorldProp[] = [];
  const dungeonSpawns: DungeonSpawnPoint[] = [];
  const arenaGateTiles: { tx: number; ty: number }[] = [];

  // Surrounding stone colosseum amphitheater backdrop
  tiles.fill(TileKind.VOID);
  biomes.fill(3);
  solid.fill(1);
  explored.fill(1);

  // 1. South Triumphal Entry Plaza (y = 92..101)
  for (let y = 92; y <= 101; y++) {
    for (let x = 49; x <= 61; x++) {
      const idx = y * size + x;
      const isEdge = x === 49 || x === 61 || y === 101;
      tiles[idx] = isEdge ? TileKind.FORTRESS_WALL : TileKind.HIGHLAND_STONE;
      solid[idx] = isEdge ? 1 : 0;
    }
  }
  props.push({ x: 51, y: 94, spriteId: 'prop_brazier', solid: true, radius: 10 });
  solid[94 * size + 51] = 1;
  props.push({ x: 59, y: 94, spriteId: 'prop_brazier', solid: true, radius: 10 });
  solid[94 * size + 59] = 1;

  // 2. Grand Colosseum Causeway Corridor (y = 49..91)
  for (let y = 49; y <= 91; y++) {
    for (let x = 50; x <= 60; x++) {
      const idx = y * size + x;
      if (x === 50 || x === 60) {
        tiles[idx] = TileKind.FORTRESS_WALL;
        solid[idx] = 1;
      } else if (x === 55) {
        tiles[idx] = TileKind.NEXUS_CARPET;
        solid[idx] = 0;
      } else {
        tiles[idx] = (x + y) % 2 === 0 ? TileKind.HIGHLAND_STONE : TileKind.SAND;
        solid[idx] = 0;
      }
    }
    if (y % 6 === 0 && y > 51 && y < 90) {
      props.push({ x: 51, y, spriteId: 'prop_brazier', solid: true, radius: 8 });
      solid[y * size + 51] = 1;
      props.push({ x: 59, y, spriteId: 'prop_brazier', solid: true, radius: 8 });
      solid[y * size + 59] = 1;
    }
  }

  // Approach vanguard (Iron Golem Sentinels guarding the Colosseum tunnel)
  const vanguardYs = [84, 76, 68, 60];
  vanguardYs.forEach((sy, i) => {
    const sx = i % 2 === 0 ? 53 : 57;
    dungeonSpawns.push({
      roomIndex: 1,
      x: (sx + 0.5) * TILE_SIZE,
      y: (sy + 0.5) * TILE_SIZE,
      isBoss: false,
    });
  });

  // 3. Massive Oval Roman Colosseum Arena centered at (55, 29)
  const acx = 55;
  const acy = 29;
  for (let y = acy - 23; y <= acy + 23; y++) {
    for (let x = acx - 25; x <= acx + 25; x++) {
      const nx = (x - acx) / 20.0;
      const ny = (y - acy) / 17.5;
      const edist = Math.hypot(nx, ny);
      const idx = y * size + x;
      if (edist <= 0.19) {
        tiles[idx] = TileKind.FORTRESS_ALTAR;
        biomes[idx] = 3;
        solid[idx] = 0;
      } else if (edist <= 0.34) {
        tiles[idx] = TileKind.NEXUS_DAIS;
        biomes[idx] = 3;
        solid[idx] = 0;
      } else if (edist <= 0.91) {
        // Sandy fighting pit with inlaid stone cardinal stripes
        const isStripe = Math.abs(x - acx) <= 1 || Math.abs(y - acy) <= 1;
        tiles[idx] = isStripe
          ? TileKind.HIGHLAND_STONE
          : edist > 0.78 && (x + y) % 2 === 0
          ? TileKind.HIGHLAND_STONE
          : TileKind.SAND;
        biomes[idx] = 3;
        solid[idx] = 0;
      } else if (edist <= 1.04) {
        // Inner colonnade arena wall
        tiles[idx] = TileKind.FORTRESS_WALL;
        biomes[idx] = 3;
        solid[idx] = 1;
      } else if (edist <= 1.18) {
        // Elevated stone tiered spectator seating ring
        tiles[idx] = (Math.floor(edist * 14) % 2 === 0) ? TileKind.NEXUS_BORDER : TileKind.HIGHLAND_STONE;
        biomes[idx] = 3;
        solid[idx] = 1;
      }
    }
  }

  // Ring of golden colosseum braziers around the sandy pit perimeter
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI * 2) / 10 + Math.PI / 10;
    const bx = Math.round(acx + Math.cos(ang) * 16.5);
    const by = Math.round(acy + Math.sin(ang) * 14.0);
    props.push({ x: bx, y: by, spriteId: 'prop_hell_brazier', solid: true, radius: 10 });
    solid[by * size + bx] = 1;
  }

  // 4. Carve Gatehouse Portcullis connecting tunnel (y=49) into Colosseum floor (y=45..48)
  for (let y = 44; y <= 49; y++) {
    for (let x = 52; x <= 58; x++) {
      const idx = y * size + x;
      tiles[idx] = y === 48 ? TileKind.NEXUS_DAIS : TileKind.HIGHLAND_STONE;
      solid[idx] = 0;
      if (y === 48) arenaGateTiles.push({ tx: x, ty: y });
    }
    for (const tx of [49, 50, 51, 59, 60, 61]) {
      if (y >= 46 && y <= 48) {
        tiles[y * size + tx] = TileKind.FORTRESS_WALL;
        solid[y * size + tx] = 1;
      }
    }
  }

  return {
    id: 'WORLD_BOSS',
    worldBossId: 'iron_golem',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (55 + 0.5) * TILE_SIZE,
    portalY: (99.5 + 0.5) * TILE_SIZE,
    extraPortals: [],
    npcs: [],
    spawnX: (55 + 0.5) * TILE_SIZE,
    spawnY: (96.5 + 0.5) * TILE_SIZE,
    fountains: [],
    fortresses: [],
    bossChestTile: { x: (acx + 0.5) * TILE_SIZE, y: (acy + 0.5) * TILE_SIZE },
    arenaGateTiles,
    dungeonSpawns,
  };
}

export function createSpiderLairMap(): GameMap {
  const size = 110;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  const props: WorldProp[] = [];
  const dungeonSpawns: DungeonSpawnPoint[] = [];
  const arenaGateTiles: { tx: number; ty: number }[] = [];

  // Deep dark cavern walls around the Spider Lair
  tiles.fill(TileKind.VOID);
  biomes.fill(2);
  solid.fill(1);
  explored.fill(1);

  // 1. South Cavern Mouth Entry (y = 92..101)
  for (let y = 92; y <= 101; y++) {
    for (let x = 49; x <= 61; x++) {
      const idx = y * size + x;
      const isEdge = x === 49 || x === 61 || y === 101;
      tiles[idx] = isEdge ? TileKind.FORTRESS_WALL : TileKind.FORTRESS_FLOOR;
      solid[idx] = isEdge ? 1 : 0;
    }
  }
  props.push({ x: 51, y: 94, spriteId: 'prop_obsidian', solid: true, radius: 10 });
  solid[94 * size + 51] = 1;
  props.push({ x: 59, y: 94, spriteId: 'prop_obsidian', solid: true, radius: 10 });
  solid[94 * size + 59] = 1;

  // 2. Winding Web-Strewn Cavern Tunnel leading north to the Brood Lair (y = 49..91)
  for (let y = 49; y <= 91; y++) {
    const sway = Math.round(Math.sin(y * 0.22) * 1.4);
    for (let x = 51; x <= 59; x++) {
      const idx = y * size + x;
      if (x === 51 || x === 59) {
        tiles[idx] = TileKind.FORTRESS_WALL;
        solid[idx] = 1;
      } else {
        tiles[idx] =
          (x + y + sway) % 3 === 0 ? TileKind.GODLAND_ASH : TileKind.FORTRESS_FLOOR;
        solid[idx] = 0;
      }
    }
    if (y % 7 === 0 && y > 51 && y < 90) {
      props.push({ x: 52, y, spriteId: 'prop_obsidian', solid: true, radius: 8 });
      solid[y * size + 52] = 1;
      props.push({ x: 58, y, spriteId: 'prop_obsidian', solid: true, radius: 8 });
      solid[y * size + 58] = 1;
    }
  }

  // Brood spiderlings patrolling the lair approach tunnel
  const tunnelYs = [86, 81, 76, 71, 66, 61, 56];
  tunnelYs.forEach((sy, i) => {
    const sx = i % 2 === 0 ? 54 : 56.5;
    dungeonSpawns.push({
      roomIndex: 1,
      x: (sx + 0.5) * TILE_SIZE,
      y: (sy + 0.5) * TILE_SIZE,
      isBoss: false,
    });
  });

  // 3. Sprawling Cavernous Spider Lair Chamber centered at (55, 29)
  const acx = 55;
  const acy = 29;
  for (let y = acy - 22; y <= acy + 22; y++) {
    for (let x = acx - 22; x <= acx + 22; x++) {
      const dx = x - acx;
      const dy = y - acy;
      const ang = Math.atan2(dy, dx);
      // Organic 6-lobed web cavern shape
      const lobe = 1 + Math.cos(ang * 6) * 0.08 + Math.sin(ang * 3) * 0.04;
      const dist = Math.hypot(dx, dy) / lobe;
      const idx = y * size + x;
      if (dist <= 3.6) {
        tiles[idx] = TileKind.FORTRESS_ALTAR;
        biomes[idx] = 2;
        solid[idx] = 0;
      } else if (dist <= 17.5) {
        // Dark cavern stone with faint mossy webbing veins
        const isWebSpoke =
          Math.abs(Math.sin(ang * 4)) < 0.08 || (Math.floor(dist) % 5 === 0 && dist > 6);
        tiles[idx] = isWebSpoke ? TileKind.GODLAND_ASH : TileKind.FORTRESS_FLOOR;
        biomes[idx] = 2;
        solid[idx] = 0;
      } else if (dist <= 19.6) {
        tiles[idx] = TileKind.FORTRESS_WALL;
        biomes[idx] = 2;
        solid[idx] = 1;
      }
    }
  }

  // 4 organic stone stalagmite pillars offering tactical cover inside the Spider Lair
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const px = Math.round(acx + Math.cos(ang) * 10.5);
    const py = Math.round(acy + Math.sin(ang) * 10.5);
    props.push({ x: px, y: py, spriteId: 'prop_obsidian', solid: true, radius: 13 });
    solid[py * size + px] = 1;
  }
  // Eerie rim torches marking the brood alcoves
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const bx = Math.round(acx + Math.cos(ang) * 15.8);
    const by = Math.round(acy + Math.sin(ang) * 15.8);
    if (solid[by * size + bx] === 0) {
      props.push({ x: bx, y: by, spriteId: 'prop_brazier', solid: true, radius: 9 });
      solid[by * size + bx] = 1;
    }
  }

  // 4. Carve Spider Lair Entry Gate (y = 45..49)
  for (let y = 45; y <= 49; y++) {
    for (let x = 52; x <= 58; x++) {
      const idx = y * size + x;
      tiles[idx] = y === 48 ? TileKind.GODLAND_ASH : TileKind.FORTRESS_FLOOR;
      solid[idx] = 0;
      if (y === 48) arenaGateTiles.push({ tx: x, ty: y });
    }
    for (const tx of [49, 50, 51, 59, 60, 61]) {
      if (y >= 47 && y <= 48) {
        tiles[y * size + tx] = TileKind.FORTRESS_WALL;
        solid[y * size + tx] = 1;
      }
    }
  }

  return {
    id: 'WORLD_BOSS',
    worldBossId: 'giant_spider',
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (55 + 0.5) * TILE_SIZE,
    portalY: (99.5 + 0.5) * TILE_SIZE,
    extraPortals: [],
    npcs: [],
    spawnX: (55 + 0.5) * TILE_SIZE,
    spawnY: (96.5 + 0.5) * TILE_SIZE,
    fountains: [],
    fortresses: [],
    bossChestTile: { x: (acx + 0.5) * TILE_SIZE, y: (acy + 0.5) * TILE_SIZE },
    arenaGateTiles,
    dungeonSpawns,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDungeonMap(
  dungeonId: MapId,
  seed: number = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0
): GameMap {
  const cfg = DUNGEON_CONFIGS[dungeonId] ?? DUNGEON_CONFIGS.DUNGEON_COVE;
  const rng = mulberry32(seed);
  const size = 112;
  const tiles = new Uint8Array(size * size);
  const biomes = new Uint8Array(size * size);
  const solid = new Uint8Array(size * size);
  const explored = new Uint8Array(size * size);
  const props: WorldProp[] = [];
  const dungeonSpawns: DungeonSpawnPoint[] = [];

  tiles.fill(TileKind.VOID);
  biomes.fill(cfg.biomeCode);
  solid.fill(1);
  explored.fill(0); // Fog of war revealed as players push through each procedural dungeon

  const carveRect = (x0: number, y0: number, x1: number, y1: number, floor: TileKind) => {
    const lx0 = Math.max(3, Math.min(x0, x1));
    const lx1 = Math.min(size - 4, Math.max(x0, x1));
    const ly0 = Math.max(3, Math.min(y0, y1));
    const ly1 = Math.min(size - 4, Math.max(y0, y1));
    for (let y = ly0; y <= ly1; y++) {
      for (let x = lx0; x <= lx1; x++) {
        tiles[y * size + x] = floor;
        solid[y * size + x] = 0;
      }
    }
  };

  const carveCorridor = (x0: number, y0: number, x1: number, y1: number, halfWidth = 2) => {
    const horizFirst = rng() < 0.5;
    if (horizFirst) {
      carveRect(x0 - halfWidth, y0 - halfWidth, x1 + halfWidth, y0 + halfWidth, cfg.floorTile);
      carveRect(x1 - halfWidth, y0 - halfWidth, x1 + halfWidth, y1 + halfWidth, cfg.floorTile);
    } else {
      carveRect(x0 - halfWidth, y0 - halfWidth, x0 + halfWidth, y1 + halfWidth, cfg.floorTile);
      carveRect(x0 - halfWidth, y1 - halfWidth, x1 + halfWidth, y1 + halfWidth, cfg.floorTile);
    }
  };

  interface DungeonRoom {
    cx: number;
    cy: number;
    hw: number;
    hh: number;
    kind: 'entry' | 'combat' | 'branch' | 'boss';
  }

  // Build an 8-room randomized main serpentine path + 2 optional side wings (~4-5 min clear)
  const rooms: DungeonRoom[] = [];
  const mainCount = 8;
  const startBottom = rng() < 0.5;
  let curX = Math.floor(20 + rng() * 72);
  let curY = startBottom ? size - 14 : 14;
  const dirY = startBottom ? -1 : 1;

  for (let i = 0; i < mainCount; i++) {
    const isEntry = i === 0;
    const isBoss = i === mainCount - 1;
    const hw = isEntry ? 6 : isBoss ? 12 : Math.floor(7 + rng() * 4);
    const hh = isEntry ? 5 : isBoss ? 10 : Math.floor(6 + rng() * 4);
    curX = Math.max(hw + 6, Math.min(size - hw - 6, curX));
    curY = Math.max(hh + 6, Math.min(size - hh - 6, curY));

    rooms.push({
      cx: curX,
      cy: curY,
      hw,
      hh,
      kind: isEntry ? 'entry' : isBoss ? 'boss' : 'combat',
    });

    if (!isBoss) {
      // Zig-zag across the dungeon floor while advancing toward the far side
      const progressStep = Math.floor(11 + rng() * 6) * dirY;
      const lateralJump = (rng() < 0.5 ? -1 : 1) * Math.floor(18 + rng() * 24);
      let nextX = curX + lateralJump;
      if (nextX < 18 || nextX > size - 18) {
        nextX = curX - lateralJump;
      }
      curX = Math.max(18, Math.min(size - 18, nextX));
      curY = Math.max(16, Math.min(size - 16, curY + progressStep));
    }
  }

  // Carve main chambers & winding corridors
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    carveRect(r.cx - r.hw, r.cy - r.hh, r.cx + r.hw, r.cy + r.hh, cfg.floorTile);
    if (i > 0) {
      const prev = rooms[i - 1];
      carveCorridor(prev.cx, prev.cy, r.cx, r.cy, 2);
    }
  }

  // Add 2 randomized side treasure/ambush alcove rooms sealed behind breakable walls
  const breakableWalls: BreakableWall[] = [];
  const dungeonWorldChests: WorldChest[] = [];
  let nextWallId = 1;
  let nextDungeonChestId = 5000;

  const branchAnchors = [2, 4];
  const branchGates: { gateX: number; gateY: number; halfSpan: number; room: DungeonRoom }[] = [];
  for (const anchorIdx of branchAnchors) {
    const anchor = rooms[anchorIdx];
    if (!anchor) continue;
    const bhw = 5;
    const bhh = 4;
    const side = anchor.cx > size / 2 ? -1 : 1;
    const bx = Math.max(10, Math.min(size - 10, anchor.cx + side * (anchor.hw + bhw + 5)));
    const by = Math.max(10, Math.min(size - 10, anchor.cy));
    carveRect(bx - bhw, by - bhh, bx + bhw, by + bhh, cfg.floorTile);
    // Horizontal neck corridor (halfWidth = 1 -> strictly 3 tiles tall)
    carveRect(Math.min(anchor.cx, bx), by - 1, Math.max(anchor.cx, bx), by + 1, cfg.floorTile);
    const branchRoom: DungeonRoom = { cx: bx, cy: by, hw: bhw, hh: bhh, kind: 'branch' };
    rooms.push(branchRoom);
    const gateX = bx - side * (bhw + 2);
    branchGates.push({ gateX, gateY: by, halfSpan: 1, room: branchRoom });
  }

  // Build perimeter walls around all carved floor tiles
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      if (solid[idx] !== 1) continue;
      let touchesFloor = false;
      for (let dy = -1; dy <= 1 && !touchesFloor; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (solid[(y + dy) * size + (x + dx)] === 0) {
            touchesFloor = true;
            break;
          }
        }
      }
      if (touchesFloor) {
        tiles[idx] = cfg.wallTile;
      }
    }
  }

  // Seal the side alcoves & 1 mid-dungeon corridor barricade with Breakable Walls
  const wallHp = 110 + cfg.difficulty * 70;
  const addBreakableAt = (tx: number, ty: number, hintText?: string) => {
    const idx = ty * size + tx;
    if (solid[idx] === 1) return;
    const floorTile = tiles[idx];
    solid[idx] = 1;
    breakableWalls.push({
      id: nextWallId++,
      tx,
      ty,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      hp: wallHp,
      maxHp: wallHp,
      floorTile,
      spriteId: 'prop_cracked_wall',
      broken: false,
      hintText,
    });
  };

  for (const gate of branchGates) {
    for (let dy = -gate.halfSpan; dy <= gate.halfSpan; dy++) {
      addBreakableAt(
        gate.gateX,
        gate.gateY + dy,
        dy === 0 ? 'SHOOT TO BREACH ALCOVE' : undefined
      );
    }
  }

  // Also add a destructible cracked wall barricade across the corridor before Room 6 (or 5)
  const barricadeRoomIdx = Math.min(5, mainCount - 2);
  if (barricadeRoomIdx >= 1) {
    const rA = rooms[barricadeRoomIdx - 1];
    const rB = rooms[barricadeRoomIdx];
    const midX = Math.round((rA.cx + rB.cx) / 2);
    const midY = Math.round((rA.cy + rB.cy) / 2);
    // Find a corridor narrow cross-section near midY or midX bounded by walls
    let placedBarricade = false;
    for (let scan = -4; scan <= 4 && !placedBarricade; scan++) {
      const tx = rA.cx + scan * Math.sign(rB.cx - rA.cx || 1);
      const ty = rA.cy;
      if (tx > 6 && tx < size - 6 && solid[ty * size + tx] === 0) {
        if (solid[(ty - 3) * size + tx] === 1 && solid[(ty + 3) * size + tx] === 1) {
          for (let dy = -2; dy <= 2; dy++) {
            if (solid[(ty + dy) * size + tx] === 0) {
              addBreakableAt(tx, ty + dy, dy === 0 ? 'CRACKED BARRICADE' : undefined);
            }
          }
          placedBarricade = true;
        }
      }
    }
    if (!placedBarricade && midX > 6 && midX < size - 6 && midY > 6 && midY < size - 6) {
      if (solid[midY * size + midX] === 0) {
        addBreakableAt(midX, midY, 'CRACKED WALL');
      }
    }
  }

  const entryRoom = rooms[0];
  const bossRoom = rooms[mainCount - 1];

  // Carve Boss Altar at the heart of Boss Sanctum
  for (let oy = -2; oy <= 2; oy++) {
    for (let ox = -2; ox <= 2; ox++) {
      const tx = bossRoom.cx + ox;
      const ty = bossRoom.cy + oy;
      tiles[ty * size + tx] = cfg.altarTile;
      solid[ty * size + tx] = 0;
    }
  }

  // Place varied interior cover pillars across combat, branch, and boss rooms
  const usedPropTiles = new Set<string>();
  const addPillar = (px: number, py: number) => {
    const key = `${px},${py}`;
    if (usedPropTiles.has(key)) return;
    if (px <= 3 || py <= 3 || px >= size - 4 || py >= size - 4) return;
    if (solid[py * size + px] !== 0) return;
    usedPropTiles.add(key);
    props.push({ x: px, y: py, spriteId: cfg.pillarSprite, solid: true, radius: 11 });
    solid[py * size + px] = 1;
  };

  for (let i = 1; i < rooms.length; i++) {
    const r = rooms[i];
    if (r.kind === 'boss') {
      const offX = Math.max(4, Math.floor(r.hw * 0.55));
      const offY = Math.max(4, Math.floor(r.hh * 0.55));
      addPillar(r.cx - offX, r.cy - offY);
      addPillar(r.cx + offX, r.cy - offY);
      addPillar(r.cx - offX, r.cy + offY);
      addPillar(r.cx + offX, r.cy + offY);
    } else if (r.kind === 'branch') {
      addPillar(r.cx - 3, r.cy - 2);
      addPillar(r.cx + 3, r.cy - 2);
      addPillar(r.cx - 3, r.cy + 2);
      addPillar(r.cx + 3, r.cy + 2);
      // Secret bonus chest tucked inside each sealed branch alcove!
      dungeonWorldChests.push({
        id: nextDungeonChestId++,
        mapId: cfg.mapId,
        zone: cfg.biomeZone,
        x: (r.cx + 0.5) * TILE_SIZE,
        y: (r.cy + 0.5) * TILE_SIZE,
        kind: 'world',
        dungeonId: cfg.mapId,
        minGold: Math.max(12, Math.round(cfg.goldMin * 0.5)),
        maxGold: Math.max(25, Math.round(cfg.goldMax * 0.5)),
        opened: false,
        respawnAtMs: 0,
        label: `${cfg.label} Alcove Chest`,
      });
    } else {
      const pattern = Math.floor(rng() * 3);
      if (pattern === 0) {
        addPillar(r.cx - Math.max(3, r.hw - 3), r.cy - Math.max(2, r.hh - 3));
        addPillar(r.cx + Math.max(3, r.hw - 3), r.cy - Math.max(2, r.hh - 3));
        addPillar(r.cx - Math.max(3, r.hw - 3), r.cy + Math.max(2, r.hh - 3));
        addPillar(r.cx + Math.max(3, r.hw - 3), r.cy + Math.max(2, r.hh - 3));
      } else if (pattern === 1) {
        addPillar(r.cx - 3, r.cy);
        addPillar(r.cx + 3, r.cy);
      } else {
        addPillar(r.cx, r.cy - 2);
        addPillar(r.cx, r.cy + 2);
      }
    }
  }

  // Populate dense mob packs inside every combat/branch chamber (for ~4-5 min clear)
  rooms.forEach((r, roomIdx) => {
    if (r.kind === 'entry') return;
    if (r.kind === 'boss') {
      // 4 Elite Sanctum Guards around Boss Sanctum + the Boss in the center
      const guardOffsets: [number, number][] = [
        [-6, -4],
        [6, -4],
        [-6, 4],
        [6, 4],
      ];
      for (const [gx, gy] of guardOffsets) {
        const sx = Math.max(4, Math.min(size - 5, r.cx + gx));
        const sy = Math.max(4, Math.min(size - 5, r.cy + gy));
        if (solid[sy * size + sx] === 0) {
          dungeonSpawns.push({
            roomIndex: roomIdx,
            x: (sx + 0.5) * TILE_SIZE,
            y: (sy + 0.5) * TILE_SIZE,
            isBoss: false,
          });
        }
      }
      dungeonSpawns.push({
        roomIndex: roomIdx,
        x: (r.cx + 0.5) * TILE_SIZE,
        y: (r.cy + 0.5) * TILE_SIZE,
        isBoss: true,
      });
      return;
    }

    const packSize = r.kind === 'branch' ? 4 : 6 + Math.floor(rng() * 3);
    let spawned = 0;
    let tries = 0;
    while (spawned < packSize && tries < 40) {
      tries++;
      const ox = Math.floor((rng() * 2 - 1) * (r.hw - 2));
      const oy = Math.floor((rng() * 2 - 1) * (r.hh - 2));
      const tx = r.cx + ox;
      const ty = r.cy + oy;
      if (solid[ty * size + tx] !== 0) continue;
      dungeonSpawns.push({
        roomIndex: roomIdx,
        x: (tx + 0.5) * TILE_SIZE,
        y: (ty + 0.5) * TILE_SIZE,
        isBoss: false,
      });
      spawned++;
    }
  });

  // Static Boss Chest positioned just north (or behind center) on the Boss Altar
  const bossChestTx = bossRoom.cx;
  const bossChestTy = Math.max(4, bossRoom.cy - 3);
  solid[bossChestTy * size + bossChestTx] = 0;
  tiles[bossChestTy * size + bossChestTx] = cfg.altarTile;

  return {
    id: cfg.mapId,
    size,
    tiles,
    biomes,
    solid,
    explored,
    props,
    propIndex: buildPropIndex(size, props),
    portalX: (entryRoom.cx + 0.5) * TILE_SIZE,
    portalY: (entryRoom.cy + (startBottom ? 2 : -2) + 0.5) * TILE_SIZE, // Exit portal at entrance
    extraPortals: [],
    npcs: [],
    spawnX: (entryRoom.cx + 0.5) * TILE_SIZE,
    spawnY: (entryRoom.cy + 0.5) * TILE_SIZE,
    fountains: [],
    fortresses: [],
    worldChests: dungeonWorldChests,
    breakableWalls,
    bossChestTile: {
      x: (bossChestTx + 0.5) * TILE_SIZE,
      y: (bossChestTy + 0.5) * TILE_SIZE,
    },
    seed,
    dungeonSpawns,
  };
}

const CHEST_RELOCATE_BANDS: { biome: number; zone: ZoneId; minG: number; maxG: number; label: string }[] = [
  { biome: 1, zone: 'BEACH', minG: 2, maxG: 6, label: 'Washed-Up Chest' },
  { biome: 2, zone: 'LOWLANDS', minG: 6, maxG: 14, label: 'Traveller Strongbox' },
  { biome: 3, zone: 'HIGHLANDS', minG: 14, maxG: 28, label: 'Highland Coffer' },
  { biome: 4, zone: 'GODLANDS', minG: 25, maxG: 52, label: 'Obsidian Treasure Chest' },
];

export function relocateWorldChest(realmMap: GameMap, chest: WorldChest): void {
  const size = realmMap.size;
  const band = CHEST_RELOCATE_BANDS[Math.floor(Math.random() * CHEST_RELOCATE_BANDS.length)];
  const prevX = chest.x;
  const prevY = chest.y;
  const otherChests = realmMap.worldChests ?? [];

  for (let attempt = 0; attempt < 360; attempt++) {
    const rx = Math.floor(Math.random() * (size - 24)) + 12;
    const ry = Math.floor(Math.random() * (size - 24)) + 12;
    const idx = ry * size + rx;
    if (realmMap.biomes[idx] !== band.biome || realmMap.solid[idx] !== 0) continue;
    if (
      realmMap.tiles[idx] === TileKind.WATER ||
      realmMap.tiles[idx] === TileKind.GODLAND_LAVA
    ) {
      continue;
    }
    const wx = (rx + 0.5) * TILE_SIZE;
    const wy = (ry + 0.5) * TILE_SIZE;
    if (Math.hypot(wx - realmMap.spawnX, wy - realmMap.spawnY) < 10 * TILE_SIZE) continue;
    if (Math.hypot(wx - prevX, wy - prevY) < 18 * TILE_SIZE) continue;
    if (
      realmMap.fortresses.some(
        (f) => Math.abs(rx - f.cx) <= f.halfSize + 3 && Math.abs(ry - f.cy) <= f.halfSize + 3
      )
    ) {
      continue;
    }
    if (
      otherChests.some(
        (c) => c.id !== chest.id && !c.opened && Math.hypot(c.x - wx, c.y - wy) < 18 * TILE_SIZE
      )
    ) {
      continue;
    }
    chest.x = wx;
    chest.y = wy;
    chest.zone = band.zone;
    chest.label = band.label;
    chest.minGold = band.minG;
    chest.maxGold = band.maxG;
    return;
  }
}

export function spawnReplacementDungeonDoor(
  realmMap: GameMap,
  dungeonMapId: MapId,
  oldDoorX: number,
  oldDoorY: number,
  seq: number
): DungeonDoor | null {
  const cfg = DUNGEON_CONFIGS[dungeonMapId];
  if (!cfg) return null;
  const size = realmMap.size;
  const targetBiome = cfg.mapId === 'DUNGEON_FORGE' ? 3 : cfg.biomeCode;
  const existingDoors = realmMap.dungeonDoors ?? [];

  for (let attempt = 0; attempt < 360; attempt++) {
    const rx = Math.floor(Math.random() * (size - 24)) + 12;
    const ry = Math.floor(Math.random() * (size - 24)) + 12;
    const idx = ry * size + rx;
    if (realmMap.biomes[idx] !== targetBiome || realmMap.solid[idx] !== 0) continue;
    if (
      realmMap.tiles[idx] === TileKind.WATER ||
      realmMap.tiles[idx] === TileKind.GODLAND_LAVA
    ) {
      continue;
    }
    const wx = (rx + 0.5) * TILE_SIZE;
    const wy = (ry + 0.5) * TILE_SIZE;
    if (Math.hypot(wx - realmMap.spawnX, wy - realmMap.spawnY) < 10 * TILE_SIZE) continue;
    if (Math.hypot(wx - oldDoorX, wy - oldDoorY) < 24 * TILE_SIZE) continue;
    if (
      realmMap.fortresses.some(
        (f) => Math.abs(rx - f.cx) <= f.halfSize + 3 && Math.abs(ry - f.cy) <= f.halfSize + 3
      )
    ) {
      continue;
    }
    if (existingDoors.some((d) => Math.hypot(d.x - wx, d.y - wy) < 20 * TILE_SIZE)) {
      continue;
    }

    return {
      id: `door_${cfg.mapId}_${Date.now()}_${seq}`,
      x: wx,
      y: wy,
      dungeonMapId: cfg.mapId,
      label: cfg.label,
      biomeZone: cfg.biomeZone,
      keyItemId: cfg.keyItemId,
      keyName: cfg.keyName,
      spriteId: cfg.doorSpriteId,
      openedUntilMs: 0,
      recommendedLevel: cfg.recommendedLevel,
    };
  }
  return null;
}

// Fast deterministic tile colors for crisp simple tiles
export function getTileColor(kind: TileKind, tx: number, ty: number): string {
  const v = ((tx * 73856093) ^ (ty * 19349663)) & 3;
  switch (kind) {
    case TileKind.VOID:
      return '#0b0d14';
    case TileKind.WATER:
      return v === 0 ? '#1d4ed8' : '#1e40af';
    case TileKind.SAND:
      return v === 0 ? '#e6cd8a' : v === 1 ? '#edd79b' : '#dfc37b';
    case TileKind.LOWLAND_GRASS:
      return v === 0 ? '#2f9648' : v === 1 ? '#29853f' : '#35a350';
    case TileKind.LOWLAND_PATH:
      return v === 0 ? '#9c7146' : '#8d643d';
    case TileKind.HIGHLAND_GRASS:
      return v === 0 ? '#1f613f' : '#195234';
    case TileKind.HIGHLAND_STONE:
      return v === 0 ? '#556173' : '#4a5566';
    case TileKind.GODLAND_ASH:
      return v === 0 ? '#252035' : '#2d2740';
    case TileKind.GODLAND_LAVA:
      return v === 0 ? '#dc2626' : '#b91c1c';
    case TileKind.NEXUS_STONE:
      return (tx + ty) % 2 === 0 ? '#cdd6e2' : '#c3cddb';
    case TileKind.NEXUS_CARPET:
      return v === 0 ? '#7e22ce' : '#6b21a8';
    case TileKind.NEXUS_DAIS:
      return '#dfd0a5';
    case TileKind.NEXUS_BORDER:
      return '#334155';
    case TileKind.TUTORIAL_FLOOR:
      return (tx + ty) % 2 === 0 ? '#475569' : '#3e4c63';
    case TileKind.TUTORIAL_WALL:
      return '#1e293b';
    case TileKind.FORTRESS_FLOOR:
      return (tx + ty) % 2 === 0 ? '#2c233b' : '#251d33';
    case TileKind.FORTRESS_WALL:
      return '#451223';
    case TileKind.FORTRESS_ALTAR:
      return '#7f1d1d';
    case TileKind.HOUSING_WOOD:
      return (tx + ty) % 2 === 0 ? '#784828' : '#6d4022';
    case TileKind.HOUSING_RUG:
      return v === 0 ? '#991b1b' : '#b91c1c';
    case TileKind.HOUSING_COBBLE:
      return (tx + ty) % 2 === 0 ? '#475569' : '#334155';
    case TileKind.HOUSING_ROYAL_RUG:
      return v === 0 ? '#1e40af' : '#1d4ed8';
    case TileKind.HOUSING_ARCANE_FLOOR:
      return (tx + ty) % 2 === 0 ? '#2e1065' : '#3b0764';
    case TileKind.HOUSING_ARCANE_RUG:
      return v === 0 ? '#7e22ce' : '#9333ea';
    case TileKind.HOUSING_CITADEL_FLOOR:
      return (tx + ty) % 2 === 0 ? '#e2e8f0' : '#cbd5e1';
    case TileKind.HOUSING_CITADEL_RUG:
      return v === 0 ? '#991b1b' : '#ca8a04';
    case TileKind.HOUSING_WALL_STONE:
      return '#1e293b';
    case TileKind.HOUSING_WALL_ARCANE:
      return '#170f2e';
    case TileKind.HOUSING_WALL_GOLD:
      return '#92400e';
    default:
      return '#111827';
  }
}

export function getMinimapBiomeColor(kind: TileKind, biome: number): string {
  if (kind === TileKind.WATER) return '#1b4ca8';
  if (kind === TileKind.VOID) return '#090b10';
  if (kind === TileKind.GODLAND_LAVA) return '#ea580c';
  if (kind === TileKind.TUTORIAL_WALL || kind === TileKind.HOUSING_WALL_STONE) return '#1e293b';
  if (kind === TileKind.HOUSING_WALL_ARCANE) return '#4c1d95';
  if (kind === TileKind.HOUSING_WALL_GOLD) return '#ca8a04';
  if (kind === TileKind.FORTRESS_WALL) return '#991b1b';
  if (kind === TileKind.FORTRESS_ALTAR) return '#facc15';
  if (kind === TileKind.FORTRESS_FLOOR) return '#4c1d95';
  if (kind === TileKind.NEXUS_DAIS) return '#eab308';
  if (kind === TileKind.HOUSING_WOOD) return '#854d27';
  if (kind === TileKind.HOUSING_RUG) return '#b91c1c';
  if (kind === TileKind.HOUSING_COBBLE) return '#475569';
  if (kind === TileKind.HOUSING_ROYAL_RUG) return '#2563eb';
  if (kind === TileKind.HOUSING_ARCANE_FLOOR) return '#3b0764';
  if (kind === TileKind.HOUSING_ARCANE_RUG) return '#a855f7';
  if (kind === TileKind.HOUSING_CITADEL_FLOOR) return '#e2e8f0';
  if (kind === TileKind.HOUSING_CITADEL_RUG) return '#eab308';
  switch (biome) {
    case 0:
      return kind === TileKind.NEXUS_CARPET ? '#9333ea' : '#cbd5e1';
    case 1:
      return '#e4c77b';
    case 2:
      return '#2c8a43';
    case 3:
      return '#1d593a';
    case 5:
      return kind === TileKind.NEXUS_CARPET ? '#9333ea' : '#64748b';
    case 4:
    default:
      return '#2e2740';
  }
}
