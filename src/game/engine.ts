import { retroAudio } from './audio';
import { canClassEquip, CLASSES, PRESTIGE_FAME_REQUIREMENT } from './classes';
import {
  createDefaultProfessions,
  getAllLootForTier,
  getClassLootForTier,
  getCrateKeyForDungeon,
  getItem,
  isKeyItem,
  MATERIAL_DEFS,
  RAID_KEY_ITEMS,
} from './items';
import { createCharacterRecord } from './roster';
import { getPetDef, isPetEggItem, PetDefinition, rollPetEggForKill } from './pets';
import { getSpriteBank, SpriteBank } from './sprites';
import {
  BagTier,
  BreakableWall,
  CharacterStats,
  ClassId,
  DeathSummary,
  DungeonDoor,
  EnemyEntity,
  EnemyKind,
  EquipmentLoadout,
  FloatingText,
  FloorHazardZone,
  FloorKeyDrop,
  FortressInfo,
  GamePhase,
  GraveMarker,
  GroundTelegraph,
  HudSnapshot,
  ItemDefinition,
  LootBagEntity,
  MapId,
  MaterialId,
  NearbyInteractable,
  Particle,
  PeerStatePayload,
  ProfessionId,
  ProfessionsState,
  ProjectileEntity,
  RoomPlayerEntry,
  SavedCharacter,
  WorldChest,
  WorldBossHudState,
  WorldBossPhase,
  WorldBossScheduleState,
  WorldGatherNode,
  WorldSyncEvent,
  ZoneId,
} from './types';
import {
  biomeCodeToZone,
  createAuctionMap,
  createBankMap,
  createCasinoMap,
  createDungeonMap,
  createHousingMap,
  createNexusMap,
  createProfessionsMap,
  createRealmMap,
  createTutorialMap,
  createVaultMap,
  createWorldBossMap,
  DUNGEON_CONFIGS,
  GameMap,
  getMinimapBiomeColor,
  getTileColor,
  isDungeonMapId,
  isRaidMapId,
  NpcActionId,
  relocateWorldChest,
  spawnReplacementDungeonDoor,
  TILE_SIZE,
  TileKind,
} from './world';

export interface EnginePersistenceCallbacks {
  onCharacterCreated?: (char: SavedCharacter) => void;
  onCharacterUpdated?: (char: SavedCharacter) => void;
  onCharacterDeleted?: (id: string) => void;
  onBestFameChanged?: (bestFame: number) => void;
  onUsernameChanged?: (username: string) => void;
  onNpcInteract?: (actionId: NpcActionId) => void;
  onGoldEarned?: (amount: number, sourceLabel: string) => void;
  onMaterialsEarned?: (
    gains: Partial<Record<MaterialId, number>>,
    xpGains?: Partial<Record<ProfessionId, number>>,
    sourceLabel?: string
  ) => void;
  onGameEvent?: (event: { text: string; color?: string; rareDrop?: boolean }) => void;
  onWorldEvent?: (event: WorldSyncEvent) => void;
  onLeaderboardSyncNeeded?: (char: SavedCharacter) => void;
  onKeyPouchChange?: (keyPouch: (string | null)[]) => void;
  onPetEggAcquired?: (petId: string) => void;
}

interface RemotePlayerState {
  peerId: string;
  uid?: string;
  username: string;
  classId: ClassId;
  zone: string;
  region?: string;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  renderX: number;
  renderY: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  facingAngle: number;
  walkAnimTimer: number;
  lastTimestamp: number;
  lastPacketMs: number;
  lastWebRtcMs?: number;
  isAdmin: boolean;
  prestiged?: boolean;
  armorGlowTier?: 'R' | 'UR' | 'MR' | 'G' | null;
}

const ZONE_ORDER: Record<ZoneId, number> = {
  TUTORIAL: 0,
  NEXUS: 1,
  BEACH: 2,
  LOWLANDS: 3,
  HIGHLANDS: 4,
  GODLANDS: 5,
};

function xpRequiredForLevel(level: number): number {
  if (level >= 20) return 0;
  return Math.floor(170 + level * 155 + level * level * 42);
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(randRange(min, max + 1));
}

function isSpecialTier(tier: string): boolean {
  return tier === 'R' || tier === 'UR' || tier === 'MR' || tier === 'G' || tier === 'UT';
}

function getArmorGlowTier(item: ItemDefinition | null): 'R' | 'UR' | 'MR' | 'G' | null {
  if (!item) return null;
  if (item.tier === 'UT') return 'UR';
  if (item.tier === 'R' || item.tier === 'UR' || item.tier === 'MR' || item.tier === 'G') {
    return item.tier;
  }
  return null;
}

export class GameEngine {
  private sprites: SpriteBank;
  private tutorialMap: GameMap;
  private nexusMap: GameMap;
  private realmMap: GameMap;
  private vaultMap: GameMap;
  private auctionMap: GameMap;
  private bankMap: GameMap;
  private housingMap: GameMap;
  private professionsMap: GameMap;
  private casinoMap: GameMap;
  private worldBossMap: GameMap;
  private dungeonMaps: Partial<Record<MapId, GameMap>> = {};
  private activeMap: GameMap;
  private tutorialCleared = false;
  private realmReturnX: number | null = null;
  private realmReturnY: number | null = null;
  private dungeonExitPortals: Partial<Record<MapId, { x: number; y: number }>> = {};

  private phase: GamePhase = 'TITLE';
  private nextEntityId = 1;

  // Player identity & state
  private activeCharacterId: string | null = null;
  private activeCharacterCreatedAt = Date.now();
  private username = 'PixelHero';
  private gold = 0;
  private classId: ClassId = 'wizard';
  private prestiged = false;
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private hp = 120;
  private mp = 110;
  private level = 1;
  private xp = 0;
  private totalXp = 0;
  private kills = 0;
  private godKills = 0;
  private highestZone: ZoneId = 'NEXUS';
  private timeAlive = 0;
  private bestFame = 0;
  private famePenalty = 0;

  private baseStats: CharacterStats = { ...CLASSES.wizard.startingStats };

  private equipment: EquipmentLoadout = {
    weapon: getItem('staff_t0'),
    ability: getItem('spell_t0'),
    armor: getItem('robe_t0'),
    neck: null,
    ring: null,
  };

  private inventory: (ItemDefinition | null)[] = new Array(8).fill(null);
  private hpPotions = 3;
  private mpPotions = 2;
  private readonly maxPotions = 6;

  // Permanent account-wide equipped pet companion
  private equippedPetId: string | null = null;
  private petWorldX = 0;
  private petWorldY = 0;
  private petFacing = 1;
  private petAnimTime = 0;

  // Player animation & combat timers
  private facingAngle = 0;
  private walkAnimTimer = 0;
  private fireCooldown = 0;
  private spellCooldown = 0;
  private cloakTimer = 0;
  private playerHitFlash = 0;
  private teleportFlash = 0;

  // Camera (fixed top-down north-up)
  private camX = 0;
  private camY = 0;
  private offCenterCamera = false;
  private autoFire = false;
  private shakeTimer = 0;
  private shakeMag = 0;

  // Settings & Keybinds
  private keybinds = { autoFire: 't', ability: ' ', nexus: 'r' };
  private showShadows = true;
  private screenShakeEnabled = true;
  private entityActionsEnabled = true;

  // Input state
  private keys = new Set<string>();
  private mouseDown = false;
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private canvasWidth = 960;
  private canvasHeight = 720;

  // World entities
  private tutorialEnemies: EnemyEntity[] = [];
  private nexusEnemies: EnemyEntity[] = [];
  private realmEnemies: EnemyEntity[] = [];
  private dungeonEnemies: Partial<Record<MapId, EnemyEntity[]>> = {};
  private worldBossEnemies: EnemyEntity[] = [];
  private bossChests: WorldChest[] = [];
  private telegraphs: GroundTelegraph[] = [];
  private hazardZones: FloorHazardZone[] = [];
  private floorKeys: FloorKeyDrop[] = [];
  private projectiles: ProjectileEntity[] = [];
  private bags: LootBagEntity[] = [];
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = [];
  private graves: GraveMarker[] = [];
  private remotePlayers = new Map<string, RemotePlayerState>();
  private latestPresencePlayers: RoomPlayerEntry[] = [];
  private inGroup = false;
  private groupMemberUids = new Set<string>();
  private currentFiringEnemyName?: string;
  private lastPotionFullLogMs = 0;

  // World Boss ("Abyssal Kraken") hourly event & fight state
  private worldBossSchedule: WorldBossScheduleState = { overrideMode: 'AUTO' };
  private worldBossActiveCycleKey = '';
  private worldBossArenaLocked = false;
  private worldBossArenaCountdown = 0;
  private worldBossBossSpawned = false;
  private worldBossDefeated = false;
  private worldBossPhaseState: 'NORMAL' | 'DAZED' | 'SUBMERGED' = 'NORMAL';
  private worldBossDazedTimer = 0;
  private worldBossDazedTriggers = new Set<number>();
  private worldBossSubmergeTriggers = new Set<number>();
  private worldBossWaveMiniIds = new Set<number>();
  private worldBossTentacleTimer = 0.9;
  private worldBossWaterAngle = 0;
  private worldBossJumpAnim = 0; // >0 while leaping in/out of water
  private worldBossJumpMode: 'none' | 'submerge' | 'emerge' = 'none';
  private worldBossTentacleSlams: Array<{
    x: number;
    y: number;
    age: number;
    maxAge: number;
    radius: number;
    tentacleIndex: number;
  }> = [];
  private worldBossSwimWakeTimer = 0;
  private worldBossReturnPortalActive = false;

  private respawnTimer = 0;
  private hudSyncTimer = 0;
  private animTime = 0;
  private accountUid: string | null = null;
  private isAdmin = false;
  private adminGodMode = false;
  private housingTier = 1;
  private professions: ProfessionsState = createDefaultProfessions();
  private keyPouch: (ItemDefinition | null)[] = [null, null, null, null];

  // Callbacks to React UI
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onDeath: (summary: DeathSummary) => void;
  private persistence: EnginePersistenceCallbacks = {};

  // Offscreen tile cache for current map
  private tileCacheCanvas: HTMLCanvasElement | null = null;
  private tileCacheMapId: string | null = null;

  constructor(
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onDeath: (summary: DeathSummary) => void,
    persistence: EnginePersistenceCallbacks = {}
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onDeath = onDeath;
    this.persistence = persistence;
    this.sprites = getSpriteBank();

    this.tutorialMap = createTutorialMap();
    this.nexusMap = createNexusMap();
    this.vaultMap = createVaultMap();
    this.auctionMap = createAuctionMap();
    this.bankMap = createBankMap();
    this.housingMap = createHousingMap(this.housingTier);
    this.professionsMap = createProfessionsMap();
    this.casinoMap = createCasinoMap();
    this.worldBossMap = createWorldBossMap();
    this.populateWorldBossBridge();
    this.realmMap = createRealmMap();
    this.activeMap = this.tutorialMap;
    this.initNewRun(false);
  }

  public setPersistenceCallbacks(persistence: EnginePersistenceCallbacks) {
    this.persistence = persistence;
  }

  public setAccountContext(bestFame: number, defaultUsername: string, gold = 0) {
    this.bestFame = Math.max(0, Math.round(bestFame));
    this.gold = Math.max(0, Math.round(gold));
    const clean = defaultUsername.trim().slice(0, 16);
    if (clean) {
      this.username = clean;
    }
    this.emitHud();
  }

  public setGold(gold: number) {
    this.gold = Math.max(0, Math.round(gold));
    this.emitHud();
  }

  public setEquippedPetId(petId: string | null) {
    const clean = petId && getPetDef(petId) ? petId : null;
    const changed = this.equippedPetId !== clean;
    this.equippedPetId = clean;
    if (clean && changed) {
      this.petWorldX = this.px - 22;
      this.petWorldY = this.py + 8;
    }
    this.emitHud();
  }

  private getEquippedPet(): PetDefinition | null {
    return getPetDef(this.equippedPetId);
  }

  public setAccountUid(uid: string | null) {
    this.accountUid = uid;
  }

  public setActiveCharacterPrestiged(characterId: string, prestiged: boolean) {
    if (this.activeCharacterId === characterId) {
      this.prestiged = prestiged;
      this.emitHud();
    }
  }

  public setProfessions(professions?: ProfessionsState | null) {
    this.professions = professions ?? createDefaultProfessions();
  }

  public getProfessions(): ProfessionsState {
    return this.professions;
  }

  public setKeyPouch(itemIds?: (string | null)[] | null) {
    const next: (ItemDefinition | null)[] = [null, null, null, null];
    if (Array.isArray(itemIds)) {
      for (let i = 0; i < 4; i++) {
        const id = itemIds[i];
        const def = typeof id === 'string' ? getItem(id) : null;
        next[i] = def && isKeyItem(def) ? def : null;
      }
    }
    this.keyPouch = next;
    this.emitHud();
  }

  private persistKeyPouch() {
    this.persistence.onKeyPouchChange?.(this.keyPouch.map((it) => it?.id ?? null));
  }

  public setHousingTier(tier: number) {
    const clamped = Math.max(1, Math.min(5, Math.floor(tier || 1)));
    if (this.housingTier === clamped && this.housingMap) return;
    this.housingTier = clamped;
    const wasHousing = this.activeMap.id === 'HOUSING';
    this.housingMap = createHousingMap(this.housingTier);
    if (wasHousing) {
      this.activeMap = this.housingMap;
      this.tileCacheCanvas = null;
      if (this.isSolidAtWorld(this.px, this.py, 9)) {
        this.px = this.housingMap.spawnX;
        this.py = this.housingMap.spawnY;
        this.camX = this.px;
        this.camY = this.py;
      }
      this.spawnFloatingText(
        this.px,
        this.py - 28,
        `HOMESTEAD TIER ${clamped}!`,
        '#facc15',
        1.25
      );
      this.revealExplored();
      this.emitHud();
    }
  }

  public getLocalNetworkState(): PeerStatePayload | null {
    if (this.phase !== 'PLAYING') return null;
    const total = this.getTotalStats();
    return {
      uid: this.accountUid ?? undefined,
      x: Math.round(this.px * 10) / 10,
      y: Math.round(this.py * 10) / 10,
      vx: Math.round(this.pvx * 10) / 10,
      vy: Math.round(this.pvy * 10) / 10,
      hp: Math.max(0, Math.ceil(this.hp)),
      maxHp: Math.max(1, total.maxHp),
      mp: Math.max(0, Math.ceil(this.mp)),
      maxMp: Math.max(1, total.maxMp),
      class: this.classId,
      username: this.username,
      zone: this.activeMap.id,
      region: this.getRegionLabel(),
      timestamp: Date.now(),
      isAdmin: this.isAdmin,
      prestiged: this.prestiged,
      armorGlowTier: getArmorGlowTier(this.equipment.armor),
    };
  }

  public upsertRemotePlayer(peerId: string, payload: PeerStatePayload) {
    if (payload.uid && this.accountUid && payload.uid === this.accountUid) {
      this.remotePlayers.delete(peerId);
      return;
    }
    if (this.phase !== 'PLAYING' || payload.zone !== this.activeMap.id) {
      this.remotePlayers.delete(peerId);
      return;
    }
    if (payload.uid) {
      for (const [k, rp] of this.remotePlayers.entries()) {
        if (k !== peerId && rp.uid === payload.uid) {
          this.remotePlayers.delete(k);
        }
      }
    }
    const now = performance.now();
    const existing = this.remotePlayers.get(peerId);
    if (existing) {
      // Drop out-of-order stale packets when using unordered WebRTC ({ reliable: false })
      if (payload.timestamp < existing.lastTimestamp) {
        return;
      }

      const jumpDist = Math.hypot(payload.x - existing.renderX, payload.y - existing.renderY);
      const dx = payload.x - existing.targetX;
      const dy = payload.y - existing.targetY;
      if (Math.hypot(payload.vx, payload.vy) > 5) {
        existing.facingAngle = Math.atan2(payload.vy, payload.vx);
      } else if (Math.hypot(dx, dy) > 0.5) {
        existing.facingAngle = Math.atan2(dy, dx);
      }

      existing.targetX = payload.x;
      existing.targetY = payload.y;
      existing.vx = payload.vx;
      existing.vy = payload.vy;
      if (jumpDist > 150) {
        existing.renderX = payload.x;
        existing.renderY = payload.y;
      }
      existing.uid = payload.uid ?? existing.uid;
      existing.hp = Math.max(0, payload.hp);
      existing.maxHp = Math.max(1, payload.maxHp);
      existing.mp = payload.mp !== undefined ? Math.max(0, payload.mp) : existing.mp;
      existing.maxMp = payload.maxMp !== undefined ? Math.max(1, payload.maxMp) : existing.maxMp;
      existing.classId = payload.class;
      existing.username = payload.username;
      existing.zone = payload.zone;
      existing.region = payload.region ?? existing.region;
      existing.lastTimestamp = payload.timestamp;
      existing.lastPacketMs = now;
      existing.lastWebRtcMs = now;
      existing.isAdmin = payload.isAdmin === true;
      existing.prestiged = payload.prestiged === true;
      existing.armorGlowTier = payload.armorGlowTier ?? null;
      return;
    }

    this.remotePlayers.set(peerId, {
      peerId,
      uid: payload.uid,
      username: payload.username,
      classId: payload.class,
      zone: payload.zone,
      region: payload.region,
      targetX: payload.x,
      targetY: payload.y,
      vx: payload.vx,
      vy: payload.vy,
      renderX: payload.x,
      renderY: payload.y,
      hp: Math.max(0, payload.hp),
      maxHp: Math.max(1, payload.maxHp),
      mp: payload.mp !== undefined ? Math.max(0, payload.mp) : 100,
      maxMp: payload.maxMp !== undefined ? Math.max(1, payload.maxMp) : 100,
      facingAngle: Math.hypot(payload.vx, payload.vy) > 5 ? Math.atan2(payload.vy, payload.vx) : 0,
      walkAnimTimer: 0,
      lastTimestamp: payload.timestamp,
      lastPacketMs: now,
      lastWebRtcMs: now,
      isAdmin: payload.isAdmin === true,
      prestiged: payload.prestiged === true,
      armorGlowTier: payload.armorGlowTier ?? null,
    });
  }

  public syncPresenceRemotes(players: RoomPlayerEntry[]) {
    this.latestPresencePlayers = players;
    if (this.phase !== 'PLAYING') return;
    const activeZone = this.activeMap.id;
    const nowPerf = performance.now();
    const nowWall = Date.now();
    const activeByUid = new Map<string, RoomPlayerEntry>();
    for (const p of players) {
      if (!p.uid || (this.accountUid && p.uid === this.accountUid)) continue;
      if (nowWall - p.updatedAt > 30000) continue;
      activeByUid.set(p.uid, p);
    }

    for (const [key, rp] of this.remotePlayers.entries()) {
      if (!rp.uid) continue;
      const wp = activeByUid.get(rp.uid);
      if (!wp) {
        if (!rp.lastWebRtcMs || nowPerf - rp.lastWebRtcMs > 3000) {
          this.remotePlayers.delete(key);
        }
        continue;
      }
      if (wp.zone !== activeZone && (!rp.lastWebRtcMs || nowPerf - rp.lastWebRtcMs > 450)) {
        this.remotePlayers.delete(key);
      }
    }

    for (const wp of activeByUid.values()) {
      if (wp.zone !== activeZone) continue;
      let existingKey: string | null = null;
      let existing: RemotePlayerState | undefined;
      for (const [k, rp] of this.remotePlayers.entries()) {
        if (rp.uid === wp.uid || k === wp.peerId) {
          existingKey = k;
          existing = rp;
          break;
        }
      }
      const wx = (wp.tx + 0.5) * TILE_SIZE;
      const wy = (wp.ty + 0.5) * TILE_SIZE;
      if (existing && existingKey) {
        const hasFreshWebRtc = existing.lastWebRtcMs !== undefined && nowPerf - existing.lastWebRtcMs < 2500;
        if (!hasFreshWebRtc) {
          existing.targetX = wx;
          existing.targetY = wy;
          if (Math.hypot(wx - existing.renderX, wy - existing.renderY) > 150) {
            existing.renderX = wx;
            existing.renderY = wy;
          }
          existing.classId = wp.classId ?? existing.classId;
          existing.username = wp.username;
          existing.zone = wp.zone;
          existing.region = wp.region;
          existing.isAdmin = wp.role === 'admin';
          existing.prestiged = wp.prestiged === true;
          existing.lastPacketMs = nowPerf;
        }
      } else {
        this.remotePlayers.set(wp.peerId || wp.uid, {
          peerId: wp.peerId || wp.uid,
          uid: wp.uid,
          username: wp.username,
          classId: wp.classId ?? 'wizard',
          zone: wp.zone,
          region: wp.region,
          targetX: wx,
          targetY: wy,
          vx: 0,
          vy: 0,
          renderX: wx,
          renderY: wy,
          hp: 100,
          maxHp: 100,
          mp: 100,
          maxMp: 100,
          facingAngle: 0,
          walkAnimTimer: 0,
          lastTimestamp: wp.updatedAt,
          lastPacketMs: nowPerf,
          lastWebRtcMs: 0,
          isAdmin: wp.role === 'admin',
          prestiged: wp.prestiged === true,
          armorGlowTier: null,
        });
      }
    }
  }

  public removeRemotePlayer(peerId: string) {
    this.remotePlayers.delete(peerId);
  }

  public clearRemotePlayers() {
    this.remotePlayers.clear();
  }

  public setGroupContext(inGroup: boolean, memberUids: string[]) {
    this.inGroup = inGroup;
    this.groupMemberUids = new Set(memberUids);
  }

  public setIsAdmin(enabled: boolean) {
    this.isAdmin = enabled;
    if (!enabled) {
      this.adminGodMode = false;
    }
  }

  public setAdminGodMode(enabled: boolean) {
    this.adminGodMode = enabled;
    if (enabled) {
      const total = this.getTotalStats();
      this.hp = total.maxHp;
      this.mp = total.maxMp;
    }
    this.emitHud();
  }

  public getAdminGodMode(): boolean {
    return this.adminGodMode;
  }

  public getRealmFortresses(): FortressInfo[] {
    return this.realmMap.fortresses;
  }

  public getPlayerTileCoords(): { tx: number; ty: number } {
    return {
      tx: Math.floor(this.px / TILE_SIZE),
      ty: Math.floor(this.py / TILE_SIZE),
    };
  }

  public getPlayerWorldPos(): { x: number; y: number; mapId: MapId } {
    return {
      x: this.px,
      y: this.py,
      mapId: this.activeMap.id,
    };
  }

  public adminGiveItem(item: ItemDefinition): boolean {
    if (this.phase !== 'PLAYING') return false;
    if (this.addItemToInventory(item)) {
      retroAudio.playPotion();
      this.spawnFloatingText(this.px, this.py - 20, `+${item.name}`, '#facc15', 1.0);
      if (isPetEggItem(item) && item.petId) {
        this.persistence.onPetEggAcquired?.(item.petId);
      }
      return true;
    }
    this.adminSpawnBag('purple', [item]);
    return false;
  }

  public adminSpawnBag(tier: BagTier, items: ItemDefinition[]) {
    if (this.phase !== 'PLAYING' || items.length === 0) return;
    const offsetAng = Math.random() * Math.PI * 2;
    const offsetDist = 14;
    let bx = this.px + Math.cos(offsetAng) * offsetDist;
    let by = this.py + Math.sin(offsetAng) * offsetDist;
    if (this.isSolidAtWorld(bx, by, 8)) {
      bx = this.px;
      by = this.py;
    }
    this.spawnLootBag(bx, by, tier, items.slice(0, 8));
    retroAudio.playLootDrop(tier === 'gold' || tier === 'crimson' || tier === 'blue');
    this.spawnFloatingText(
      bx,
      by - 20,
      `Spawned ${tier.toUpperCase()} BAG`,
      tier === 'gold'
        ? '#facc15'
        : tier === 'crimson'
        ? '#f87171'
        : tier === 'blue'
        ? '#38bdf8'
        : '#c084fc',
      1.05
    );
    this.emitHud();
  }

  public adminRefillVitalsAndPotions() {
    if (this.phase !== 'PLAYING') return;
    const total = this.getTotalStats();
    this.hp = total.maxHp;
    this.mp = total.maxMp;
    this.hpPotions = this.maxPotions;
    this.mpPotions = this.maxPotions;
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 22, 'VITALS & POTS FULL', '#34d399', 1.05);
    this.saveActiveCharacter();
    this.emitHud();
  }

  public adminLevelUp(levels = 1) {
    if (this.phase !== 'PLAYING') return;
    let remaining = Math.max(1, levels);
    while (this.level < 20 && remaining > 0) {
      const req = xpRequiredForLevel(this.level);
      this.grantXp(Math.max(1, req - this.xp), this.px, this.py);
      remaining--;
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  public adminResetLevel() {
    if (this.phase !== 'PLAYING') return;
    const starter = CLASSES[this.classId].startingStats;
    this.level = 1;
    this.xp = 0;
    this.totalXp = 0;
    this.baseStats = { ...starter };
    const total = this.getTotalStats();
    this.hp = total.maxHp;
    this.mp = total.maxMp;
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 22, 'LEVEL RESET TO 1', '#f87171', 1.1);
    this.saveActiveCharacter();
    this.emitHud();
  }

  public adminAddFame(amount: number) {
    if (this.phase !== 'PLAYING') return;
    const add = Math.round(amount);
    if (!Number.isFinite(add) || add <= 0) return;

    let remaining = add;
    if (this.famePenalty > 0) {
      const forgive = Math.min(this.famePenalty, remaining);
      this.famePenalty -= forgive;
      remaining -= forgive;
    }
    if (remaining > 0) {
      this.totalXp = Math.min(100000000, this.totalXp + remaining * 35);
    }

    const currentFame = this.computeFame();
    if (currentFame > this.bestFame) {
      this.bestFame = currentFame;
      this.persistence.onBestFameChanged?.(this.bestFame);
    }

    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 26, `+${add.toLocaleString()} FAME`, '#fb923c', 1.15);
    this.checkAutoPrestige();
    this.saveActiveCharacter();
    this.emitHud();
  }

  private getOrCreateDungeonMap(dungeonId: MapId): GameMap {
    if (!this.dungeonMaps[dungeonId]) {
      this.dungeonMaps[dungeonId] = createDungeonMap(dungeonId);
      this.populateDungeon(dungeonId, true);
    }
    return this.dungeonMaps[dungeonId]!;
  }

  private getMapById(mapId: MapId): GameMap | null {
    if (isDungeonMapId(mapId)) {
      return this.getOrCreateDungeonMap(mapId);
    }
    const mapById: Partial<Record<MapId, GameMap>> = {
      TUTORIAL: this.tutorialMap,
      NEXUS: this.nexusMap,
      REALM: this.realmMap,
      VAULT: this.vaultMap,
      AUCTION: this.auctionMap,
      BANK: this.bankMap,
      HOUSING: this.housingMap,
      PROFESSIONS: this.professionsMap,
      CASINO: this.casinoMap,
      WORLD_BOSS: this.worldBossMap,
    };
    return mapById[mapId] ?? null;
  }

  private populateDungeon(dungeonId: MapId, resetEntities = true) {
    const cfg = DUNGEON_CONFIGS[dungeonId];
    const map = this.dungeonMaps[dungeonId];
    if (!cfg || !map) return;

    if (!resetEntities && (this.dungeonEnemies[dungeonId]?.length ?? 0) > 0) {
      return;
    }

    // Clear previous boss chest, hazards, and floor keys for this dungeon instance on fresh key unlock
    this.bossChests = this.bossChests.filter((c) => c.mapId !== dungeonId);
    this.hazardZones = this.hazardZones.filter((hz) => hz.mapId !== dungeonId);
    this.floorKeys = this.floorKeys.filter((fk) => fk.mapId !== dungeonId);
    const list: EnemyEntity[] = [];
    const diff = cfg.difficulty; // 1..6 (6 = Raid)
    let bossAnchorX = map.bossChestTile ? map.bossChestTile.x : Math.floor(map.size / 2) * TILE_SIZE;
    let bossAnchorY = map.bossChestTile ? map.bossChestTile.y : Math.floor(map.size / 2) * TILE_SIZE;

    for (const sp of map.dungeonSpawns ?? []) {
      if (sp.isBoss) {
        bossAnchorX = sp.x;
        bossAnchorY = sp.y;
        const hp = [3600, 7200, 12500, 20500, 32000, 54000][diff - 1] ?? 4200;
        const def = [10, 15, 21, 28, 35, 44][diff - 1] ?? 12;
        const xp = [140, 270, 460, 760, 1180, 2200][diff - 1] ?? 180;
        list.push({
          id: this.nextEntityId++,
          kind: cfg.bossKind,
          name: cfg.bossName,
          zone: cfg.biomeZone,
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          radius: diff >= 6 ? 24 : 20,
          hp,
          maxHp: hp,
          def,
          xp,
          speed: 62 + diff * 6,
          aggroRange: 420,
          spriteId: `enemy_${cfg.bossKind}`,
          facing: -1,
          aiTimer: 0,
          fireTimer: 0.9,
          patternStep: 0,
          hitFlashTimer: 0,
          homeX: sp.x,
          homeY: sp.y,
          isGod: diff >= 4,
          isElder: diff >= 3,
          isDungeonBoss: true,
          dungeonId,
          dmgScale: 1.0 + diff * 0.28,
        });
      } else {
        const roomBoost = sp.roomIndex >= 5 ? 1.4 : sp.roomIndex >= 3 ? 1.2 : 1.0;
        const baseHp = [210, 390, 700, 1180, 1850, 2800][diff - 1] ?? 240;
        const hp = Math.round(baseHp * roomBoost);
        const def = Math.round(([2, 5, 9, 13, 17, 24][diff - 1] ?? 4) * (sp.roomIndex >= 3 ? 1.15 : 1.0));
        const xp = Math.round(([18, 34, 62, 105, 165, 260][diff - 1] ?? 22) * roomBoost);
        list.push({
          id: this.nextEntityId++,
          kind: cfg.mobKind,
          name: sp.roomIndex >= 5 ? `Royal ${cfg.mobName}` : cfg.mobName,
          zone: cfg.biomeZone,
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          radius: sp.roomIndex >= 5 ? 15 : 13,
          hp,
          maxHp: hp,
          def,
          xp,
          speed: 70 + diff * 7,
          aggroRange: 310,
          spriteId: `enemy_${cfg.mobKind}`,
          facing: -1,
          aiTimer: Math.random() * 4,
          fireTimer: randRange(0.6, 1.4),
          patternStep: 0,
          hitFlashTimer: 0,
          homeX: sp.x,
          homeY: sp.y,
          isGod: diff >= 4,
          dungeonId,
          dmgScale: (0.9 + diff * 0.22) * roomBoost,
        });
      }
    }
    this.dungeonEnemies[dungeonId] = list;

    // Place static Locked Boss Chest on the Boss Altar (unlocks when Boss dies!)
    this.bossChests.push({
      id: this.nextEntityId++,
      mapId: dungeonId,
      zone: cfg.biomeZone,
      x: map.bossChestTile ? map.bossChestTile.x : bossAnchorX,
      y: map.bossChestTile ? map.bossChestTile.y : bossAnchorY - TILE_SIZE * 2,
      kind: 'boss',
      dungeonId,
      minGold: cfg.goldMin,
      maxGold: cfg.goldMax,
      opened: false,
      locked: true,
      respawnAtMs: 0,
      label: `${cfg.label} Boss Chest`,
    });
  }

  public adminTeleportToLocation(opts: {
    mapId: MapId;
    tileX?: number;
    tileY?: number;
    realmZone?: 'BEACH' | 'LOWLANDS' | 'HIGHLANDS' | 'GODLANDS';
    fortressIndex?: number;
  }) {
    if (this.phase !== 'PLAYING') return;
    if (isDungeonMapId(opts.mapId)) {
      this.dungeonMaps[opts.mapId] = createDungeonMap(opts.mapId);
      delete this.dungeonExitPortals[opts.mapId];
      this.populateDungeon(opts.mapId, true);
    }
    const targetMap = this.getMapById(opts.mapId);
    if (!targetMap) return;

    let destX = targetMap.spawnX;
    let destY = targetMap.spawnY;
    let banner = `${targetMap.id} TELEPORT`;

    if (isDungeonMapId(opts.mapId)) {
      const cfg = DUNGEON_CONFIGS[opts.mapId];
      if (cfg) {
        banner = cfg.label.toUpperCase();
      }
    } else if (opts.mapId === 'REALM' && opts.fortressIndex !== undefined) {
      const f = this.realmMap.fortresses[opts.fortressIndex];
      if (f) {
        const ty = Math.min(targetMap.size - 5, f.cy + f.halfSize - 2);
        destX = (f.cx + 0.5) * TILE_SIZE;
        destY = (ty + 0.5) * TILE_SIZE;
        banner = f.name;
      }
    } else if (opts.mapId === 'REALM' && opts.realmZone) {
      const biomeCode =
        opts.realmZone === 'BEACH'
          ? 1
          : opts.realmZone === 'LOWLANDS'
          ? 2
          : opts.realmZone === 'HIGHLANDS'
          ? 3
          : 4;
      const cx = Math.floor(targetMap.size / 2);
      const startY =
        opts.realmZone === 'GODLANDS'
          ? cx
          : opts.realmZone === 'HIGHLANDS'
          ? Math.floor(cx + targetMap.size * 0.18)
          : opts.realmZone === 'LOWLANDS'
          ? Math.floor(cx + targetMap.size * 0.30)
          : Math.floor(targetMap.spawnY / TILE_SIZE);

      let found = false;
      for (let r = 0; r < 65 && !found; r++) {
        for (let dy = -r; dy <= r && !found; dy++) {
          for (let dx = -r; dx <= r && !found; dx++) {
            const tx = cx + dx;
            const ty = startY + dy;
            if (tx < 5 || ty < 5 || tx >= targetMap.size - 5 || ty >= targetMap.size - 5) continue;
            const idx = ty * targetMap.size + tx;
            if (
              targetMap.biomes[idx] === biomeCode &&
              targetMap.solid[idx] === 0 &&
              targetMap.tiles[idx] !== TileKind.GODLAND_LAVA
            ) {
              destX = (tx + 0.5) * TILE_SIZE;
              destY = (ty + 0.5) * TILE_SIZE;
              found = true;
            }
          }
        }
      }
      banner = `Realm: ${opts.realmZone}`;
    } else if (opts.tileX !== undefined && opts.tileY !== undefined) {
      const tx = Math.max(1, Math.min(targetMap.size - 2, Math.floor(opts.tileX)));
      const ty = Math.max(1, Math.min(targetMap.size - 2, Math.floor(opts.tileY)));
      destX = (tx + 0.5) * TILE_SIZE;
      destY = (ty + 0.5) * TILE_SIZE;
      banner = `${targetMap.id} (${tx}, ${ty})`;
    }

    retroAudio.playTeleport();
    this.teleportFlash = 0.35;
    this.projectiles = [];
    this.telegraphs = [];
    this.bags = [];
    this.activeMap = targetMap;
    this.tileCacheCanvas = null;
    this.px = destX;
    this.py = destY;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = destX;
    this.camY = destY;
    this.spawnFloatingText(this.px, this.py - 20, banner, '#facc15', 1.15);
    this.revealExplored();
    this.syncMusicMode();
    this.saveActiveCharacter();
    this.emitHud();
  }

  private syncMusicMode() {
    if (this.phase === 'TITLE') {
      retroAudio.setMusicMode('title');
      return;
    }
    if (this.phase !== 'PLAYING') {
      retroAudio.setMusicMode('none');
      return;
    }
    const id = this.activeMap.id;
    if (isDungeonMapId(id) || id === 'WORLD_BOSS') {
      retroAudio.setMusicMode('dungeon');
    } else if (id === 'REALM' || id === 'TUTORIAL') {
      retroAudio.setMusicMode('realm');
    } else {
      retroAudio.setMusicMode('nexus');
    }
  }

  public resetToTitle() {
    this.isAdmin = false;
    this.adminGodMode = false;
    this.housingTier = 1;
    this.professions = createDefaultProfessions();
    this.clearInputs();
    this.activeCharacterId = null;
    this.bestFame = 0;
    this.gold = 0;
    this.keyPouch = [null, null, null, null];
    this.equippedPetId = null;
    this.username = 'PixelHero';
    this.initNewRun(false, false, 'wizard', 'PixelHero');
    retroAudio.setMusicMode('title');
  }

  public initNewRun(
    enterPlaying: boolean,
    skipTutorial = false,
    classId?: ClassId,
    username?: string
  ) {
    if (classId) this.classId = classId;
    if (username !== undefined) {
      const clean = username.trim().slice(0, 16);
      this.username = clean || 'PixelHero';
      if (enterPlaying) {
        this.persistence.onUsernameChanged?.(this.username);
      }
    }

    const cls = CLASSES[this.classId];
    this.prestiged = false;
    this.tutorialMap = createTutorialMap();
    this.nexusMap = createNexusMap();
    this.vaultMap = createVaultMap();
    this.auctionMap = createAuctionMap();
    this.bankMap = createBankMap();
    this.housingMap = createHousingMap(this.housingTier);
    this.professionsMap = createProfessionsMap();
    this.casinoMap = createCasinoMap();
    this.realmMap = createRealmMap();
    this.dungeonMaps = {};
    this.dungeonEnemies = {};
    this.bossChests = [];
    this.telegraphs = [];
    this.hazardZones = [];
    this.floorKeys = [];
    this.realmReturnX = null;
    this.realmReturnY = null;
    this.tutorialCleared = skipTutorial;
    this.activeMap = !enterPlaying ? this.realmMap : skipTutorial ? this.nexusMap : this.tutorialMap;
    this.tileCacheCanvas = null;

    this.px = this.activeMap.spawnX;
    this.py = this.activeMap.spawnY;
    this.camX = this.px;
    this.camY = this.py;

    this.level = 1;
    this.xp = 0;
    this.totalXp = 0;
    this.kills = 0;
    this.godKills = 0;
    this.highestZone = skipTutorial ? 'NEXUS' : 'TUTORIAL';
    this.timeAlive = 0;
    this.famePenalty = 0;
    this.cloakTimer = 0;

    this.baseStats = { ...cls.startingStats };

    this.equipment = {
      weapon: getItem(cls.starterWeaponId),
      ability: getItem(cls.starterAbilityId),
      armor: getItem(cls.starterArmorId),
      neck: null,
      ring: null,
    };
    this.inventory = new Array(8).fill(null);
    this.hpPotions = 3;
    this.mpPotions = 2;

    const total = this.getTotalStats();
    this.hp = total.maxHp;
    this.mp = total.maxMp;

    if (enterPlaying) {
      const record = createCharacterRecord(this.classId, this.username, skipTutorial);
      this.activeCharacterId = record.id;
      this.activeCharacterCreatedAt = record.createdAt;
      this.persistence.onCharacterCreated?.(record);
      if (record.tutorialCleared) {
        this.persistence.onLeaderboardSyncNeeded?.(record);
      }
    } else {
      this.activeCharacterId = null;
    }

    this.populateWorldEntities();
    this.revealExplored();
    this.phase = enterPlaying ? 'PLAYING' : 'TITLE';
    this.syncMusicMode();
    this.emitHud();
  }

  private populateWorldEntities() {
    this.projectiles = [];
    this.telegraphs = [];
    this.bags = [];
    this.floatingTexts = [];
    this.particles = [];
    this.graves = [];
    this.tutorialEnemies = [];
    this.nexusEnemies = [];
    this.realmEnemies = [];

    // Populate Tutorial Room 2 (easy slimes) and Room 3 (Crypt Warden miniboss)
    const slimeCoords = [
      [17.5, 21.5],
      [19.5, 25.5],
      [22.5, 21.5],
      [23.5, 25.5],
    ];
    for (const [sx, sy] of slimeCoords) {
      const wx = sx * TILE_SIZE;
      const wy = sy * TILE_SIZE;
      this.tutorialEnemies.push({
        id: this.nextEntityId++,
        kind: 'slime',
        name: 'Tutorial Slime',
        zone: 'TUTORIAL',
        x: wx,
        y: wy,
        vx: 0,
        vy: 0,
        radius: 12,
        hp: 65,
        maxHp: 65,
        def: 0,
        xp: 10,
        speed: 48,
        aggroRange: 210,
        spriteId: 'enemy_slime',
        facing: -1,
        aiTimer: Math.random() * 4,
        fireTimer: randRange(0.5, 1.3),
        patternStep: 0,
        hitFlashTimer: 0,
        homeX: wx,
        homeY: wy,
        isGod: false,
      });
    }

    const bossX = 35.5 * TILE_SIZE;
    const bossY = 23.5 * TILE_SIZE;
    this.tutorialEnemies.push({
      id: this.nextEntityId++,
      kind: 'tutorial_boss',
      name: 'Crypt Warden',
      zone: 'TUTORIAL',
      x: bossX,
      y: bossY,
      vx: 0,
      vy: 0,
      radius: 17,
      hp: 340,
      maxHp: 340,
      def: 2,
      xp: 55,
      speed: 62,
      aggroRange: 260,
      spriteId: 'enemy_tutorial_boss',
      facing: -1,
      aiTimer: 0,
      fireTimer: 0.9,
      patternStep: 0,
      hitFlashTimer: 0,
      homeX: bossX,
      homeY: bossY,
      isGod: false,
    });

    // Spawn a harmless Training Dummy in Nexus East Training Yard so players can test weapons/spells immediately
    const dummyX = (Math.floor(this.nexusMap.size / 2) + 11.5) * TILE_SIZE;
    const dummyY = (Math.floor(this.nexusMap.size / 2) + 0.5) * TILE_SIZE;
    this.nexusEnemies.push({
      id: this.nextEntityId++,
      kind: 'dummy',
      name: 'Training Dummy',
      zone: 'NEXUS',
      x: dummyX,
      y: dummyY,
      vx: 0,
      vy: 0,
      radius: 13,
      hp: 5000,
      maxHp: 5000,
      def: 0,
      xp: 0,
      speed: 0,
      aggroRange: 0,
      spriteId: 'enemy_dummy',
      facing: -1,
      aiTimer: 0,
      fireTimer: 999,
      patternStep: 0,
      hitFlashTimer: 0,
      homeX: dummyX,
      homeY: dummyY,
      isGod: false,
      isDummy: true,
    });

    this.populateFortressGuardians();
    this.populateRealmEnemies(420);
  }

  private populateFortressGuardians() {
    const map = this.realmMap;
    const kinds: EnemyKind[] = ['medusa', 'beholder', 'ghost_god'];
    const quadrantOffsets: [number, number][] = [
      [-4.5, -4.5],
      [4.5, -4.5],
      [-4.5, 4.5],
      [4.5, 4.5],
    ];

    map.fortresses.forEach((f, idx) => {
      // Spawn Fortress Overlord on central altar
      const ox = (f.cx + 0.5) * TILE_SIZE;
      const oy = (f.cy + 0.5) * TILE_SIZE;
      const overlord = this.createEnemyForZone('GODLANDS', ox, oy);
      if (overlord) {
        const bossKind = kinds[idx % kinds.length];
        overlord.kind = bossKind;
        overlord.spriteId = `enemy_${bossKind}`;
        overlord.name =
          bossKind === 'medusa'
            ? 'Overlord Medusa'
            : bossKind === 'beholder'
            ? 'Citadel Beholder'
            : 'Dread Ghost God';
        overlord.isElder = true;
        overlord.isFortressGuard = true;
        overlord.fortressName = f.name;
        overlord.aggroRange = 420;
        overlord.hp = Math.round(overlord.hp * (overlord.isElder ? 1.45 : 2.1));
        overlord.maxHp = overlord.hp;
        overlord.def += 4;
        overlord.xp = Math.round(overlord.xp * 1.8);
        overlord.dmgScale = (overlord.dmgScale ?? 1) * 1.18;
        overlord.radius = 18;
        this.realmEnemies.push(overlord);
      }

      // Spawn 3 Elder Elite Guardians inside the courtyard quadrants
      for (let q = 0; q < 3; q++) {
        const [qox, qoy] = quadrantOffsets[(idx + q) % quadrantOffsets.length];
        const gtx = Math.floor(f.cx + qox);
        const gty = Math.floor(f.cy + qoy);
        if (gtx <= 3 || gty <= 3 || gtx >= map.size - 4 || gty >= map.size - 4) continue;
        if (map.solid[gty * map.size + gtx] === 1) continue;
        const gx = (gtx + 0.5) * TILE_SIZE;
        const gy = (gty + 0.5) * TILE_SIZE;
        const guard = this.createEnemyForZone('GODLANDS', gx, gy);
        if (guard) {
          if (!guard.isElder) {
            guard.isElder = true;
            guard.hp = Math.round(guard.hp * 1.45);
            guard.maxHp = guard.hp;
            guard.xp = Math.round(guard.xp * 1.6);
            guard.def += 3;
            guard.dmgScale = (guard.dmgScale ?? 1) * 1.15;
            guard.radius = 17;
            guard.name = `Elder ${guard.name}`;
          }
          guard.isFortressGuard = true;
          guard.fortressName = f.name;
          guard.aggroRange = 390;
          this.realmEnemies.push(guard);
        }
      }
    });
  }

  public startGame(skipTutorial = false, classId?: ClassId, username?: string) {
    retroAudio.unlock();
    this.initNewRun(true, skipTutorial, classId ?? this.classId, username ?? this.username);
  }

  public loadSavedCharacter(saved: SavedCharacter) {
    retroAudio.unlock();
    const cls = CLASSES[saved.classId];

    this.activeCharacterId = saved.id;
    this.activeCharacterCreatedAt = saved.createdAt;
    this.classId = saved.classId;
    this.prestiged = Boolean(saved.prestiged);
    this.username = saved.username.trim().slice(0, 16) || 'PixelHero';
    this.persistence.onUsernameChanged?.(this.username);

    this.tutorialMap = createTutorialMap();
    this.nexusMap = createNexusMap();
    this.vaultMap = createVaultMap();
    this.auctionMap = createAuctionMap();
    this.bankMap = createBankMap();
    this.housingMap = createHousingMap(this.housingTier);
    this.professionsMap = createProfessionsMap();
    this.casinoMap = createCasinoMap();
    this.realmMap = createRealmMap();
    this.dungeonMaps = {};
    this.dungeonEnemies = {};
    this.bossChests = [];
    this.telegraphs = [];
    this.hazardZones = [];
    this.floorKeys = [];
    this.realmReturnX = null;
    this.realmReturnY = null;
    this.tutorialCleared = saved.tutorialCleared;
    this.activeMap = saved.tutorialCleared ? this.nexusMap : this.tutorialMap;
    this.tileCacheCanvas = null;

    this.px = this.activeMap.spawnX;
    this.py = this.activeMap.spawnY;
    this.camX = this.px;
    this.camY = this.py;

    this.level = Math.max(1, Math.min(20, saved.level));
    this.xp = Math.max(0, saved.xp);
    this.totalXp = Math.max(0, saved.totalXp);
    this.kills = Math.max(0, saved.kills);
    this.godKills = Math.max(0, saved.godKills);
    this.highestZone = saved.highestZone;
    this.timeAlive = Math.max(0, saved.timeAlive);
    this.famePenalty = Math.max(0, saved.famePenalty ?? 0);
    this.cloakTimer = 0;
    this.baseStats = { ...saved.baseStats };

    this.equipment = {
      weapon: saved.equipmentIds.weapon ? getItem(saved.equipmentIds.weapon) ?? null : null,
      ability: saved.equipmentIds.ability ? getItem(saved.equipmentIds.ability) ?? null : null,
      armor: saved.equipmentIds.armor ? getItem(saved.equipmentIds.armor) ?? null : null,
      neck: saved.equipmentIds.neck ? getItem(saved.equipmentIds.neck) ?? null : null,
      ring: saved.equipmentIds.ring ? getItem(saved.equipmentIds.ring) ?? null : null,
    };

    const inv: (ItemDefinition | null)[] = new Array(8).fill(null);
    for (let i = 0; i < 8; i++) {
      const id = saved.inventoryIds[i];
      inv[i] = id ? getItem(id) ?? null : null;
    }
    this.inventory = inv;
    this.hpPotions = Math.max(0, Math.min(this.maxPotions, saved.hpPotions));
    this.mpPotions = Math.max(0, Math.min(this.maxPotions, saved.mpPotions));

    const total = this.getTotalStats();
    this.hp = total.maxHp;
    this.mp = total.maxMp;

    this.populateWorldEntities();
    this.revealExplored();
    this.phase = 'PLAYING';
    const promoted = this.checkAutoPrestige();
    this.syncMusicMode();
    if (promoted || this.tutorialCleared) {
      this.saveActiveCharacter();
    }
    this.emitHud();
  }

  private buildSavedCharacterSnapshot(): SavedCharacter | null {
    if (!this.activeCharacterId) return null;
    return {
      id: this.activeCharacterId,
      username: this.username,
      classId: this.classId,
      level: this.level,
      xp: this.xp,
      totalXp: this.totalXp,
      fame: this.computeFame(),
      kills: this.kills,
      godKills: this.godKills,
      highestZone: this.highestZone,
      timeAlive: Math.round(this.timeAlive),
      tutorialCleared: this.tutorialCleared,
      baseStats: { ...this.baseStats },
      equipmentIds: {
        weapon: this.equipment.weapon?.id ?? null,
        ability: this.equipment.ability?.id ?? null,
        armor: this.equipment.armor?.id ?? null,
        neck: this.equipment.neck?.id ?? null,
        ring: this.equipment.ring?.id ?? null,
      },
      inventoryIds: this.inventory.map((item) => item?.id ?? null),
      hpPotions: this.hpPotions,
      mpPotions: this.mpPotions,
      famePenalty: this.famePenalty,
      prestiged: this.prestiged,
      createdAt: this.activeCharacterCreatedAt,
    };
  }

  private saveActiveCharacter() {
    if (!this.activeCharacterId || this.phase !== 'PLAYING') return;
    const snapshot = this.buildSavedCharacterSnapshot();
    if (!snapshot) return;
    this.persistence.onCharacterUpdated?.(snapshot);
    if (snapshot.tutorialCleared) {
      this.persistence.onLeaderboardSyncNeeded?.(snapshot);
    }
  }

  public returnToCharacterSelect() {
    if (this.phase === 'PLAYING') {
      this.saveActiveCharacter();
    }
    this.clearInputs();
    this.initNewRun(false, false, this.classId, this.username);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public getTotalStats(): CharacterStats {
    const s: CharacterStats = { ...this.baseStats };
    const pieces = [
      this.equipment.weapon,
      this.equipment.ability,
      this.equipment.armor,
      this.equipment.neck,
      this.equipment.ring,
    ];
    for (const item of pieces) {
      if (!item?.bonuses) continue;
      if (item.bonuses.maxHp) s.maxHp += item.bonuses.maxHp;
      if (item.bonuses.maxMp) s.maxMp += item.bonuses.maxMp;
      if (item.bonuses.att) s.att += item.bonuses.att;
      if (item.bonuses.def) s.def += item.bonuses.def;
      if (item.bonuses.spd) s.spd += item.bonuses.spd;
      if (item.bonuses.dex) s.dex += item.bonuses.dex;
      if (item.bonuses.vit) s.vit += item.bonuses.vit;
      if (item.bonuses.wis) s.wis += item.bonuses.wis;
    }
    const petBonuses = this.getEquippedPet()?.perks.statBonuses;
    if (petBonuses) {
      if (petBonuses.maxHp) s.maxHp += petBonuses.maxHp;
      if (petBonuses.maxMp) s.maxMp += petBonuses.maxMp;
      if (petBonuses.att) s.att += petBonuses.att;
      if (petBonuses.def) s.def += petBonuses.def;
      if (petBonuses.spd) s.spd += petBonuses.spd;
      if (petBonuses.dex) s.dex += petBonuses.dex;
      if (petBonuses.vit) s.vit += petBonuses.vit;
      if (petBonuses.wis) s.wis += petBonuses.wis;
    }
    return s;
  }

  private getCurrentZone(): ZoneId {
    if (this.activeMap.id === 'TUTORIAL') return 'TUTORIAL';
    if (
      this.activeMap.id === 'NEXUS' ||
      this.activeMap.id === 'VAULT' ||
      this.activeMap.id === 'AUCTION' ||
      this.activeMap.id === 'BANK' ||
      this.activeMap.id === 'HOUSING' ||
      this.activeMap.id === 'PROFESSIONS' ||
      this.activeMap.id === 'CASINO'
    ) {
      return 'NEXUS';
    }
    if (this.activeMap.id === 'WORLD_BOSS') return 'GODLANDS';
    if (isDungeonMapId(this.activeMap.id)) {
      return DUNGEON_CONFIGS[this.activeMap.id]?.biomeZone ?? 'HIGHLANDS';
    }
    const tx = Math.max(0, Math.min(this.activeMap.size - 1, Math.floor(this.px / TILE_SIZE)));
    const ty = Math.max(0, Math.min(this.activeMap.size - 1, Math.floor(this.py / TILE_SIZE)));
    const code = this.activeMap.biomes[ty * this.activeMap.size + tx];
    return biomeCodeToZone(code);
  }

  private getRoomLabel(): string {
    if (this.activeMap.id === 'VAULT') return 'VAULT';
    if (this.activeMap.id === 'AUCTION') return 'AUCTION HALL';
    if (this.activeMap.id === 'BANK') return 'ROYAL BANK';
    if (this.activeMap.id === 'HOUSING') return 'HOMESTEAD';
    if (this.activeMap.id === 'PROFESSIONS') return 'PROFESSION HALL';
    if (this.activeMap.id === 'CASINO') return 'CRATE ROOM';
    if (this.activeMap.id === 'WORLD_BOSS') return 'KRAKEN ARENA';
    if (isDungeonMapId(this.activeMap.id)) {
      return DUNGEON_CONFIGS[this.activeMap.id]?.label.toUpperCase() ?? 'DUNGEON';
    }
    return this.getCurrentZone();
  }

  public getRegionLabel(): string {
    if (this.activeMap.id === 'TUTORIAL') return 'Tutorial';
    if (this.activeMap.id === 'NEXUS') return 'Nexus';
    if (this.activeMap.id === 'VAULT') return 'Vault';
    if (this.activeMap.id === 'AUCTION') return 'Auction House';
    if (this.activeMap.id === 'BANK') return 'Royal Bank';
    if (this.activeMap.id === 'HOUSING') return 'Housing';
    if (this.activeMap.id === 'PROFESSIONS') return 'Profession Hall';
    if (this.activeMap.id === 'CASINO') return 'Crate Room';
    if (this.activeMap.id === 'WORLD_BOSS') return 'Kraken Arena';
    if (isDungeonMapId(this.activeMap.id)) {
      return DUNGEON_CONFIGS[this.activeMap.id]?.label ?? 'Dungeon';
    }
    const z = this.getCurrentZone();
    if (z === 'BEACH') return 'Beach';
    if (z === 'LOWLANDS') return 'Lowlands';
    if (z === 'HIGHLANDS') return 'Highlands';
    if (z === 'GODLANDS') return 'Godrealm';
    return 'Realm';
  }

  private computeRawBaseFame(): number {
    const gearBonus =
      (this.equipment.weapon?.fameBonus ?? 0) +
      (this.equipment.ability?.fameBonus ?? 0) +
      (this.equipment.armor?.fameBonus ?? 0) +
      (this.equipment.neck?.fameBonus ?? 0) +
      (this.equipment.ring?.fameBonus ?? 0);
    return (
      Math.floor(this.totalXp / 35) +
      this.kills * 2 +
      this.godKills * 15 +
      (this.level - 1) * 12 +
      gearBonus
    );
  }

  private computeFame(): number {
    return Math.max(0, this.computeRawBaseFame() - this.famePenalty);
  }

  private checkAutoPrestige(): boolean {
    if (this.phase !== 'PLAYING' || this.prestiged) return false;
    if (this.computeFame() < PRESTIGE_FAME_REQUIREMENT) return false;
    this.prestiged = true;
    retroAudio.playLevelUp();
    this.spawnFloatingText(this.px, this.py - 36, 'PRESTIGE UNLOCKED!', '#fb923c', 1.35);
    this.persistence.onGameEvent?.({
      text: `${this.username} reached ${PRESTIGE_FAME_REQUIREMENT.toLocaleString()} Fame and ascended to ${CLASSES[this.classId].prestigeName}!`,
      color: '#fb923c',
      rareDrop: true,
    });
    return true;
  }

  public setCanvasSize(w: number, h: number) {
    this.canvasWidth = Math.max(320, w);
    this.canvasHeight = Math.max(240, h);
    if (this.mouseScreenX === 0 && this.mouseScreenY === 0) {
      this.mouseScreenX = this.canvasWidth * 0.5;
      this.mouseScreenY = this.canvasHeight * 0.35;
    }
  }

  public setKeybinds(binds: { autoFire?: string; ability?: string; nexus?: string }) {
    if (binds.autoFire) this.keybinds.autoFire = binds.autoFire.toLowerCase();
    if (binds.ability) this.keybinds.ability = binds.ability;
    if (binds.nexus) this.keybinds.nexus = binds.nexus.toLowerCase();
  }

  public setShowShadows(enabled: boolean) {
    this.showShadows = enabled;
  }

  public setScreenShakeEnabled(enabled: boolean) {
    this.screenShakeEnabled = enabled;
    if (!enabled) {
      this.shakeTimer = 0;
      this.shakeMag = 0;
    }
  }

  public setEntityActionsEnabled(enabled: boolean) {
    this.entityActionsEnabled = enabled;
    if (!enabled) {
      this.particles = [];
      this.walkAnimTimer = 0;
    }
  }

  public handleKeyDown(code: string) {
    if (this.phase !== 'PLAYING') return;
    retroAudio.unlock();
    const k = code.toLowerCase();
    this.keys.add(k);

    const isAbilityKey =
      (this.keybinds.ability === ' ' || this.keybinds.ability.toLowerCase() === 'space')
        ? (k === ' ' || code === 'Space')
        : k === this.keybinds.ability.toLowerCase();

    const isAutoFireKey =
      k === this.keybinds.autoFire.toLowerCase() || (this.keybinds.autoFire.toLowerCase() === 't' && k === 't');

    const isNexusKey =
      k === this.keybinds.nexus.toLowerCase();

    if (isAbilityKey) {
      this.castMagicNova();
    } else if (isNexusKey) {
      this.teleportToNexus();
    } else if (k === '1') {
      this.useHpPotion();
    } else if (k === '2') {
      this.useMpPotion();
    } else if (k === 'c') {
      this.toggleOffCenterCamera();
    } else if (isAutoFireKey) {
      this.toggleAutoFire();
    } else if (k === 'f' || k === 'enter') {
      if (this.getNearbyInteractable()) {
        this.interact();
      }
    }
  }

  public handleKeyUp(code: string) {
    this.keys.delete(code.toLowerCase());
  }

  public clearInputs() {
    this.keys.clear();
    this.mouseDown = false;
    this.pvx = 0;
    this.pvy = 0;
  }

  public handleMouseMove(sx: number, sy: number) {
    this.mouseScreenX = sx;
    this.mouseScreenY = sy;
  }

  public handleMouseDown(button: number, sx: number, sy: number) {
    if (this.phase !== 'PLAYING') return;
    retroAudio.unlock();
    this.mouseScreenX = sx;
    this.mouseScreenY = sy;
    if (button === 0) {
      const mapId = this.activeMap.id;
      const inSafeHub =
        mapId === 'NEXUS' ||
        mapId === 'VAULT' ||
        mapId === 'AUCTION' ||
        mapId === 'BANK' ||
        mapId === 'HOUSING' ||
        mapId === 'PROFESSIONS' ||
        mapId === 'CASINO';
      if (inSafeHub && this.activeMap.npcs.length > 0) {
        const wp = this.screenToWorld(sx, sy);
        for (const npc of this.activeMap.npcs) {
          if (
            Math.abs(wp.x - npc.x) <= 24 &&
            wp.y >= npc.y - 34 &&
            wp.y <= npc.y + 28 &&
            Math.hypot(this.px - npc.x, this.py - npc.y) < 64
          ) {
            this.clearInputs();
            this.persistence.onNpcInteract?.(npc.actionId);
            return;
          }
        }
      }
      this.mouseDown = true;
    }
  }

  public handleMouseUp(button: number) {
    if (button === 0) {
      this.mouseDown = false;
    }
  }

  public findRemotePlayerAtScreenPos(
    sx: number,
    sy: number
  ): { uid: string; username: string; isAdmin: boolean } | null {
    if (this.phase !== 'PLAYING') return null;
    let best: { uid: string; username: string; isAdmin: boolean; dist: number } | null = null;
    for (const rp of this.remotePlayers.values()) {
      if (rp.zone !== this.activeMap.id) continue;
      if (!rp.uid || rp.uid === this.accountUid) continue;
      const rsc = this.worldToScreen(rp.renderX, rp.renderY);
      const dx = sx - rsc.x;
      const dy = sy - rsc.y;
      if (Math.abs(dx) <= 24 && dy >= -28 && dy <= 24) {
        const dist = Math.hypot(dx, dy);
        if (!best || dist < best.dist) {
          best = { uid: rp.uid, username: rp.username, isAdmin: rp.isAdmin, dist };
        }
      }
    }
    return best ? { uid: best.uid, username: best.username, isAdmin: best.isAdmin } : null;
  }

  public toggleOffCenterCamera() {
    this.offCenterCamera = !this.offCenterCamera;
    this.emitHud();
  }

  public toggleAutoFire() {
    this.autoFire = !this.autoFire;
    this.emitHud();
  }

  public toggleMute() {
    retroAudio.toggleMute();
    this.emitHud();
  }

  public isNearPortal(): boolean {
    if (this.activeMap.id === 'TUTORIAL' && !this.tutorialCleared) return false;
    if (Math.hypot(this.px - this.activeMap.portalX, this.py - this.activeMap.portalY) < 48) {
      return true;
    }
    const dExit = this.dungeonExitPortals[this.activeMap.id];
    if (dExit && Math.hypot(this.px - dExit.x, this.py - dExit.y) < 48) {
      return true;
    }
    return this.activeMap.extraPortals.some(
      (p) => Math.hypot(this.px - p.x, this.py - p.y) < 48
    );
  }

  private getNearbyChest(): WorldChest | null {
    if (this.activeMap.worldChests) {
      for (const c of this.activeMap.worldChests) {
        if (!c.opened && Math.hypot(this.px - c.x, this.py - c.y) < 46) {
          return c;
        }
      }
    }
    for (const c of this.bossChests) {
      if (c.mapId === this.activeMap.id && !c.opened && Math.hypot(this.px - c.x, this.py - c.y) < 48) {
        return c;
      }
    }
    return null;
  }

  private getNearbyDoor(): DungeonDoor | null {
    if (this.activeMap.id !== 'REALM' || !this.realmMap.dungeonDoors) return null;
    for (const door of this.realmMap.dungeonDoors) {
      if (Math.hypot(this.px - door.x, this.py - door.y) < 52) {
        return door;
      }
    }
    return null;
  }

  private getNearbyFloorKey(): FloorKeyDrop | null {
    for (const fk of this.floorKeys) {
      if (fk.mapId === this.activeMap.id && Math.hypot(this.px - fk.x, this.py - fk.y) < 38) {
        return fk;
      }
    }
    return null;
  }

  private getNearbyGatherNode(): WorldGatherNode | null {
    const nodes = this.activeMap.worldNodes;
    if (!nodes) return null;
    const nowMs = Date.now();
    for (const n of nodes) {
      if (n.depletedUntilMs > nowMs) continue;
      if (Math.hypot(this.px - n.x, this.py - n.y) < 46) {
        return n;
      }
    }
    return null;
  }

  public getNearbyInteractable(): NearbyInteractable | null {
    if (this.phase !== 'PLAYING') return null;

    // 0. Check Floor Key Drop right under/near player
    const fk = this.getNearbyFloorKey();
    if (fk) {
      return {
        kind: 'key',
        id: `key_${fk.id}`,
        label: fk.item.name,
        prompt: `Press [F] or Click to Pick Up ${fk.item.name}`,
      };
    }

    // 1. Check nearby NPCs / Stations first
    for (const npc of this.activeMap.npcs) {
      if (Math.hypot(this.px - npc.x, this.py - npc.y) < 64) {
        return {
          kind: 'npc',
          id: npc.actionId,
          label: `${npc.name} (${npc.title})`,
          prompt: npc.prompt,
        };
      }
    }

    // 2. Check nearby World / Boss Chests
    const chest = this.getNearbyChest();
    if (chest) {
      return {
        kind: 'chest',
        id: `chest_${chest.id}`,
        label: chest.locked ? `${chest.label} (LOCKED)` : chest.label,
        prompt: chest.locked
          ? 'Locked · Defeat the Dungeon Boss to unlock!'
          : `Press [F] or Click to Open ${chest.label}`,
      };
    }

    // 3. Check nearby Harvestable Resource Nodes (Berry Bushes, Oak Trees, Ore Veins)
    const node = this.getNearbyGatherNode();
    if (node) {
      const actionVerb =
        node.kind.startsWith('berry')
          ? 'Forage'
          : node.kind === 'tree_oak'
          ? 'Chop'
          : 'Mine';
      return {
        kind: 'node',
        id: `node_${node.id}`,
        label: node.label,
        prompt: `Press [F] or Click to ${actionVerb} ${node.label}`,
      };
    }

    // 4. Check nearby Dungeon Doors
    const door = this.getNearbyDoor();
    if (door) {
      const hasKey =
        this.keyPouch.some((item) => item?.id === door.keyItemId) ||
        this.inventory.some((item) => item?.id === door.keyItemId);
      const prompt = hasKey
        ? `Press [F] or Click to Unlock ${door.label} (Uses ${door.keyName})`
        : `Locked · Requires ${door.keyName} (Lv ${door.recommendedLevel}+)`;
      return {
        kind: 'door',
        id: door.id,
        label: `${door.label} (Lv ${door.recommendedLevel}+)`,
        prompt,
      };
    }

    // 4.5 Check Beach World Boss Gate
    if (this.activeMap.id === 'REALM' && this.realmMap.worldBossGate) {
      const gate = this.realmMap.worldBossGate;
      if (Math.hypot(this.px - gate.x, this.py - gate.y) < 88) {
        const wb = this.computeWorldBossHudState();
        const prompt = wb.gateOpen
          ? 'Press [F] or Click to Enter Abyssal Kraken Gate!'
          : `World Boss Gate Closed · ${wb.timerLabel}`;
        return {
          kind: 'door',
          id: 'world_boss_gate',
          label: 'WORLD BOSS GATE',
          prompt,
        };
      }
    }

    // 4.6 Allow late bridge teammates to slip past locked arena gate during 30s countdown
    if (
      this.activeMap.id === 'WORLD_BOSS' &&
      this.worldBossArenaLocked &&
      this.worldBossArenaCountdown > 0 &&
      Math.hypot(this.px - 55.5 * TILE_SIZE, this.py - 49.5 * TILE_SIZE) < 86
    ) {
      return {
        kind: 'door',
        id: 'world_boss_arena_entry',
        label: 'ARENA GATE',
        prompt: `Press [F] or Click to Rush Into Arena (${Math.ceil(this.worldBossArenaCountdown)}s)!`,
      };
    }

    // 4.7 Arena return portal after Kraken defeat
    if (
      this.activeMap.id === 'WORLD_BOSS' &&
      this.worldBossReturnPortalActive &&
      Math.hypot(this.px - 55.5 * TILE_SIZE, this.py - 33.5 * TILE_SIZE) < 52
    ) {
      return {
        kind: 'portal',
        id: 'world_boss_victory_exit',
        label: 'REALM EXIT',
        prompt: 'Press [F] or Click to Return to Realm',
      };
    }

    // 4.8 Dungeon & Raid victory exit portal spawned after boss defeat
    if (isDungeonMapId(this.activeMap.id)) {
      const dExit = this.dungeonExitPortals[this.activeMap.id];
      if (dExit && Math.hypot(this.px - dExit.x, this.py - dExit.y) < 52) {
        const isRaid = isRaidMapId(this.activeMap.id);
        return {
          kind: 'portal',
          id: 'dungeon_victory_exit',
          label: isRaid ? 'RAID EXIT' : 'REALM EXIT',
          prompt: isRaid
            ? 'Press [F] or Click to Exit Raid to Realm Portal'
            : 'Press [F] or Click to Exit to Realm Portal',
        };
      }
    }

    // 5. Check extra portals in Nexus (Vault / Auction / Housing / Professions / Crate Room)
    for (const p of this.activeMap.extraPortals) {
      if (Math.hypot(this.px - p.x, this.py - p.y) < 48) {
        return {
          kind: 'portal',
          id: p.id,
          label: p.label,
          prompt: `Press [F] or Click to Enter ${p.label}`,
        };
      }
    }

    // 6. Check primary map portal
    if (this.activeMap.id === 'TUTORIAL' && !this.tutorialCleared) return null;
    if (Math.hypot(this.px - this.activeMap.portalX, this.py - this.activeMap.portalY) < 48) {
      const prompt =
        this.activeMap.id === 'TUTORIAL'
          ? 'Press [F] or Click to Enter Main Lobby'
          : this.activeMap.id === 'NEXUS'
          ? 'Press [F] or Click to Enter The Realm'
          : this.activeMap.id === 'WORLD_BOSS'
          ? 'Press [F] or Click to Exit to Realm'
          : isRaidMapId(this.activeMap.id)
          ? 'Press [F] or Click to Exit Raid to Realm'
          : isDungeonMapId(this.activeMap.id)
          ? 'Press [F] or Click to Exit to Realm'
          : 'Press [F] or Click to Return to Nexus';
      return {
        kind: 'portal',
        id: 'primary_portal',
        label:
          this.activeMap.id === 'NEXUS'
            ? 'REALM PORTAL'
            : this.activeMap.id === 'WORLD_BOSS'
            ? 'REALM EXIT'
            : isRaidMapId(this.activeMap.id)
            ? 'RAID EXIT'
            : isDungeonMapId(this.activeMap.id)
            ? 'REALM EXIT'
            : 'NEXUS PORTAL',
        prompt,
      };
    }

    return null;
  }

  public interact() {
    if (this.phase !== 'PLAYING') return;
    const near = this.getNearbyInteractable();
    if (!near) return;
    if (near.kind === 'key') {
      this.pickupNearbyFloorKey();
      return;
    }
    if (near.kind === 'npc') {
      this.clearInputs();
      this.persistence.onNpcInteract?.(near.id as NpcActionId);
      return;
    }
    if (near.kind === 'chest') {
      this.openNearbyChest();
      return;
    }
    if (near.kind === 'node') {
      this.gatherNearbyNode();
      return;
    }
    if (near.id === 'world_boss_gate') {
      this.enterWorldBossGate();
      return;
    }
    if (near.id === 'world_boss_arena_entry') {
      this.px = 55.5 * TILE_SIZE;
      this.py = 44.5 * TILE_SIZE;
      this.camX = this.px;
      this.camY = this.py;
      retroAudio.playTeleport();
      this.spawnFloatingText(this.px, this.py - 20, 'ENTERED ARENA!', '#c084fc', 1.15);
      return;
    }
    if (near.id === 'world_boss_victory_exit') {
      this.exitWorldBossToRealm();
      return;
    }
    if (near.id === 'dungeon_victory_exit') {
      this.exitDungeonToRealm();
      return;
    }
    if (near.kind === 'door') {
      this.useDungeonDoor();
      return;
    }
    this.usePortal();
  }

  private spawnFloorKey(x: number, y: number, item: ItemDefinition) {
    this.floorKeys.push({
      id: this.nextEntityId++,
      mapId: this.activeMap.id,
      x: x + randRange(-8, 8),
      y: y + randRange(-6, 10),
      item,
      ttl: 90,
    });
  }

  private pickupNearbyFloorKey() {
    const fk = this.getNearbyFloorKey();
    if (!fk) return;
    if (!this.addItemToInventory(fk.item)) {
      this.spawnFloatingText(fk.x, fk.y - 20, 'Inventory Full!', '#f87171', 1.0);
      return;
    }
    this.floorKeys = this.floorKeys.filter((k) => k.id !== fk.id);
    retroAudio.playGoldChaChing();
    this.spawnFloatingText(this.px, this.py - 24, `+${fk.item.name}`, '#facc15', 1.15);
    this.emitHud();
  }

  private gatherNearbyNode() {
    const node = this.getNearbyGatherNode();
    if (!node) return;

    const isOre =
      node.kind === 'ore_stone' || node.kind === 'ore_iron' || node.kind === 'ore_arcane';
    if (isOre && !this.professions.mining.unlocked) {
      this.spawnFloatingText(
        node.x,
        node.y - 24,
        'Learn Mining in Profession Hall!',
        '#f87171',
        1.0
      );
      return;
    }
    if (node.kind === 'tree_oak' && !this.professions.woodcutting.unlocked) {
      this.spawnFloatingText(
        node.x,
        node.y - 24,
        'Learn Woodcutting in Profession Hall!',
        '#f87171',
        1.0
      );
      return;
    }

    node.depletedUntilMs = Date.now() + randInt(28000, 45000);
    retroAudio.playGather();

    const gains: Partial<Record<MaterialId, number>> = {};
    const xpGains: Partial<Record<ProfessionId, number>> = {};
    let labelText = '+1 Material';
    let color = '#4ade80';

    if (node.kind === 'berry_wild') {
      const qty = randInt(1, 3);
      gains.wild_berry = qty;
      if (this.professions.woodcutting.unlocked) xpGains.woodcutting = 12 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.wild_berry.shortLabel}`;
      color = '#fb7185';
    } else if (node.kind === 'berry_sun') {
      const qty = randInt(1, 3);
      gains.sun_berry = qty;
      if (this.professions.woodcutting.unlocked) xpGains.woodcutting = 18 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.sun_berry.shortLabel}`;
      color = '#facc15';
    } else if (node.kind === 'berry_moon') {
      const qty = randInt(1, 2);
      gains.moon_berry = qty;
      if (this.professions.woodcutting.unlocked) xpGains.woodcutting = 26 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.moon_berry.shortLabel}`;
      color = '#38bdf8';
    } else if (node.kind === 'tree_oak') {
      const qty = randInt(1, 3);
      gains.timber = qty;
      xpGains.woodcutting = 16 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.timber.shortLabel}`;
      color = '#d97706';
    } else if (node.kind === 'ore_stone') {
      const qty = randInt(1, 3);
      gains.stone = qty;
      xpGains.mining = 14 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.stone.shortLabel}`;
      color = '#cbd5e1';
    } else if (node.kind === 'ore_iron') {
      const qty = randInt(1, 2);
      gains.iron_ore = qty;
      gains.stone = randInt(1, 2);
      xpGains.mining = 24 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.iron_ore.shortLabel}`;
      color = '#94a3b8';
    } else if (node.kind === 'ore_arcane') {
      const qty = randInt(1, 2);
      gains.arcane_dust = qty;
      gains.iron_ore = 1;
      xpGains.mining = 34 * qty;
      labelText = `+${qty} ${MATERIAL_DEFS.arcane_dust.shortLabel}`;
      color = '#c084fc';
    }

    const petResMult = this.getEquippedPet()?.perks.resourceMult ?? 0;
    if (petResMult > 0) {
      for (const key of Object.keys(gains) as MaterialId[]) {
        const base = gains[key] ?? 0;
        if (base <= 0) continue;
        const scaled = base * (1 + petResMult);
        const whole = Math.floor(scaled);
        const bonus = Math.random() < scaled - whole ? 1 : 0;
        gains[key] = whole + bonus;
      }
      labelText = (Object.keys(gains) as MaterialId[])
        .filter((k) => (gains[k] ?? 0) > 0)
        .map((k) => `+${gains[k]} ${MATERIAL_DEFS[k].shortLabel}`)
        .join(' · ');
    }

    this.spawnFloatingText(node.x, node.y - 22, labelText, color, 1.1);
    if (this.entityActionsEnabled) {
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = randRange(30, 85);
        this.particles.push({
          x: node.x,
          y: node.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: 3,
          age: 0,
          maxAge: 0.35,
        });
      }
    }
    this.persistence.onMaterialsEarned?.(gains, xpGains, node.label);
    this.emitHud();
  }

  private openNearbyChest() {
    const chest = this.getNearbyChest();
    if (!chest || chest.opened) return;
    if (chest.locked) {
      this.spawnFloatingText(chest.x, chest.y - 24, 'DEFEAT BOSS TO UNLOCK!', '#f87171', 1.15);
      return;
    }
    chest.opened = true;
    const baseGold = randInt(chest.minGold, chest.maxGold);
    const goldMult = this.getEquippedPet()?.perks.goldMult ?? 0;
    const goldFound = Math.max(0, Math.round(baseGold * (1 + goldMult)));
    if (goldFound > 0) {
      this.persistence.onGoldEarned?.(goldFound, chest.label);
      this.spawnFloatingText(
        chest.x,
        chest.y - 22,
        goldMult > 0 ? `+${goldFound} GOLD! (+Pet)` : `+${goldFound} GOLD!`,
        '#facc15',
        1.2
      );
      retroAudio.playGoldChaChing();
    }

    if (chest.kind === 'world') {
      if (chest.mapId === 'REALM') {
        chest.respawnAtMs = Date.now() + randInt(35000, 65000);
        this.persistence.onWorldEvent?.({
          kind: 'world_event',
          type: 'chest_relocated',
          chestId: chest.id,
          opened: true,
          respawnAtMs: chest.respawnAtMs,
          x: chest.x,
          y: chest.y,
          zone: chest.zone,
          label: chest.label,
          minGold: chest.minGold,
          maxGold: chest.maxGold,
        });
      } else if (chest.dungeonId) {
        // Hidden breakable-wall dungeon alcove cache: bonus potions & chance for a Crate Key!
        const crateKey = getCrateKeyForDungeon(chest.dungeonId);
        if (crateKey && Math.random() < 0.52) {
          this.spawnFloorKey(chest.x + 12, chest.y + 14, crateKey);
          this.spawnFloatingText(chest.x, chest.y - 38, 'CRATE KEY!', '#2dd4bf', 1.25);
          this.persistence.onGameEvent?.({
            text: `Hidden Cache (${chest.label}): Found ${crateKey.name} on the floor!`,
            color: '#2dd4bf',
            rareDrop: true,
          });
        }
        const alcoveLoot: ItemDefinition[] = [
          getItem(Math.random() < 0.5 ? 'greater_hp_potion' : 'greater_mp_potion'),
        ];
        if (Math.random() < 0.45) {
          const statIds = ['stat_pot_att', 'stat_pot_def', 'stat_pot_spd', 'stat_pot_dex'];
          alcoveLoot.push(getItem(statIds[randInt(0, statIds.length - 1)]));
        }
        this.spawnLootBag(chest.x - 14, chest.y + 10, 'blue', alcoveLoot);
        retroAudio.playLootDrop(true);
      } else if (chest.mapId === 'TUTORIAL') {
        const tutLoot: ItemDefinition[] = [
          getItem('hp_potion'),
          getItem('mp_potion'),
          getItem('ring_t1'),
        ];
        this.spawnLootBag(chest.x, chest.y + 12, 'purple', tutLoot);
        retroAudio.playLootDrop(true);
      }
      if (this.entityActionsEnabled) {
        for (let k = 0; k < 10; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = randRange(40, 110);
          this.particles.push({
            x: chest.x,
            y: chest.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            color: '#facc15',
            size: 3,
            age: 0,
            maxAge: 0.4,
          });
        }
      }
      this.persistence.onGameEvent?.({
        text: `Opened ${chest.label} and found ${goldFound}g!`,
        color: '#facc15',
      });
    } else {
      // Raid Boss Chest or Dungeon Boss Chest
      const cfg = chest.dungeonId ? DUNGEON_CONFIGS[chest.dungeonId] : undefined;
      const diff = cfg?.difficulty ?? 1;
      const isRaid = Boolean(chest.dungeonId && isRaidMapId(chest.dungeonId));
      const pickRandom = <T,>(arr: T[]): T | null =>
        arr.length > 0 ? arr[randInt(0, arr.length - 1)] : null;
      const statPool = [
        getItem('stat_pot_att'),
        getItem('stat_pot_def'),
        getItem('stat_pot_spd'),
        getItem('stat_pot_dex'),
      ];

      if (isRaid) {
        const loot: ItemDefinition[] = [
          getItem(Math.random() < 0.5 ? 'greater_hp_potion' : 'greater_mp_potion'),
          statPool[randInt(0, statPool.length - 1)],
          statPool[randInt(0, statPool.length - 1)],
        ];
        const rareItem = pickRandom(getAllLootForTier('R'));
        if (rareItem) loot.push(rareItem);
        if (Math.random() < 0.45) {
          const highItem = pickRandom(getAllLootForTier(Math.random() < 0.35 ? 'MR' : 'UR'));
          if (highItem) loot.push(highItem);
        }
        let gotGod = false;
        if (Math.random() < 0.18) {
          const godItem = pickRandom(getAllLootForTier('G'));
          if (godItem) {
            loot.push(godItem);
            gotGod = true;
          }
        }
        // Drop high-tier Crate Key in Raid Treasury!
        let foundCrateKey: ItemDefinition | null = null;
        if (Math.random() < 0.72) {
          const ck = getItem(Math.random() < 0.7 ? 'crate_key_sanctum' : 'crate_key_forge');
          if (ck) {
            foundCrateKey = ck;
            this.spawnFloorKey(chest.x - 16, chest.y + 18, ck);
          }
        }
        const bagTier: BagTier = gotGod ? 'gold' : 'crimson';
        this.spawnLootBag(chest.x + 18, chest.y + 8, bagTier, loot);
        retroAudio.playLootDrop(true);
        this.spawnFloatingText(
          chest.x,
          chest.y - 38,
          gotGod ? 'GOD SET TREASURY!' : foundCrateKey ? 'RAID + CRATE KEY!' : 'RAID TREASURY!',
          gotGod ? '#facc15' : '#fb7185',
          1.35
        );
        this.persistence.onGameEvent?.({
          text: `${chest.label}: +${goldFound}g, ${loot.map((i) => `${i.name} (${i.tier})`).join(', ')}${foundCrateKey ? `, & ${foundCrateKey.name}` : ''}`,
          color: gotGod ? '#facc15' : '#fb7185',
          rareDrop: true,
        });
      } else {
        const loot: ItemDefinition[] = [
          getItem(Math.random() < 0.5 ? 'greater_hp_potion' : 'greater_mp_potion'),
        ];
        if (Math.random() < 0.4 + diff * 0.08) {
          loot.push(statPool[randInt(0, statPool.length - 1)]);
        }

        const tierMap: ('T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'T8')[] =
          diff === 1
            ? ['T2', 'T3']
            : diff === 2
            ? ['T3', 'T4']
            : diff === 3
            ? ['T4', 'T5']
            : diff === 4
            ? ['T5', 'T6', 'T7']
            : ['T6', 'T7', 'T8'];
        const chosenTier = tierMap[randInt(0, tierMap.length - 1)];
        const picked = pickRandom(getAllLootForTier(chosenTier));
        if (picked) loot.push(picked);
        const bagTier: BagTier = diff >= 3 ? 'blue' : 'purple';
        let rareDrop = false;

        // Matching Dungeon Crate Key drop onto the floor beside the Boss Chest!
        let foundCrateKey: ItemDefinition | null = null;
        if (chest.dungeonId && Math.random() < 0.85) {
          const ck = getCrateKeyForDungeon(chest.dungeonId);
          if (ck) {
            foundCrateKey = ck;
            rareDrop = true;
            this.spawnFloorKey(chest.x + 16, chest.y + 18, ck);
            this.spawnFloatingText(chest.x, chest.y - 54, `${ck.name.toUpperCase()}!`, '#2dd4bf', 1.2);
          }
        }

        // Rare Raid Key drop directly onto the floor near the Boss Chest!
        const raidKeyChance = [0.05, 0.09, 0.14, 0.20, 0.27][diff - 1] ?? 0.07;
        let foundRaidKey: ItemDefinition | null = null;
        if (Math.random() < raidKeyChance) {
          const rkId =
            diff <= 2
              ? 'raid_key_citadel'
              : diff <= 4
              ? RAID_KEY_ITEMS[randInt(0, 1)]
              : RAID_KEY_ITEMS[randInt(0, RAID_KEY_ITEMS.length - 1)];
          const rk = getItem(rkId);
          if (rk) {
            foundRaidKey = rk;
            rareDrop = true;
            this.spawnFloorKey(chest.x - 16, chest.y + 18, rk);
            this.spawnFloatingText(chest.x, chest.y - 40, 'RAID KEY ON FLOOR!', '#facc15', 1.35);
          }
        }

        this.spawnLootBag(chest.x + 18, chest.y + 8, bagTier, loot);
        retroAudio.playLootDrop(true);
        const extras: string[] = [];
        if (foundCrateKey) extras.push(foundCrateKey.name);
        if (foundRaidKey) extras.push(foundRaidKey.name);
        this.persistence.onGameEvent?.({
          text: `${chest.label}: +${goldFound}g, ${loot.map((i) => `${i.name} (${i.tier})`).join(', ')}${extras.length > 0 ? `, & ${extras.join(', ')} on the floor` : ''}`,
          color: foundRaidKey ? '#facc15' : foundCrateKey ? '#2dd4bf' : '#38bdf8',
          rareDrop,
        });
      }
    }
    this.emitHud();
  }

  private useDungeonDoor() {
    const door = this.getNearbyDoor();
    if (!door) return;
    const pouchKeyIdx = this.keyPouch.findIndex((item) => item?.id === door.keyItemId);
    const keyIdx =
      pouchKeyIdx === -1 ? this.inventory.findIndex((item) => item?.id === door.keyItemId) : -1;
    if (pouchKeyIdx === -1 && keyIdx === -1) {
      this.spawnFloatingText(door.x, door.y - 26, `Need ${door.keyName}!`, '#f87171', 1.05);
      return;
    }
    if (pouchKeyIdx !== -1) {
      this.keyPouch[pouchKeyIdx] = null;
      this.persistKeyPouch();
    } else {
      this.inventory[keyIdx] = null;
    }

    // Immediately remove the consumed dungeon door for everyone and relocate a fresh door elsewhere in the Realm
    if (this.realmMap.dungeonDoors) {
      this.realmMap.dungeonDoors = this.realmMap.dungeonDoors.filter((d) => d.id !== door.id);
      const replacement = spawnReplacementDungeonDoor(
        this.realmMap,
        door.dungeonMapId,
        door.x,
        door.y,
        this.nextEntityId++
      );
      if (replacement) {
        this.realmMap.dungeonDoors.push(replacement);
        this.persistence.onWorldEvent?.({
          kind: 'world_event',
          type: 'door_relocated',
          removedDoorId: door.id,
          newDoor: replacement,
        });
      }
    }

    this.saveActiveCharacter();
    this.persistence.onGameEvent?.({
      text: `${this.username} unlocked ${door.label}! Portal consumed — party members can Teleport to Leader.`,
      color: '#facc15',
    });
    this.enterDungeon(door.dungeonMapId, true, { x: door.x, y: door.y });
  }

  public applyNetworkWorldEvent(ev: WorldSyncEvent) {
    if (ev.type === 'door_relocated') {
      if (!this.realmMap.dungeonDoors) return;
      this.realmMap.dungeonDoors = this.realmMap.dungeonDoors.filter(
        (d) => d.id !== ev.removedDoorId && d.id !== ev.newDoor.id
      );
      this.realmMap.dungeonDoors.push(ev.newDoor);
      return;
    }
    if (ev.type === 'chest_relocated') {
      const chest = this.realmMap.worldChests?.find((c) => c.id === ev.chestId);
      if (!chest) return;
      chest.opened = ev.opened;
      chest.respawnAtMs = ev.respawnAtMs;
      chest.x = ev.x;
      chest.y = ev.y;
      chest.zone = ev.zone;
      chest.label = ev.label;
      chest.minGold = ev.minGold;
      chest.maxGold = ev.maxGold;
      return;
    }
    if (ev.type === 'player_attack') {
      if (this.phase !== 'PLAYING') return;
      if (ev.uid && this.accountUid && ev.uid === this.accountUid) return;
      if (ev.zone && ev.zone !== this.activeMap.id) return;
      for (const p of ev.projectiles) {
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: false,
          visualOnly: true,
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          baseAngle: p.baseAngle,
          speed: p.speed,
          age: 0,
          maxAge: p.maxAge,
          damage: p.damage,
          radius: p.radius,
          color: p.color,
          spriteId: p.spriteId,
          waveAmp: p.waveAmp,
          waveFreq: p.waveFreq,
          wavePhase: p.wavePhase,
          piercing: p.piercing,
          hitIds: new Set(),
        });
      }
      return;
    }
    if (ev.type === 'world_boss_sync') {
      if (ev.uid && this.accountUid && ev.uid === this.accountUid) return;
      if (ev.action === 'reset') {
        // Never yank a player mid-fight inside the locked arena back to the bridge
        const inActiveFight =
          this.activeMap.id === 'WORLD_BOSS' &&
          (this.worldBossArenaLocked || this.worldBossBossSpawned);
        if (!inActiveFight) {
          this.resetWorldBossInstance(false, false);
        }
        return;
      }
      if (ev.action === 'arena_lock') {
        if (!this.worldBossArenaLocked) {
          this.setWorldBossArenaGateLocked(true);
          this.worldBossArenaCountdown = Math.max(0, ev.arenaCountdownSec ?? 30);
          if (this.activeMap.id === 'WORLD_BOSS') {
            this.spawnFloatingText(
              55.5 * TILE_SIZE,
              29.5 * TILE_SIZE,
              `ARENA LOCKED! BOSS IN ${Math.ceil(this.worldBossArenaCountdown)}s`,
              '#facc15',
              1.2
            );
          }
        }
        return;
      }
      if (ev.action === 'boss_damage' && typeof ev.bossHp === 'number') {
        const kraken = this.worldBossEnemies.find((en) => en.kind === 'world_boss_kraken');
        if (kraken && ev.bossHp < kraken.hp) {
          kraken.hp = Math.max(1, ev.bossHp);
          kraken.hitFlashTimer = 0.06;
        }
        return;
      }
      if (ev.action === 'mini_kill' && typeof ev.enemyId === 'number') {
        const idx = this.worldBossEnemies.findIndex((en) => en.id === ev.enemyId);
        if (idx >= 0) {
          this.worldBossEnemies.splice(idx, 1);
          this.worldBossWaveMiniIds.delete(ev.enemyId);
          this.checkKrakenSubmergeWaveClear();
        }
        return;
      }
      if (ev.action === 'phase_change' && ev.bossPhase) {
        if (ev.bossPhase === 'FIGHT_DAZED') {
          this.worldBossPhaseState = 'DAZED';
          this.worldBossDazedTimer = 7.5;
        } else if (ev.bossPhase === 'FIGHT_NORMAL') {
          this.worldBossPhaseState = 'NORMAL';
          this.worldBossDazedTimer = 0;
        }
      }
      return;
    }
  }

  private enterDungeon(
    dungeonId: MapId,
    resetFresh: boolean,
    portalOrigin?: { x: number; y: number }
  ) {
    if (resetFresh) {
      // Every fresh key unlock generates a brand-new procedural dungeon layout!
      this.dungeonMaps[dungeonId] = createDungeonMap(dungeonId);
      delete this.dungeonExitPortals[dungeonId];
      this.populateDungeon(dungeonId, true);
    }
    const dMap = this.getOrCreateDungeonMap(dungeonId);
    if (this.activeMap.id === 'REALM') {
      this.realmReturnX = portalOrigin ? portalOrigin.x : this.px;
      this.realmReturnY = portalOrigin ? portalOrigin.y : this.py;
    }
    const cfg = DUNGEON_CONFIGS[dungeonId];
    this.enterMap(dMap, cfg ? cfg.label.toUpperCase() : 'DUNGEON', cfg?.accentColor ?? '#38bdf8');
  }

  private exitDungeonToRealm() {
    retroAudio.playTeleport();
    this.teleportFlash = 0.35;
    this.projectiles = [];
    this.telegraphs = [];
    this.bags = [];
    this.activeMap = this.realmMap;
    this.px = this.realmReturnX ?? this.realmMap.spawnX;
    this.py = this.realmReturnY ?? this.realmMap.spawnY;
    this.realmReturnX = null;
    this.realmReturnY = null;
    this.tileCacheCanvas = null;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.spawnFloatingText(this.px, this.py - 20, 'Returned to The Realm', '#38bdf8', 1.1);
    this.revealExplored();
    this.syncMusicMode();
    if (this.latestPresencePlayers.length > 0) {
      this.syncPresenceRemotes(this.latestPresencePlayers);
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  private enterMap(targetMap: GameMap, bannerText: string, color: string) {
    retroAudio.playTeleport();
    this.teleportFlash = 0.35;
    this.projectiles = [];
    this.telegraphs = [];
    this.bags = [];
    this.activeMap = targetMap;
    this.tileCacheCanvas = null;
    this.px = targetMap.spawnX;
    this.py = targetMap.spawnY;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.spawnFloatingText(this.px, this.py - 20, bannerText, color, 1.1);
    this.revealExplored();
    this.syncMusicMode();
    if (this.latestPresencePlayers.length > 0) {
      this.syncPresenceRemotes(this.latestPresencePlayers);
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  public usePortal() {
    if (this.phase !== 'PLAYING') return;
    if (this.activeMap.id === 'TUTORIAL' && !this.tutorialCleared) {
      this.spawnFloatingText(this.px, this.py - 20, 'Defeat Crypt Warden!', '#f87171', 1.0);
      return;
    }

    // Check extra portals first
    for (const p of this.activeMap.extraPortals) {
      if (Math.hypot(this.px - p.x, this.py - p.y) < 48) {
        if (p.targetMapId === 'VAULT') {
          this.enterMap(this.vaultMap, 'Vault Chamber', '#fbbf24');
          return;
        }
        if (p.targetMapId === 'AUCTION') {
          this.enterMap(this.auctionMap, 'Grand Auction Hall', '#c084fc');
          return;
        }
        if (p.targetMapId === 'BANK') {
          this.enterMap(this.bankMap, 'Nexus Royal Bank', '#34d399');
          return;
        }
        if (p.targetMapId === 'HOUSING') {
          this.enterMap(this.housingMap, 'Personal Homestead', '#34d399');
          return;
        }
        if (p.targetMapId === 'PROFESSIONS') {
          this.enterMap(this.professionsMap, 'Profession Hall', '#facc15');
          return;
        }
        if (p.targetMapId === 'CASINO') {
          this.enterMap(this.casinoMap, 'Crate Opening Room', '#facc15');
          return;
        }
      }
    }

    retroAudio.playTeleport();
    this.teleportFlash = 0.35;
    this.projectiles = [];
    this.telegraphs = [];
    this.bags = [];

    if (this.activeMap.id === 'TUTORIAL') {
      this.activeMap = this.nexusMap;
      this.px = this.nexusMap.spawnX;
      this.py = this.nexusMap.spawnY;
      const total = this.getTotalStats();
      this.hp = total.maxHp;
      this.mp = total.maxMp;
      this.spawnFloatingText(this.px, this.py - 20, 'Welcome to Main Lobby!', '#38bdf8', 1.15);
    } else if (this.activeMap.id === 'NEXUS') {
      this.activeMap = this.realmMap;
      this.px = this.realmMap.spawnX;
      this.py = this.realmMap.spawnY;
      this.spawnFloatingText(this.px, this.py - 20, 'Entered The Realm!', '#38bdf8', 1.1);
    } else if (this.activeMap.id === 'WORLD_BOSS') {
      this.exitWorldBossToRealm();
      return;
    } else if (isDungeonMapId(this.activeMap.id)) {
      this.exitDungeonToRealm();
      return;
    } else if (this.activeMap.id === 'BANK') {
      this.activeMap = this.nexusMap;
      this.px = (Math.floor(this.nexusMap.size / 2) - 12.5) * TILE_SIZE;
      this.py = (Math.floor(this.nexusMap.size / 2) + 1.0) * TILE_SIZE;
      this.spawnFloatingText(this.px, this.py - 20, 'Exited Royal Bank', '#34d399', 1.1);
    } else {
      this.activeMap = this.nexusMap;
      this.px = this.nexusMap.spawnX;
      this.py = this.nexusMap.spawnY;
      this.spawnFloatingText(this.px, this.py - 20, 'Welcome to Nexus', '#c084fc', 1.1);
    }
    this.tileCacheCanvas = null;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.revealExplored();
    this.syncMusicMode();
    if (this.latestPresencePlayers.length > 0) {
      this.syncPresenceRemotes(this.latestPresencePlayers);
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  public teleportToNexus() {
    if (this.phase !== 'PLAYING') return;
    if (this.activeMap.id === 'TUTORIAL' && !this.tutorialCleared) {
      this.spawnFloatingText(this.px, this.py - 22, 'Defeat Crypt Warden first!', '#f87171', 1.05);
      return;
    }
    if (this.activeMap.id === 'NEXUS') {
      // Recenter inside Nexus
      this.px = this.nexusMap.spawnX;
      this.py = this.nexusMap.spawnY;
      this.pvx = 0;
      this.pvy = 0;
      this.camX = this.px;
      this.camY = this.py;
      this.teleportFlash = 0.25;
      retroAudio.playTeleport();
      this.emitHud();
      return;
    }
    retroAudio.playTeleport();
    this.teleportFlash = 0.4;
    this.projectiles = [];
    this.telegraphs = [];
    this.bags = [];
    this.activeMap = this.nexusMap;
    this.tileCacheCanvas = null;
    this.px = this.nexusMap.spawnX;
    this.py = this.nexusMap.spawnY;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.spawnFloatingText(this.px, this.py - 22, 'NEXUS!', '#38bdf8', 1.25);
    this.syncMusicMode();
    if (this.latestPresencePlayers.length > 0) {
      this.syncPresenceRemotes(this.latestPresencePlayers);
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  public teleportToTeammate(opts: {
    mapId: MapId;
    x?: number;
    y?: number;
    tx?: number;
    ty?: number;
    targetName: string;
  }): boolean {
    if (this.phase !== 'PLAYING') return false;
    if (this.activeMap.id === 'TUTORIAL' && !this.tutorialCleared && opts.mapId !== 'TUTORIAL') {
      this.spawnFloatingText(this.px, this.py - 22, 'Complete Tutorial first!', '#f87171', 1.05);
      return false;
    }
    const targetMap = this.getMapById(opts.mapId);
    if (!targetMap) return false;

    const minPx = TILE_SIZE * 1.5;
    const maxPx = (targetMap.size - 1.5) * TILE_SIZE;
    let destX = targetMap.spawnX;
    let destY = targetMap.spawnY;

    if (opts.x !== undefined && opts.y !== undefined && Number.isFinite(opts.x) && Number.isFinite(opts.y)) {
      destX = Math.max(minPx, Math.min(maxPx, opts.x));
      destY = Math.max(minPx, Math.min(maxPx, opts.y));
    } else if (opts.tx !== undefined && opts.ty !== undefined && Number.isFinite(opts.tx) && Number.isFinite(opts.ty)) {
      const baseTx = Math.max(1, Math.min(targetMap.size - 2, Math.floor(opts.tx)));
      const baseTy = Math.max(1, Math.min(targetMap.size - 2, Math.floor(opts.ty)));
      destX = (baseTx + 0.5) * TILE_SIZE;
      destY = (baseTy + 0.5) * TILE_SIZE;
      const baseIdx = baseTy * targetMap.size + baseTx;
      if (targetMap.solid[baseIdx] !== 0) {
        let found = false;
        for (let r = 1; r <= 4 && !found; r++) {
          for (let dy = -r; dy <= r && !found; dy++) {
            for (let dx = -r; dx <= r && !found; dx++) {
              const cx = baseTx + dx;
              const cy = baseTy + dy;
              if (cx < 1 || cy < 1 || cx >= targetMap.size - 1 || cy >= targetMap.size - 1) continue;
              if (targetMap.solid[cy * targetMap.size + cx] === 0) {
                destX = (cx + 0.5) * TILE_SIZE;
                destY = (cy + 0.5) * TILE_SIZE;
                found = true;
              }
            }
          }
        }
      }
    }

    const switchingMap = targetMap.id !== this.activeMap.id;
    if (switchingMap && this.activeMap.id === 'REALM' && isDungeonMapId(targetMap.id)) {
      this.realmReturnX = this.px;
      this.realmReturnY = this.py;
    }
    retroAudio.playTeleport();
    this.teleportFlash = 0.35;
    if (switchingMap) {
      this.projectiles = [];
      this.telegraphs = [];
      this.bags = [];
      this.activeMap = targetMap;
      this.tileCacheCanvas = null;
    }
    this.px = destX;
    this.py = destY;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = destX;
    this.camY = destY;
    this.spawnFloatingText(this.px, this.py - 22, `TP -> ${opts.targetName}`, '#38bdf8', 1.15);
    this.revealExplored();
    this.syncMusicMode();
    if (switchingMap && this.latestPresencePlayers.length > 0) {
      this.syncPresenceRemotes(this.latestPresencePlayers);
    }
    this.saveActiveCharacter();
    this.emitHud();
    return true;
  }

  public useHpPotion(): boolean {
    if (this.phase !== 'PLAYING' || this.hpPotions <= 0) return false;
    const total = this.getTotalStats();
    if (this.hp >= total.maxHp) return false;
    this.hpPotions--;
    const heal = 100;
    this.hp = Math.min(total.maxHp, this.hp + heal);
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 18, `+${heal} HP`, '#ef4444', 1.0);
    this.emitHud();
    return true;
  }

  public useMpPotion(): boolean {
    if (this.phase !== 'PLAYING' || this.mpPotions <= 0) return false;
    const total = this.getTotalStats();
    if (this.mp >= total.maxMp) return false;
    this.mpPotions--;
    const heal = 100;
    this.mp = Math.min(total.maxMp, this.mp + heal);
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 18, `+${heal} MP`, '#3b82f6', 1.0);
    this.emitHud();
    return true;
  }

  private consumeItem(item: ItemDefinition): boolean {
    if (item.id === 'hp_potion') {
      if (this.hpPotions < this.maxPotions) {
        this.hpPotions++;
        retroAudio.playPotion();
        this.spawnFloatingText(this.px, this.py - 18, '+1 HP Pot', '#fca5a5', 0.95);
        return true;
      }
      return this.useHpPotionDirect(item.healHp ?? 100);
    }
    if (item.id === 'mp_potion') {
      if (this.mpPotions < this.maxPotions) {
        this.mpPotions++;
        retroAudio.playPotion();
        this.spawnFloatingText(this.px, this.py - 18, '+1 MP Pot', '#93c5fd', 0.95);
        return true;
      }
      return this.useMpPotionDirect(item.healMp ?? 100);
    }
    if (item.permanentStat && item.permanentAmount) {
      this.baseStats[item.permanentStat] += item.permanentAmount;
      retroAudio.playLevelUp();
      this.spawnFloatingText(
        this.px,
        this.py - 22,
        `+${item.permanentAmount} ${item.permanentStat.toUpperCase()}!`,
        '#22d3ee',
        1.15
      );
      return true;
    }
    return false;
  }

  private useHpPotionDirect(amount: number): boolean {
    const total = this.getTotalStats();
    if (this.hp >= total.maxHp) return false;
    this.hp = Math.min(total.maxHp, this.hp + amount);
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 18, `+${amount} HP`, '#ef4444', 1.0);
    return true;
  }

  private useMpPotionDirect(amount: number): boolean {
    const total = this.getTotalStats();
    if (this.mp >= total.maxMp) return false;
    this.mp = Math.min(total.maxMp, this.mp + amount);
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 18, `+${amount} MP`, '#3b82f6', 1.0);
    return true;
  }

  // Inventory & Loot Bag interactions
  public clickInventorySlot(idx: number) {
    if (this.phase !== 'PLAYING') return;
    const item = this.inventory[idx];
    if (!item) return;

    if (item.category === 'consumable') {
      if (isPetEggItem(item)) {
        this.spawnFloatingText(
          this.px,
          this.py - 22,
          'Hatch in Homestead Pet Sanctuary!',
          '#f472b6',
          1.0
        );
        return;
      }
      if (item.id === 'hp_potion') {
        if (this.useHpPotionDirect(item.healHp ?? 100)) {
          this.inventory[idx] = null;
        }
      } else if (item.id === 'mp_potion') {
        if (this.useMpPotionDirect(item.healMp ?? 100)) {
          this.inventory[idx] = null;
        }
      } else if (item.id === 'greater_hp_potion') {
        if (this.useHpPotionDirect(item.healHp ?? 220)) {
          this.inventory[idx] = null;
        }
      } else if (item.id === 'greater_mp_potion') {
        if (this.useMpPotionDirect(item.healMp ?? 220)) {
          this.inventory[idx] = null;
        }
      } else if (item.id === 'elixir_renewal') {
        const total = this.getTotalStats();
        if (this.hp < total.maxHp || this.mp < total.maxMp) {
          const healHp = item.healHp ?? 160;
          const healMp = item.healMp ?? 160;
          this.hp = Math.min(total.maxHp, this.hp + healHp);
          this.mp = Math.min(total.maxMp, this.mp + healMp);
          retroAudio.playPotion();
          this.spawnFloatingText(this.px, this.py - 20, `+${healHp} HP · +${healMp} MP`, '#e879f9', 1.05);
          this.inventory[idx] = null;
        }
      } else if (this.consumeItem(item)) {
        this.inventory[idx] = null;
      }
      this.checkAutoPrestige();
      this.saveActiveCharacter();
      this.emitHud();
      return;
    }

    if (!canClassEquip(this.classId, item)) {
      this.spawnFloatingText(
        this.px,
        this.py - 20,
        `${CLASSES[this.classId].name} cannot equip`,
        '#f87171',
        0.95
      );
      return;
    }

    // Equip gear and swap previous item into inventory slot
    const slotKey = item.category as keyof EquipmentLoadout;
    const prev = this.equipment[slotKey];
    this.equipment[slotKey] = item;
    this.inventory[idx] = prev;

    const total = this.getTotalStats();
    this.hp = Math.min(this.hp, total.maxHp);
    this.mp = Math.min(this.mp, total.maxMp);
    retroAudio.playPotion();
    this.checkAutoPrestige();
    this.saveActiveCharacter();
    this.emitHud();
  }

  public dropInventorySlot(idx: number) {
    if (this.phase !== 'PLAYING') return;
    const item = this.inventory[idx];
    if (!item) return;
    this.inventory[idx] = null;
    this.spawnLootBag(this.px, this.py, 'brown', [item]);
    this.saveActiveCharacter();
    this.emitHud();
  }

  public unequipSlot(slot: keyof EquipmentLoadout) {
    if (this.phase !== 'PLAYING') return;
    // Keep weapon equipped if no spare slot; allow swapping otherwise
    const item = this.equipment[slot];
    if (!item) return;
    const emptyIdx = this.inventory.findIndex((x) => x === null);
    if (emptyIdx === -1) return;
    if (slot === 'weapon') return; // always keep a staff in hand unless swapped
    this.inventory[emptyIdx] = item;
    this.equipment[slot] = null;
    const total = this.getTotalStats();
    this.hp = Math.min(this.hp, total.maxHp);
    this.mp = Math.min(this.mp, total.maxMp);
    this.saveActiveCharacter();
    this.emitHud();
  }

  public swapOrMoveInventorySlot(fromIdx: number, toIdx: number) {
    if (this.phase !== 'PLAYING') return;
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= this.inventory.length ||
      toIdx >= this.inventory.length
    ) {
      return;
    }
    const tmp = this.inventory[toIdx];
    this.inventory[toIdx] = this.inventory[fromIdx];
    this.inventory[fromIdx] = tmp;
    this.saveActiveCharacter();
    this.emitHud();
  }

  public equipFromInventoryToSlot(invIdx: number, targetSlot: keyof EquipmentLoadout) {
    if (this.phase !== 'PLAYING') return;
    if (invIdx < 0 || invIdx >= this.inventory.length) return;
    const item = this.inventory[invIdx];
    if (!item || item.category !== targetSlot) return;
    if (!canClassEquip(this.classId, item)) {
      this.spawnFloatingText(
        this.px,
        this.py - 20,
        `${CLASSES[this.classId].name} cannot equip`,
        '#f87171',
        0.95
      );
      return;
    }
    const prev = this.equipment[targetSlot];
    this.equipment[targetSlot] = item;
    this.inventory[invIdx] = prev;
    const total = this.getTotalStats();
    this.hp = Math.min(this.hp, total.maxHp);
    this.mp = Math.min(this.mp, total.maxMp);
    retroAudio.playPotion();
    this.checkAutoPrestige();
    this.saveActiveCharacter();
    this.emitHud();
  }

  public unequipToInventorySlot(equipSlot: keyof EquipmentLoadout, invIdx: number) {
    if (this.phase !== 'PLAYING') return;
    if (invIdx < 0 || invIdx >= this.inventory.length) return;
    const equipped = this.equipment[equipSlot];
    if (!equipped) return;
    const targetItem = this.inventory[invIdx];
    if (targetItem === null) {
      if (equipSlot === 'weapon') return;
      this.inventory[invIdx] = equipped;
      this.equipment[equipSlot] = null;
    } else if (targetItem.category === equipSlot && canClassEquip(this.classId, targetItem)) {
      this.equipment[equipSlot] = targetItem;
      this.inventory[invIdx] = equipped;
    } else {
      return;
    }
    const total = this.getTotalStats();
    this.hp = Math.min(this.hp, total.maxHp);
    this.mp = Math.min(this.mp, total.maxMp);
    this.saveActiveCharacter();
    this.emitHud();
  }

  public dropEquipSlot(equipSlot: keyof EquipmentLoadout) {
    if (this.phase !== 'PLAYING') return;
    if (equipSlot === 'weapon') return;
    const item = this.equipment[equipSlot];
    if (!item) return;
    this.equipment[equipSlot] = null;
    this.spawnLootBag(this.px, this.py, 'brown', [item]);
    const total = this.getTotalStats();
    this.hp = Math.min(this.hp, total.maxHp);
    this.mp = Math.min(this.mp, total.maxMp);
    this.saveActiveCharacter();
    this.emitHud();
  }

  public pickupBagItemToSlot(bagItemIdx: number, invIdx: number): string | null {
    if (this.phase !== 'PLAYING') return null;
    if (invIdx < 0 || invIdx >= this.inventory.length) return null;
    const hit = this.resolveMergedBagSlot(bagItemIdx);
    if (!hit) return null;
    const { bag, slotIdx } = hit;
    const item = bag.items[slotIdx];
    if (!item) return null;

    const existing = this.inventory[invIdx];
    this.inventory[invIdx] = item;
    bag.items[slotIdx] = existing;
    retroAudio.playPotion();
    if (isPetEggItem(item) && item.petId) {
      this.persistence.onPetEggAcquired?.(item.petId);
    }
    if (bag.items.every((x) => x === null)) {
      this.bags = this.bags.filter((b) => b.id !== bag.id);
    }
    this.saveActiveCharacter();
    this.emitHud();
    return null;
  }

  public pickupBagItemToEquip(bagItemIdx: number, targetSlot: keyof EquipmentLoadout): string | null {
    if (this.phase !== 'PLAYING') return null;
    const hit = this.resolveMergedBagSlot(bagItemIdx);
    if (!hit) return null;
    const { bag, slotIdx } = hit;
    const item = bag.items[slotIdx];
    if (!item || item.category !== targetSlot) return null;
    if (!canClassEquip(this.classId, item)) {
      this.spawnFloatingText(
        this.px,
        this.py - 20,
        `${CLASSES[this.classId].name} cannot equip`,
        '#f87171',
        0.95
      );
      return `${CLASSES[this.classId].name} cannot equip ${item.name}`;
    }
    const prev = this.equipment[targetSlot];
    this.equipment[targetSlot] = item;
    bag.items[slotIdx] = prev;
    if (bag.items.every((x) => x === null)) {
      this.bags = this.bags.filter((b) => b.id !== bag.id);
    }
    const total = this.getTotalStats();
    this.hp = Math.min(this.hp, total.maxHp);
    this.mp = Math.min(this.mp, total.maxMp);
    retroAudio.playPotion();
    this.checkAutoPrestige();
    this.saveActiveCharacter();
    this.emitHud();
    return null;
  }

  public pickupBagItemToKeyPouch(bagItemIdx: number, pouchIdx?: number): string | null {
    if (this.phase !== 'PLAYING') return null;
    const hit = this.resolveMergedBagSlot(bagItemIdx);
    if (!hit) return null;
    const { bag, slotIdx } = hit;
    const item = bag.items[slotIdx];
    if (!item) return null;
    if (!isKeyItem(item)) return 'Only keys fit in the Key Pouch!';
    const targetIdx =
      pouchIdx !== undefined && pouchIdx >= 0 && pouchIdx < 4
        ? pouchIdx
        : this.keyPouch.findIndex((k) => k === null);
    if (targetIdx === -1) return 'Key Pouch is full (4/4)!';
    const prev = this.keyPouch[targetIdx];
    this.keyPouch[targetIdx] = item;
    bag.items[slotIdx] = prev;
    if (bag.items.every((x) => x === null)) {
      this.bags = this.bags.filter((b) => b.id !== bag.id);
    }
    retroAudio.playPotion();
    this.spawnFloatingText(this.px, this.py - 20, `${item.name} -> Key Pouch`, '#facc15', 0.95);
    this.persistKeyPouch();
    this.emitHud();
    return null;
  }

  public moveKeyInventoryToPouch(invIdx: number, pouchIdx?: number): string | null {
    if (this.phase !== 'PLAYING') return null;
    if (invIdx < 0 || invIdx >= this.inventory.length) return null;
    const item = this.inventory[invIdx];
    if (!item) return null;
    if (!isKeyItem(item)) return 'Only keys fit in the Key Pouch!';
    const targetIdx =
      pouchIdx !== undefined && pouchIdx >= 0 && pouchIdx < 4
        ? pouchIdx
        : this.keyPouch.findIndex((k) => k === null);
    if (targetIdx === -1) return 'Key Pouch is full (4/4)!';
    const prev = this.keyPouch[targetIdx];
    this.keyPouch[targetIdx] = item;
    this.inventory[invIdx] = prev;
    retroAudio.playPotion();
    this.persistKeyPouch();
    this.saveActiveCharacter();
    this.emitHud();
    return null;
  }

  public moveKeyPouchToInventory(pouchIdx: number, invIdx?: number): string | null {
    if (this.phase !== 'PLAYING') return null;
    if (pouchIdx < 0 || pouchIdx >= 4) return null;
    const item = this.keyPouch[pouchIdx];
    if (!item) return null;
    const targetIdx =
      invIdx !== undefined && invIdx >= 0 && invIdx < this.inventory.length
        ? invIdx
        : this.inventory.findIndex((x) => x === null);
    if (targetIdx === -1) return 'Inventory is full!';
    const existing = this.inventory[targetIdx];
    if (existing !== null && !isKeyItem(existing)) {
      return 'Swap target must be empty or another key!';
    }
    this.inventory[targetIdx] = item;
    this.keyPouch[pouchIdx] = existing;
    retroAudio.playPotion();
    this.persistKeyPouch();
    this.saveActiveCharacter();
    this.emitHud();
    return null;
  }

  public swapKeyPouchSlots(fromIdx: number, toIdx: number) {
    if (this.phase !== 'PLAYING') return;
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= 4 || toIdx >= 4) return;
    const tmp = this.keyPouch[toIdx];
    this.keyPouch[toIdx] = this.keyPouch[fromIdx];
    this.keyPouch[fromIdx] = tmp;
    this.persistKeyPouch();
    this.emitHud();
  }

  public dropKeyPouchSlot(pouchIdx: number) {
    if (this.phase !== 'PLAYING') return;
    if (pouchIdx < 0 || pouchIdx >= 4) return;
    const item = this.keyPouch[pouchIdx];
    if (!item) return;
    this.keyPouch[pouchIdx] = null;
    this.spawnLootBag(this.px, this.py, 'brown', [item]);
    this.persistKeyPouch();
    this.emitHud();
  }

  public storeAllInventoryKeysInPouch(): number {
    if (this.phase !== 'PLAYING') return 0;
    let moved = 0;
    for (let i = 0; i < this.inventory.length; i++) {
      const it = this.inventory[i];
      if (!isKeyItem(it)) continue;
      const free = this.keyPouch.findIndex((k) => k === null);
      if (free === -1) break;
      this.keyPouch[free] = it;
      this.inventory[i] = null;
      moved++;
    }
    if (moved > 0) {
      retroAudio.playPotion();
      this.spawnFloatingText(this.px, this.py - 20, `Stored ${moved} key${moved > 1 ? 's' : ''}!`, '#facc15', 1.0);
      this.persistKeyPouch();
      this.saveActiveCharacter();
      this.emitHud();
    }
    return moved;
  }

  private tryMoveItemToPlayer(
    item: ItemDefinition,
    suppressFullFeedback = false
  ): { ok: boolean; reason?: 'hp_full' | 'mp_full' | 'inv_full'; message?: string } {
    if (item.id === 'hp_potion') {
      if (this.hpPotions < this.maxPotions) {
        this.hpPotions++;
        retroAudio.playPotion();
        this.spawnFloatingText(this.px, this.py - 18, '+1 HP Pot', '#fca5a5', 0.95);
        return { ok: true };
      }
      const emptyIdx = this.inventory.findIndex((x) => x === null);
      if (emptyIdx !== -1) {
        this.inventory[emptyIdx] = item;
        retroAudio.playPotion();
        this.spawnFloatingText(this.px, this.py - 18, '+1 HP Pot (Bag)', '#fca5a5', 0.92);
        return { ok: true };
      }
      if (!suppressFullFeedback) {
        this.spawnFloatingText(this.px, this.py - 18, 'HP Potions Full!', '#f87171', 1.0);
        this.emitPotionFullLog('HP Potions are full — cannot pick up any more!');
      }
      return {
        ok: false,
        reason: 'hp_full',
        message: 'HP Potions are full — cannot pick up more!',
      };
    }
    if (item.id === 'mp_potion') {
      if (this.mpPotions < this.maxPotions) {
        this.mpPotions++;
        retroAudio.playPotion();
        this.spawnFloatingText(this.px, this.py - 18, '+1 MP Pot', '#93c5fd', 0.95);
        return { ok: true };
      }
      const emptyIdx = this.inventory.findIndex((x) => x === null);
      if (emptyIdx !== -1) {
        this.inventory[emptyIdx] = item;
        retroAudio.playPotion();
        this.spawnFloatingText(this.px, this.py - 18, '+1 MP Pot (Bag)', '#93c5fd', 0.92);
        return { ok: true };
      }
      if (!suppressFullFeedback) {
        this.spawnFloatingText(this.px, this.py - 18, 'MP Potions Full!', '#f87171', 1.0);
        this.emitPotionFullLog('MP Potions are full — cannot pick up any more!');
      }
      return {
        ok: false,
        reason: 'mp_full',
        message: 'MP Potions are full — cannot pick up more!',
      };
    }
    const emptyIdx = this.inventory.findIndex((x) => x === null);
    if (emptyIdx !== -1) {
      this.inventory[emptyIdx] = item;
      retroAudio.playPotion();
      if (isPetEggItem(item) && item.petId) {
        this.persistence.onPetEggAcquired?.(item.petId);
      }
      return { ok: true };
    }
    const isOtherPotion =
      item.id === 'greater_hp_potion' ||
      item.id === 'greater_mp_potion' ||
      item.id === 'elixir_renewal' ||
      Boolean(item.permanentStat);
    if (!suppressFullFeedback) {
      const msg = isOtherPotion ? 'Potions & Bag Full!' : 'Inventory Full!';
      this.spawnFloatingText(this.px, this.py - 18, msg, '#f87171', 0.95);
      if (isOtherPotion) {
        this.emitPotionFullLog('Potions and inventory are full — cannot pick up more!');
      }
    }
    return {
      ok: false,
      reason: 'inv_full',
      message: isOtherPotion
        ? 'Potions & inventory are full — cannot pick up more!'
        : 'Inventory is full!',
    };
  }

  private emitPotionFullLog(text: string) {
    const now = performance.now();
    if (now - this.lastPotionFullLogMs < 2000) return;
    this.lastPotionFullLogMs = now;
    this.persistence.onGameEvent?.({
      text,
      color: '#f87171',
    });
  }

  public pickupFromNearbyBag(bagItemIdx: number): string | null {
    if (this.phase !== 'PLAYING') return null;
    const hit = this.resolveMergedBagSlot(bagItemIdx);
    if (!hit) return null;
    const { bag, slotIdx } = hit;
    const item = bag.items[slotIdx];
    if (!item) return null;

    const res = this.tryMoveItemToPlayer(item);
    if (!res.ok) {
      return res.message ?? null;
    }
    bag.items[slotIdx] = null;

    if (bag.items.every((x) => x === null)) {
      this.bags = this.bags.filter((b) => b.id !== bag.id);
    }
    this.saveActiveCharacter();
    this.emitHud();
    return null;
  }

  public removeInventoryItems(indices: number[]) {
    for (const idx of indices) {
      if (idx >= 0 && idx < this.inventory.length) {
        this.inventory[idx] = null;
      }
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  public setInventorySlot(idx: number, item: ItemDefinition | null) {
    if (idx < 0 || idx >= this.inventory.length) return;
    this.inventory[idx] = item;
    this.saveActiveCharacter();
    this.emitHud();
  }

  public addItemToInventory(item: ItemDefinition): boolean {
    const emptyIdx = this.inventory.findIndex((x) => x === null);
    if (emptyIdx === -1) return false;
    this.inventory[emptyIdx] = item;
    this.saveActiveCharacter();
    this.emitHud();
    return true;
  }

  public executeTradeSwap(removeIndices: number[], addItems: ItemDefinition[]): boolean {
    const removeSet = new Set(
      removeIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < this.inventory.length)
    );
    const nextInv = this.inventory.map((slot, idx) => (removeSet.has(idx) ? null : slot));
    const freeCount = nextInv.filter((x) => x === null).length;
    if (freeCount < addItems.length) {
      return false;
    }
    for (const item of addItems) {
      const idx = nextInv.findIndex((x) => x === null);
      if (idx !== -1) nextInv[idx] = item;
    }
    this.inventory = nextInv;
    this.saveActiveCharacter();
    this.emitHud();
    return true;
  }

  public spendBeltPotions(hpCount: number, mpCount: number): boolean {
    if (this.hpPotions < hpCount || this.mpPotions < mpCount) return false;
    this.hpPotions -= hpCount;
    this.mpPotions -= mpCount;
    this.saveActiveCharacter();
    this.emitHud();
    return true;
  }

  public notifyAction(text: string, color = '#facc15') {
    this.spawnFloatingText(this.px, this.py - 22, text, color, 1.1);
  }

  public doubleClickNearbyBagItem(bagItemIdx: number) {
    if (this.phase !== 'PLAYING') return;
    const hit = this.resolveMergedBagSlot(bagItemIdx);
    if (!hit) return;
    const { bag, slotIdx } = hit;
    const item = bag.items[slotIdx];
    if (!item) return;

    // If it's a consumable (like HP/MP pot or stat pot), quick use it directly!
    if (item.category === 'consumable') {
      bag.items[slotIdx] = null;
      if (item.healHp) {
        const total = this.getTotalStats();
        this.hp = Math.min(total.maxHp, this.hp + item.healHp);
        this.spawnFloatingText(this.px, this.py - 20, `+${item.healHp} HP`, '#f87171', 1.0);
        retroAudio.playPotion();
      }
      if (item.healMp) {
        const total = this.getTotalStats();
        this.mp = Math.min(total.maxMp, this.mp + item.healMp);
        this.spawnFloatingText(this.px, this.py - 20, `+${item.healMp} MP`, '#3b82f6', 1.0);
        retroAudio.playPotion();
      }
      if (item.permanentStat && item.permanentAmount) {
        this.baseStats[item.permanentStat] += item.permanentAmount;
        this.spawnFloatingText(this.px, this.py - 24, `+${item.permanentAmount} ${item.permanentStat.toUpperCase()}!`, '#facc15', 1.25);
        retroAudio.playLevelUp();
      }
      if (bag.items.every((x) => x === null)) {
        this.bags = this.bags.filter((b) => b.id !== bag.id);
      }
      this.saveActiveCharacter();
      this.emitHud();
      return;
    }

    // For gear, double-click acts as quick pickup
    this.pickupFromNearbyBag(bagItemIdx);
  }

  public takeAllFromNearbyBag(): string | null {
    if (this.phase !== 'PLAYING') return null;
    const nearby = this.getNearbyBags();
    if (nearby.length === 0) return null;

    let anyChanged = false;
    let hpFull = false;
    let mpFull = false;
    let invFull = false;

    for (const bag of nearby) {
      for (let i = 0; i < bag.items.length; i++) {
        const item = bag.items[i];
        if (!item) continue;
        const res = this.tryMoveItemToPlayer(item, true);
        if (res.ok) {
          bag.items[i] = null;
          anyChanged = true;
        } else if (res.reason === 'hp_full') {
          hpFull = true;
        } else if (res.reason === 'mp_full') {
          mpFull = true;
        } else {
          invFull = true;
        }
      }
    }

    this.bags = this.bags.filter((b) => b.items.some((x) => x !== null));
    if (anyChanged) {
      this.saveActiveCharacter();
      this.emitHud();
    }

    if (hpFull && mpFull) {
      this.spawnFloatingText(this.px, this.py - 18, 'Potions Full!', '#f87171', 1.0);
      this.emitPotionFullLog('HP & MP Potions are full — cannot pick up any more!');
      return 'Potions are full — cannot pick up more!';
    }
    if (hpFull) {
      this.spawnFloatingText(this.px, this.py - 18, 'HP Potions Full!', '#f87171', 1.0);
      this.emitPotionFullLog('HP Potions are full — cannot pick up any more!');
      return 'HP Potions are full — cannot pick up more!';
    }
    if (mpFull) {
      this.spawnFloatingText(this.px, this.py - 18, 'MP Potions Full!', '#f87171', 1.0);
      this.emitPotionFullLog('MP Potions are full — cannot pick up any more!');
      return 'MP Potions are full — cannot pick up more!';
    }
    if (invFull) {
      this.spawnFloatingText(this.px, this.py - 18, 'Inventory Full!', '#f87171', 0.95);
      return 'Inventory is full!';
    }
    return null;
  }

  private getNearbyBags(): LootBagEntity[] {
    const nearby: { bag: LootBagEntity; dist: number }[] = [];
    for (const bag of this.bags) {
      if (!bag.items.some((x) => x !== null)) continue;
      const d = Math.hypot(bag.x - this.px, bag.y - this.py);
      if (d <= 48) {
        nearby.push({ bag, dist: d });
      }
    }
    nearby.sort((a, b) => a.dist - b.dist || a.bag.id - b.bag.id);
    return nearby.map((n) => n.bag);
  }

  private resolveMergedBagSlot(
    flatIdx: number
  ): { bag: LootBagEntity; slotIdx: number } | null {
    if (flatIdx < 0) return null;
    const nearby = this.getNearbyBags();
    let cursor = 0;
    for (const bag of nearby) {
      for (let i = 0; i < bag.items.length; i++) {
        if (!bag.items[i]) continue;
        if (cursor === flatIdx) {
          return { bag, slotIdx: i };
        }
        cursor++;
      }
    }
    return null;
  }

  private getNearbyBag(): LootBagEntity | null {
    const nearby = this.getNearbyBags();
    if (nearby.length === 0) return null;
    if (nearby.length === 1) return nearby[0];

    const tierRank: Record<BagTier, number> = {
      brown: 1,
      purple: 2,
      blue: 3,
      crimson: 4,
      gold: 5,
    };

    let bestTier: BagTier = nearby[0].tier;
    let minTtl = nearby[0].ttl;
    let maxTtl = nearby[0].maxTtl;
    const mergedItems: (ItemDefinition | null)[] = [];

    for (const bag of nearby) {
      if (tierRank[bag.tier] > tierRank[bestTier]) {
        bestTier = bag.tier;
      }
      if (bag.ttl < minTtl) minTtl = bag.ttl;
      if (bag.maxTtl > maxTtl) maxTtl = bag.maxTtl;
      for (const item of bag.items) {
        if (item) mergedItems.push(item);
      }
    }

    const paddedLen = Math.max(8, Math.ceil(mergedItems.length / 4) * 4);
    while (mergedItems.length < paddedLen) {
      mergedItems.push(null);
    }

    return {
      id: nearby[0].id,
      tier: bestTier,
      x: nearby[0].x,
      y: nearby[0].y,
      items: mergedItems,
      ttl: minTtl,
      maxTtl,
      nearbyBagCount: nearby.length,
    };
  }

  // Coordinate conversions with optional off-center camera
  private getCameraPivotScreen(): { ox: number; oy: number } {
    return {
      ox: this.canvasWidth * 0.5,
      oy: this.offCenterCamera ? this.canvasHeight * 0.65 : this.canvasHeight * 0.5,
    };
  }

  private worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const { ox, oy } = this.getCameraPivotScreen();
    return {
      x: wx - this.camX + ox,
      y: wy - this.camY + oy,
    };
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const { ox, oy } = this.getCameraPivotScreen();
    return {
      x: sx - ox + this.camX,
      y: sy - oy + this.camY,
    };
  }

  private emitPlayerAttackEvent(spawned: ProjectileEntity[]) {
    if (spawned.length === 0) return;
    this.persistence.onWorldEvent?.({
      kind: 'world_event',
      type: 'player_attack',
      uid: this.accountUid ?? undefined,
      zone: this.activeMap.id,
      projectiles: spawned.map((p) => ({
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx * 10) / 10,
        vy: Math.round(p.vy * 10) / 10,
        baseAngle: Math.round(p.baseAngle * 1000) / 1000,
        speed: Math.round(p.speed * 10) / 10,
        maxAge: Math.round(p.maxAge * 1000) / 1000,
        damage: p.damage,
        radius: p.radius,
        color: p.color,
        spriteId: p.spriteId,
        piercing: p.piercing,
        waveAmp: p.waveAmp,
        waveFreq: p.waveFreq,
        wavePhase: p.wavePhase,
      })),
    });
  }

  private castMagicNova() {
    if (this.spellCooldown > 0) return;
    const ability = this.equipment.ability;
    if (!ability) return;
    const cost = ability.mpCost ?? 45;
    if (this.mp < cost) {
      this.spawnFloatingText(this.px, this.py - 20, 'Not Enough MP', '#60a5fa', 0.95);
      return;
    }

    this.mp -= cost;
    this.spellCooldown = 0.48;
    const total = this.getTotalStats();
    const aimWorld = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
    const angle = Math.atan2(aimWorld.y - this.py, aimWorld.x - this.px);
    const maxDist = 11 * TILE_SIZE;
    let tx = aimWorld.x;
    let ty = aimWorld.y;
    const dist = Math.hypot(tx - this.px, ty - this.py);
    if (dist > maxDist && dist > 0) {
      tx = this.px + ((tx - this.px) / dist) * maxDist;
      ty = this.py + ((ty - this.py) / dist) * maxDist;
    }

    const kind = ability.abilityKind ?? 'spell';
    const count = ability.spellProjectiles ?? 12;
    const minD = ability.spellMinDmg ?? 70;
    const maxD = ability.spellMaxDmg ?? 100;
    const attMult = 0.65 + total.att / 55;
    const color = ability.spellColor ?? '#c084fc';
    const isSpecial = isSpecialTier(ability.tier);
    const isPiercing = isSpecial || kind === 'quiver' || kind === 'shield';
    const spawned: ProjectileEntity[] = [];
    const pushProj = (proj: ProjectileEntity) => {
      this.projectiles.push(proj);
      spawned.push(proj);
    };

    if (kind === 'spell') {
      // Wizard Magic Nova: radial ring at cursor
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const spd = 16 * TILE_SIZE;
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge: 0.48,
          damage: dmg,
          radius: 6,
          color,
          spriteId: 'proj_nova_star',
          piercing: isSpecial,
          hitIds: new Set(),
        });
      }
    } else if (kind === 'quiver') {
      // Archer Quiver: piercing cone toward cursor
      const spread = 0.14;
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const ang = angle + (i - half) * spread;
        const spd = 20 * TILE_SIZE;
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(ang) * 10,
          y: this.py + Math.sin(ang) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge: 0.55,
          damage: dmg,
          radius: 6,
          color,
          spriteId: 'proj_arrow_heavy',
          piercing: true,
          hitIds: new Set(),
        });
      }
      tx = this.px;
      ty = this.py;
    } else if (kind === 'shield') {
      // Knight Shield Bash: close-range heavy shockwave cone
      const spread = 0.2;
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const ang = angle + (i - half) * spread;
        const spd = 13.5 * TILE_SIZE;
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(ang) * 12,
          y: this.py + Math.sin(ang) * 12,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge: 0.34,
          damage: dmg,
          radius: 8,
          color,
          spriteId: 'proj_shield_wave',
          piercing: true,
          hitIds: new Set(),
        });
      }
      tx = this.px + Math.cos(angle) * 24;
      ty = this.py + Math.sin(angle) * 24;
    } else if (kind === 'tome') {
      // Priest Tome: instant heal + purifying radial burst around player
      const heal = Math.round((ability.healAmount ?? 90) + total.wis * 2.5);
      this.hp = Math.min(total.maxHp, this.hp + heal);
      this.spawnFloatingText(this.px, this.py - 22, `+${heal} HP`, '#fde047', 1.15);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const spd = 13 * TILE_SIZE;
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px,
          y: this.py,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge: 0.42,
          damage: dmg,
          radius: 6,
          color,
          spriteId: 'proj_holy_star',
          piercing: isPiercing,
          hitIds: new Set(),
        });
      }
      tx = this.px;
      ty = this.py;
    } else if (kind === 'cloak') {
      // Rogue Cloak: invisibility + optional radial dagger burst
      this.cloakTimer = ability.cloakDuration ?? 3.0;
      this.spawnFloatingText(this.px, this.py - 22, 'CLOAKED!', '#f87171', 1.1);
      if (count > 0 && ability.spellMinDmg) {
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2;
          const spd = 15 * TILE_SIZE;
          const dmg = Math.round(randRange(minD, maxD) * attMult);
          pushProj({
            id: this.nextEntityId++,
            fromPlayer: true,
            x: this.px,
            y: this.py,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            baseAngle: ang,
            speed: spd,
            age: 0,
            maxAge: 0.36,
            damage: dmg,
            radius: 5.5,
            color,
            spriteId: 'proj_dagger',
            piercing: isSpecial,
            hitIds: new Set(),
          });
        }
      }
      tx = this.px;
      ty = this.py;
    } else if (kind === 'skull') {
      // Necromancer Soul Siphon: AoE burst at cursor + lifesteal per enemy hit
      const enemies = this.getActiveEnemies();
      const radiusPx = 3.2 * TILE_SIZE;
      let totalHeal = 0;
      const dmgBase = Math.round(randRange(minD, maxD) * attMult);
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const e = enemies[ei];
        if (Math.hypot(e.x - tx, e.y - ty) <= radiusPx + e.radius) {
          if (e.kind === 'world_boss_kraken' && this.worldBossPhaseState === 'SUBMERGED') {
            this.spawnFloatingText(e.x, e.y - 24, 'SUBMERGED!', '#38bdf8', 0.95);
            continue;
          }
          const isCrit =
            e.kind === 'world_boss_kraken' && this.worldBossPhaseState === 'DAZED';
          const baseActual = Math.max(Math.ceil(dmgBase * 0.15), dmgBase - e.def);
          const actualDmg = isCrit ? baseActual * 2 : baseActual;
          e.hp -= actualDmg;
          e.hitFlashTimer = 0.1;
          this.spawnFloatingText(
            e.x,
            e.y - 16,
            isCrit ? `CRIT -${actualDmg}!` : `-${actualDmg}`,
            isCrit ? '#f97316' : '#34d399',
            isCrit ? 1.25 : 1.0
          );
          if (e.kind === 'world_boss_kraken') {
            this.onKrakenDamaged(e, actualDmg);
          }
          totalHeal += ability.healAmount ?? 25;
          if (e.hp <= 0 && !e.isDummy) {
            this.handleEnemyKilled(e, ei);
          } else if (e.isDummy && e.hp <= 100) {
            e.hp = e.maxHp;
          }
        }
      }
      if (this.activeMap.breakableWalls) {
        for (const w of this.activeMap.breakableWalls) {
          if (!w.broken && Math.hypot(w.x - tx, w.y - ty) <= radiusPx + 16) {
            this.damageBreakableWall(w, dmgBase);
          }
        }
      }
      if (totalHeal > 0) {
        const capped = Math.min(totalHeal, Math.round(total.maxHp * 0.45));
        this.hp = Math.min(total.maxHp, this.hp + capped);
        this.spawnFloatingText(this.px, this.py - 22, `+${capped} HP`, '#10b981', 1.1);
      }
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const spd = 12 * TILE_SIZE;
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge: 0.28,
          damage: Math.round(dmgBase * 0.45),
          radius: 5,
          color,
          spriteId: 'proj_soul_wisp',
          piercing: isSpecial,
          hitIds: new Set(),
        });
      }
    }

    this.emitPlayerAttackEvent(spawned);

    // Visual burst particles
    if (this.entityActionsEnabled) {
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = randRange(45, 130);
        this.particles.push({
          x: tx,
          y: ty,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: 3,
          age: 0,
          maxAge: 0.35,
        });
      }
    }

    this.triggerShake(4, 0.14);
    retroAudio.playSpellNova();
    this.emitHud();
  }

  private fireWizardStaff() {
    const weapon = this.equipment.weapon;
    const total = this.getTotalStats();
    const aps = (1.5 + 6.5 * (total.dex / 75)) * (weapon?.rateOfFire ?? 0.9);
    this.fireCooldown = 1 / aps;

    const aimWorld = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
    const angle = Math.atan2(aimWorld.y - this.py, aimWorld.x - this.px);
    this.facingAngle = angle;

    const attMult = 0.5 + total.att / 50;
    const spawned: ProjectileEntity[] = [];
    const pushProj = (proj: ProjectileEntity) => {
      this.projectiles.push(proj);
      spawned.push(proj);
    };

    if (!weapon) {
      const spd = 13 * TILE_SIZE;
      const maxAge = (5.0 * TILE_SIZE) / spd;
      const dmg = Math.round(randRange(8, 14) * attMult);
      pushProj({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: this.px + Math.cos(angle) * 10,
        y: this.py + Math.sin(angle) * 10,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        baseAngle: angle,
        speed: spd,
        age: 0,
        maxAge,
        damage: dmg,
        radius: 4.5,
        color: '#cbd5e1',
        spriteId: 'proj_staff',
        piercing: false,
        hitIds: new Set(),
      });
      this.emitPlayerAttackEvent(spawned);
      retroAudio.playShoot();
      return;
    }

    const spd = (weapon.projectileSpeed ?? 16) * TILE_SIZE;
    const maxAge = ((weapon.range ?? 8.6) * TILE_SIZE) / spd;
    const minD = weapon.minDmg ?? 22;
    const maxD = weapon.maxDmg ?? 36;
    const color = weapon.projectileColor ?? '#a855f7';
    const wKind = weapon.weaponKind ?? 'staff';
    const isSpecialWeapon = isSpecialTier(weapon.tier);
    const isPiercing = isSpecialWeapon || wKind === 'wand' || wKind === 'bow';

    if (wKind === 'staff') {
      // Twin wavy staff shots (Wizard arcane diamond bolts vs Necromancer soul scythes)
      const staffColor = this.classId === 'necromancer' && weapon.tier === 'T0' ? '#10b981' : color;
      const staffSprite = this.classId === 'necromancer' ? 'proj_necro' : 'proj_staff';
      for (let shot = 0; shot < 2; shot++) {
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(angle) * 10,
          y: this.py + Math.sin(angle) * 10,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          baseAngle: angle,
          speed: spd,
          age: 0,
          maxAge,
          damage: dmg,
          radius: 5,
          color: staffColor,
          spriteId: staffSprite,
          waveAmp: 11,
          waveFreq: 18,
          wavePhase: shot === 0 ? 0 : Math.PI,
          piercing: isSpecialWeapon,
          hitIds: new Set(),
        });
      }
    } else if (wKind === 'bow') {
      // Archer 3-arrow fan (or single heavy Doom Bow UR shot)
      const isDoomBow = weapon.id === 'bow_ur' || weapon.id === 'bow_ut';
      const count = isDoomBow ? 1 : 3;
      const spread = 0.14;
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const ang = angle + (i - half) * spread;
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(ang) * 10,
          y: this.py + Math.sin(ang) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge,
          damage: dmg,
          radius: isDoomBow ? 6.5 : 5,
          color,
          spriteId: isDoomBow ? 'proj_arrow_heavy' : 'proj_arrow',
          piercing: isPiercing,
          hitIds: new Set(),
        });
      }
    } else if (wKind === 'sword') {
      // Knight broadsword throw/slash (single heavy or twin-arc for UR/MR/G swords)
      const isTwinSword =
        weapon.tier === 'UR' || weapon.tier === 'MR' || weapon.tier === 'G' || weapon.tier === 'UT';
      const angles = isTwinSword ? [angle - 0.22, angle + 0.22] : [angle];
      for (const ang of angles) {
        const dmg = Math.round(randRange(minD, maxD) * attMult);
        pushProj({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.px + Math.cos(ang) * 12,
          y: this.py + Math.sin(ang) * 12,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          baseAngle: ang,
          speed: spd,
          age: 0,
          maxAge,
          damage: dmg,
          radius: 8,
          color,
          spriteId: 'proj_sword',
          piercing: weapon.tier === 'MR' || weapon.tier === 'G',
          hitIds: new Set(),
        });
      }
    } else {
      // Priest Wand (piercing star lance) or Rogue Dagger (rapid spinning throwing knife)
      const dmg = Math.round(randRange(minD, maxD) * attMult);
      pushProj({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: this.px + Math.cos(angle) * 10,
        y: this.py + Math.sin(angle) * 10,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        baseAngle: angle,
        speed: spd,
        age: 0,
        maxAge,
        damage: dmg,
        radius: wKind === 'wand' ? 5.5 : 5,
        color,
        spriteId: wKind === 'wand' ? 'proj_wand' : 'proj_dagger',
        piercing: wKind === 'wand' || isSpecialWeapon,
        hitIds: new Set(),
      });
    }

    this.emitPlayerAttackEvent(spawned);
    retroAudio.playShoot();
  }

  private triggerShake(mag: number, duration: number) {
    if (!this.screenShakeEnabled) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private isSolidAtWorld(wx: number, wy: number, radius: number): boolean {
    const map = this.activeMap;
    const offsets = [
      [-radius, -radius],
      [radius, -radius],
      [-radius, radius],
      [radius, radius],
    ];
    for (const [ox, oy] of offsets) {
      const tx = Math.floor((wx + ox) / TILE_SIZE);
      const ty = Math.floor((wy + oy) / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= map.size || ty >= map.size) return true;
      if (map.solid[ty * map.size + tx] === 1) return true;
    }
    return false;
  }

  private revealExplored() {
    if (
      this.activeMap.id !== 'REALM' &&
      this.activeMap.id !== 'TUTORIAL' &&
      !isDungeonMapId(this.activeMap.id)
    ) {
      return;
    }
    const map = this.activeMap;
    const ptx = Math.floor(this.px / TILE_SIZE);
    const pty = Math.floor(this.py / TILE_SIZE);
    const r = 13;
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy++) {
      const ty = pty + dy;
      if (ty < 0 || ty >= map.size) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r2) continue;
        const tx = ptx + dx;
        if (tx < 0 || tx >= map.size) continue;
        map.explored[ty * map.size + tx] = 1;
      }
    }
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.05);
    this.animTime += clampedDt;

    if (this.phase === 'TITLE') {
      // Slow scenic pan across Realm beaches, forests, and lowlands for inviting live backdrop
      const anchorX = this.realmMap.spawnX + 60;
      const anchorY = this.realmMap.spawnY - 460;
      this.camX = anchorX + Math.sin(this.animTime * 0.085) * 620;
      this.camY = anchorY + Math.cos(this.animTime * 0.065) * 340;
      return;
    }

    if (this.phase !== 'PLAYING') {
      // Update particles & floating texts briefly on death
      this.updateEffects(clampedDt);
      return;
    }

    this.timeAlive += clampedDt;
    const total = this.getTotalStats();

    // Track highest zone visited
    const currentZone = this.getCurrentZone();
    if (ZONE_ORDER[currentZone] > ZONE_ORDER[this.highestZone]) {
      this.highestZone = currentZone;
      this.spawnFloatingText(this.px, this.py - 28, `Entered ${currentZone}`, '#facc15', 1.15);
    }

    // WASD Movement
    let ix = 0;
    let iy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    const prevX = this.px;
    const prevY = this.py;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;

      const cloakBonus = this.cloakTimer > 0 ? 1.25 : 1.0;
      const tilesPerSec = (4.2 + 5.6 * (total.spd / 75)) * cloakBonus;
      const moveDist = tilesPerSec * TILE_SIZE * clampedDt;

      const nextX = this.px + ix * moveDist;
      if (!this.isSolidAtWorld(nextX, this.py, 9)) {
        this.px = nextX;
      }
      const nextY = this.py + iy * moveDist;
      if (!this.isSolidAtWorld(this.px, nextY, 9)) {
        this.py = nextY;
      }

      this.pvx = clampedDt > 0 ? (this.px - prevX) / clampedDt : 0;
      this.pvy = clampedDt > 0 ? (this.py - prevY) / clampedDt : 0;

      this.walkAnimTimer += clampedDt * 8;
      if (!this.mouseDown && !this.autoFire) {
        this.facingAngle = Math.atan2(iy, ix);
      }
      this.revealExplored();
    } else {
      this.pvx = 0;
      this.pvy = 0;
      this.walkAnimTimer = 0;
    }

    // Smooth camera follow
    this.camX += (this.px - this.camX) * Math.min(1, clampedDt * 14);
    this.camY += (this.py - this.camY) * Math.min(1, clampedDt * 14);

    // HP & MP regeneration (rapid inside safe hub rooms!)
    const inSafeHub =
      this.activeMap.id === 'NEXUS' ||
      this.activeMap.id === 'VAULT' ||
      this.activeMap.id === 'AUCTION' ||
      this.activeMap.id === 'BANK' ||
      this.activeMap.id === 'HOUSING' ||
      this.activeMap.id === 'PROFESSIONS' ||
      this.activeMap.id === 'CASINO';
    const regenPetMult = 1 + (this.getEquippedPet()?.perks.regenMult ?? 0);
    const hpRegen = (inSafeHub ? 45 : 1 + 0.25 * total.vit) * regenPetMult;
    const mpRegen = (inSafeHub ? 40 : 0.7 + 0.25 * total.wis) * regenPetMult;
    this.hp = Math.min(total.maxHp, this.hp + hpRegen * clampedDt);
    this.mp = Math.min(total.maxMp, this.mp + mpRegen * clampedDt);

    // Smoothly trail equipped companion pet behind player
    if (this.equippedPetId) {
      this.petAnimTime += clampedDt;
      const dxp = this.px - this.petWorldX;
      const dyp = this.py - this.petWorldY;
      const distP = Math.hypot(dxp, dyp);
      if (distP > 190 || (this.petWorldX === 0 && this.petWorldY === 0)) {
        this.petWorldX = this.px - 22;
        this.petWorldY = this.py + 8;
      } else {
        const moveAngle = Math.hypot(this.pvx, this.pvy) > 10 ? Math.atan2(this.pvy, this.pvx) : Math.PI * 0.85;
        const targetX = this.px - Math.cos(moveAngle) * 26;
        const targetY = this.py - Math.sin(moveAngle) * 20 + 6;
        const followRate = Math.min(1, clampedDt * 6.5);
        const stepX = (targetX - this.petWorldX) * followRate;
        const stepY = (targetY - this.petWorldY) * followRate;
        if (Math.abs(stepX) > 0.15) this.petFacing = stepX < 0 ? -1 : 1;
        this.petWorldX += stepX;
        this.petWorldY += stepY;
      }
    }

    // Timers
    if (this.fireCooldown > 0) this.fireCooldown -= clampedDt;
    if (this.spellCooldown > 0) this.spellCooldown -= clampedDt;
    if (this.cloakTimer > 0) this.cloakTimer = Math.max(0, this.cloakTimer - clampedDt);
    if (this.playerHitFlash > 0) this.playerHitFlash -= clampedDt;
    if (this.teleportFlash > 0) this.teleportFlash -= clampedDt;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= clampedDt;
      if (this.shakeTimer <= 0) this.shakeMag = 0;
    }

    // Firing
    if ((this.mouseDown || this.autoFire) && this.fireCooldown <= 0) {
      this.fireWizardStaff();
    }

    // Update enemies
    this.updateEnemies(clampedDt);

    // Update telegraphed boss AoE hazards & lingering 5-second floor hazard pools
    this.updateTelegraphs(clampedDt, total.def);
    this.updateHazardZones(clampedDt, total.def);

    // Update projectiles
    this.updateProjectiles(clampedDt, total.def);

    // Update loot bags (30s timer)
    for (let i = this.bags.length - 1; i >= 0; i--) {
      this.bags[i].ttl -= clampedDt;
      if (this.bags[i].ttl <= 0) {
        this.bags.splice(i, 1);
      }
    }

    // Update floor key drops (90s timer)
    for (let i = this.floorKeys.length - 1; i >= 0; i--) {
      this.floorKeys[i].ttl -= clampedDt;
      if (this.floorKeys[i].ttl <= 0) {
        this.floorKeys.splice(i, 1);
      }
    }

    // Respawn World Chests & recycle distant Realm enemies
    if (this.activeMap.id === 'REALM') {
      const nowMs = Date.now();
      if (this.realmMap.worldChests) {
        for (const chest of this.realmMap.worldChests) {
          if (chest.opened && chest.respawnAtMs > 0 && nowMs >= chest.respawnAtMs) {
            relocateWorldChest(this.realmMap, chest);
            chest.opened = false;
            chest.respawnAtMs = 0;
            this.persistence.onWorldEvent?.({
              kind: 'world_event',
              type: 'chest_relocated',
              chestId: chest.id,
              opened: false,
              respawnAtMs: 0,
              x: chest.x,
              y: chest.y,
              zone: chest.zone,
              label: chest.label,
              minGold: chest.minGold,
              maxGold: chest.maxGold,
            });
          }
        }
      }
      this.respawnTimer += clampedDt;
      if (this.respawnTimer >= 1.5) {
        this.respawnTimer = 0;
        let localCount = 0;
        for (let i = this.realmEnemies.length - 1; i >= 0; i--) {
          const enemy = this.realmEnemies[i];
          const d = Math.hypot(enemy.x - this.px, enemy.y - this.py);
          if (d <= 1900) localCount++;
          else if (!enemy.isFortressGuard && d > 4800 && this.realmEnemies.length > 360) {
            this.realmEnemies.splice(i, 1);
          }
        }
        if (this.realmEnemies.length < 440) {
          const missing = 440 - this.realmEnemies.length;
          this.populateRealmEnemies(Math.min(36, missing), localCount < 16);
        }
      }
    }

    this.updateWorldBossEvent(clampedDt);
    this.updateEffects(clampedDt);
    this.updateRemotePlayers(clampedDt);

    this.hudSyncTimer += clampedDt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateRemotePlayers(dt: number) {
    const now = performance.now();
    const activeZone = this.activeMap.id;
    // Equivalent to 0.25 lerp per 60 FPS frame, normalized across refresh rates
    const lerp = 1 - Math.pow(0.75, Math.max(0, dt) * 60);

    for (const [peerId, rp] of this.remotePlayers) {
      const ageMs = now - rp.lastPacketMs;
      if (rp.zone !== activeZone || ageMs > 5000) {
        this.remotePlayers.delete(peerId);
        continue;
      }

      // Extrapolate target position smoothly using last received velocity between 20Hz packets
      if (ageMs < 400) {
        rp.targetX += rp.vx * dt;
        rp.targetY += rp.vy * dt;
      }

      const dx = rp.targetX - rp.renderX;
      const dy = rp.targetY - rp.renderY;
      const dist = Math.hypot(dx, dy);
      if (dist > 150) {
        // Snap immediately across teleports / portals
        rp.renderX = rp.targetX;
        rp.renderY = rp.targetY;
        rp.walkAnimTimer = 0;
      } else {
        rp.renderX += dx * lerp;
        rp.renderY += dy * lerp;
        const velMag = Math.hypot(rp.vx, rp.vy);
        if (velMag > 8 || dist > 1.2) {
          rp.walkAnimTimer += dt * 8;
        } else {
          rp.walkAnimTimer = 0;
        }
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      ft.y += ft.vy * dt;
      if (ft.age >= ft.maxAge) {
        this.floatingTexts.splice(i, 1);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.age >= p.maxAge) {
        this.particles.splice(i, 1);
      }
    }
  }

  private getActiveEnemies(): EnemyEntity[] {
    if (this.activeMap.id === 'TUTORIAL') return this.tutorialEnemies;
    if (this.activeMap.id === 'NEXUS') return this.nexusEnemies;
    if (this.activeMap.id === 'REALM') return this.realmEnemies;
    if (this.activeMap.id === 'WORLD_BOSS') return this.worldBossEnemies;
    if (isDungeonMapId(this.activeMap.id)) {
      return this.dungeonEnemies[this.activeMap.id] ?? [];
    }
    return [];
  }

  private updateTelegraphs(dt: number, playerDef: number) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      if (tg.mapId !== this.activeMap.id) {
        this.telegraphs.splice(i, 1);
        continue;
      }
      tg.age += dt;
      if (tg.age < tg.duration) continue;

      // Detonate telegraphed strike
      if (tg.kind === 'tentacle') {
        this.worldBossTentacleSlams.push({
          x: tg.x,
          y: tg.y,
          age: 0,
          maxAge: 0.58,
          radius: tg.radius,
          tentacleIndex: tg.tentacleIndex ?? 0,
        });
        this.triggerShake(7.5, 0.18);
      }
      if (this.entityActionsEnabled) {
        const count = tg.kind === 'tentacle' ? 18 : 14;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2;
          const sp = randRange(50, tg.kind === 'tentacle' ? 165 : 140);
          this.particles.push({
            x: tg.x,
            y: tg.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            color: tg.kind === 'tentacle' && k % 2 === 0 ? '#38bdf8' : tg.color,
            size: tg.kind === 'tentacle' ? 4 : 3,
            age: 0,
            maxAge: tg.kind === 'tentacle' ? 0.5 : 0.4,
          });
        }
      }
      if (tg.burstCount && tg.burstCount > 0) {
        for (let k = 0; k < tg.burstCount; k++) {
          const a = (k / tg.burstCount) * Math.PI * 2;
          this.spawnEnemyBullet(
            tg.x,
            tg.y,
            a,
            tg.burstSpeed ?? 6.2,
            5.0,
            Math.round(tg.damage * 0.55),
            tg.color,
            5.5,
            tg.sourceName
          );
        }
      }
      if (this.phase === 'PLAYING' && !this.adminGodMode) {
        const dist = Math.hypot(this.px - tg.x, this.py - tg.y);
        if (dist <= tg.radius + 7) {
          const actualDmg = Math.max(Math.ceil(tg.damage * 0.2), tg.damage - playerDef);
          this.hp -= actualDmg;
          this.playerHitFlash = 0.2;
          this.triggerShake(6, 0.16);
          this.spawnFloatingText(this.px, this.py - 20, `-${actualDmg}`, '#ef4444', 1.15);
          retroAudio.playPlayerHurt();
          if (this.hp <= 0) {
            this.hp = 0;
            this.handlePlayerDeath({
              id: -1,
              fromPlayer: false,
              x: tg.x,
              y: tg.y,
              vx: 0,
              vy: 0,
              baseAngle: 0,
              speed: 0,
              age: 0,
              maxAge: 1,
              damage: tg.damage,
              radius: tg.radius,
              color: tg.color,
              spriteId: 'proj_enemy',
              sourceName: tg.sourceName,
            });
            return;
          }
        }
      }
      this.telegraphs.splice(i, 1);
    }
  }

  private updateHazardZones(dt: number, playerDef: number) {
    for (let i = this.hazardZones.length - 1; i >= 0; i--) {
      const hz = this.hazardZones[i];
      if (hz.mapId !== this.activeMap.id) {
        this.hazardZones.splice(i, 1);
        continue;
      }
      hz.age += dt;
      if (hz.age >= hz.maxAge) {
        this.hazardZones.splice(i, 1);
        continue;
      }
      hz.tickTimer -= dt;
      if (hz.tickTimer <= 0 && this.phase === 'PLAYING' && !this.adminGodMode) {
        const dist = Math.hypot(this.px - hz.x, this.py - hz.y);
        if (dist <= hz.radius + 7) {
          hz.tickTimer = 0.48;
          const dmg = Math.max(Math.ceil(hz.damage * 0.25), hz.damage - Math.floor(playerDef * 0.5));
          this.hp -= dmg;
          this.playerHitFlash = 0.14;
          this.spawnFloatingText(this.px, this.py - 18, `-${dmg}`, hz.kind === 'poison' ? '#4ade80' : '#fb923c', 1.0);
          retroAudio.playPlayerHurt();
          if (this.hp <= 0) {
            this.hp = 0;
            this.handlePlayerDeath({
              id: -1,
              fromPlayer: false,
              x: hz.x,
              y: hz.y,
              vx: 0,
              vy: 0,
              baseAngle: 0,
              speed: 0,
              age: 0,
              maxAge: 1,
              damage: hz.damage,
              radius: hz.radius,
              color: hz.color || (hz.kind === 'poison' ? '#4ade80' : '#f97316'),
              spriteId: 'proj_enemy',
              sourceName: hz.sourceName,
            });
            return;
          }
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const enemies = this.getActiveEnemies();
    for (const e of enemies) {
      if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
      if (e.isDummy) {
        if (e.hp < e.maxHp && e.hitFlashTimer <= 0) {
          e.hp = Math.min(e.maxHp, e.hp + 250 * dt);
        }
        continue;
      }

      const distToPlayer = Math.hypot(this.px - e.x, this.py - e.y);
      const wakeRange = this.activeMap.id === 'WORLD_BOSS' ? 1600 : 760;
      if (distToPlayer > wakeRange) {
        continue; // Sleep distant enemies for crisp 60fps
      }

      if (e.kind === 'world_boss_kraken') {
        continue; // Handled directly by updateWorldBossEvent()
      }

      e.aiTimer += dt;
      e.fireTimer -= dt;

      if (distToPlayer <= e.aggroRange && this.cloakTimer <= 0) {
        const angToPlayer = Math.atan2(this.py - e.y, this.px - e.x);
        e.facing = this.px < e.x ? -1 : 1;

        // Movement behaviors per enemy archetype
        let moveAng = angToPlayer;
        let moveSpeed = e.speed;

        if (e.kind === 'crab' || e.kind === 'mage' || e.kind === 'medusa') {
          // Orbit / kite around mid-range
          if (distToPlayer < 130) moveAng = angToPlayer + Math.PI;
          else if (distToPlayer < 220) moveAng = angToPlayer + (Math.sin(e.aiTimer * 1.4) > 0 ? Math.PI / 2 : -Math.PI / 2);
        } else if (e.kind === 'beholder' || e.kind === 'ghost_god') {
          if (distToPlayer < 160) moveAng = angToPlayer + Math.PI * 0.65;
          else if (distToPlayer < 240) moveAng = angToPlayer + Math.PI * 0.45;
        } else if (e.kind === 'ent') {
          if (distToPlayer < 110) moveSpeed = 0;
        }

        if (moveSpeed > 0) {
          const nx = e.x + Math.cos(moveAng) * moveSpeed * dt;
          if (!this.isSolidAtWorld(nx, e.y, e.radius * 0.75)) e.x = nx;
          const ny = e.y + Math.sin(moveAng) * moveSpeed * dt;
          if (!this.isSolidAtWorld(e.x, ny, e.radius * 0.75)) e.y = ny;
        }

        // Bullet-hell firing patterns!
        if (e.fireTimer <= 0) {
          this.fireEnemyPattern(e, angToPlayer);
        }
      } else {
        // Gentle idle wander near home
        if (Math.hypot(e.x - e.homeX, e.y - e.homeY) > 64) {
          const homeAng = Math.atan2(e.homeY - e.y, e.homeX - e.x);
          const nx = e.x + Math.cos(homeAng) * (e.speed * 0.45) * dt;
          const ny = e.y + Math.sin(homeAng) * (e.speed * 0.45) * dt;
          if (!this.isSolidAtWorld(nx, e.y, 10)) e.x = nx;
          if (!this.isSolidAtWorld(e.x, ny, 10)) e.y = ny;
        }
      }
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speedTiles: number,
    rangeTiles: number,
    damage: number,
    color: string,
    radius = 5,
    sourceName = this.currentFiringEnemyName
  ) {
    const spd = speedTiles * TILE_SIZE;
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      baseAngle: angle,
      speed: spd,
      age: 0,
      maxAge: (rangeTiles * TILE_SIZE) / spd,
      damage,
      radius,
      color,
      spriteId: 'proj_enemy',
      sourceName,
    });
  }

  private fireEnemyPattern(e: EnemyEntity, ang: number) {
    this.currentFiringEnemyName = e.name;
    try {
    e.patternStep++;
    const scaleDmg = (base: number) => Math.round(base * (e.dmgScale ?? 1));
    switch (e.kind) {
      case 'slime': {
        e.fireTimer = 1.65;
        this.spawnEnemyBullet(e.x, e.y, ang, 4.8, 5.5, scaleDmg(9), '#2dd4bf', 5);
        break;
      }
      case 'tutorial_boss': {
        if (e.patternStep % 2 === 0) {
          e.fireTimer = 1.5;
          for (let i = 0; i < 6; i++) {
            this.spawnEnemyBullet(
              e.x,
              e.y,
              ang + (i * Math.PI * 2) / 6,
              4.9,
              6.5,
              scaleDmg(15),
              '#fb923c',
              6
            );
          }
        } else {
          e.fireTimer = 1.3;
          for (let i = -1; i <= 1; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.25, 5.8, 7.0, scaleDmg(14), '#facc15', 5);
          }
        }
        break;
      }
      case 'pirate': {
        e.fireTimer = 1.45;
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.24, 6.2, 6.5, scaleDmg(16), '#fb923c', 5);
        }
        break;
      }
      case 'crab': {
        e.fireTimer = 1.3;
        if (e.patternStep % 3 === 0) {
          for (let i = 0; i < 4; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + (i * Math.PI) / 2, 5.5, 5.5, scaleDmg(15), '#f97316', 5);
          }
        } else {
          this.spawnEnemyBullet(e.x, e.y, ang - 0.14, 6.5, 6.5, scaleDmg(14), '#fbbf24', 4);
          this.spawnEnemyBullet(e.x, e.y, ang + 0.14, 6.5, 6.5, scaleDmg(14), '#fbbf24', 4);
        }
        break;
      }
      case 'goblin': {
        e.fireTimer = e.patternStep % 3 === 0 ? 1.5 : 0.28;
        this.spawnEnemyBullet(e.x, e.y, ang, 8.2, 7.5, scaleDmg(22), '#4ade80', 5);
        break;
      }
      case 'mage': {
        e.fireTimer = 1.35;
        const offset = e.patternStep % 2 === 0 ? 0 : Math.PI / 4;
        for (let i = 0; i < 4; i++) {
          this.spawnEnemyBullet(e.x, e.y, offset + (i * Math.PI) / 2, 6.5, 7.5, scaleDmg(25), '#c084fc', 5);
        }
        break;
      }
      case 'ent': {
        e.fireTimer = 1.1;
        const spin = e.patternStep * 0.35;
        for (let i = 0; i < 8; i++) {
          this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / 8, 5.6, 7.5, scaleDmg(34), '#22c55e', 6);
        }
        break;
      }
      case 'minotaur': {
        e.fireTimer = 1.55;
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.18, 7.8, 7.5, scaleDmg(38), '#ef4444', 6);
        }
        break;
      }
      case 'medusa': {
        if (e.patternStep % 3 === 0) {
          // Iconic Medusa Bomb lobbed at player!
          e.fireTimer = 1.6;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: 0,
            vy: 0,
            baseAngle: ang,
            speed: 0,
            age: 0,
            maxAge: 1.0,
            damage: 0,
            radius: 10,
            color: '#ef4444',
            spriteId: 'proj_bomb',
            isBomb: true,
            bombTargetX: this.px,
            bombTargetY: this.py,
            bombFuse: 1.0,
            bombSubDmg: scaleDmg(68),
          });
        } else {
          e.fireTimer = 1.05;
          for (let i = -2; i <= 2; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.2, 7.5, 9.0, scaleDmg(52), '#22c55e', 6);
          }
        }
        break;
      }
      case 'beholder': {
        if (e.patternStep % 2 === 0) {
          e.fireTimer = 1.15;
          for (let i = 0; i < 8; i++) {
            this.spawnEnemyBullet(
              e.x,
              e.y,
              ang + (i * Math.PI * 2) / 8,
              5.4,
              9.0,
              scaleDmg(54),
              '#a855f7',
              6
            );
          }
        } else {
          e.fireTimer = 0.85;
          this.spawnEnemyBullet(e.x, e.y, ang - 0.08, 9.6, 9.5, scaleDmg(62), '#22d3ee', 6);
          this.spawnEnemyBullet(e.x, e.y, ang + 0.08, 9.6, 9.5, scaleDmg(62), '#22d3ee', 6);
        }
        break;
      }
      case 'ghost_god': {
        e.fireTimer = 0.35;
        const spiral = e.patternStep * 0.45;
        this.spawnEnemyBullet(e.x, e.y, spiral, 6.8, 8.5, scaleDmg(55), '#e2e8f0', 6);
        this.spawnEnemyBullet(e.x, e.y, spiral + Math.PI, 6.8, 8.5, scaleDmg(55), '#e2e8f0', 6);
        break;
      }
      case 'cove_deckhand': {
        e.fireTimer = 1.25;
        this.spawnEnemyBullet(e.x, e.y, ang - 0.18, 6.8, 7.0, scaleDmg(22), '#2dd4bf', 5);
        this.spawnEnemyBullet(e.x, e.y, ang + 0.18, 6.8, 7.0, scaleDmg(22), '#2dd4bf', 5);
        break;
      }
      case 'cove_captain': {
        if (e.patternStep % 5 === 0) {
          e.fireTimer = 1.4;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: 0,
            vy: 0,
            baseAngle: ang,
            speed: 0,
            age: 0,
            maxAge: 1.15,
            damage: 0,
            radius: 14,
            color: '#f97316',
            spriteId: 'proj_giant_fireball',
            isBomb: true,
            isHazardBomb: true,
            hazardKind: 'fire',
            hazardRadius: 46,
            hazardDuration: 5.0,
            hazardDamage: scaleDmg(18),
            bombTargetX: this.px,
            bombTargetY: this.py,
            bombFuse: 1.15,
            bombSubDmg: scaleDmg(38),
          });
        } else if (e.patternStep % 4 === 0) {
          e.fireTimer = 1.3;
          this.telegraphs.push({
            id: this.nextEntityId++,
            mapId: this.activeMap.id,
            x: this.px,
            y: this.py,
            radius: 48,
            age: 0,
            duration: 1.0,
            damage: scaleDmg(58),
            color: '#f97316',
            kind: 'meteor',
            burstCount: 6,
            burstSpeed: 5.4,
          });
        } else if (e.patternStep % 2 === 0) {
          e.fireTimer = 1.0;
          for (let i = 0; i < 8; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + (i * Math.PI * 2) / 8, 6.0, 7.5, scaleDmg(30), '#2dd4bf', 5.5);
          }
        } else {
          e.fireTimer = 0.85;
          for (let i = -2; i <= 2; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.18, 7.4, 8.0, scaleDmg(32), '#fb923c', 5.5);
          }
        }
        break;
      }
      case 'crypt_skeleton': {
        e.fireTimer = 1.1;
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.22, 7.5, 7.5, scaleDmg(32), '#cbd5e1', 5);
        }
        break;
      }
      case 'crypt_lich': {
        if (e.patternStep % 4 === 0) {
          e.fireTimer = 1.25;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: 0,
            vy: 0,
            baseAngle: ang,
            speed: 0,
            age: 0,
            maxAge: 1.05,
            damage: 0,
            radius: 15,
            color: '#4ade80',
            spriteId: 'proj_giant_poison',
            isBomb: true,
            isHazardBomb: true,
            hazardKind: 'poison',
            hazardRadius: 50,
            hazardDuration: 5.0,
            hazardDamage: scaleDmg(24),
            bombTargetX: this.px,
            bombTargetY: this.py,
            bombFuse: 1.05,
            bombSubDmg: scaleDmg(48),
          });
        } else if (e.patternStep % 3 === 0) {
          e.fireTimer = 1.2;
          this.telegraphs.push({
            id: this.nextEntityId++,
            mapId: this.activeMap.id,
            x: this.px,
            y: this.py,
            radius: 52,
            age: 0,
            duration: 0.95,
            damage: scaleDmg(72),
            color: '#c084fc',
            kind: 'void',
            burstCount: 8,
            burstSpeed: 6.0,
          });
        } else {
          e.fireTimer = 0.62;
          const sp = e.patternStep * 0.42;
          for (let i = 0; i < 4; i++) {
            this.spawnEnemyBullet(e.x, e.y, sp + (i * Math.PI) / 2, 7.2, 8.5, scaleDmg(42), '#38bdf8', 5.5);
          }
        }
        break;
      }
      case 'lair_spider': {
        e.fireTimer = 0.95;
        this.spawnEnemyBullet(e.x, e.y, ang - 0.1, 8.4, 8.0, scaleDmg(44), '#4ade80', 5.5);
        this.spawnEnemyBullet(e.x, e.y, ang + 0.1, 8.4, 8.0, scaleDmg(44), '#4ade80', 5.5);
        break;
      }
      case 'lair_broodmother': {
        if (e.patternStep % 4 === 0) {
          e.fireTimer = 1.2;
          for (let b = 0; b < 2; b++) {
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: 0,
              vy: 0,
              baseAngle: ang,
              speed: 0,
              age: 0,
              maxAge: 1.0,
              damage: 0,
              radius: 16,
              color: '#4ade80',
              spriteId: 'proj_giant_poison',
              isBomb: true,
              isHazardBomb: true,
              hazardKind: 'poison',
              hazardRadius: 52,
              hazardDuration: 5.0,
              hazardDamage: scaleDmg(30),
              bombTargetX: this.px + (b === 0 ? 0 : randRange(-62, 62)),
              bombTargetY: this.py + (b === 0 ? 0 : randRange(-62, 62)),
              bombFuse: 1.0,
              bombSubDmg: scaleDmg(56),
            });
          }
        } else if (e.patternStep % 3 === 0) {
          e.fireTimer = 1.1;
          for (let t = 0; t < 2; t++) {
            const ox = t === 0 ? 0 : randRange(-58, 58);
            const oy = t === 0 ? 0 : randRange(-58, 58);
            this.telegraphs.push({
              id: this.nextEntityId++,
              mapId: this.activeMap.id,
              x: this.px + ox,
              y: this.py + oy,
              radius: 52,
              age: 0,
              duration: 0.9,
              damage: scaleDmg(84),
              color: '#4ade80',
              kind: 'poison',
              burstCount: 8,
              burstSpeed: 6.4,
            });
          }
        } else {
          e.fireTimer = 0.72;
          for (let i = -3; i <= 3; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.16, 8.0, 9.0, scaleDmg(54), '#a855f7', 6);
          }
        }
        break;
      }
      case 'forge_golem': {
        e.fireTimer = 1.05;
        for (let i = 0; i < 6; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + (i * Math.PI * 2) / 6, 6.8, 8.0, scaleDmg(56), '#fb923c', 6);
        }
        break;
      }
      case 'forge_colossus': {
        if (e.patternStep % 5 === 0) {
          e.fireTimer = 1.25;
          for (let b = 0; b < 2; b++) {
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: 0,
              vy: 0,
              baseAngle: ang,
              speed: 0,
              age: 0,
              maxAge: 0.98,
              damage: 0,
              radius: 17,
              color: '#f97316',
              spriteId: 'proj_giant_fireball',
              isBomb: true,
              isHazardBomb: true,
              hazardKind: 'fire',
              hazardRadius: 56,
              hazardDuration: 5.0,
              hazardDamage: scaleDmg(38),
              bombTargetX: this.px + (b === 0 ? 0 : randRange(-70, 70)),
              bombTargetY: this.py + (b === 0 ? 0 : randRange(-70, 70)),
              bombFuse: 0.98,
              bombSubDmg: scaleDmg(64),
            });
          }
        } else if (e.patternStep % 4 === 0) {
          e.fireTimer = 1.25;
          this.telegraphs.push({
            id: this.nextEntityId++,
            mapId: this.activeMap.id,
            x: e.x,
            y: e.y,
            radius: 138,
            age: 0,
            duration: 1.05,
            damage: scaleDmg(112),
            color: '#ef4444',
            kind: 'shockwave',
          });
          this.telegraphs.push({
            id: this.nextEntityId++,
            mapId: this.activeMap.id,
            x: this.px,
            y: this.py,
            radius: 56,
            age: 0,
            duration: 0.88,
            damage: scaleDmg(98),
            color: '#f97316',
            kind: 'meteor',
            burstCount: 8,
            burstSpeed: 6.8,
          });
        } else {
          e.fireTimer = 0.56;
          const sp = e.patternStep * 0.36;
          for (let i = 0; i < 6; i++) {
            this.spawnEnemyBullet(e.x, e.y, sp + (i * Math.PI * 2) / 6, 7.8, 9.5, scaleDmg(70), '#f97316', 6);
          }
        }
        break;
      }
      case 'sanctum_acolyte': {
        e.fireTimer = 0.85;
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.16, 8.6, 9.0, scaleDmg(66), '#38bdf8', 5.5);
        }
        break;
      }
      case 'sanctum_archon': {
        if (e.patternStep % 4 === 0) {
          e.fireTimer = 1.15;
          for (let b = 0; b < 2; b++) {
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: 0,
              vy: 0,
              baseAngle: ang,
              speed: 0,
              age: 0,
              maxAge: 0.95,
              damage: 0,
              radius: 18,
              color: b === 0 ? '#f97316' : '#4ade80',
              spriteId: b === 0 ? 'proj_giant_fireball' : 'proj_giant_poison',
              isBomb: true,
              isHazardBomb: true,
              hazardKind: b === 0 ? 'fire' : 'poison',
              hazardRadius: 58,
              hazardDuration: 5.0,
              hazardDamage: scaleDmg(46),
              bombTargetX: this.px + (b === 0 ? 0 : randRange(-68, 68)),
              bombTargetY: this.py + (b === 0 ? 0 : randRange(-68, 68)),
              bombFuse: 0.95,
              bombSubDmg: scaleDmg(74),
            });
          }
        } else if (e.patternStep % 3 === 0) {
          e.fireTimer = 1.05;
          for (let k = 0; k < 3; k++) {
            const tx = k === 0 ? this.px : this.px + randRange(-72, 72);
            const ty = k === 0 ? this.py : this.py + randRange(-72, 72);
            this.telegraphs.push({
              id: this.nextEntityId++,
              mapId: this.activeMap.id,
              x: tx,
              y: ty,
              radius: 56,
              age: 0,
              duration: 0.85,
              damage: scaleDmg(125),
              color: '#38bdf8',
              kind: k === 0 ? 'void' : 'meteor',
              burstCount: 10,
              burstSpeed: 7.4,
            });
          }
        } else {
          e.fireTimer = 0.4;
          const sp = e.patternStep * 0.38;
          for (let i = 0; i < 6; i++) {
            this.spawnEnemyBullet(e.x, e.y, sp + (i * Math.PI * 2) / 6, 8.4, 10.0, scaleDmg(80), '#facc15', 6);
          }
        }
        break;
      }
      case 'raid_crimson_guard': {
        if (e.patternStep % 3 === 0) {
          e.fireTimer = 0.95;
          for (let i = 0; i < 8; i++) {
            this.spawnEnemyBullet(
              e.x,
              e.y,
              ang + (i * Math.PI * 2) / 8,
              7.8,
              9.0,
              scaleDmg(74),
              '#fb7185',
              6
            );
          }
        } else {
          e.fireTimer = 0.72;
          for (let i = -1; i <= 1; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.2, 9.2, 9.5, scaleDmg(82), '#ef4444', 6);
          }
        }
        break;
      }
      case 'raid_crimson_overlord': {
        if (e.patternStep % 4 === 0) {
          e.fireTimer = 1.1;
          for (let b = 0; b < 2; b++) {
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              x: e.x,
              y: e.y,
              vx: 0,
              vy: 0,
              baseAngle: ang,
              speed: 0,
              age: 0,
              maxAge: 0.92,
              damage: 0,
              radius: 18,
              color: b === 0 ? '#ef4444' : '#c084fc',
              spriteId: b === 0 ? 'proj_giant_fireball' : 'proj_giant_poison',
              isBomb: true,
              isHazardBomb: true,
              hazardKind: b === 0 ? 'fire' : 'void',
              hazardRadius: 62,
              hazardDuration: 5.5,
              hazardDamage: scaleDmg(54),
              bombTargetX: this.px + (b === 0 ? 0 : randRange(-74, 74)),
              bombTargetY: this.py + (b === 0 ? 0 : randRange(-74, 74)),
              bombFuse: 0.92,
              bombSubDmg: scaleDmg(84),
            });
          }
        } else if (e.patternStep % 3 === 0) {
          e.fireTimer = 0.95;
          for (let k = 0; k < 3; k++) {
            const tx = k === 0 ? this.px : this.px + randRange(-84, 84);
            const ty = k === 0 ? this.py : this.py + randRange(-84, 84);
            this.telegraphs.push({
              id: this.nextEntityId++,
              mapId: this.activeMap.id,
              x: tx,
              y: ty,
              radius: 62,
              age: 0,
              duration: 0.85,
              damage: scaleDmg(142),
              color: '#f43f5e',
              kind: k === 0 ? 'void' : 'meteor',
              burstCount: 12,
              burstSpeed: 8.0,
            });
          }
        } else {
          e.fireTimer = 0.36;
          const sp = e.patternStep * 0.42;
          for (let i = 0; i < 8; i++) {
            this.spawnEnemyBullet(
              e.x,
              e.y,
              sp + (i * Math.PI * 2) / 8,
              8.8,
              10.5,
              scaleDmg(88),
              i % 2 === 0 ? '#ef4444' : '#facc15',
              6.2
            );
          }
        }
        break;
      }
      case 'mini_octopus': {
        if (e.patternStep % 2 === 0) {
          e.fireTimer = 1.35;
          for (let i = 0; i < 6; i++) {
            this.spawnEnemyBullet(
              e.x,
              e.y,
              ang + (i * Math.PI * 2) / 6,
              5.4,
              6.2,
              scaleDmg(28),
              i % 2 === 0 ? '#c084fc' : '#22d3ee',
              5.2
            );
          }
        } else {
          e.fireTimer = 1.05;
          for (let i = -1; i <= 1; i++) {
            this.spawnEnemyBullet(
              e.x,
              e.y,
              ang + i * 0.22,
              6.4,
              6.8,
              scaleDmg(26),
              '#e879f9',
              5
            );
          }
        }
        break;
      }
      default:
        e.fireTimer = 2;
    }
    } finally {
      this.currentFiringEnemyName = undefined;
    }
  }

  private updateProjectiles(dt: number, playerDef: number) {
    const enemies = this.getActiveEnemies();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;

      if (p.isBomb && p.bombTargetX !== undefined && p.bombTargetY !== undefined) {
        // Medusa Bomb or Boss Giant Hazard Orb parabolic arc
        const t = Math.min(1, p.age / (p.bombFuse ?? 1));
        if (p.age === dt) {
          p.hitIds = new Set(); // unused
          p.vx = p.x; // store startX
          p.vy = p.y; // store startY
        }
        p.x = p.vx + (p.bombTargetX - p.vx) * t;
        p.y = p.vy + (p.bombTargetY - p.vy) * t;

        if (p.age >= p.maxAge) {
          const ringColor = p.hazardKind === 'poison' ? '#4ade80' : p.isHazardBomb ? '#f97316' : '#ef4444';
          // Explode into 8-shot ring!
          for (let k = 0; k < 8; k++) {
            this.spawnEnemyBullet(
              p.x,
              p.y,
              (k * Math.PI * 2) / 8,
              6.6,
              4.2,
              p.bombSubDmg ?? 65,
              ringColor,
              6,
              p.sourceName
            );
          }
          // Spawn 5-second lingering floor hazard zone for Boss Hazard Bombs!
          if (p.isHazardBomb) {
            this.hazardZones.push({
              id: this.nextEntityId++,
              mapId: this.activeMap.id,
              x: p.x,
              y: p.y,
              radius: p.hazardRadius ?? 48,
              age: 0,
              maxAge: p.hazardDuration ?? 5.0,
              damage: p.hazardDamage ?? 24,
              tickTimer: 0.05,
              kind: p.hazardKind ?? 'fire',
              color: p.hazardKind === 'poison' ? '#4ade80' : '#f97316',
              sourceName: p.sourceName,
            });
          }
          if (this.entityActionsEnabled) {
            for (let k = 0; k < 12; k++) {
              const a = Math.random() * Math.PI * 2;
              const s = randRange(40, 120);
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s,
                color: ringColor,
                size: 3,
                age: 0,
                maxAge: 0.35,
              });
            }
          }
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.age >= p.maxAge) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.waveAmp && p.waveFreq) {
        const perp = p.baseAngle + Math.PI / 2;
        const forward = p.speed * dt;
        const prevWave = Math.sin(p.age * p.waveFreq + (p.wavePhase ?? 0)) * p.waveAmp;
        const nextWave = Math.sin((p.age + dt) * p.waveFreq + (p.wavePhase ?? 0)) * p.waveAmp;
        const dWave = nextWave - prevWave;
        p.x += Math.cos(p.baseAngle) * forward + Math.cos(perp) * dWave;
        p.y += Math.sin(p.baseAngle) * forward + Math.sin(perp) * dWave;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // Solid wall collision (plus Breakable Cracked Walls!)
      const tx = Math.floor(p.x / TILE_SIZE);
      const ty = Math.floor(p.y / TILE_SIZE);
      if (
        tx < 0 ||
        ty < 0 ||
        tx >= this.activeMap.size ||
        ty >= this.activeMap.size ||
        (this.activeMap.solid[ty * this.activeMap.size + tx] === 1 &&
          this.activeMap.tiles[ty * this.activeMap.size + tx] !== TileKind.WATER)
      ) {
        if (p.fromPlayer && this.activeMap.breakableWalls) {
          const wall = this.activeMap.breakableWalls.find(
            (bw) => !bw.broken && bw.tx === tx && bw.ty === ty
          );
          if (wall) {
            this.damageBreakableWall(wall, p.damage);
          }
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.visualOnly) {
        if (!p.piercing) {
          for (let ei = enemies.length - 1; ei >= 0; ei--) {
            const e = enemies[ei];
            if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + p.radius) {
              this.projectiles.splice(i, 1);
              break;
            }
          }
        }
        continue;
      }

      if (p.fromPlayer) {
        let consumed = false;
        for (let ei = enemies.length - 1; ei >= 0; ei--) {
          const e = enemies[ei];
          if (p.hitIds?.has(e.id)) continue;
          const dist = Math.hypot(p.x - e.x, p.y - e.y);
          if (dist <= e.radius + p.radius) {
            if (e.kind === 'world_boss_kraken' && this.worldBossPhaseState === 'SUBMERGED') {
              p.hitIds?.add(e.id);
              this.spawnFloatingText(e.x + randRange(-14, 14), e.y - 26, 'SUBMERGED!', '#38bdf8', 0.9);
              if (!p.piercing) {
                consumed = true;
                break;
              }
              continue;
            }
            const isCrit =
              e.kind === 'world_boss_kraken' && this.worldBossPhaseState === 'DAZED';
            const baseActual = Math.max(Math.ceil(p.damage * 0.15), p.damage - e.def);
            const actualDmg = isCrit ? baseActual * 2 : baseActual;
            e.hp -= actualDmg;
            e.hitFlashTimer = 0.08;
            p.hitIds?.add(e.id);
            this.spawnFloatingText(
              e.x + randRange(-10, 10),
              e.y - (isCrit ? 22 : 14),
              isCrit ? `CRIT -${actualDmg}!` : `-${actualDmg}`,
              isCrit ? '#f97316' : '#fde047',
              isCrit ? 1.25 : 0.92
            );
            retroAudio.playEnemyHit();

            if (e.kind === 'world_boss_kraken') {
              this.onKrakenDamaged(e, actualDmg);
            }

            if (this.entityActionsEnabled) {
              for (let k = 0; k < (isCrit ? 7 : 4); k++) {
                const a = Math.random() * Math.PI * 2;
                this.particles.push({
                  x: p.x,
                  y: p.y,
                  vx: Math.cos(a) * (isCrit ? 110 : 70),
                  vy: Math.sin(a) * (isCrit ? 110 : 70),
                  color: isCrit ? '#facc15' : p.color,
                  size: isCrit ? 3 : 2,
                  age: 0,
                  maxAge: 0.24,
                });
              }
            }

            if (e.hp <= 0 && !e.isDummy) {
              this.handleEnemyKilled(e, ei);
            } else if (e.isDummy && e.hp <= 100) {
              e.hp = e.maxHp;
            }

            if (!p.piercing) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy bullet hitting player
        const dist = Math.hypot(p.x - this.px, p.y - this.py);
        if (dist <= 9 + p.radius) {
          if (this.adminGodMode) {
            this.projectiles.splice(i, 1);
            continue;
          }
          const actualDmg = Math.max(Math.ceil(p.damage * 0.15), p.damage - playerDef);
          this.hp -= actualDmg;
          this.playerHitFlash = 0.15;
          this.triggerShake(5, 0.12);
          this.spawnFloatingText(this.px, this.py - 18, `-${actualDmg}`, '#ef4444', 1.05);
          retroAudio.playPlayerHurt();
          this.projectiles.splice(i, 1);

          if (this.hp <= 0) {
            this.hp = 0;
            this.handlePlayerDeath(p);
            return;
          }
        }
      }
    }
  }

  private handleEnemyKilled(e: EnemyEntity, index: number) {
    const enemies = this.getActiveEnemies();
    enemies.splice(index, 1);

    this.kills++;
    if (e.isGod) this.godKills++;
    retroAudio.playEnemyDie();

    // Death burst particles
    if (this.entityActionsEnabled) {
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2;
        const s = randRange(40, 140);
        this.particles.push({
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          color: e.isGod ? '#c084fc' : '#fca5a5',
          size: 3,
          age: 0,
          maxAge: 0.35,
        });
      }
    }

    // Grant XP
    this.grantXp(e.xp, e.x, e.y);

    // Tutorial Miniboss defeat unlocks the Main Lobby portal!
    if (e.kind === 'tutorial_boss' && !this.tutorialCleared) {
      this.tutorialCleared = true;
      retroAudio.playLevelUp();
      this.spawnFloatingText(
        e.x,
        e.y - 34,
        'WARDEN DEFEATED! PORTAL OPEN!',
        '#38bdf8',
        1.25
      );
      if (this.entityActionsEnabled) {
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          this.particles.push({
            x: this.tutorialMap.portalX,
            y: this.tutorialMap.portalY,
            vx: Math.cos(a) * 110,
            vy: Math.sin(a) * 110,
            color: '#38bdf8',
            size: 3,
            age: 0,
            maxAge: 0.65,
          });
        }
      }
      this.emitHud();
    }

    // Dungeon Boss defeat unlocks the static Boss Chest on the altar!
    if (e.isDungeonBoss && e.dungeonId) {
      const cfg = DUNGEON_CONFIGS[e.dungeonId];
      this.telegraphs = this.telegraphs.filter((tg) => tg.mapId !== e.dungeonId);
      this.hazardZones = this.hazardZones.filter((hz) => hz.mapId !== e.dungeonId);
      const altarChest = this.bossChests.find((c) => c.mapId === e.dungeonId && !c.opened);
      let chestX = e.x;
      let chestY = e.y;
      if (altarChest) {
        altarChest.locked = false;
        chestX = altarChest.x;
        chestY = altarChest.y;
      } else {
        this.bossChests.push({
          id: this.nextEntityId++,
          mapId: e.dungeonId,
          zone: cfg?.biomeZone ?? 'HIGHLANDS',
          x: e.x,
          y: e.y,
          kind: 'boss',
          dungeonId: e.dungeonId,
          minGold: cfg?.goldMin ?? 55,
          maxGold: cfg?.goldMax ?? 100,
          opened: false,
          locked: false,
          respawnAtMs: 0,
          label: `${cfg?.label ?? 'Dungeon'} Boss Chest`,
        });
      }
      // Spawn a Realm Exit Portal beside the unlocked Boss Chest on a walkable tile
      const dMap = this.dungeonMaps[e.dungeonId] ?? this.activeMap;
      const candidates = [
        { x: chestX + 76, y: chestY },
        { x: chestX - 76, y: chestY },
        { x: chestX, y: chestY - 76 },
        { x: chestX, y: chestY + 76 },
      ];
      let exitPos = { x: chestX, y: chestY - 68 };
      for (const cand of candidates) {
        const tx = Math.floor(cand.x / TILE_SIZE);
        const ty = Math.floor(cand.y / TILE_SIZE);
        if (
          tx >= 1 &&
          ty >= 1 &&
          tx < dMap.size - 1 &&
          ty < dMap.size - 1 &&
          dMap.solid[ty * dMap.size + tx] === 0
        ) {
          exitPos = cand;
          break;
        }
      }
      this.dungeonExitPortals[e.dungeonId] = exitPos;

      retroAudio.playLevelUp();
      this.spawnFloatingText(e.x, e.y - 36, 'BOSS DEFEATED! CHEST & EXIT OPEN!', '#facc15', 1.3);
      this.persistence.onGameEvent?.({
        text: `${e.name} defeated! Open the unlocked Boss Chest and take the Realm Exit in ${cfg?.label ?? 'the dungeon'}.`,
        color: '#facc15',
        rareDrop: true,
      });
    }

    // Mini Octopus kill during Kraken submerged wave
    if (e.kind === 'mini_octopus' && this.worldBossWaveMiniIds.has(e.id)) {
      this.worldBossWaveMiniIds.delete(e.id);
      this.persistence.onWorldEvent?.({
        kind: 'world_event',
        type: 'world_boss_sync',
        action: 'mini_kill',
        uid: this.accountUid ?? undefined,
        enemyId: e.id,
      });
      this.checkKrakenSubmergeWaveClear();
    }

    // World Boss (Abyssal Kraken) Defeated!
    if (e.kind === 'world_boss_kraken') {
      this.worldBossDefeated = true;
      this.worldBossPhaseState = 'NORMAL';
      this.worldBossDazedTimer = 0;
      this.worldBossReturnPortalActive = true;
      this.setWorldBossArenaGateLocked(false);
      this.telegraphs = this.telegraphs.filter((tg) => tg.mapId !== 'WORLD_BOSS');
      this.worldBossTentacleSlams = [];
      this.bossChests.push({
        id: this.nextEntityId++,
        mapId: 'WORLD_BOSS',
        zone: 'GODLANDS',
        x: 55.5 * TILE_SIZE,
        y: 29.5 * TILE_SIZE,
        kind: 'boss',
        minGold: 900,
        maxGold: 1600,
        opened: false,
        locked: false,
        respawnAtMs: 0,
        label: 'Abyssal Kraken World Boss Chest',
      });
      retroAudio.playLevelUp();
      this.triggerShake(10, 0.45);
      this.spawnFloatingText(
        e.x,
        e.y - 44,
        'ABYSSAL KRAKEN SLAIN! LOOT UNLOCKED!',
        '#facc15',
        1.45
      );
      this.persistence.onGameEvent?.({
        text: `WORLD BOSS VICTORY: ${this.username} & allies defeated the Abyssal Kraken!`,
        color: '#facc15',
        rareDrop: true,
      });
    }

    // Roll Loot Bag / Floor Key / Housing Material Drops
    this.rollMaterialDrop(e);
    this.rollLootDrop(e);
  }

  private rollMaterialDrop(e: EnemyEntity) {
    if (e.zone === 'TUTORIAL' || e.zone === 'NEXUS' || e.isDummy) return;
    const matGains: Partial<Record<MaterialId, number>> = {};
    const xpGains: Partial<Record<ProfessionId, number>> = {};

    if (e.kind === 'world_boss_kraken') {
      matGains.boss_core = 5;
      matGains.arcane_dust = 12;
      xpGains.enchanting = 200;
    } else if (e.isDungeonBoss) {
      const diff = e.dungeonId ? DUNGEON_CONFIGS[e.dungeonId]?.difficulty ?? 1 : 1;
      matGains.boss_core = diff >= 6 ? 3 : diff >= 4 ? 2 : 1;
      matGains.arcane_dust = randInt(1, 2 + Math.floor(diff / 2));
      xpGains.enchanting = 25 * diff;
    } else if (e.isElder || e.isFortressGuard) {
      matGains.boss_core = Math.random() < 0.45 ? 1 : 0;
      matGains.arcane_dust = randInt(1, 2);
      matGains.iron_ore = randInt(1, 2);
      xpGains.enchanting = 18;
    } else if (e.zone === 'BEACH' || e.zone === 'LOWLANDS') {
      if (Math.random() < 0.28) {
        if (Math.random() < 0.55) matGains.timber = 1;
        else matGains.stone = 1;
      }
    } else if (e.zone === 'HIGHLANDS') {
      if (Math.random() < 0.34) {
        const r = Math.random();
        if (r < 0.45) matGains.stone = 1;
        else if (r < 0.85) matGains.iron_ore = 1;
        else matGains.arcane_dust = 1;
      }
    } else if (e.zone === 'GODLANDS') {
      if (Math.random() < 0.42) {
        const r = Math.random();
        if (r < 0.5) matGains.iron_ore = 1;
        else matGains.arcane_dust = 1;
      }
    }

    const keys = (Object.keys(matGains) as MaterialId[]).filter((k) => (matGains[k] ?? 0) > 0);
    if (keys.length === 0) return;
    const resMult = this.getEquippedPet()?.perks.resourceMult ?? 0;
    const cleaned: Partial<Record<MaterialId, number>> = {};
    for (const k of keys) {
      const base = matGains[k] ?? 0;
      if (resMult > 0 && base > 0) {
        const scaled = base * (1 + resMult);
        const whole = Math.floor(scaled);
        cleaned[k] = whole + (Math.random() < scaled - whole ? 1 : 0);
      } else {
        cleaned[k] = base;
      }
    }
    const summary = keys
      .map((k) => `+${cleaned[k]} ${MATERIAL_DEFS[k]?.shortLabel ?? k.replace(/_/g, ' ')}`)
      .join(' · ');
    this.spawnFloatingText(
      e.x,
      e.y - 42,
      summary,
      cleaned.boss_core ? '#facc15' : '#cbd5e1',
      0.95
    );
    this.persistence.onMaterialsEarned?.(cleaned, xpGains, e.name);
  }

  private grantXp(amount: number, x: number, y: number) {
    if (amount <= 0) return;
    const xpMult = this.getEquippedPet()?.perks.xpMult ?? 0;
    const finalAmount = xpMult > 0 ? Math.max(amount, Math.round(amount * (1 + xpMult))) : amount;
    this.totalXp += finalAmount;
    this.spawnFloatingText(x, y - 24, `+${finalAmount} XP`, '#4ade80', 0.9);

    if (this.level >= 20) return;
    this.xp += finalAmount;

    let leveled = false;
    while (this.level < 20 && this.xp >= xpRequiredForLevel(this.level)) {
      this.xp -= xpRequiredForLevel(this.level);
      this.level++;
      leveled = true;

      // Wizard level-up stat growth
      this.baseStats.maxHp += randInt(22, 28);
      this.baseStats.maxMp += randInt(12, 16);
      this.baseStats.att += randInt(1, 3);
      this.baseStats.def += this.level % 3 === 0 ? 1 : 0;
      this.baseStats.spd += randInt(1, 2);
      this.baseStats.dex += randInt(1, 3);
      this.baseStats.vit += randInt(1, 2);
      this.baseStats.wis += randInt(1, 2);
    }

    if (leveled) {
      const total = this.getTotalStats();
      this.hp = total.maxHp;
      this.mp = total.maxMp;
      retroAudio.playLevelUp();
      this.spawnFloatingText(this.px, this.py - 32, `LEVEL ${this.level}!`, '#facc15', 1.35);
      if (this.entityActionsEnabled) {
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          this.particles.push({
            x: this.px,
            y: this.py,
            vx: Math.cos(a) * 140,
            vy: Math.sin(a) * 140,
            color: '#facc15',
            size: 3,
            age: 0,
            maxAge: 0.55,
          });
        }
      }
      this.emitHud();
    }
    this.checkAutoPrestige();
    this.saveActiveCharacter();
  }

  private rollLootDrop(e: EnemyEntity) {
    const roll = Math.random();
    const drops: ItemDefinition[] = [];
    let tier: BagTier = 'brown';
    let highlightTier: string | null = null;
    const elderMult = e.isFortressGuard ? 2.0 : e.isElder ? 1.5 : 1;
    const isOverlord =
      Boolean(e.isFortressGuard) &&
      (e.name.startsWith('Overlord') || e.name.startsWith('Citadel') || e.name.startsWith('Dread'));

    const pickRandom = <T,>(arr: T[]): T | null =>
      arr.length > 0 ? arr[randInt(0, arr.length - 1)] : null;

    let droppedKeyItem: ItemDefinition | null = null;

    if (e.kind === 'world_boss_kraken') {
      const rPick = pickRandom(getAllLootForTier('R'));
      const urPick = pickRandom(getAllLootForTier('UR'));
      if (rPick) drops.push(rPick);
      if (urPick) drops.push(urPick);
      if (Math.random() < 0.72) {
        const mrPick = pickRandom(getAllLootForTier('MR'));
        if (mrPick) drops.push(mrPick);
      }
      if (Math.random() < 0.45) {
        const gPick = pickRandom(getAllLootForTier('G'));
        if (gPick) drops.push(gPick);
      }
      const statPool = [
        getItem('stat_pot_att'),
        getItem('stat_pot_def'),
        getItem('stat_pot_spd'),
        getItem('stat_pot_dex'),
      ];
      drops.push(statPool[randInt(0, statPool.length - 1)]);
      tier = 'gold';
      highlightTier = 'WORLD BOSS';
    } else if (e.kind === 'mini_octopus') {
      if (roll < 0.08) {
        tier = 'blue';
        const picked = pickRandom(getAllLootForTier(Math.random() < 0.4 ? 'T7' : 'T6'));
        if (picked) drops.push(picked);
      } else if (roll < 0.24) {
        tier = 'blue';
        const pool = [
          getItem('stat_pot_att'),
          getItem('stat_pot_def'),
          getItem('stat_pot_spd'),
          getItem('stat_pot_dex'),
        ];
        drops.push(pool[randInt(0, pool.length - 1)]);
      } else if (roll < 0.56) {
        tier = 'brown';
        drops.push(getItem(Math.random() < 0.5 ? 'greater_hp_potion' : 'greater_mp_potion'));
      }
    } else if (e.dungeonId && !e.isDungeonBoss) {
      if (isRaidMapId(e.dungeonId)) {
        if (roll < 0.05) {
          tier = 'crimson';
          highlightTier = 'R';
          const picked = pickRandom(getAllLootForTier('R'));
          if (picked) drops.push(picked);
        } else if (roll < 0.18) {
          tier = 'blue';
          const dTier = Math.random() < 0.45 ? 'T8' : 'T7';
          highlightTier = dTier;
          const picked = pickRandom(getAllLootForTier(dTier));
          if (picked) drops.push(picked);
        } else if (roll < 0.36) {
          tier = 'blue';
          const pool = [
            getItem('stat_pot_att'),
            getItem('stat_pot_def'),
            getItem('stat_pot_spd'),
            getItem('stat_pot_dex'),
          ];
          drops.push(pool[randInt(0, pool.length - 1)]);
        } else if (roll < 0.56) {
          tier = 'brown';
          drops.push(getItem(Math.random() < 0.5 ? 'greater_hp_potion' : 'greater_mp_potion'));
        }
        if (Math.random() < 0.09) {
          droppedKeyItem = getCrateKeyForDungeon(e.dungeonId);
        }
      } else {
        const diff = DUNGEON_CONFIGS[e.dungeonId]?.difficulty ?? 1;
        if (roll < 0.08) {
          tier = 'purple';
          const dTier = (['T1', 'T2', 'T3', 'T4', 'T5'] as const)[diff - 1] ?? 'T2';
          const picked = pickRandom(getAllLootForTier(dTier));
          if (picked) drops.push(picked);
        } else if (diff >= 3 && roll < 0.16) {
          tier = 'blue';
          const pool = [getItem('stat_pot_att'), getItem('stat_pot_def'), getItem('stat_pot_spd'), getItem('stat_pot_dex')];
          drops.push(pool[randInt(0, pool.length - 1)]);
        } else if (roll < 0.45) {
          tier = 'brown';
          drops.push(getItem(Math.random() < 0.5 ? 'hp_potion' : 'mp_potion'));
        }
        if (Math.random() < 0.075) {
          droppedKeyItem = getCrateKeyForDungeon(e.dungeonId);
        }
      }
    } else if (e.isDungeonBoss && e.dungeonId) {
      if (isRaidMapId(e.dungeonId)) {
        const rarePick = pickRandom(getAllLootForTier('R'));
        if (rarePick) drops.push(rarePick);
        if (Math.random() < 0.55) {
          const urPick = pickRandom(getAllLootForTier('UR'));
          if (urPick) drops.push(urPick);
        }
        if (Math.random() < 0.25) {
          const mrPick = pickRandom(getAllLootForTier('MR'));
          if (mrPick) drops.push(mrPick);
        }
        let gotGod = false;
        if (Math.random() < 0.12) {
          const gPick = pickRandom(getAllLootForTier('G'));
          if (gPick) {
            drops.push(gPick);
            gotGod = true;
          }
        }
        tier = gotGod ? 'gold' : 'crimson';
        highlightTier = gotGod ? 'G' : 'RAID';
        if (Math.random() < 0.45) {
          droppedKeyItem = getCrateKeyForDungeon(e.dungeonId);
        }
      } else {
        const diff = DUNGEON_CONFIGS[e.dungeonId]?.difficulty ?? 1;
        const dTier = (['T2', 'T3', 'T5', 'T6', 'T7'] as const)[diff - 1] ?? 'T3';
        const picked = pickRandom(getAllLootForTier(dTier));
        if (picked) drops.push(picked);
        tier = diff >= 4 ? 'blue' : 'purple';
        highlightTier = diff >= 4 ? dTier : null;
        if (Math.random() < 0.45) {
          droppedKeyItem = getCrateKeyForDungeon(e.dungeonId);
        }
      }
    } else if (e.zone === 'TUTORIAL') {
      if (e.kind === 'tutorial_boss') {
        tier = 'purple';
        const clsGear = getClassLootForTier(this.classId, 'T1');
        drops.push(clsGear[0] ?? getItem('staff_t1'));
        drops.push(getItem('hp_potion'));
      } else if (roll < 0.72) {
        tier = 'brown';
        drops.push(getItem(Math.random() < 0.6 ? 'hp_potion' : 'mp_potion'));
      }
    } else if (e.zone === 'BEACH') {
      if (roll < 0.014) {
        droppedKeyItem = getItem('key_cove');
      } else if (roll < 0.14) {
        tier = 'purple';
        const picked = pickRandom(getAllLootForTier('T1'));
        if (picked) drops.push(picked);
      } else if (roll < 0.52) {
        tier = 'brown';
        drops.push(getItem(Math.random() < 0.6 ? 'hp_potion' : 'mp_potion'));
      }
    } else if (e.zone === 'LOWLANDS') {
      if (roll < 0.014) {
        droppedKeyItem = getItem('key_crypt');
      } else if (roll < 0.08) {
        tier = 'purple';
        const picked = pickRandom(getAllLootForTier('T2'));
        if (picked) drops.push(picked);
      } else if (roll < 0.20) {
        tier = 'purple';
        const picked = pickRandom(getAllLootForTier('T1'));
        if (picked) drops.push(picked);
      } else if (roll < 0.58) {
        tier = 'brown';
        drops.push(getItem(Math.random() < 0.55 ? 'hp_potion' : 'mp_potion'));
      }
    } else if (e.zone === 'HIGHLANDS') {
      if (roll < 0.012 * elderMult) {
        droppedKeyItem = getItem(Math.random() < 0.7 ? 'key_lair' : 'key_forge');
      } else if (roll < 0.025 * elderMult) {
        tier = 'blue';
        highlightTier = 'T4';
        const picked = pickRandom(getAllLootForTier('T4'));
        if (picked) drops.push(picked);
      } else if (roll < 0.085 * elderMult) {
        tier = 'purple';
        const picked = pickRandom(getAllLootForTier('T3'));
        if (picked) drops.push(picked);
      } else if (roll < 0.16) {
        tier = 'blue';
        const pool = [getItem('stat_pot_spd'), getItem('stat_pot_dex')];
        drops.push(pool[randInt(0, pool.length - 1)]);
      } else if (roll < 0.30) {
        tier = 'purple';
        const picked = pickRandom(getAllLootForTier('T2'));
        if (picked) drops.push(picked);
      } else if (roll < 0.65) {
        tier = 'brown';
        drops.push(getItem(Math.random() < 0.5 ? 'hp_potion' : 'mp_potion'));
      }
    } else if (e.zone === 'GODLANDS') {
      // R, UR, MR, and God Set ('G') NEVER drop here — saved strictly for future Raids & scheduled World Boss!
      if (isOverlord) {
        if (roll < 0.11) {
          droppedKeyItem = getItem(Math.random() < 0.45 ? 'key_sanctum' : 'key_forge');
        } else if (roll < 0.28) {
          tier = 'blue';
          highlightTier = 'T8';
          const picked = pickRandom(getAllLootForTier('T8'));
          if (picked) drops.push(picked);
        } else if (roll < 0.48) {
          tier = 'blue';
          const chosenTier = Math.random() < 0.5 ? 'T7' : 'T6';
          highlightTier = chosenTier;
          const picked = pickRandom(getAllLootForTier(chosenTier));
          if (picked) drops.push(picked);
        } else if (roll < 0.74) {
          tier = 'blue';
          const pool = [
            getItem('stat_pot_att'),
            getItem('stat_pot_def'),
            getItem('stat_pot_spd'),
            getItem('stat_pot_dex'),
          ];
          drops.push(pool[randInt(0, pool.length - 1)]);
        } else {
          tier = 'purple';
          const picked = pickRandom(getAllLootForTier('T5'));
          if (picked) drops.push(picked);
        }
      } else if (e.isFortressGuard || e.isElder) {
        if (roll < 0.045 * elderMult) {
          droppedKeyItem = getItem(Math.random() < 0.45 ? 'key_sanctum' : 'key_forge');
        } else if (roll < 0.13) {
          tier = 'blue';
          const chosenTier = Math.random() < 0.35 ? 'T8' : 'T7';
          highlightTier = chosenTier;
          const picked = pickRandom(getAllLootForTier(chosenTier));
          if (picked) drops.push(picked);
        } else if (roll < 0.26) {
          tier = 'purple';
          const chosenTier = Math.random() < 0.45 ? 'T6' : 'T5';
          const picked = pickRandom(getAllLootForTier(chosenTier));
          if (picked) drops.push(picked);
        } else if (roll < 0.48) {
          tier = 'blue';
          const pool = [
            getItem('stat_pot_att'),
            getItem('stat_pot_def'),
            getItem('stat_pot_spd'),
            getItem('stat_pot_dex'),
          ];
          drops.push(pool[randInt(0, pool.length - 1)]);
        } else if (roll < 0.66) {
          tier = 'purple';
          const picked = pickRandom(getAllLootForTier('T4'));
          if (picked) drops.push(picked);
        } else {
          tier = 'brown';
          drops.push(getItem(Math.random() < 0.5 ? 'hp_potion' : 'mp_potion'));
        }
      } else {
        if (roll < 0.022) {
          droppedKeyItem = getItem(Math.random() < 0.35 ? 'key_sanctum' : 'key_forge');
        } else if (roll < 0.055) {
          tier = 'blue';
          const chosenTier = Math.random() < 0.25 ? 'T7' : 'T6';
          highlightTier = chosenTier;
          const picked = pickRandom(getAllLootForTier(chosenTier));
          if (picked) drops.push(picked);
        } else if (roll < 0.14) {
          tier = 'purple';
          const picked = pickRandom(getAllLootForTier('T5'));
          if (picked) drops.push(picked);
        } else if (roll < 0.24) {
          tier = 'purple';
          const picked = pickRandom(getAllLootForTier('T4'));
          if (picked) drops.push(picked);
        } else if (roll < 0.36) {
          tier = 'blue';
          const pool = [
            getItem('stat_pot_att'),
            getItem('stat_pot_def'),
            getItem('stat_pot_spd'),
            getItem('stat_pot_dex'),
          ];
          drops.push(pool[randInt(0, pool.length - 1)]);
        } else if (roll < 0.49) {
          tier = 'purple';
          const picked = pickRandom(getAllLootForTier('T3'));
          if (picked) drops.push(picked);
        } else if (roll < 0.78) {
          tier = 'brown';
          drops.push(getItem(Math.random() < 0.5 ? 'hp_potion' : 'mp_potion'));
        }
      }
    }

    if (droppedKeyItem) {
      this.spawnFloorKey(e.x, e.y, droppedKeyItem);
      retroAudio.playLootDrop(true);
      this.spawnFloatingText(e.x, e.y - 34, 'KEY DROP!', '#facc15', 1.2);
      this.persistence.onGameEvent?.({
        text: `${e.name} dropped ${droppedKeyItem.name} on the ground!`,
        color: '#fbbf24',
        rareDrop: true,
      });
    }

    const activePet = this.getEquippedPet();
    const petPotBonus = activePet?.perks.potionDropBonus ?? 0;
    const petLuckMult = activePet?.perks.luckMult ?? 0;
    const droppedPet = rollPetEggForKill({
      kind: e.kind,
      zone: e.zone,
      dungeonId: e.dungeonId,
      isDungeonBoss: e.isDungeonBoss,
      isRaid: e.dungeonId ? isRaidMapId(e.dungeonId) : false,
      dungeonDifficulty: e.dungeonId ? DUNGEON_CONFIGS[e.dungeonId]?.difficulty ?? 1 : undefined,
      isElder: Boolean(e.isElder || e.isFortressGuard),
      luckMult: petLuckMult,
    });
    if (droppedPet) {
      const eggItem = getItem(droppedPet.eggItemId);
      if (eggItem) {
        const eggBagTier: BagTier =
          droppedPet.tier === 'G' || droppedPet.tier === 'MR'
            ? 'gold'
            : droppedPet.tier === 'UR' || droppedPet.tier === 'R'
            ? 'crimson'
            : 'purple';
        this.spawnLootBag(e.x + 10, e.y - 6, eggBagTier, [eggItem]);
        retroAudio.playLootDrop(true);
        this.spawnFloatingText(
          e.x,
          e.y - 48,
          `${droppedPet.tier} PET EGG DROP!`,
          droppedPet.accentColor,
          1.35
        );
        this.persistence.onGameEvent?.({
          text: `${this.username} found a ${droppedPet.eggName} from ${e.name}!`,
          color: droppedPet.accentColor,
          rareDrop: true,
        });
      }
    }

    if (drops.length > 0) {
      const bagTier = tier as BagTier;
      if (bagTier !== 'brown' && Math.random() < 0.3 + petPotBonus) {
        drops.push(getItem(Math.random() < 0.5 ? 'hp_potion' : 'mp_potion'));
      }
      if (petLuckMult > 0 && bagTier === 'brown' && Math.random() < Math.min(0.45, petLuckMult * 0.22)) {
        drops.push(getItem(Math.random() < 0.5 ? 'greater_hp_potion' : 'greater_mp_potion'));
      }
      this.spawnLootBag(e.x, e.y, bagTier, drops);
      const itemList = drops.map((d) => `${d.name} (${d.tier})`).join(', ');
      const bagLabel =
        bagTier === 'gold'
          ? 'Gold Bag'
          : bagTier === 'crimson'
          ? 'Crimson Bag'
          : bagTier === 'blue'
          ? 'Blue Bag'
          : bagTier === 'purple'
          ? 'Purple Bag'
          : 'Brown Bag';
      const eventColor =
        bagTier === 'gold'
          ? '#facc15'
          : bagTier === 'crimson'
          ? '#f87171'
          : bagTier === 'blue'
          ? '#38bdf8'
          : bagTier === 'purple'
          ? '#c084fc'
          : '#d97706';
      const isRareDrop =
        bagTier === 'gold' ||
        bagTier === 'crimson' ||
        bagTier === 'blue' ||
        highlightTier !== null;
      this.persistence.onGameEvent?.({
        text: `${e.name} dropped ${bagLabel}: ${itemList}`,
        color: eventColor,
        rareDrop: isRareDrop,
      });
      retroAudio.playLootDrop(bagTier === 'blue' || bagTier === 'crimson' || bagTier === 'gold');
      if (highlightTier) {
        this.spawnFloatingText(e.x, e.y - 34, `${highlightTier} DROP!`, '#fb7185', 1.18);
      } else if (bagTier === 'blue') {
        this.spawnFloatingText(e.x, e.y - 32, 'BLUE BAG!', '#38bdf8', 1.1);
      }
    }
  }

  private spawnLootBag(x: number, y: number, tier: BagTier, items: ItemDefinition[]) {
    const slots: (ItemDefinition | null)[] = new Array(8).fill(null);
    for (let i = 0; i < Math.min(8, items.length); i++) {
      slots[i] = items[i];
    }
    this.bags.push({
      id: this.nextEntityId++,
      tier,
      x,
      y,
      items: slots,
      ttl: 30,
      maxTtl: 30,
    });
  }

  private handlePlayerDeath(killerProj: ProjectileEntity) {
    this.phase = 'DEAD';
    this.clearInputs();
    retroAudio.playDeath();
    retroAudio.setMusicMode('none');

    this.graves.push({
      x: this.px,
      y: this.py,
      level: this.level,
      name: this.username,
    });

    // Find exact shooter name if available, otherwise closest enemy near bullet origin
    const zone = this.getCurrentZone();
    let killedBy = killerProj.sourceName || 'Realm Monster';
    if (!killerProj.sourceName) {
      let bestDist = Infinity;
      for (const e of this.getActiveEnemies()) {
        const d = Math.hypot(e.x - killerProj.x, e.y - killerProj.y);
        if (d < bestDist) {
          bestDist = d;
          killedBy = e.name;
        }
      }
    }

    const preDeathFame = this.computeFame();
    if (preDeathFame > this.bestFame) {
      this.bestFame = preDeathFame;
      this.persistence.onBestFameChanged?.(preDeathFame);
    }

    // Count & wipe all equipped and inventory items (no permadeath deletion)
    const equippedPieces = [
      this.equipment.weapon,
      this.equipment.ability,
      this.equipment.armor,
      this.equipment.neck,
      this.equipment.ring,
    ];
    const itemsLostCount =
      equippedPieces.filter((x) => x !== null).length +
      this.inventory.filter((x) => x !== null).length;

    this.inventory = new Array(8).fill(null);
    this.equipment = {
      weapon: null,
      ability: null,
      armor: null,
      neck: null,
      ring: null,
    };

    // Lose 10% of total fame and auto de-prestige if falling below 10,000 Fame
    const fameDeduction = preDeathFame > 0 ? Math.max(1, Math.floor(preDeathFame * 0.1)) : 0;
    const targetFame = Math.max(0, preDeathFame - fameDeduction);
    const postWipeRawFame = this.computeRawBaseFame();
    this.famePenalty = Math.max(0, postWipeRawFame - targetFame);
    const fame = this.computeFame();
    const fameLost = Math.max(0, preDeathFame - fame);
    const fameLostPct =
      preDeathFame > 0 && fameLost > 0
        ? Math.max(1, Math.round((fameLost / preDeathFame) * 100))
        : 0;

    const wasPrestiged = this.prestiged;
    const lostPrestige = wasPrestiged && fame < PRESTIGE_FAME_REQUIREMENT;
    if (lostPrestige) {
      this.prestiged = false;
    }

    const snapshot = this.buildSavedCharacterSnapshot();
    if (snapshot) {
      this.persistence.onCharacterUpdated?.(snapshot);
      if (snapshot.tutorialCleared) {
        this.persistence.onLeaderboardSyncNeeded?.(snapshot);
      }
    }

    this.emitHud();
    this.onDeath({
      username: this.username,
      className: this.prestiged
        ? CLASSES[this.classId].prestigeName
        : CLASSES[this.classId].name,
      classId: this.classId,
      level: this.level,
      fame,
      bestFame: this.bestFame,
      isNewRecord: preDeathFame >= this.bestFame && preDeathFame > 0,
      kills: this.kills,
      godKills: this.godKills,
      killedBy,
      zone,
      highestZone: this.highestZone,
      timeAliveSec: Math.round(this.timeAlive),
      fameLost,
      fameLostPct,
      lostPrestige,
      itemsLostCount,
      tutorialCleared: this.tutorialCleared,
    });
  }

  public respawnAfterDeath() {
    retroAudio.unlock();
    this.clearInputs();
    this.projectiles = [];
    this.telegraphs = [];
    this.hazardZones = [];
    this.bags = [];
    this.cloakTimer = 0;
    this.realmReturnX = null;
    this.realmReturnY = null;

    this.activeMap = this.tutorialCleared ? this.nexusMap : this.tutorialMap;
    this.tileCacheCanvas = null;
    this.px = this.activeMap.spawnX;
    this.py = this.activeMap.spawnY;
    this.camX = this.px;
    this.camY = this.py;

    const total = this.getTotalStats();
    this.hp = total.maxHp;
    this.mp = total.maxMp;

    this.phase = 'PLAYING';
    this.revealExplored();
    this.syncMusicMode();
    this.spawnFloatingText(
      this.px,
      this.py - 22,
      this.tutorialCleared ? 'Respawned at Nexus' : 'Respawned in Tutorial',
      '#38bdf8',
      1.2
    );
    this.saveActiveCharacter();
    this.emitHud();
  }

  private populateRealmEnemies(count: number, preferNearPlayer = false) {
    const map = this.realmMap;
    let placed = 0;
    let attempts = 0;
    const ptx = Math.floor(this.px / TILE_SIZE);
    const pty = Math.floor(this.py / TILE_SIZE);

    while (placed < count && attempts < count * 16) {
      attempts++;
      let tx: number;
      let ty: number;

      const spawnLocal =
        this.activeMap.id === 'REALM' && (preferNearPlayer || Math.random() < 0.55);
      if (spawnLocal) {
        const ang = Math.random() * Math.PI * 2;
        const distTiles = randRange(16, 62);
        tx = Math.floor(ptx + Math.cos(ang) * distTiles);
        ty = Math.floor(pty + Math.sin(ang) * distTiles);
        if (tx < 6 || ty < 6 || tx >= map.size - 6 || ty >= map.size - 6) continue;
      } else {
        tx = randInt(6, map.size - 7);
        ty = randInt(6, map.size - 7);
      }

      const idx = ty * map.size + tx;
      if (map.solid[idx] === 1) continue;

      const wx = (tx + 0.5) * TILE_SIZE;
      const wy = (ty + 0.5) * TILE_SIZE;

      // Never spawn right on top of the player or beach spawn portal
      if (Math.hypot(wx - map.spawnX, wy - map.spawnY) < 220) continue;
      if (this.activeMap.id === 'REALM' && Math.hypot(wx - this.px, wy - this.py) < 420) continue;

      const biome = map.biomes[idx];
      const zone = biomeCodeToZone(biome);
      const enemy = this.createEnemyForZone(zone, wx, wy);
      if (enemy) {
        this.realmEnemies.push(enemy);
        placed++;
      }
    }
  }

  private createEnemyForZone(zone: ZoneId, x: number, y: number): EnemyEntity | null {
    const r = Math.random();
    let kind: EnemyKind = 'pirate';
    let name = 'Beach Pirate';
    let hp = 95;
    let def = 0;
    let xp = 25;
    let speed = 72;
    let aggro = 240;
    let spriteId = 'enemy_pirate';
    let isGod = false;

    if (zone === 'BEACH') {
      if (r < 0.55) {
        kind = 'pirate';
        name = 'Beach Pirate';
        hp = 95;
        def = 0;
        xp = 11;
        speed = 74;
        spriteId = 'enemy_pirate';
      } else {
        kind = 'crab';
        name = 'Sand Crab';
        hp = 115;
        def = 2;
        xp = 13;
        speed = 82;
        spriteId = 'enemy_crab';
      }
    } else if (zone === 'LOWLANDS') {
      if (r < 0.55) {
        kind = 'goblin';
        name = 'Lowland Goblin';
        hp = 200;
        def = 3;
        xp = 23;
        speed = 102;
        aggro = 280;
        spriteId = 'enemy_goblin';
      } else {
        kind = 'mage';
        name = 'Hobbit Mage';
        hp = 185;
        def = 2;
        xp = 26;
        speed = 82;
        aggro = 300;
        spriteId = 'enemy_mage';
      }
    } else if (zone === 'HIGHLANDS') {
      if (r < 0.55) {
        kind = 'ent';
        name = 'Highland Ent';
        hp = 460;
        def = 8;
        xp = 52;
        speed = 54;
        aggro = 300;
        spriteId = 'enemy_ent';
      } else {
        kind = 'minotaur';
        name = 'Minotaur Brute';
        hp = 420;
        def = 6;
        xp = 56;
        speed = 94;
        aggro = 320;
        spriteId = 'enemy_minotaur';
      }
    } else if (zone === 'GODLANDS') {
      isGod = true;
      aggro = 370;
      if (r < 0.38) {
        kind = 'medusa';
        name = 'Medusa';
        hp = 1100;
        def = 14;
        xp = 132;
        speed = 88;
        spriteId = 'enemy_medusa';
      } else if (r < 0.76) {
        kind = 'beholder';
        name = 'Beholder';
        hp = 1200;
        def = 12;
        xp = 140;
        speed = 82;
        spriteId = 'enemy_beholder';
      } else {
        kind = 'ghost_god';
        name = 'Ghost God';
        hp = 1050;
        def = 10;
        xp = 128;
        speed = 96;
        spriteId = 'enemy_ghost_god';
      }
    } else {
      return null;
    }

    // Distance/depth scaling as players push deeper toward the Godlands core
    const mapCenter = (this.realmMap.size * TILE_SIZE) / 2;
    const maxWorldRadius = this.realmMap.size * TILE_SIZE * 0.46;
    const distFromCenter = Math.hypot(x - mapCenter, y - mapCenter);
    const depth = Math.max(0, Math.min(1, 1 - distFromCenter / maxWorldRadius));

    const depthScale = 1 + depth * 0.42;
    let dmgScale = 1 + depth * 0.32;
    let isElder = false;

    hp = Math.round(hp * depthScale);
    xp = Math.round(xp * depthScale);
    def += depth > 0.65 ? 2 : depth > 0.35 ? 1 : 0;

    if (zone === 'BEACH' && Math.random() < 0.04) {
      isElder = true;
      hp = Math.round(hp * 1.5);
      xp = Math.round(xp * 1.65);
      def += 2;
      dmgScale *= 1.15;
      name = kind === 'pirate' ? 'Dread Beach Pirate' : 'Giant Sand Crab';
    } else if (zone === 'LOWLANDS' && Math.random() < 0.05) {
      isElder = true;
      hp = Math.round(hp * 1.5);
      xp = Math.round(xp * 1.65);
      def += 2;
      dmgScale *= 1.15;
      name = kind === 'goblin' ? 'Goblin Warchief' : 'Elder Hobbit Mage';
    } else if (
      (zone === 'HIGHLANDS' && depth >= 0.30 && Math.random() < 0.06) ||
      (zone === 'GODLANDS' && Math.random() < (depth > 0.78 ? 0.11 : 0.08))
    ) {
      isElder = true;
      hp = Math.round(hp * 1.5);
      xp = Math.round(xp * 1.65);
      def += 3;
      dmgScale *= 1.18;
      if (kind === 'ent') name = 'Ancient Ent';
      else if (kind === 'minotaur') name = 'Alpha Minotaur';
      else name = `Elder ${name}`;
    }

    return {
      id: this.nextEntityId++,
      kind,
      name,
      zone,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isElder ? 17 : isGod ? 15 : 13,
      hp,
      maxHp: hp,
      def,
      xp,
      speed,
      aggroRange: aggro,
      spriteId,
      facing: 1,
      aiTimer: Math.random() * 5,
      fireTimer: randRange(0.4, 1.4),
      patternStep: 0,
      hitFlashTimer: 0,
      homeX: x,
      homeY: y,
      isGod,
      isElder,
      dmgScale,
    };
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1) {
    this.floatingTexts.push({
      id: this.nextEntityId++,
      x,
      y,
      vy: -32,
      text,
      color,
      age: 0,
      maxAge: 0.9,
      scale,
    });
  }

  private getTutorialHint(): string {
    if (this.activeMap.id !== 'TUTORIAL') return '';
    if (this.tutorialCleared) {
      return 'Warden defeated! Enter the glowing Lobby Portal at the east end [F]';
    }
    const tx = Math.floor(this.px / TILE_SIZE);
    const slimesLeft = this.tutorialEnemies.some((e) => e.kind === 'slime');
    if (tx <= 13 && slimesLeft) {
      return 'Room 1: Move east with [WASD] · Aim & Hold Left-Click to shoot';
    }
    if (tx <= 27 && slimesLeft) {
      return 'Room 2: Defeat the Tutorial Slimes & dodge their teal bolts';
    }
    if (tx <= 27 && !slimesLeft) {
      return 'Slimes cleared! Grab any potions, then head east to the Crypt Warden';
    }
    return `Final Room: Defeat the Crypt Warden! Press [Spacebar] for ${CLASSES[this.classId].abilityName}`;
  }

  public emitHud() {
    const total = this.getTotalStats();
    this.onHudUpdate({
      phase: this.phase,
      zone: this.getCurrentZone(),
      mapId: this.activeMap.id,
      roomLabel: this.getRoomLabel(),
      regionLabel: this.getRegionLabel(),
      activeCharacterId: this.activeCharacterId,
      username: this.username,
      gold: this.gold,
      classId: this.classId,
      className: this.prestiged
        ? CLASSES[this.classId].prestigeName
        : CLASSES[this.classId].name,
      prestiged: this.prestiged,
      level: this.level,
      xp: this.xp,
      xpToNext: xpRequiredForLevel(this.level),
      fame: this.computeFame(),
      bestFame: this.bestFame,
      hp: Math.ceil(this.hp),
      mp: Math.ceil(this.mp),
      baseStats: { ...this.baseStats },
      totalStats: total,
      equipment: { ...this.equipment },
      inventory: [...this.inventory],
      hpPotions: this.hpPotions,
      mpPotions: this.mpPotions,
      maxPotions: this.maxPotions,
      nearbyBag: this.getNearbyBag(),
      nearPortal: this.isNearPortal(),
      nearbyInteractable: this.getNearbyInteractable(),
      kills: this.kills,
      godKills: this.godKills,
      cameraAngleDeg: 0,
      offCenterCamera: this.offCenterCamera,
      autoFire: this.autoFire,
      muted: retroAudio.isMuted(),
      highestZone: this.highestZone,
      tutorialCleared: this.tutorialCleared,
      tutorialHint: this.getTutorialHint(),
      cloaked: this.cloakTimer > 0,
      remoteVitals: Array.from(this.remotePlayers.values())
        .filter((rp) => Boolean(rp.uid) && rp.uid !== this.accountUid)
        .map((rp) => ({
          uid: rp.uid as string,
          username: rp.username,
          classId: rp.classId,
          hp: rp.hp,
          maxHp: rp.maxHp,
          mp: rp.mp,
          maxMp: rp.maxMp,
          zone: rp.zone,
          region: rp.region,
          x: rp.targetX,
          y: rp.targetY,
        })),
      worldBoss: this.computeWorldBossHudState(),
      keyPouch: [...this.keyPouch],
      equippedPetId: this.equippedPetId,
    });
  }

  // Build static offscreen tile layer once per map switch for ultra-smooth 60fps rendering
  private ensureTileCache() {
    if (this.tileCacheCanvas && this.tileCacheMapId === this.activeMap.id) return;
    const map = this.activeMap;
    // Render 1 pixel per 1 tile-quarter? Actually 200*32 = 6400x6400 is huge for one canvas;
    // Instead let's draw visible tiles directly in render() — only ~32x24 = 768 fillRect calls per frame, which takes <0.3ms!
    this.tileCacheMapId = map.id;
    this.tileCacheCanvas = null;
  }

  private drawOutlinedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    fillColor: string,
    font = 'bold 12px ui-monospace, monospace',
    align: CanvasTextAlign = 'center',
    strokeWidth = 3.4
  ) {
    const prevFont = ctx.font;
    const prevAlign = ctx.textAlign;
    const prevLineWidth = ctx.lineWidth;
    const prevJoin = ctx.lineJoin;
    const prevMiter = ctx.miterLimit;
    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.font = font;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = '#05070b';
    ctx.strokeText(text, rx, ry);
    ctx.fillStyle = fillColor;
    ctx.fillText(text, rx, ry);
    ctx.font = prevFont;
    ctx.textAlign = prevAlign;
    ctx.lineWidth = prevLineWidth;
    ctx.lineJoin = prevJoin;
    ctx.miterLimit = prevMiter;
  }

  private damageBreakableWall(wall: BreakableWall, dmg: number) {
    if (wall.broken) return;
    const actualDmg = Math.max(1, Math.round(dmg));
    wall.hp = Math.max(0, wall.hp - actualDmg);
    this.spawnFloatingText(
      wall.x + randRange(-6, 6),
      wall.y - 12,
      `-${actualDmg}`,
      '#cbd5e1',
      0.85
    );
    retroAudio.playEnemyHit();

    if (wall.hp <= wall.maxHp * 0.5) {
      wall.spriteId = 'prop_cracked_wall_damaged';
    }
    if (this.entityActionsEnabled) {
      for (let k = 0; k < 5; k++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({
          x: wall.x,
          y: wall.y,
          vx: Math.cos(a) * 65,
          vy: Math.sin(a) * 65,
          color: '#94a3b8',
          size: 3,
          age: 0,
          maxAge: 0.28,
        });
      }
    }

    if (wall.hp <= 0) {
      wall.broken = true;
      const idx = wall.ty * this.activeMap.size + wall.tx;
      this.activeMap.solid[idx] = 0;
      this.activeMap.tiles[idx] = wall.floorTile;
      this.tileCacheCanvas = null;
      retroAudio.playWallBreak();
      this.spawnFloatingText(wall.x, wall.y - 20, 'WALL SHATTERED!', '#fde047', 1.15);
      if (this.entityActionsEnabled) {
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = randRange(50, 140);
          this.particles.push({
            x: wall.x,
            y: wall.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            color: k % 2 === 0 ? '#94a3b8' : '#64748b',
            size: 4,
            age: 0,
            maxAge: 0.45,
          });
        }
      }
      this.revealExplored();
    }
  }

  public render(ctx: CanvasRenderingContext2D) {
    this.ensureTileCache();
    const w = this.canvasWidth;
    const h = this.canvasHeight;

    ctx.imageSmoothingEnabled = false;
    const bgFill =
      this.activeMap.id === 'HOUSING'
        ? this.housingTier === 1
          ? '#120c08'
          : this.housingTier === 2
          ? '#151009'
          : this.housingTier === 3
          ? '#0b121e'
          : this.housingTier === 4
          ? '#110924'
          : '#1d1407'
        : this.activeMap.id === 'CASINO'
        ? '#120e08'
        : '#090b10';
    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, w, h);

    const shakeX = this.phase !== 'TITLE' && this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;
    const shakeY = this.phase !== 'TITLE' && this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;

    const { ox, oy } = this.getCameraPivotScreen();

    // 1. Render Ground Tiles (fixed top-down north-up)
    ctx.save();
    ctx.translate(ox + shakeX, oy + shakeY);
    ctx.translate(-this.camX, -this.camY);

    // Tight north-up rectangular viewport bounds (draws ~55% fewer tiles & props than diag circle!)
    const halfW = w * 0.5 + 80;
    const halfH = h * 0.5 + 80;
    const diag = Math.max(halfW, halfH);
    const minTx = Math.max(0, Math.floor((this.camX - halfW) / TILE_SIZE));
    const maxTx = Math.min(this.activeMap.size - 1, Math.ceil((this.camX + halfW) / TILE_SIZE));
    const minTy = Math.max(0, Math.floor((this.camY - halfH) / TILE_SIZE));
    const maxTy = Math.min(this.activeMap.size - 1, Math.ceil((this.camY + halfH) / TILE_SIZE));

    const map = this.activeMap;
    const mapSize = map.size;
    const tiles = map.tiles;

    // Row-batch consecutive tiles sharing the exact same color for high FPS across every zone
    let activeFill = '';
    for (let ty = minTy; ty <= maxTy; ty++) {
      const rowOffset = ty * mapSize;
      const py = ty * TILE_SIZE;
      let runColor = '';
      let runStartTx = minTx;

      for (let tx = minTx; tx <= maxTx; tx++) {
        const kind = tiles[rowOffset + tx] as TileKind;
        const c = kind === TileKind.VOID ? '' : getTileColor(kind, tx, ty);
        if (c !== runColor) {
          if (runColor) {
            if (activeFill !== runColor) {
              ctx.fillStyle = runColor;
              activeFill = runColor;
            }
            ctx.fillRect(
              runStartTx * TILE_SIZE,
              py,
              (tx - runStartTx) * TILE_SIZE + 0.6,
              TILE_SIZE + 0.6
            );
          }
          runColor = c;
          runStartTx = tx;
        }
      }
      if (runColor) {
        if (activeFill !== runColor) {
          ctx.fillStyle = runColor;
          activeFill = runColor;
        }
        ctx.fillRect(
          runStartTx * TILE_SIZE,
          py,
          (maxTx + 1 - runStartTx) * TILE_SIZE + 0.6,
          TILE_SIZE + 0.6
        );
      }

      // Second tiny pass for tile accents (only special tiles, almost always 0 per row)
      for (let tx = minTx; tx <= maxTx; tx++) {
        const kind = tiles[rowOffset + tx] as TileKind;
        if (kind === TileKind.GODLAND_LAVA) {
          if (activeFill !== '#f97316') {
            ctx.fillStyle = '#f97316';
            activeFill = '#f97316';
          }
          ctx.fillRect(tx * TILE_SIZE + 6, py + 6, 20, 20);
        } else if (kind === TileKind.FORTRESS_WALL) {
          if (activeFill !== '#64748b') {
            ctx.fillStyle = '#64748b';
            activeFill = '#64748b';
          }
          ctx.fillRect(tx * TILE_SIZE, py, TILE_SIZE + 0.6, 5);
        } else if (kind === TileKind.FORTRESS_ALTAR) {
          if (activeFill !== '#b91c1c') {
            ctx.fillStyle = '#b91c1c';
            activeFill = '#b91c1c';
          }
          ctx.fillRect(tx * TILE_SIZE + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        }
      }
    }
    ctx.restore();

    // 1.5 Ground AoE Boss Telegraphs & 5-Second Lingering Hazard Pools
    for (const hz of this.hazardZones) {
      if (hz.mapId !== this.activeMap.id) continue;
      const hsc = this.worldToScreen(hz.x, hz.y);
      const pulse = 0.75 + Math.sin(this.animTime * 8 + hz.id) * 0.25;
      const fade = Math.min(1, Math.max(0.18, (hz.maxAge - hz.age) / 1.2));
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle =
        hz.kind === 'poison'
          ? `rgba(34, 197, 94, ${0.24 * pulse})`
          : `rgba(249, 115, 22, ${0.26 * pulse})`;
      ctx.beginPath();
      ctx.arc(hsc.x + shakeX, hsc.y + shakeY, hz.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hz.kind === 'poison' ? '#4ade80' : '#fb923c';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(hsc.x + shakeX, hsc.y + shakeY, hz.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    for (const tg of this.telegraphs) {
      if (tg.mapId !== this.activeMap.id) continue;
      const tsc = this.worldToScreen(tg.x, tg.y);
      const progress = Math.min(1, tg.age / tg.duration);
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
      ctx.beginPath();
      ctx.arc(tsc.x + shakeX, tsc.y + shakeY, tg.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = tg.color;
      ctx.lineWidth = tg.kind === 'tentacle' ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(tsc.x + shakeX, tsc.y + shakeY, tg.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner expanding fill ring showing exact impact moment
      ctx.fillStyle =
        tg.kind === 'tentacle'
          ? 'rgba(192, 132, 252, 0.36)'
          : tg.kind === 'poison'
          ? 'rgba(74, 222, 128, 0.28)'
          : tg.kind === 'void'
          ? 'rgba(168, 85, 247, 0.28)'
          : 'rgba(249, 115, 22, 0.30)';
      ctx.beginPath();
      ctx.arc(tsc.x + shakeX, tsc.y + shakeY, tg.radius * progress, 0, Math.PI * 2);
      ctx.fill();

      if (tg.kind === 'tentacle') {
        // High-contrast warning target with crimson rune crosshairs & shrinking overhead shadow
        ctx.strokeStyle = progress > 0.72 ? '#fef08a' : '#f43f5e';
        ctx.lineWidth = progress > 0.72 ? 2.6 : 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(tsc.x + shakeX, tsc.y + shakeY, tg.radius * (1 - progress * 0.3), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Ground shadow directly beneath the incoming overhead tentacle tip
        const shadowScale = 0.25 + progress * 0.75;
        ctx.fillStyle = `rgba(9, 4, 15, ${0.28 + progress * 0.46})`;
        ctx.beginPath();
        ctx.ellipse(
          tsc.x + shakeX,
          tsc.y + shakeY,
          tg.radius * 0.55 * shadowScale,
          tg.radius * 0.32 * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        // Danger crosshair ticks at 4 cardinal points
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          const ca = (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(tsc.x + Math.cos(ca) * (tg.radius - 10) + shakeX, tsc.y + Math.sin(ca) * (tg.radius - 10) + shakeY);
          ctx.lineTo(tsc.x + Math.cos(ca) * (tg.radius + 6) + shakeX, tsc.y + Math.sin(ca) * (tg.radius + 6) + shakeY);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Active giant tentacle slam ground impact shockwaves & cracks (arm itself draws over drawables!)
    for (const slam of this.worldBossTentacleSlams) {
      if (this.activeMap.id !== 'WORLD_BOSS') continue;
      const ssc = this.worldToScreen(slam.x, slam.y);
      const t = Math.min(1, slam.age / slam.maxAge);
      const alpha = 1 - t;
      ctx.save();
      ctx.globalAlpha = alpha;
      // Expanding icy/violet shockwave ring
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4.5 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(ssc.x + shakeX, ssc.y + shakeY, slam.radius * (0.4 + t * 0.9), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(ssc.x + shakeX, ssc.y + shakeY, slam.radius * (0.28 + t * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      // Jagged dark impact crater cracks radiating from strike point
      ctx.strokeStyle = '#09040f';
      ctx.lineWidth = 3 * (1 - t * 0.35);
      for (let c = 0; c < 6; c++) {
        const ca = (c / 6) * Math.PI * 2 + 0.35;
        const r = slam.radius * (0.38 + t * 0.45);
        ctx.beginPath();
        ctx.moveTo(ssc.x + shakeX, ssc.y + shakeY);
        ctx.lineTo(
          ssc.x + Math.cos(ca + 0.14) * r * 0.55 + shakeX,
          ssc.y + Math.sin(ca + 0.14) * r * 0.55 + shakeY
        );
        ctx.lineTo(ssc.x + Math.cos(ca) * r + shakeX, ssc.y + Math.sin(ca) * r + shakeY);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Collect billboarded drawables sorted by screen Y for crisp top-down overlap
    interface Drawable {
      sy: number;
      draw: () => void;
    }
    const drawables: Drawable[] = [];

    // World props within viewport (O(visible tiles) spatial lookup)
    const propIdx = this.activeMap.propIndex;
    for (let ty = minTy; ty <= maxTy; ty++) {
      const rowOffset = ty * this.activeMap.size;
      for (let tx = minTx; tx <= maxTx; tx++) {
        const pi = propIdx[rowOffset + tx];
        if (pi < 0) continue;
        const prop = this.activeMap.props[pi];
        const wx = (prop.x + 0.5) * TILE_SIZE;
        const wy = (prop.y + 0.5) * TILE_SIZE;
        const sc = this.worldToScreen(wx, wy);
        const sprite = this.sprites.canvases[prop.spriteId];
        if (!sprite) continue;
        const isGroundDeco = prop.spriteId === 'prop_shell' || prop.spriteId === 'prop_flower';
        const isBrazier = prop.spriteId === 'prop_brazier' || prop.spriteId === 'prop_hell_brazier';
        const isMagicDeco =
          prop.spriteId === 'prop_crystal_spire' || prop.spriteId === 'prop_gold_pillar';
        drawables.push({
          sy: isGroundDeco ? -99999 : sc.y,
          draw: () => {
            if (isBrazier) {
              ctx.fillStyle =
                prop.spriteId === 'prop_hell_brazier'
                  ? 'rgba(239, 68, 68, 0.16)'
                  : 'rgba(251, 146, 60, 0.16)';
              ctx.beginPath();
              ctx.arc(sc.x + shakeX, sc.y - 6 + shakeY, 22, 0, Math.PI * 2);
              ctx.fill();
            } else if (isMagicDeco) {
              ctx.fillStyle =
                prop.spriteId === 'prop_crystal_spire'
                  ? 'rgba(56, 189, 248, 0.18)'
                  : 'rgba(250, 204, 21, 0.18)';
              ctx.beginPath();
              ctx.arc(sc.x + shakeX, sc.y - 6 + shakeY, 20, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.drawImage(
              sprite,
              Math.round(sc.x - 16 + shakeX),
              Math.round(sc.y - (isGroundDeco ? 16 : 20) + shakeY),
              32,
              32
            );
          },
        });
      }
    }

    // Destructible Cracked Walls (Tutorial & Dungeon Alcoves)
    if (this.activeMap.breakableWalls) {
      for (const bw of this.activeMap.breakableWalls) {
        if (bw.broken) continue;
        if (Math.abs(bw.x - this.camX) > diag || Math.abs(bw.y - this.camY) > diag) continue;
        const sc = this.worldToScreen(bw.x, bw.y);
        const sprite = this.sprites.canvases[bw.spriteId];
        const nearHint =
          bw.hintText && Math.hypot(this.px - bw.x, this.py - bw.y) < 150;
        drawables.push({
          sy: sc.y + 8,
          draw: () => {
            if (sprite) {
              ctx.drawImage(
                sprite,
                Math.round(sc.x - 16 + shakeX),
                Math.round(sc.y - 16 + shakeY),
                32,
                32
              );
            }
            if (bw.hp < bw.maxHp) {
              const barW = 26;
              const bx = Math.round(sc.x - barW / 2 + shakeX);
              const by = Math.round(sc.y - 21 + shakeY);
              ctx.fillStyle = '#090b10';
              ctx.fillRect(bx - 1, by - 1, barW + 2, 5);
              ctx.fillStyle = '#f59e0b';
              ctx.fillRect(bx, by, Math.max(1, Math.round((barW * bw.hp) / bw.maxHp)), 3);
            }
            if (nearHint && bw.hintText) {
              this.drawOutlinedText(
                ctx,
                bw.hintText,
                sc.x + shakeX,
                sc.y - 28 + shakeY,
                '#fde047',
                'bold 11px ui-monospace, monospace'
              );
            }
          },
        });
      }
    }

    // Realm / Nexus / Tutorial / Dungeon Exit Portal
    {
      const sc = this.worldToScreen(this.activeMap.portalX, this.activeMap.portalY);
      const isLockedTutorial = this.activeMap.id === 'TUTORIAL' && !this.tutorialCleared;
      const frame = Math.floor(this.animTime * 4) % 2 === 0 ? 'prop_portal_0' : 'prop_portal_1';
      const sprite = this.sprites.canvases[frame];
      drawables.push({
        sy: sc.y,
        draw: () => {
          ctx.fillStyle = isLockedTutorial ? 'rgba(239, 68, 68, 0.22)' : 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, 26, 0, Math.PI * 2);
          ctx.fill();

          if (sprite) {
            ctx.save();
            if (isLockedTutorial) ctx.globalAlpha = 0.4;
            ctx.drawImage(sprite, Math.round(sc.x - 18), Math.round(sc.y - 22), 36, 36);
            ctx.restore();
          }

          const label =
            this.activeMap.id === 'TUTORIAL'
              ? isLockedTutorial
                ? 'LOCKED (DEFEAT WARDEN)'
                : 'MAIN LOBBY PORTAL'
              : this.activeMap.id === 'NEXUS'
              ? 'REALM PORTAL'
              : isDungeonMapId(this.activeMap.id)
              ? 'REALM EXIT'
              : 'NEXUS PORTAL';
          this.drawOutlinedText(
            ctx,
            label,
            sc.x,
            sc.y - 28,
            isLockedTutorial ? '#f87171' : '#38bdf8',
            'bold 12px ui-monospace, monospace'
          );
        },
      });
    }

    // Extra Nexus Portals (Vault, Auction House, Personal Housing)
    for (const p of this.activeMap.extraPortals) {
      const sc = this.worldToScreen(p.x, p.y);
      const frame =
        Math.floor(this.animTime * 4) % 2 === 0 ? `${p.spritePrefix}_0` : `${p.spritePrefix}_1`;
      const sprite = this.sprites.canvases[frame];
      drawables.push({
        sy: sc.y,
        draw: () => {
          ctx.fillStyle = p.glowColor;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, 26, 0, Math.PI * 2);
          ctx.fill();

          if (sprite) {
            ctx.drawImage(sprite, Math.round(sc.x - 18), Math.round(sc.y - 22), 36, 36);
          }

          this.drawOutlinedText(
            ctx,
            p.label,
            sc.x,
            sc.y - 28,
            p.color,
            'bold 12px ui-monospace, monospace'
          );
        },
      });
    }

    // Dungeon Doors in Realm
    if (this.activeMap.id === 'REALM' && this.realmMap.dungeonDoors) {
      for (const door of this.realmMap.dungeonDoors) {
        if (Math.abs(door.x - this.camX) > diag || Math.abs(door.y - this.camY) > diag) continue;
        const sc = this.worldToScreen(door.x, door.y);
        const sprite = this.sprites.canvases[door.spriteId];
        drawables.push({
          sy: sc.y,
          draw: () => {
            if (sprite) {
              ctx.drawImage(sprite, Math.round(sc.x - 18 + shakeX), Math.round(sc.y - 22 + shakeY), 36, 36);
            }
            this.drawOutlinedText(
              ctx,
              door.label.toUpperCase(),
              sc.x + shakeX,
              sc.y - 27 + shakeY,
              '#e2e8f0',
              'bold 11px ui-monospace, monospace'
            );
          },
        });
      }
    }

    // Massive World Boss Gate on the southern Realm Beach
    if (this.activeMap.id === 'REALM' && this.realmMap.worldBossGate) {
      const gate = this.realmMap.worldBossGate;
      if (Math.abs(gate.x - this.camX) <= diag + 90 && Math.abs(gate.y - this.camY) <= diag + 90) {
        const gsc = this.worldToScreen(gate.x, gate.y);
        const wb = this.computeWorldBossHudState();
        drawables.push({
          sy: gsc.y + 10,
          draw: () => this.renderBeachWorldBossGate(ctx, gsc.x + shakeX, gsc.y + shakeY, wb),
        });
      }
    }

    // Arena Gate & Victory Exit Portal inside WORLD_BOSS map
    if (this.activeMap.id === 'WORLD_BOSS') {
      const gsc = this.worldToScreen(55.5 * TILE_SIZE, 48.5 * TILE_SIZE);
      if (Math.abs(55.5 * TILE_SIZE - this.camX) <= diag + 140 && Math.abs(48.5 * TILE_SIZE - this.camY) <= diag + 90) {
        drawables.push({
          sy: gsc.y + 8,
          draw: () => this.renderArenaGateBarrier(ctx, gsc.x + shakeX, gsc.y + shakeY),
        });
      }
      if (this.worldBossReturnPortalActive) {
        const psc = this.worldToScreen(55.5 * TILE_SIZE, 33.5 * TILE_SIZE);
        const frame = Math.floor(this.animTime * 4) % 2 === 0 ? 'prop_portal_0' : 'prop_portal_1';
        const sprite = this.sprites.canvases[frame];
        drawables.push({
          sy: psc.y,
          draw: () => {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
            ctx.beginPath();
            ctx.arc(psc.x + shakeX, psc.y + shakeY, 28, 0, Math.PI * 2);
            ctx.fill();
            if (sprite) ctx.drawImage(sprite, Math.round(psc.x - 18 + shakeX), Math.round(psc.y - 22 + shakeY), 36, 36);
            this.drawOutlinedText(ctx, 'REALM EXIT', psc.x + shakeX, psc.y - 29 + shakeY, '#38bdf8', 'bold 12px ui-monospace, monospace');
          },
        });
      }
    }

    // Dungeon & Raid Boss-Room Victory Exit Portal (returns to exact entered Realm portal location)
    if (isDungeonMapId(this.activeMap.id)) {
      const dExit = this.dungeonExitPortals[this.activeMap.id];
      if (dExit) {
        const psc = this.worldToScreen(dExit.x, dExit.y);
        const frame = Math.floor(this.animTime * 4) % 2 === 0 ? 'prop_portal_0' : 'prop_portal_1';
        const sprite = this.sprites.canvases[frame];
        const isRaid = isRaidMapId(this.activeMap.id);
        drawables.push({
          sy: psc.y,
          draw: () => {
            const pulse = 0.8 + Math.sin(this.animTime * 6) * 0.2;
            ctx.fillStyle = isRaid
              ? `rgba(250, 204, 21, ${0.32 * pulse})`
              : `rgba(56, 189, 248, ${0.34 * pulse})`;
            ctx.beginPath();
            ctx.arc(psc.x + shakeX, psc.y + shakeY, 28, 0, Math.PI * 2);
            ctx.fill();
            if (sprite) {
              ctx.drawImage(sprite, Math.round(psc.x - 18 + shakeX), Math.round(psc.y - 22 + shakeY), 36, 36);
            }
            this.drawOutlinedText(
              ctx,
              isRaid ? 'RAID EXIT' : 'REALM EXIT',
              psc.x + shakeX,
              psc.y - 29 + shakeY,
              isRaid ? '#fde047' : '#38bdf8',
              'bold 12px ui-monospace, monospace'
            );
          },
        });
      }
    }

    // Harvestable World Resource Nodes (Berry Bushes, Oak Trees, Ore Veins)
    if (this.activeMap.worldNodes) {
      const nowMs = Date.now();
      for (const node of this.activeMap.worldNodes) {
        if (Math.abs(node.x - this.camX) > diag || Math.abs(node.y - this.camY) > diag) continue;
        const sc = this.worldToScreen(node.x, node.y);
        const depleted = node.depletedUntilMs > nowMs;
        const sprite = this.sprites.canvases[node.spriteId];
        drawables.push({
          sy: sc.y,
          draw: () => {
            if (depleted) {
              ctx.save();
              ctx.globalAlpha = 0.28;
              if (sprite) {
                ctx.drawImage(sprite, Math.round(sc.x - 16 + shakeX), Math.round(sc.y - 18 + shakeY), 32, 32);
              }
              ctx.restore();
              return;
            }
            if (this.showShadows) {
              ctx.fillStyle = 'rgba(0,0,0,0.34)';
              ctx.beginPath();
              ctx.ellipse(sc.x + shakeX, sc.y + 11 + shakeY, 12, 4.5, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            if (sprite) {
              ctx.drawImage(sprite, Math.round(sc.x - 17 + shakeX), Math.round(sc.y - 20 + shakeY), 34, 34);
            }
            if (Math.hypot(this.px - node.x, this.py - node.y) < 58) {
              this.drawOutlinedText(
                ctx,
                node.label.toUpperCase(),
                sc.x + shakeX,
                sc.y - 24 + shakeY,
                '#4ade80',
                'bold 10px ui-monospace, monospace'
              );
            }
          },
        });
      }
    }

    // World Gold Chests & Dungeon Boss Chests
    const visibleChests: WorldChest[] = [
      ...(this.activeMap.worldChests ?? []),
      ...this.bossChests.filter((c) => c.mapId === this.activeMap.id),
    ];
    for (const chest of visibleChests) {
      if (Math.abs(chest.x - this.camX) > diag || Math.abs(chest.y - this.camY) > diag) continue;
      if (chest.opened) continue;
      const sc = this.worldToScreen(chest.x, chest.y);
      const spName =
        chest.kind === 'boss' ? 'prop_boss_chest' : 'prop_world_chest';
      const sprite = this.sprites.canvases[spName];
      drawables.push({
        sy: sc.y,
        draw: () => {
          if (!chest.opened) {
            ctx.fillStyle = chest.locked
              ? 'rgba(239, 68, 68, 0.22)'
              : chest.kind === 'boss'
              ? 'rgba(250, 204, 21, 0.28)'
              : 'rgba(234, 179, 8, 0.16)';
            ctx.beginPath();
            ctx.arc(sc.x + shakeX, sc.y + shakeY, chest.kind === 'boss' ? 24 : 18, 0, Math.PI * 2);
            ctx.fill();
          }
          if (sprite) {
            ctx.save();
            if (chest.locked) ctx.globalAlpha = 0.72;
            const sz = chest.kind === 'boss' ? 36 : 30;
            ctx.drawImage(sprite, Math.round(sc.x - sz / 2 + shakeX), Math.round(sc.y - sz / 2 + shakeY), sz, sz);
            ctx.restore();
          }
          if (!chest.opened) {
            this.drawOutlinedText(
              ctx,
              chest.locked ? 'BOSS CHEST [LOCKED]' : chest.kind === 'boss' ? 'BOSS CHEST' : 'GOLD CHEST',
              sc.x + shakeX,
              sc.y - 21 + shakeY,
              chest.locked ? '#f87171' : '#fde047',
              'bold 11px ui-monospace, monospace'
            );
          }
        },
      });
    }

    // Floor Key Drops (always drop on the floor instead of inside bags)
    for (const fk of this.floorKeys) {
      if (fk.mapId !== this.activeMap.id) continue;
      if (Math.abs(fk.x - this.camX) > diag || Math.abs(fk.y - this.camY) > diag) continue;
      if (fk.ttl < 8 && Math.floor(fk.ttl * 6) % 2 === 0) continue;
      const sc = this.worldToScreen(fk.x, fk.y);
      const sprite = this.sprites.canvases[fk.item.spriteId];
      drawables.push({
        sy: sc.y - 2,
        draw: () => {
          const pulse = 15 + Math.sin(this.animTime * 6 + fk.id) * 2.5;
          ctx.fillStyle = fk.item.tier === 'UR' ? 'rgba(244, 114, 182, 0.34)' : 'rgba(250, 204, 21, 0.32)';
          ctx.beginPath();
          ctx.arc(sc.x + shakeX, sc.y + shakeY, pulse, 0, Math.PI * 2);
          ctx.fill();
          if (sprite) {
            const bob = Math.sin(this.animTime * 4 + fk.id) * 2;
            ctx.drawImage(sprite, Math.round(sc.x - 13 + shakeX), Math.round(sc.y - 13 + bob + shakeY), 26, 26);
          }
          this.drawOutlinedText(
            ctx,
            fk.item.name.toUpperCase(),
            sc.x + shakeX,
            sc.y - 18 + shakeY,
            '#fde047',
            'bold 10px ui-monospace, monospace'
          );
        },
      });
    }

    // NPCs & Interactive Housing Stations
    for (const npc of this.activeMap.npcs) {
      const sc = this.worldToScreen(npc.x, npc.y);
      const sprite = this.sprites.canvases[npc.spriteId];
      const isClose = Math.hypot(this.px - npc.x, this.py - npc.y) < 64;
      drawables.push({
        sy: sc.y,
        draw: () => {
          if (this.showShadows) {
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.beginPath();
            ctx.ellipse(sc.x, sc.y + 12, 12, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (isClose) {
            ctx.strokeStyle = npc.accentColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 22, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (sprite) {
            const bob =
              this.entityActionsEnabled && npc.spriteId.startsWith('npc_')
                ? Math.sin(this.animTime * 3) * 1.2
                : 0;
            ctx.drawImage(sprite, Math.round(sc.x - 17), Math.round(sc.y - 19 + bob), 34, 34);
          }
          this.drawOutlinedText(
            ctx,
            npc.title,
            sc.x,
            sc.y - 26,
            npc.accentColor,
            'bold 11px ui-monospace, monospace'
          );
          this.drawOutlinedText(
            ctx,
            npc.name,
            sc.x,
            sc.y + 24,
            '#f8fafc',
            'bold 11px ui-monospace, monospace'
          );
        },
      });
    }

    // Loot bags
    for (const bag of this.bags) {
      const sc = this.worldToScreen(bag.x, bag.y);
      if (sc.x < -40 || sc.x > w + 40 || sc.y < -40 || sc.y > h + 40) continue;
      // Blink in final 5 seconds
      if (bag.ttl < 5 && Math.floor(bag.ttl * 6) % 2 === 0) continue;
      const sprite = this.sprites.canvases[`bag_${bag.tier}`];
      drawables.push({
        sy: sc.y - 4,
        draw: () => {
          if (bag.tier === 'gold' || bag.tier === 'crimson' || bag.tier === 'blue') {
            ctx.fillStyle =
              bag.tier === 'gold'
                ? 'rgba(250, 204, 21, 0.30)'
                : bag.tier === 'crimson'
                ? 'rgba(239, 68, 68, 0.28)'
                : 'rgba(56, 189, 248, 0.28)';
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 15, 0, Math.PI * 2);
            ctx.fill();
          }
          if (sprite) {
            ctx.drawImage(sprite, Math.round(sc.x - 12), Math.round(sc.y - 12), 24, 24);
          }
        },
      });
    }

    // Graves
    for (const g of this.graves) {
      const sc = this.worldToScreen(g.x, g.y);
      const sprite = this.sprites.canvases['prop_grave'];
      drawables.push({
        sy: sc.y,
        draw: () => {
          if (sprite) ctx.drawImage(sprite, Math.round(sc.x - 16), Math.round(sc.y - 16), 32, 32);
        },
      });
    }

    // Enemies
    const enemies = this.getActiveEnemies();
    for (const e of enemies) {
      if (e.kind === 'world_boss_kraken') {
        const ksc = this.worldToScreen(e.x, e.y);
        drawables.push({
          sy: ksc.y + 20,
          draw: () => this.renderWorldBossKraken(ctx, e, shakeX, shakeY),
        });
        continue;
      }
      if (Math.abs(e.x - this.camX) > halfW || Math.abs(e.y - this.camY) > halfH) continue;
      const sc = this.worldToScreen(e.x, e.y);
      const sprite = this.sprites.canvases[e.spriteId];
      const isBoss = e.kind === 'tutorial_boss' || Boolean(e.isDungeonBoss);
      const size = isBoss ? 42 : e.isElder ? 40 : e.isGod ? 36 : 30;
      drawables.push({
        sy: sc.y,
        draw: () => {
          // Ground shadow / Elder golden aura
          if (e.isElder || e.isDungeonBoss) {
            ctx.fillStyle = e.isDungeonBoss ? 'rgba(248, 113, 113, 0.24)' : 'rgba(250, 204, 21, 0.22)';
            ctx.beginPath();
            ctx.ellipse(sc.x + shakeX, sc.y + size * 0.34 + shakeY, size * 0.48, 7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (this.showShadows) {
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(sc.x + shakeX, sc.y + size * 0.36 + shakeY, size * 0.34, 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          if (sprite) {
            const rx = Math.round(sc.x + shakeX);
            const ry = Math.round(sc.y + shakeY);
            if (e.facing < 0) {
              ctx.save();
              ctx.translate(rx, ry);
              ctx.scale(-1, 1);
              ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
              ctx.restore();
            } else {
              ctx.drawImage(sprite, rx - size / 2, ry - size / 2, size, size);
            }
            if (this.entityActionsEnabled && e.hitFlashTimer > 0) {
              ctx.fillStyle = 'rgba(255,255,255,0.48)';
              ctx.beginPath();
              ctx.ellipse(rx, ry, size * 0.42, size * 0.42, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          if (isBoss || e.isElder) {
            const label = e.name.toUpperCase();
            this.drawOutlinedText(
              ctx,
              label,
              sc.x + shakeX,
              sc.y - 26 + shakeY,
              e.isDungeonBoss ? '#fca5a5' : '#facc15',
              'bold 11px ui-monospace, monospace'
            );
          }

          // Enemy HP bar (shown when damaged, God, Elder, or Boss)
          if (e.hp < e.maxHp || e.isGod || e.isElder || isBoss) {
            const bw = isBoss || e.isElder ? 46 : e.isGod ? 34 : 26;
            const bx = Math.round(sc.x - bw / 2 + shakeX);
            const by = Math.round(sc.y + size * 0.45 + shakeY);
            ctx.fillStyle = e.isElder || isBoss ? '#facc15' : '#090b10';
            ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(bx, by, Math.max(0, Math.round((bw * e.hp) / e.maxHp)), 3);
          }
        },
      });
    }

    // Active Player Character
    if (this.phase === 'PLAYING') {
      const activePetDef = this.getEquippedPet();
      if (activePetDef) {
        const petSc = this.worldToScreen(this.petWorldX, this.petWorldY);
        const petSprite = this.sprites.canvases[activePetDef.spriteId];
        const petBob = this.entityActionsEnabled
          ? Math.abs(Math.sin(this.petAnimTime * 5.2)) * 3.0
          : 0;
        const isRarePet =
          activePetDef.tier === 'R' ||
          activePetDef.tier === 'UR' ||
          activePetDef.tier === 'MR' ||
          activePetDef.tier === 'G';
        drawables.push({
          sy: petSc.y,
          draw: () => {
            if (isRarePet) {
              const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 4.5);
              ctx.save();
              ctx.fillStyle = activePetDef.glowColor;
              ctx.globalAlpha = 0.45 + pulse * 0.35;
              ctx.beginPath();
              ctx.ellipse(petSc.x + shakeX, petSc.y + 8 + shakeY, 13, 6, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            if (this.showShadows) {
              ctx.fillStyle = 'rgba(0,0,0,0.36)';
              ctx.beginPath();
              ctx.ellipse(petSc.x + shakeX, petSc.y + 9 + shakeY, 8, 3.5, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            if (petSprite) {
              ctx.save();
              ctx.translate(
                Math.round(petSc.x + shakeX),
                Math.round(petSc.y - petBob + shakeY)
              );
              if (this.petFacing < 0) ctx.scale(-1, 1);
              ctx.drawImage(petSprite, -13, -13, 26, 26);
              ctx.restore();
            }
            // Show companion name above ALL 12 pet tiers
            this.drawOutlinedText(
              ctx,
              activePetDef.name,
              petSc.x + shakeX,
              petSc.y - 16 - petBob + shakeY,
              activePetDef.accentColor,
              'bold 9px ui-monospace, monospace'
            );
          },
        });
      }

      const psc = this.worldToScreen(this.px, this.py);
      const aimX = Math.cos(this.facingAngle);
      const aimY = Math.sin(this.facingAngle);

      const prefix = CLASSES[this.classId].spritePrefix;
      const prestigeSuffix = this.prestiged ? '_prestige' : '';
      const facingUp = aimY < -0.35;
      const walkStep = this.entityActionsEnabled ? Math.floor(this.walkAnimTimer) % 2 : 0;
      const spriteId = facingUp
        ? `${prefix}${prestigeSuffix}_up_0`
        : walkStep === 1 && this.walkAnimTimer > 0 && this.entityActionsEnabled
        ? `${prefix}${prestigeSuffix}_down_1`
        : `${prefix}${prestigeSuffix}_down_0`;
      const sprite = this.sprites.canvases[spriteId];
      const bob =
        this.entityActionsEnabled && this.walkAnimTimer > 0
          ? Math.abs(Math.sin(this.walkAnimTimer * Math.PI)) * 2
          : 0;

      const localGlow = getArmorGlowTier(this.equipment.armor);
      drawables.push({
        sy: psc.y,
        draw: () => {
          // Rare Equipment Shining Aura (R, UR, MR, G)
          if (localGlow) {
            this.renderRareArmorAura(ctx, psc.x + shakeX, psc.y + shakeY, localGlow);
          } else if (this.prestiged) {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(psc.x + shakeX, psc.y + 11 + shakeY, 13, 5.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          // Shadow
          if (this.showShadows) {
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(psc.x + shakeX, psc.y + 12 + shakeY, 10, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          if (sprite) {
            ctx.save();
            if (this.cloakTimer > 0) ctx.globalAlpha = 0.42;
            ctx.translate(Math.round(psc.x + shakeX), Math.round(psc.y - bob + shakeY));
            if (aimX < -0.15) ctx.scale(-1, 1);
            ctx.drawImage(sprite, -16, -16, 32, 32);
            ctx.restore();
          }

          if (this.entityActionsEnabled && this.playerHitFlash > 0) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
            ctx.beginPath();
            ctx.arc(psc.x + shakeX, psc.y + shakeY, 14, 0, Math.PI * 2);
            ctx.fill();
          }

          this.renderPlayerNameplate(
            ctx,
            psc.x + shakeX,
            psc.y + shakeY,
            this.username,
            this.cloakTimer > 0 ? '#94a3b8' : '#f8fafc',
            this.isAdmin
          );

          // Compact Player HP bar right beneath character
          const total = this.getTotalStats();
          const bw = 28;
          const bx = Math.round(psc.x - bw / 2 + shakeX);
          const by = Math.round(psc.y + 17 + shakeY);
          ctx.fillStyle = '#090b10';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(bx, by, Math.max(0, Math.round((bw * this.hp) / total.maxHp)), 3);
        },
      });

      // Remote PeerJS Players in the same zone
      for (const rp of this.remotePlayers.values()) {
        if (rp.uid && this.accountUid && rp.uid === this.accountUid) continue;
        if (rp.zone !== this.activeMap.id) continue;
        if (Math.abs(rp.renderX - this.camX) > diag || Math.abs(rp.renderY - this.camY) > diag) {
          continue;
        }
        const rsc = this.worldToScreen(rp.renderX, rp.renderY);
        const rAimX = Math.cos(rp.facingAngle);
        const rAimY = Math.sin(rp.facingAngle);

        const rCls = CLASSES[rp.classId] ?? CLASSES.wizard;
        const rPrefix = rCls.spritePrefix;
        const rPrestigeSuffix = rp.prestiged ? '_prestige' : '';
        const rFacingUp = rAimY < -0.35;
        const rWalkStep = this.entityActionsEnabled ? Math.floor(rp.walkAnimTimer) % 2 : 0;
        const rSpriteId = rFacingUp
          ? `${rPrefix}${rPrestigeSuffix}_up_0`
          : rWalkStep === 1 && rp.walkAnimTimer > 0 && this.entityActionsEnabled
          ? `${rPrefix}${rPrestigeSuffix}_down_1`
          : `${rPrefix}${rPrestigeSuffix}_down_0`;
        const rSprite = this.sprites.canvases[rSpriteId];
        const rBob =
          this.entityActionsEnabled && rp.walkAnimTimer > 0
            ? Math.abs(Math.sin(rp.walkAnimTimer * Math.PI)) * 2
            : 0;

        drawables.push({
          sy: rsc.y,
          draw: () => {
            if (rp.armorGlowTier) {
              this.renderRareArmorAura(ctx, rsc.x + shakeX, rsc.y + shakeY, rp.armorGlowTier);
            } else if (rp.prestiged) {
              ctx.save();
              ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.ellipse(rsc.x + shakeX, rsc.y + 11 + shakeY, 13, 5.5, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            if (this.showShadows) {
              ctx.fillStyle = 'rgba(0,0,0,0.42)';
              ctx.beginPath();
              ctx.ellipse(rsc.x + shakeX, rsc.y + 12 + shakeY, 10, 4.5, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            if (rSprite) {
              ctx.save();
              ctx.translate(Math.round(rsc.x + shakeX), Math.round(rsc.y - rBob + shakeY));
              if (rAimX < -0.15) ctx.scale(-1, 1);
              ctx.drawImage(rSprite, -16, -16, 32, 32);
              ctx.restore();
            }

            this.renderPlayerNameplate(
              ctx,
              rsc.x + shakeX,
              rsc.y + shakeY,
              rp.username,
              '#38bdf8',
              rp.isAdmin
            );

            // Compact remote HP bar
            const bw = 28;
            const bx = Math.round(rsc.x - bw / 2 + shakeX);
            const by = Math.round(rsc.y + 17 + shakeY);
            ctx.fillStyle = '#090b10';
            ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(bx, by, Math.max(0, Math.round((bw * rp.hp) / Math.max(1, rp.maxHp))), 3);
          },
        });
      }
    }

    drawables.sort((a, b) => a.sy - b.sy);
    for (const d of drawables) d.draw();

    // 2.5 Kraken physical attacking tentacles arching directly from the boss's own arms down to target circles
    if (this.activeMap.id === 'WORLD_BOSS') {
      this.renderKrakenAttackTentacles(ctx, shakeX, shakeY);
    }

    // 3. Projectiles (always drawn sharply on top of entities)
    for (const p of this.projectiles) {
      const sc = this.worldToScreen(p.x, p.y);
      if (sc.x < -30 || sc.x > w + 30 || sc.y < -30 || sc.y > h + 30) continue;

      if (p.isBomb && p.bombTargetX !== undefined && p.bombTargetY !== undefined) {
        const tsc = this.worldToScreen(p.bombTargetX, p.bombTargetY);
        const t = Math.min(1, p.age / (p.bombFuse ?? 1));
        const arcHeight = Math.sin(t * Math.PI) * (p.isHazardBomb ? 46 : 34);

        // Target warning circle
        ctx.strokeStyle =
          p.hazardKind === 'poison'
            ? Math.floor(this.animTime * 12) % 2 === 0
              ? '#4ade80'
              : '#fde047'
            : Math.floor(this.animTime * 12) % 2 === 0
            ? '#ef4444'
            : '#facc15';
        ctx.lineWidth = p.isHazardBomb ? 2.6 : 2;
        const warnRadius = p.isHazardBomb ? p.hazardRadius ?? 48 : 16 * (1 - t * 0.35);
        ctx.beginPath();
        ctx.arc(tsc.x, tsc.y, warnRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Giant Hazard Orb or Medusa Bomb sprite
        const bombSprite = p.isHazardBomb ? this.sprites.canvases[p.spriteId] : undefined;
        if (bombSprite) {
          ctx.drawImage(bombSprite, Math.round(sc.x - 18), Math.round(sc.y - arcHeight - 18), 36, 36);
        } else {
          ctx.fillStyle = '#101018';
          ctx.beginPath();
          ctx.arc(sc.x, sc.y - arcHeight, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(sc.x, sc.y - arcHeight, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      this.renderProjectile(ctx, p, sc.x + shakeX, sc.y + shakeY);
    }

    // 4. Particles
    if (this.entityActionsEnabled) {
      for (const pt of this.particles) {
        const sc = this.worldToScreen(pt.x, pt.y);
        const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(sc.x), Math.round(sc.y), pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
    }

    // 5. Floating damage, XP & LEVEL UP popups
    for (const ft of this.floatingTexts) {
      if (!this.entityActionsEnabled && (ft.text.startsWith('-') || ft.text.endsWith('XP'))) {
        continue;
      }
      const sc = this.worldToScreen(ft.x, ft.y);
      const alpha = Math.min(1, 1 - Math.pow(ft.age / ft.maxAge, 2));
      ctx.save();
      ctx.globalAlpha = alpha;
      const sz = Math.round(14 * (ft.scale ?? 1));
      this.drawOutlinedText(
        ctx,
        ft.text,
        sc.x,
        sc.y,
        ft.color,
        `bold ${sz}px ui-monospace, monospace`,
        'center',
        3.6
      );
      ctx.restore();
    }

    // Teleport flash
    if (this.teleportFlash > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${this.teleportFlash * 0.9})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Crisp ZONE / DUNGEON / FORTRESS badge at top-left of canvas
    if (this.phase === 'PLAYING') {
      const zone = this.getCurrentZone();
      const isDungeon = isDungeonMapId(this.activeMap.id);
      const dungeonCfg = isDungeon ? DUNGEON_CONFIGS[this.activeMap.id] : undefined;
      const ptx = Math.floor(this.px / TILE_SIZE);
      const pty = Math.floor(this.py / TILE_SIZE);
      const activeFortress =
        this.activeMap.id === 'REALM'
          ? this.activeMap.fortresses.find(
              (f) => Math.abs(ptx - f.cx) <= f.halfSize && Math.abs(pty - f.cy) <= f.halfSize
            )
          : undefined;

      const primaryText = dungeonCfg
        ? isRaidMapId(this.activeMap.id)
          ? `RAID: ${dungeonCfg.label.toUpperCase()}`
          : `DUNGEON: ${dungeonCfg.label.toUpperCase()}`
        : `ZONE: ${this.getRoomLabel()}`;
      const badgeColor = dungeonCfg
        ? dungeonCfg.accentColor
        : zone === 'GODLANDS'
        ? '#c084fc'
        : zone === 'HIGHLANDS'
        ? '#4ade80'
        : zone === 'LOWLANDS'
        ? '#86efac'
        : zone === 'BEACH'
        ? '#facc15'
        : '#38bdf8';

      ctx.fillStyle = 'rgba(7, 9, 14, 0.88)';
      ctx.fillRect(12, 12, activeFortress || dungeonCfg ? 264 : 196, activeFortress ? 48 : 28);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = activeFortress ? 'rgba(248, 113, 113, 0.65)' : 'rgba(148, 163, 184, 0.35)';
      ctx.strokeRect(12, 12, activeFortress || dungeonCfg ? 264 : 196, activeFortress ? 48 : 28);
      this.drawOutlinedText(
        ctx,
        primaryText,
        22,
        30,
        badgeColor,
        'bold 13px ui-monospace, monospace',
        'left',
        3
      );
      if (activeFortress) {
        this.drawOutlinedText(
          ctx,
          `FORTRESS: ${activeFortress.name.toUpperCase()}`,
          22,
          50,
          '#fca5a5',
          'bold 11px ui-monospace, monospace',
          'left',
          3
        );
      }

      // Out-of-sight Party / Raid teammate directional edge arrows
      this.renderGroupMemberIndicators(ctx, w, h);

      // Directional Entrance Arrow pointing to the World Boss Gate on the Beach (or Arena Gate on bridge)
      this.renderWorldBossGateIndicator(ctx, w, h);

      // Aim reticle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.mouseScreenX, this.mouseScreenY, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.mouseScreenX - 12, this.mouseScreenY);
      ctx.lineTo(this.mouseScreenX - 5, this.mouseScreenY);
      ctx.moveTo(this.mouseScreenX + 5, this.mouseScreenY);
      ctx.lineTo(this.mouseScreenX + 12, this.mouseScreenY);
      ctx.moveTo(this.mouseScreenX, this.mouseScreenY - 12);
      ctx.lineTo(this.mouseScreenX, this.mouseScreenY - 5);
      ctx.moveTo(this.mouseScreenX, this.mouseScreenY + 5);
      ctx.lineTo(this.mouseScreenX, this.mouseScreenY + 12);
      ctx.stroke();
    }
  }

  private renderGroupMemberIndicators(ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (this.phase !== 'PLAYING' || !this.inGroup || this.groupMemberUids.size === 0) return;
    const psc = this.worldToScreen(this.px, this.py);
    const minX = 36;
    const maxX = Math.max(minX + 1, w - 36);
    const minY = 36;
    const maxY = Math.max(minY + 1, h - 36);

    for (const rp of this.remotePlayers.values()) {
      if (!rp.uid || (this.accountUid && rp.uid === this.accountUid)) continue;
      if (!this.groupMemberUids.has(rp.uid)) continue;
      if (rp.zone !== this.activeMap.id) continue;

      const sc = this.worldToScreen(rp.renderX, rp.renderY);
      if (sc.x >= 16 && sc.x <= w - 16 && sc.y >= 16 && sc.y <= h - 16) {
        continue;
      }

      const dx = sc.x - psc.x;
      const dy = sc.y - psc.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      const ang = Math.atan2(dy, dx);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const tx = Math.abs(cos) > 1e-4 ? ((cos > 0 ? maxX : minX) - psc.x) / cos : Infinity;
      const ty = Math.abs(sin) > 1e-4 ? ((sin > 0 ? maxY : minY) - psc.y) / sin : Infinity;
      const t = Math.min(tx > 0 ? tx : Infinity, ty > 0 ? ty : Infinity);
      const ax = Number.isFinite(t)
        ? Math.max(minX, Math.min(maxX, psc.x + cos * t))
        : maxX;
      const ay = Number.isFinite(t)
        ? Math.max(minY, Math.min(maxY, psc.y + sin * t))
        : maxY;

      const meters = Math.max(
        1,
        Math.round(Math.hypot(rp.renderX - this.px, rp.renderY - this.py) / TILE_SIZE)
      );
      const label = `${rp.username} (${meters}m)`;

      ctx.save();
      ctx.translate(Math.round(ax), Math.round(ay));
      ctx.rotate(ang);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -6.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      let align: CanvasTextAlign = 'center';
      let lx = ax;
      let ly = ay;
      if (ax <= minX + 18) {
        align = 'left';
        lx = ax + 13;
        ly = ay + 4;
      } else if (ax >= maxX - 18) {
        align = 'right';
        lx = ax - 13;
        ly = ay + 4;
      } else if (ay <= minY + 18) {
        align = 'center';
        ly = ay + 20;
      } else {
        align = 'center';
        ly = ay - 12;
      }
      ly = Math.max(16, Math.min(h - 10, ly));

      this.drawOutlinedText(
        ctx,
        label,
        lx,
        ly,
        '#bae6fd',
        'bold 11px ui-monospace, monospace',
        align,
        3.4
      );
    }
  }

  private renderRareArmorAura(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    tier: 'R' | 'UR' | 'MR' | 'G'
  ) {
    const pulse = 0.72 + Math.sin(this.animTime * 4.5) * 0.28;
    const colorRgb =
      tier === 'G'
        ? '250, 204, 21'
        : tier === 'MR'
        ? '244, 114, 182'
        : tier === 'UR'
        ? '34, 211, 238'
        : '52, 211, 153';
    ctx.save();
    ctx.fillStyle = `rgba(${colorRgb}, ${0.22 * pulse})`;
    ctx.beginPath();
    ctx.arc(sx, sy + 2, 18 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(${colorRgb}, ${0.72 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 10, 14 + pulse * 2, 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting shimmer motes
    for (let k = 0; k < 3; k++) {
      const a = this.animTime * 2.8 + (k * Math.PI * 2) / 3;
      const mx = sx + Math.cos(a) * 15;
      const my = sy + Math.sin(a) * 9 - 2;
      ctx.fillStyle = `rgba(${colorRgb}, 0.92)`;
      ctx.fillRect(Math.round(mx - 1), Math.round(my - 1), 3, 3);
    }
    ctx.restore();
  }

  private renderPlayerNameplate(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    username: string,
    nameColor: string,
    isAdmin: boolean
  ) {
    const cx = Math.round(sx);
    const cy = Math.round(sy);

    this.drawOutlinedText(
      ctx,
      username,
      cx,
      cy - 22,
      nameColor,
      'bold 12px ui-monospace, monospace',
      'center',
      3.4
    );

    if (!isAdmin) return;

    // Gold "ADMIN" label directly above the player's name
    this.drawOutlinedText(
      ctx,
      'ADMIN',
      cx,
      cy - 35,
      '#facc15',
      'bold 10px ui-monospace, monospace',
      'center',
      3
    );

    // Crisp pixel-art yellow crown above ADMIN
    const kx = cx - 6;
    const ky = cy - 52;

    // Dark pixel outline
    ctx.fillStyle = '#090b10';
    ctx.fillRect(kx - 1, ky + 4, 15, 5);
    ctx.fillRect(kx - 1, ky + 1, 4, 6);
    ctx.fillRect(kx + 4, ky - 1, 5, 8);
    ctx.fillRect(kx + 10, ky + 1, 4, 6);

    // Gold crown body
    ctx.fillStyle = '#facc15';
    ctx.fillRect(kx, ky + 5, 13, 3);
    ctx.fillRect(kx, ky + 2, 2, 3);
    ctx.fillRect(kx + 5, ky, 3, 5);
    ctx.fillRect(kx + 11, ky + 2, 2, 3);
    ctx.fillRect(kx + 2, ky + 4, 9, 1);

    // Bright yellow crown highlights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(kx, ky + 2, 1, 1);
    ctx.fillRect(kx + 6, ky, 1, 1);
    ctx.fillRect(kx + 12, ky + 2, 1, 1);
    ctx.fillRect(kx + 1, ky + 5, 11, 1);

    // Deeper gold bottom trim
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(kx, ky + 7, 13, 1);

    // Crown jewels (ruby center + sky-blue side gems)
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(kx + 6, ky + 6, 1, 1);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(kx + 2, ky + 6, 1, 1);
    ctx.fillRect(kx + 10, ky + 6, 1, 1);
  }

  private renderProjectile(
    ctx: CanvasRenderingContext2D,
    p: ProjectileEntity,
    sx: number,
    sy: number
  ) {
    const screenAng = p.baseAngle;

    if (!p.fromPlayer && !p.visualOnly) {
      const r = p.radius;
      ctx.fillStyle = '#101018';
      ctx.beginPath();
      ctx.arc(sx, sy, r + 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx - r * 0.25, sy - r * 0.25, Math.max(1.5, r * 0.4), 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.save();
    ctx.translate(sx, sy);

    switch (p.spriteId) {
      case 'proj_dagger': {
        // Rogue: rapidly spinning throwing knife
        ctx.rotate(screenAng + (this.entityActionsEnabled ? p.age * 24 : 0));
        // Dark outline
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(1, -3.5);
        ctx.lineTo(1, -5.5);
        ctx.lineTo(-2, -5.5);
        ctx.lineTo(-2, -2.5);
        ctx.lineTo(-7.5, -2.5);
        ctx.lineTo(-7.5, 2.5);
        ctx.lineTo(-2, 2.5);
        ctx.lineTo(-2, 5.5);
        ctx.lineTo(1, 5.5);
        ctx.lineTo(1, 3.5);
        ctx.closePath();
        ctx.fill();

        // Hilt
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-6, -1.2, 4.5, 2.4);
        // Crossguard
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-1.2, -4, 2, 8);
        // Blade
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(8.5, 0);
        ctx.lineTo(1, -2.3);
        ctx.lineTo(1, 2.3);
        ctx.closePath();
        ctx.fill();
        // Specular edge
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(8.5, 0);
        ctx.lineTo(1, -1.6);
        ctx.lineTo(1, 0);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'proj_sword': {
        // Knight: sweeping crescent slash wave + spinning broadsword blade
        ctx.save();
        ctx.rotate(screenAng);
        // Glowing crescent slash wake ahead of the blade
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 10, -0.85, 0.85);
        ctx.stroke();

        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 10, -0.8, 0.8);
        ctx.stroke();
        ctx.restore();

        // Spinning thrown broadsword animation
        ctx.rotate(screenAng + (this.entityActionsEnabled ? p.age * 18 : 0));
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(8, -3.5);
        ctx.lineTo(-2, -3.5);
        ctx.lineTo(-2, -6.5);
        ctx.lineTo(-5, -6.5);
        ctx.lineTo(-5, -2.5);
        ctx.lineTo(-9.5, -2.5);
        ctx.lineTo(-9.5, 2.5);
        ctx.lineTo(-5, 2.5);
        ctx.lineTo(-5, 6.5);
        ctx.lineTo(-2, 6.5);
        ctx.lineTo(-2, 3.5);
        ctx.lineTo(8, 3.5);
        ctx.closePath();
        ctx.fill();

        // Hilt & pommel
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-8, -1.3, 4, 2.6);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-4.2, -5, 2, 10);
        // Broadsword blade
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(10.5, 0);
        ctx.lineTo(7, -2.2);
        ctx.lineTo(-2.2, -2.2);
        ctx.lineTo(-2.2, 2.2);
        ctx.lineTo(7, 2.2);
        ctx.closePath();
        ctx.fill();
        // Bright fuller edge
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.5, -0.9, 9.5, 1.4);
        break;
      }

      case 'proj_arrow':
      case 'proj_arrow_heavy': {
        // Archer: crisp fletched arrow flying straight along trajectory
        const heavy = p.spriteId === 'proj_arrow_heavy';
        const len = heavy ? 10 : 8;
        ctx.rotate(screenAng);

        // Dark outline
        ctx.fillStyle = '#090b10';
        ctx.fillRect(-len - 1, -2, len * 2 - 1, 4);
        ctx.beginPath();
        ctx.moveTo(len + 3, 0);
        ctx.lineTo(len - 4, -5);
        ctx.lineTo(len - 4, 5);
        ctx.closePath();
        ctx.fill();
        // Fletching outline
        ctx.beginPath();
        ctx.moveTo(-len + 2, 0);
        ctx.lineTo(-len - 3, -4);
        ctx.lineTo(-len - 1, 0);
        ctx.lineTo(-len - 3, 4);
        ctx.closePath();
        ctx.fill();

        // Shaft
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-len + 1, -1, len * 2 - 4, 2);

        // White/colored fletching
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(-len + 2, 0);
        ctx.lineTo(-len - 2, -2.8);
        ctx.lineTo(-len, 0);
        ctx.lineTo(-len - 2, 2.8);
        ctx.closePath();
        ctx.fill();

        // Arrowhead
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(len + 1.5, 0);
        ctx.lineTo(len - 3.5, -3.5);
        ctx.lineTo(len - 3.5, 3.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(len + 1, 0);
        ctx.lineTo(len - 3, -1.5);
        ctx.lineTo(len - 3, 0);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'proj_wand': {
        // Priest: piercing luminous holy lance
        ctx.rotate(screenAng);
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(2, -4);
        ctx.lineTo(-9, -1.8);
        ctx.lineTo(-9, 1.8);
        ctx.lineTo(2, 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(9.5, 0);
        ctx.lineTo(2, -2.7);
        ctx.lineTo(-7.5, -1);
        ctx.lineTo(-7.5, 1);
        ctx.lineTo(2, 2.7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-5, -0.8, 12, 1.6);
        break;
      }

      case 'proj_necro': {
        // Necromancer: eerie crescent soul-scythe bolt
        ctx.rotate(screenAng);
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, -1.25, 1.25);
        ctx.arc(-2.5, 0, 5.5, 1.15, -1.15, true);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, 6, -1.1, 1.1);
        ctx.arc(-2, 0, 4.2, 1.0, -1.0, true);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.arc(1, 0, 3.5, -0.7, 0.7);
        ctx.arc(-0.5, 0, 2.5, 0.65, -0.65, true);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'proj_staff': {
        // Wizard: elongated diamond arcane bolt
        ctx.rotate(screenAng);
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(0, -4.5);
        ctx.lineTo(-7.5, 0);
        ctx.lineTo(0, 4.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(7.5, 0);
        ctx.lineTo(0, -3);
        ctx.lineTo(-6, 0);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(4.5, 0);
        ctx.lineTo(0, -1.4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(0, 1.4);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'proj_shield_wave': {
        // Knight Shield Bash: wide heavy shockwave crescent
        ctx.rotate(screenAng);
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(-3, 0, 10, -0.95, 0.95);
        ctx.stroke();

        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-3, 0, 10, -0.9, 0.9);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(-2, 0, 10.5, -0.75, 0.75);
        ctx.stroke();
        break;
      }

      case 'proj_nova_star':
      case 'proj_holy_star': {
        // Spinning 4-point arcane / holy star
        ctx.rotate(screenAng + (this.entityActionsEnabled ? p.age * 10 : 0));
        const outer = 7.5;
        const inner = 2.4;
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? outer + 1.8 : inner + 1.4;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? outer : inner;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'proj_soul_wisp':
      default: {
        // Spectral teardrop wisp
        ctx.rotate(screenAng);
        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.quadraticCurveTo(0, -6, 7, 0);
        ctx.quadraticCurveTo(0, 6, -8, 0);
        ctx.fill();

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.quadraticCurveTo(0, -4.2, 5.2, 0);
        ctx.quadraticCurveTo(0, 4.2, -6, 0);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(1, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    ctx.restore();
  }

  public renderMinimap(ctx: CanvasRenderingContext2D, width: number, height: number, zoom: number) {
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, width, height);

    const map = this.activeMap;
    const ptx = this.px / TILE_SIZE;
    const pty = this.py / TILE_SIZE;
    const scale = zoom; // pixels per tile

    const halfW = width / 2;
    const halfH = height / 2;

    const step = scale < 1 ? Math.max(1, Math.floor(1 / scale)) : 1;
    const minTx = Math.max(0, Math.floor((ptx - halfW / scale) / step) * step);
    const maxTx = Math.min(map.size - 1, Math.ceil(ptx + halfW / scale));
    const minTy = Math.max(0, Math.floor((pty - halfH / scale) / step) * step);
    const maxTy = Math.min(map.size - 1, Math.ceil(pty + halfH / scale));
    const tilePx = Math.ceil(scale * step);

    for (let ty = minTy; ty <= maxTy; ty += step) {
      const row = ty * map.size;
      for (let tx = minTx; tx <= maxTx; tx += step) {
        if (map.explored[row + tx] === 0) continue;
        const sx = Math.floor(halfW + (tx - ptx) * scale);
        const sy = Math.floor(halfH + (ty - pty) * scale);
        ctx.fillStyle = getMinimapBiomeColor(map.tiles[row + tx] as TileKind, map.biomes[row + tx]);
        ctx.fillRect(sx, sy, tilePx, tilePx);
      }
    }

    // Discovered Godlands Fortresses (crimson/gold bastion markers)
    for (const f of map.fortresses) {
      if (map.explored[f.cy * map.size + f.cx] === 0) continue;
      const sx = halfW + (f.cx + 0.5 - ptx) * scale;
      const sy = halfH + (f.cy + 0.5 - pty) * scale;
      if (sx < -12 || sx > width + 12 || sy < -12 || sy > height + 12) continue;
      const fw = Math.max(6, Math.round(f.halfSize * 2 * scale));
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - fw / 2, sy - fw / 2, fw, fw);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // Portal markers
    {
      const portTx = map.portalX / TILE_SIZE;
      const portTy = map.portalY / TILE_SIZE;
      const sx = halfW + (portTx - ptx) * scale;
      const sy = halfH + (portTy - pty) * scale;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }
    const activeDungeonExit = this.dungeonExitPortals[map.id];
    if (activeDungeonExit) {
      const sx = halfW + (activeDungeonExit.x / TILE_SIZE - ptx) * scale;
      const sy = halfH + (activeDungeonExit.y / TILE_SIZE - pty) * scale;
      ctx.fillStyle = isRaidMapId(map.id) ? '#fde047' : '#22d3ee';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
    }
    for (const ep of map.extraPortals) {
      const sx = halfW + (ep.x / TILE_SIZE - ptx) * scale;
      const sy = halfH + (ep.y / TILE_SIZE - pty) * scale;
      ctx.fillStyle = ep.color;
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }
    if (map.id === 'REALM' && map.worldBossGate) {
      const wb = this.computeWorldBossHudState();
      const sx = Math.max(4, Math.min(width - 4, halfW + (map.worldBossGate.x / TILE_SIZE - ptx) * scale));
      const sy = Math.max(4, Math.min(height - 4, halfH + (map.worldBossGate.y / TILE_SIZE - pty) * scale));
      ctx.fillStyle = '#090b10';
      ctx.fillRect(sx - 5, sy - 5, 10, 10);
      ctx.fillStyle = wb.gateOpen ? '#22d3ee' : '#a855f7';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
    }
    for (const npc of map.npcs) {
      const sx = halfW + (npc.x / TILE_SIZE - ptx) * scale;
      const sy = halfH + (npc.y / TILE_SIZE - pty) * scale;
      ctx.fillStyle = npc.accentColor;
      ctx.fillRect(sx - 2, sy - 2, 5, 5);
    }

    // Nearby / explored enemies (dots)
    const enemies = this.getActiveEnemies();
    const maxEnemyRange = Math.max(850, (Math.max(width, height) / scale) * TILE_SIZE * 0.6);
    for (const e of enemies) {
      if (e.isDummy) continue;
      const etx = Math.floor(e.x / TILE_SIZE);
      const ety = Math.floor(e.y / TILE_SIZE);
      if (
        etx < 0 ||
        ety < 0 ||
        etx >= map.size ||
        ety >= map.size ||
        map.explored[ety * map.size + etx] === 0
      ) {
        continue;
      }
      if (Math.hypot(e.x - this.px, e.y - this.py) > maxEnemyRange) continue;
      const sx = halfW + (e.x / TILE_SIZE - ptx) * scale;
      const sy = halfH + (e.y / TILE_SIZE - pty) * scale;
      ctx.fillStyle = e.isElder ? '#fde047' : e.isGod ? '#facc15' : '#ef4444';
      const dot = e.isElder ? 4 : 3;
      ctx.fillRect(sx - dot / 2, sy - dot / 2, dot, dot);
    }

    // Loot bags
    for (const b of this.bags) {
      const sx = halfW + (b.x / TILE_SIZE - ptx) * scale;
      const sy = halfH + (b.y / TILE_SIZE - pty) * scale;
      ctx.fillStyle =
        b.tier === 'gold'
          ? '#facc15'
          : b.tier === 'crimson'
          ? '#ef4444'
          : b.tier === 'blue'
          ? '#38bdf8'
          : '#f59e0b';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // Remote PeerJS players in same zone (other players white, party/raid groupmates blue)
    for (const passGroup of [false, true]) {
      for (const rp of this.remotePlayers.values()) {
        if (rp.uid && this.accountUid && rp.uid === this.accountUid) continue;
        if (rp.zone !== this.activeMap.id) continue;
        const isTeammate = Boolean(rp.uid && this.groupMemberUids.has(rp.uid));
        if (isTeammate !== passGroup) continue;
        const sx = halfW + (rp.renderX / TILE_SIZE - ptx) * scale;
        const sy = halfH + (rp.renderY / TILE_SIZE - pty) * scale;
        if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
        ctx.fillStyle = '#090b10';
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
        ctx.fillStyle = isTeammate ? '#38bdf8' : '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    }

    // Player directional triangle (blue when in a party/raid group, white otherwise)
    ctx.save();
    ctx.translate(halfW, halfH);
    ctx.rotate(this.facingAngle);
    ctx.fillStyle = this.inGroup ? '#38bdf8' : '#ffffff';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================
  // HOURLY WORLD BOSS: "ABYSSAL KRAKEN" EVENT & FIGHT ENGINE
  // =========================================================

  public setWorldBossScheduleState(state: WorldBossScheduleState) {
    this.worldBossSchedule = state ?? { overrideMode: 'AUTO' };
    this.emitHud();
  }

  public adminTeleportToBeachGate() {
    if (this.phase !== 'PLAYING' || !this.realmMap.worldBossGate) return;
    const g = this.realmMap.worldBossGate;
    this.adminTeleportToLocation({
      mapId: 'REALM',
      tileX: Math.floor(g.x / TILE_SIZE),
      tileY: Math.floor(g.y / TILE_SIZE) + 2,
    });
  }

  public resetWorldBossInstance(broadcast = true, forceWarpPlayer = true) {
    this.worldBossMap = createWorldBossMap();
    this.populateWorldBossBridge();
    this.worldBossArenaLocked = false;
    this.worldBossArenaCountdown = 0;
    this.worldBossBossSpawned = false;
    this.worldBossDefeated = false;
    this.worldBossPhaseState = 'NORMAL';
    this.worldBossDazedTimer = 0;
    this.worldBossDazedTriggers.clear();
    this.worldBossSubmergeTriggers.clear();
    this.worldBossWaveMiniIds.clear();
    this.worldBossTentacleTimer = 0.9;
    this.worldBossWaterAngle = 0;
    this.worldBossJumpAnim = 0;
    this.worldBossJumpMode = 'none';
    this.worldBossTentacleSlams = [];
    this.worldBossReturnPortalActive = false;
    this.bossChests = this.bossChests.filter((c) => c.mapId !== 'WORLD_BOSS');
    this.telegraphs = this.telegraphs.filter((tg) => tg.mapId !== 'WORLD_BOSS');
    if (this.activeMap.id === 'WORLD_BOSS') {
      this.activeMap = this.worldBossMap;
      this.tileCacheCanvas = null;
      if (forceWarpPlayer) {
        this.px = this.worldBossMap.spawnX;
        this.py = this.worldBossMap.spawnY;
        this.camX = this.px;
        this.camY = this.py;
      }
    }
    if (broadcast) {
      this.persistence.onWorldEvent?.({
        kind: 'world_event',
        type: 'world_boss_sync',
        action: 'reset',
        uid: this.accountUid ?? undefined,
      });
    }
    this.emitHud();
  }

  public adminStartWorldBossArenaCountdown() {
    this.resetWorldBossInstance(true);
    this.enterMap(this.worldBossMap, 'KRAKEN ARENA', '#a855f7');
    this.px = 55.5 * TILE_SIZE;
    this.py = 39.5 * TILE_SIZE;
    this.camX = this.px;
    this.camY = this.py;
    this.triggerWorldBossArenaLock();
  }

  private populateWorldBossBridge() {
    this.worldBossEnemies = [];
    for (const sp of this.worldBossMap.dungeonSpawns ?? []) {
      this.worldBossEnemies.push(this.createMiniOctopusEntity(sp.x, sp.y, 920));
    }
  }

  private createMiniOctopusEntity(x: number, y: number, hp: number): EnemyEntity {
    return {
      id: this.nextEntityId++,
      kind: 'mini_octopus',
      name: 'Mini Octopus',
      zone: 'GODLANDS',
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 14,
      hp,
      maxHp: hp,
      def: 12,
      xp: 95,
      speed: 78,
      aggroRange: 340,
      spriteId: 'enemy_mini_octopus',
      facing: -1,
      aiTimer: Math.random() * 4,
      fireTimer: randRange(0.7, 1.4),
      patternStep: 0,
      hitFlashTimer: 0,
      homeX: x,
      homeY: y,
      isGod: false,
      dmgScale: 1.0,
    };
  }

  private setWorldBossArenaGateLocked(locked: boolean) {
    this.worldBossArenaLocked = locked;
    const tiles = this.worldBossMap.arenaGateTiles ?? [];
    for (const t of tiles) {
      this.worldBossMap.solid[t.ty * this.worldBossMap.size + t.tx] = locked ? 1 : 0;
    }
  }

  private triggerWorldBossArenaLock() {
    if (this.worldBossArenaLocked || this.worldBossBossSpawned || this.worldBossDefeated) return;
    this.setWorldBossArenaGateLocked(true);
    this.worldBossArenaCountdown = 30;
    this.spawnFloatingText(
      this.px,
      this.py - 28,
      'ARENA GATE LOCKED! KRAKEN IN 30s!',
      '#facc15',
      1.3
    );
    this.persistence.onGameEvent?.({
      text: 'The World Boss Arena gate has sealed shut! Abyssal Kraken awakens in 30 seconds!',
      color: '#c084fc',
      rareDrop: true,
    });
    this.persistence.onWorldEvent?.({
      kind: 'world_event',
      type: 'world_boss_sync',
      action: 'arena_lock',
      uid: this.accountUid ?? undefined,
      arenaCountdownSec: 30,
    });
  }

  private spawnAbyssalKraken() {
    if (this.worldBossBossSpawned || this.worldBossDefeated) return;
    this.worldBossBossSpawned = true;
    this.worldBossPhaseState = 'NORMAL';
    this.worldBossJumpAnim = 0.9;
    this.worldBossJumpMode = 'emerge';
    this.worldBossTentacleTimer = 0.85;
    const acx = 55.5 * TILE_SIZE;
    const acy = 29.5 * TILE_SIZE;
    const kraken: EnemyEntity = {
      id: this.nextEntityId++,
      kind: 'world_boss_kraken',
      name: 'Abyssal Kraken',
      zone: 'GODLANDS',
      x: acx,
      y: acy,
      vx: 0,
      vy: 0,
      radius: 78,
      hp: 85000,
      maxHp: 85000,
      def: 24,
      xp: 6500,
      speed: 36,
      aggroRange: 1800,
      spriteId: 'enemy_mini_octopus',
      facing: 1,
      aiTimer: 0,
      fireTimer: 1.2,
      patternStep: 0,
      hitFlashTimer: 0,
      homeX: acx,
      homeY: acy,
      isGod: true,
      isElder: true,
      dmgScale: 1.0,
    };
    this.worldBossEnemies.push(kraken);
    this.triggerShake(12, 0.55);
    retroAudio.playLevelUp();
    this.spawnFloatingText(acx, acy - 122, 'THE ABYSSAL KRAKEN AWAKENS!', '#f43f5e', 1.5);
    this.spawnSplashRing(acx, acy, 34, '#38bdf8');
  }

  private enterWorldBossGate() {
    const wb = this.computeWorldBossHudState();
    if (!wb.gateOpen) {
      this.spawnFloatingText(
        this.px,
        this.py - 24,
        wb.timerLabel,
        '#c084fc',
        1.1
      );
      return;
    }
    this.realmReturnX = this.realmMap.worldBossGate
      ? this.realmMap.worldBossGate.x
      : this.realmMap.spawnX;
    this.realmReturnY = this.realmMap.worldBossGate
      ? this.realmMap.worldBossGate.y + 68
      : this.realmMap.spawnY;
    this.enterMap(this.worldBossMap, 'ABYSSAL BRIDGE — PUSH NORTH!', '#c084fc');
  }

  private exitWorldBossToRealm() {
    this.activeMap = this.realmMap;
    this.px = this.realmReturnX ?? this.realmMap.spawnX;
    this.py = this.realmReturnY ?? this.realmMap.spawnY;
    this.realmReturnX = null;
    this.realmReturnY = null;
    this.tileCacheCanvas = null;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    retroAudio.playTeleport();
    this.teleportFlash = 0.35;
    this.spawnFloatingText(this.px, this.py - 20, 'Returned to The Realm', '#38bdf8', 1.1);
    this.revealExplored();
    this.syncMusicMode();
    if (this.latestPresencePlayers.length > 0) {
      this.syncPresenceRemotes(this.latestPresencePlayers);
    }
    this.saveActiveCharacter();
    this.emitHud();
  }

  private computeWorldBossHudState(nowMs = Date.now()): WorldBossHudState {
    const sched = this.worldBossSchedule;
    let phase: WorldBossPhase = 'COUNTDOWN';
    let secondsRemaining = 0;
    let gateOpen = false;
    let cycleKey = '';

    const activeOverride =
      sched.overrideMode &&
      sched.overrideMode !== 'AUTO' &&
      (sched.phaseEndsAtMs ?? 0) > nowMs;

    if (activeOverride) {
      cycleKey = `ov_${sched.phaseStartedAtMs ?? 0}_${sched.overrideMode}`;
      secondsRemaining = Math.max(0, Math.ceil(((sched.phaseEndsAtMs ?? nowMs) - nowMs) / 1000));
      if (sched.overrideMode === 'GATE_WAIT') {
        phase = 'GATE_WAIT';
        gateOpen = false;
      } else {
        phase = 'BRIDGE_OPEN';
        gateOpen = true;
      }
    } else {
      const d = new Date(nowMs);
      const mins = d.getUTCMinutes();
      const secs = d.getUTCSeconds();
      const secOfHour = mins * 60 + secs;
      cycleKey = `hr_${d.getUTCFullYear()}_${d.getUTCMonth()}_${d.getUTCDate()}_${d.getUTCHours()}`;
      if (secOfHour < 10 * 60) {
        // First 10 minutes of every hour: Beach Gate is OPEN!
        phase = 'BRIDGE_OPEN';
        gateOpen = true;
        secondsRemaining = 10 * 60 - secOfHour;
      } else if (secOfHour >= 55 * 60) {
        // Final 5 minutes before the top of the hour: Players gather at the Beach Gate!
        phase = 'GATE_WAIT';
        gateOpen = false;
        secondsRemaining = 60 * 60 - secOfHour;
      } else {
        phase = 'COUNTDOWN';
        gateOpen = false;
        secondsRemaining = 60 * 60 - secOfHour;
      }
    }

    // Automatically refresh World Boss bridge/arena for each new hourly opening or override,
    // NEVER kicking or resetting a player who is already locked inside or fighting the boss!
    if (cycleKey && cycleKey !== this.worldBossActiveCycleKey) {
      const hadPrev = Boolean(this.worldBossActiveCycleKey);
      this.worldBossActiveCycleKey = cycleKey;
      const inActiveWorldBoss =
        this.activeMap.id === 'WORLD_BOSS' &&
        (this.worldBossArenaLocked || this.worldBossBossSpawned || this.worldBossDefeated);
      if (hadPrev && !inActiveWorldBoss && (phase === 'BRIDGE_OPEN' || phase === 'GATE_WAIT')) {
        this.resetWorldBossInstance(false, false);
      }
    }

    const mm = Math.floor(secondsRemaining / 60);
    const ss = secondsRemaining % 60;
    const fmt = `${mm}m ${String(ss).padStart(2, '0')}s`;
    let timerLabel = `World boss gate opens in: ${fmt}`;
    if (phase === 'GATE_WAIT') {
      timerLabel = `World boss gate opens in: ${fmt}`;
    } else if (phase === 'BRIDGE_OPEN') {
      timerLabel = `World boss gate OPEN: ${fmt}`;
    }

    const kraken = this.worldBossEnemies.find((e) => e.kind === 'world_boss_kraken');
    let effectivePhase: WorldBossPhase = phase;
    if (this.activeMap.id === 'WORLD_BOSS') {
      if (this.worldBossDefeated) {
        effectivePhase = 'DEFEATED';
        timerLabel = 'World Boss Defeated!';
      } else if (kraken) {
        effectivePhase =
          this.worldBossPhaseState === 'DAZED'
            ? 'FIGHT_DAZED'
            : this.worldBossPhaseState === 'SUBMERGED'
            ? 'FIGHT_SUBMERGED'
            : 'FIGHT_NORMAL';
      } else if (this.worldBossArenaLocked && this.worldBossArenaCountdown > 0) {
        effectivePhase = 'ARENA_COUNTDOWN';
      }
    }

    return {
      phase: effectivePhase,
      timerLabel,
      secondsRemaining,
      gateOpen,
      arenaGateClosed: this.worldBossArenaLocked,
      showBossBar: this.activeMap.id === 'WORLD_BOSS' && Boolean(kraken),
      bossName: kraken?.name ?? 'Abyssal Kraken',
      bossHp: Math.max(0, Math.round(kraken?.hp ?? 0)),
      bossMaxHp: Math.round(kraken?.maxHp ?? 85000),
      arenaCountdownSec: Math.max(0, Math.ceil(this.worldBossArenaCountdown)),
      dazedRemainingSec: Math.max(0, Math.ceil(this.worldBossDazedTimer)),
      miniOctopusesLeft: this.worldBossWaveMiniIds.size,
    };
  }

  private onKrakenDamaged(kraken: EnemyEntity, actualDmg: number) {
    this.persistence.onWorldEvent?.({
      kind: 'world_event',
      type: 'world_boss_sync',
      action: 'boss_damage',
      uid: this.accountUid ?? undefined,
      damage: actualDmg,
      bossHp: Math.max(0, kraken.hp),
    });

    if (kraken.hp <= 0 || this.worldBossPhaseState !== 'NORMAL') return;
    const ratio = kraken.hp / kraken.maxHp;

    // Dazed Critical-Damage Phases at 72% & 34% HP
    for (const threshold of [0.72, 0.34]) {
      if (ratio <= threshold && !this.worldBossDazedTriggers.has(threshold)) {
        this.worldBossDazedTriggers.add(threshold);
        this.worldBossPhaseState = 'DAZED';
        this.worldBossDazedTimer = 7.5;
        this.spawnFloatingText(
          kraken.x,
          kraken.y - 128,
          'KRAKEN DAZED! 2X CRIT DAMAGE!',
          '#facc15',
          1.45
        );
        this.triggerShake(7, 0.25);
        this.persistence.onWorldEvent?.({
          kind: 'world_event',
          type: 'world_boss_sync',
          action: 'phase_change',
          uid: this.accountUid ?? undefined,
          bossPhase: 'FIGHT_DAZED',
        });
        return;
      }
    }

    // Water Submerge + Mini Octopus Wave Phases at 55% & 18% HP
    for (const threshold of [0.55, 0.18]) {
      if (ratio <= threshold && !this.worldBossSubmergeTriggers.has(threshold)) {
        this.worldBossSubmergeTriggers.add(threshold);
        this.triggerKrakenSubmergePhase(kraken);
        return;
      }
    }
  }

  private triggerKrakenSubmergePhase(kraken: EnemyEntity) {
    this.worldBossPhaseState = 'SUBMERGED';
    this.worldBossJumpAnim = 0.7;
    this.worldBossJumpMode = 'submerge';
    this.worldBossWaveMiniIds.clear();
    this.spawnSplashRing(kraken.x, kraken.y, 32, '#22d3ee');
    this.spawnFloatingText(
      kraken.x,
      kraken.y - 128,
      'DIVES INTO WATER! SLAY MINI OCTOPUSES!',
      '#38bdf8',
      1.35
    );
    this.triggerShake(8, 0.3);

    const acx = 55.5 * TILE_SIZE;
    const acy = 29.5 * TILE_SIZE;
    const waveCount = 6;
    for (let i = 0; i < waveCount; i++) {
      const ang = (i * Math.PI * 2) / waveCount;
      const sx = acx + Math.cos(ang) * 9.5 * TILE_SIZE;
      const sy = acy + Math.sin(ang) * 9.5 * TILE_SIZE;
      const mini = this.createMiniOctopusEntity(sx, sy, 1450);
      mini.aggroRange = 1600;
      this.worldBossEnemies.push(mini);
      this.worldBossWaveMiniIds.add(mini.id);
      this.spawnSplashRing(sx, sy, 12, '#c084fc');
    }
    this.emitHud();
  }

  private checkKrakenSubmergeWaveClear() {
    if (this.worldBossPhaseState !== 'SUBMERGED') return;
    if (this.worldBossWaveMiniIds.size > 0) return;

    this.worldBossPhaseState = 'NORMAL';
    this.worldBossJumpAnim = 0.85;
    this.worldBossJumpMode = 'emerge';
    this.worldBossTentacleTimer = 0.8;
    const kraken = this.worldBossEnemies.find((e) => e.kind === 'world_boss_kraken');
    if (kraken) {
      kraken.x = 55.5 * TILE_SIZE;
      kraken.y = 29.5 * TILE_SIZE;
      this.spawnSplashRing(kraken.x, kraken.y, 36, '#38bdf8');
      this.spawnFloatingText(
        kraken.x,
        kraken.y - 128,
        'KRAKEN RESURFACES!',
        '#f472b6',
        1.4
      );
    }
    this.triggerShake(10, 0.42);
    retroAudio.playLevelUp();
    this.emitHud();
  }

  private spawnSplashRing(x: number, y: number, count: number, color: string) {
    if (!this.entityActionsEnabled) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const sp = randRange(75, 195);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: 4,
        age: 0,
        maxAge: randRange(0.45, 0.72),
      });
    }
  }

  private updateWorldBossEvent(dt: number) {
    // Decay visual slamming tentacles
    for (let i = this.worldBossTentacleSlams.length - 1; i >= 0; i--) {
      this.worldBossTentacleSlams[i].age += dt;
      if (this.worldBossTentacleSlams[i].age >= this.worldBossTentacleSlams[i].maxAge) {
        this.worldBossTentacleSlams.splice(i, 1);
      }
    }
    if (this.worldBossJumpAnim > 0) {
      this.worldBossJumpAnim = Math.max(0, this.worldBossJumpAnim - dt);
      if (this.worldBossJumpAnim <= 0) this.worldBossJumpMode = 'none';
    }

    if (this.activeMap.id !== 'WORLD_BOSS') return;

    // Lock arena gate when a player crosses north past the gatehouse threshold
    const pty = Math.floor(this.py / TILE_SIZE);
    if (!this.worldBossArenaLocked && !this.worldBossBossSpawned && !this.worldBossDefeated && pty <= 45) {
      this.triggerWorldBossArenaLock();
    }

    // 30-second countdown inside locked arena before Kraken spawns
    if (this.worldBossArenaLocked && !this.worldBossBossSpawned && !this.worldBossDefeated) {
      this.worldBossArenaCountdown -= dt;
      if (this.worldBossArenaCountdown <= 0) {
        this.worldBossArenaCountdown = 0;
        this.spawnAbyssalKraken();
      }
      return;
    }

    const kraken = this.worldBossEnemies.find((e) => e.kind === 'world_boss_kraken');
    if (!kraken) return;

    if (kraken.hitFlashTimer > 0) kraken.hitFlashTimer -= dt;
    kraken.aiTimer += dt;

    if (this.worldBossPhaseState === 'SUBMERGED') {
      // Kraken swims visibly around the deep ocean moat hugging the outer arena wall!
      this.worldBossWaterAngle += dt * 0.68;
      const acx = 55.5 * TILE_SIZE;
      const acy = 29.5 * TILE_SIZE;
      const orbitR = 20.6 * TILE_SIZE;
      kraken.x = acx + Math.cos(this.worldBossWaterAngle) * orbitR;
      kraken.y = acy + Math.sin(this.worldBossWaterAngle) * orbitR;

      // Spawn churning white sea-foam & crimson wake droplets behind it as it swims
      this.worldBossSwimWakeTimer -= dt;
      if (this.worldBossSwimWakeTimer <= 0 && this.entityActionsEnabled) {
        this.worldBossSwimWakeTimer = 0.055;
        const backAng = this.worldBossWaterAngle - Math.PI / 2;
        const spread = randRange(-26, 26);
        const sideAng = this.worldBossWaterAngle;
        this.particles.push({
          x: kraken.x + Math.cos(backAng) * 32 + Math.cos(sideAng) * spread,
          y: kraken.y + Math.sin(backAng) * 32 + Math.sin(sideAng) * spread,
          vx: Math.cos(sideAng) * randRange(-22, 22) + Math.cos(backAng) * 34,
          vy: Math.sin(sideAng) * randRange(-22, 22) + Math.sin(backAng) * 34,
          color: Math.random() < 0.6 ? '#e0f2fe' : '#38bdf8',
          size: randRange(3, 6),
          age: 0,
          maxAge: randRange(0.45, 0.8),
        });
      }

      // Verify no stale missing IDs keep the phase stuck
      for (const id of Array.from(this.worldBossWaveMiniIds)) {
        if (!this.worldBossEnemies.some((en) => en.id === id)) {
          this.worldBossWaveMiniIds.delete(id);
        }
      }
      this.checkKrakenSubmergeWaveClear();
      return;
    }

    if (this.worldBossPhaseState === 'DAZED') {
      this.worldBossDazedTimer -= dt;
      if (this.worldBossDazedTimer <= 0) {
        this.worldBossPhaseState = 'NORMAL';
        this.worldBossDazedTimer = 0;
        this.spawnFloatingText(kraken.x, kraken.y - 128, 'KRAKEN RECOVERED!', '#f472b6', 1.25);
        this.persistence.onWorldEvent?.({
          kind: 'world_event',
          type: 'world_boss_sync',
          action: 'phase_change',
          uid: this.accountUid ?? undefined,
          bossPhase: 'FIGHT_NORMAL',
        });
      }
      return;
    }

    // Normal Active Boss Fight: subtle menacing sway around center altar + random tentacle slams + occasional radial splash
    const acx = 55.5 * TILE_SIZE;
    const acy = 29.5 * TILE_SIZE;
    kraken.x = acx + Math.cos(kraken.aiTimer * 0.55) * 2.6 * TILE_SIZE;
    kraken.y = acy + Math.sin(kraken.aiTimer * 0.72) * 2.1 * TILE_SIZE;

    const hpPct = kraken.hp / kraken.maxHp;
    this.worldBossTentacleTimer -= dt;
    if (this.worldBossTentacleTimer <= 0) {
      this.worldBossTentacleTimer = hpPct < 0.45 ? randRange(0.45, 0.72) : randRange(0.68, 1.05);
      // Spawn 1–2 random ground tentacle slams with clear 1.35s dodge warning telegraphs!
      const slamCount = hpPct < 0.5 ? 2 : 1;
      for (let s = 0; s < slamCount; s++) {
        let tx = acx;
        let ty = acy;
        if (s === 0 && Math.random() < 0.45 && Math.hypot(this.px - acx, this.py - acy) < 16.5 * TILE_SIZE) {
          tx = this.px + randRange(-72, 72);
          ty = this.py + randRange(-72, 72);
        } else {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.sqrt(Math.random()) * 14.5 * TILE_SIZE;
          tx = acx + Math.cos(ang) * dist;
          ty = acy + Math.sin(ang) * dist;
        }
        // Pick the Kraken's own tentacle socket (0..9) pointing closest toward target (tx, ty)
        const busySockets = new Set<number>();
        for (const tg of this.telegraphs) {
          if (tg.mapId === 'WORLD_BOSS' && tg.kind === 'tentacle' && tg.tentacleIndex !== undefined) {
            busySockets.add(tg.tentacleIndex);
          }
        }
        for (const sl of this.worldBossTentacleSlams) {
          busySockets.add(sl.tentacleIndex);
        }
        const targetAng = Math.atan2(ty - kraken.y, tx - kraken.x);
        let bestIdx = 0;
        let bestScore = Infinity;
        for (let i = 0; i < 10; i++) {
          const baseAng = (i / 10) * Math.PI * 2;
          let diff = Math.abs(Math.atan2(Math.sin(targetAng - baseAng), Math.cos(targetAng - baseAng)));
          if (busySockets.has(i)) diff += 4;
          if (diff < bestScore) {
            bestScore = diff;
            bestIdx = i;
          }
        }

        this.telegraphs.push({
          id: this.nextEntityId++,
          mapId: 'WORLD_BOSS',
          x: tx,
          y: ty,
          radius: 58,
          age: 0,
          duration: 1.35,
          damage: 145,
          color: '#f43f5e',
          kind: 'tentacle',
          sourceName: 'Abyssal Kraken Tentacle',
          tentacleIndex: bestIdx,
        });
      }
    }

    // Periodic radial abyssal ink orb ring
    kraken.fireTimer -= dt;
    if (kraken.fireTimer <= 0) {
      kraken.fireTimer = hpPct < 0.45 ? 1.85 : 2.35;
      kraken.patternStep++;
      const count = 12;
      const offset = kraken.patternStep * 0.25;
      for (let i = 0; i < count; i++) {
        this.spawnEnemyBullet(
          kraken.x,
          kraken.y,
          offset + (i * Math.PI * 2) / count,
          5.6,
          12,
          76,
          i % 2 === 0 ? '#a855f7' : '#22d3ee',
          6.5,
          'Abyssal Kraken'
        );
      }
    }
  }

  private renderBeachWorldBossGate(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    wb: WorldBossHudState
  ) {
    ctx.save();
    // Ground aura shadow
    ctx.fillStyle = wb.gateOpen ? 'rgba(34, 211, 238, 0.28)' : 'rgba(126, 34, 206, 0.22)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 20, 74, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner archway portal (glowing cyan vortex when OPEN, dark abyss iron bars when CLOSED)
    if (wb.gateOpen) {
      const pulse = 0.78 + Math.sin(this.animTime * 6) * 0.2;
      const grad = ctx.createRadialGradient(sx, sy - 14, 6, sx, sy - 14, 48);
      grad.addColorStop(0, `rgba(186, 230, 253, ${0.95 * pulse})`);
      grad.addColorStop(0.5, `rgba(168, 85, 247, ${0.85 * pulse})`);
      grad.addColorStop(1, 'rgba(30, 27, 75, 0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 44, sy - 58, 88, 76);
    } else {
      ctx.fillStyle = '#0c0f1a';
      ctx.fillRect(sx - 44, sy - 58, 88, 76);
      // Heavy iron portcullis bars
      ctx.fillStyle = '#475569';
      for (let bx = -36; bx <= 36; bx += 12) {
        ctx.fillRect(sx + bx - 2.5, sy - 58, 5, 76);
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx - 44, sy - 40, 88, 6);
      ctx.fillRect(sx - 44, sy - 16, 88, 6);
    }

    // Massive Stone Towers & Arch Frame
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx - 66, sy - 74, 24, 96);
    ctx.fillRect(sx + 42, sy - 74, 24, 96);
    ctx.fillRect(sx - 70, sy - 86, 140, 30);
    ctx.strokeStyle = wb.gateOpen ? '#22d3ee' : '#a855f7';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sx - 70, sy - 86, 140, 30);
    ctx.strokeRect(sx - 66, sy - 74, 24, 96);
    ctx.strokeRect(sx + 42, sy - 74, 24, 96);

    // Kraken Emblem Crest on Arch Header
    ctx.fillStyle = wb.gateOpen ? '#38bdf8' : '#c084fc';
    ctx.beginPath();
    ctx.arc(sx, sy - 71, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx - 5, sy - 73, 3, 3);
    ctx.fillRect(sx + 2, sy - 73, 3, 3);

    // Overhead status text
    this.drawOutlinedText(
      ctx,
      wb.gateOpen ? 'WORLD BOSS GATE — OPEN!' : 'WORLD BOSS GATE',
      sx,
      sy - 102,
      wb.gateOpen ? '#38bdf8' : '#e879f9',
      'bold 13px ui-monospace, monospace',
      'center',
      3.5
    );
    this.drawOutlinedText(
      ctx,
      wb.gateOpen ? 'PRESS [F] TO ENTER BRIDGE' : wb.timerLabel.toUpperCase(),
      sx,
      sy - 88,
      wb.gateOpen ? '#fde047' : '#cbd5e1',
      'bold 10px ui-monospace, monospace',
      'center',
      3
    );
    ctx.restore();
  }

  private renderArenaGateBarrier(ctx: CanvasRenderingContext2D, sx: number, sy: number) {
    if (!this.worldBossArenaLocked) {
      // Open archway banner
      this.drawOutlinedText(
        ctx,
        '▲ ARENA ENTRANCE ▲',
        sx,
        sy - 18,
        '#38bdf8',
        'bold 12px ui-monospace, monospace',
        'center',
        3.2
      );
      return;
    }
    // Sealed Iron Gate spanning x: 52..58 (7 tiles = 224px)
    const gw = 224;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(sx - gw / 2, sy - 26, gw, 34);
    ctx.fillStyle = '#64748b';
    for (let bx = -gw / 2 + 8; bx < gw / 2; bx += 16) {
      ctx.fillRect(sx + bx - 2, sy - 26, 4, 34);
    }
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sx - gw / 2, sy - 26, gw, 34);
    this.drawOutlinedText(
      ctx,
      this.worldBossArenaCountdown > 0
        ? `GATE LOCKED — BOSS IN ${Math.ceil(this.worldBossArenaCountdown)}s`
        : 'ARENA SEALED',
      sx,
      sy - 34,
      '#fca5a5',
      'bold 11px ui-monospace, monospace',
      'center',
      3.2
    );
    ctx.restore();
  }

  private getKrakenTentacleSocket(
    bossScreenX: number,
    bossScreenY: number,
    index: number
  ): { x: number; y: number; angle: number } {
    const angle = (index / 10) * Math.PI * 2;
    return {
      x: bossScreenX + Math.cos(angle) * 44,
      y: bossScreenY + Math.sin(angle) * 26 + 18,
      angle,
    };
  }

  private drawTaperedTentacle(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    cx1: number,
    cy1: number,
    cx2: number,
    cy2: number,
    x1: number,
    y1: number,
    baseW: number,
    tipW: number,
    fillColor: string,
    rimColor: string,
    suckerColor: string,
    spiked = true
  ) {
    const segs = 12;
    const pts: Array<{ x: number; y: number; nx: number; ny: number; w: number }> = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const mt = 1 - t;
      const px =
        mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x1;
      const py =
        mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y1;
      const dx =
        3 * mt * mt * (cx1 - x0) + 6 * mt * t * (cx2 - cx1) + 3 * t * t * (x1 - cx2);
      const dy =
        3 * mt * mt * (cy1 - y0) + 6 * mt * t * (cy2 - cy1) + 3 * t * t * (y1 - cy2);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      // Muscular taper with slight swell near the tip claw
      const w = (baseW * (1 - t) + tipW * t) * (t > 0.78 && t < 0.94 ? 1.15 : 1);
      pts.push({ x: px, y: py, nx, ny, w });
    }

    ctx.beginPath();
    ctx.moveTo(pts[0].x + pts[0].nx * pts[0].w * 0.5, pts[0].y + pts[0].ny * pts[0].w * 0.5);
    for (let s = 1; s <= segs; s++) {
      const p = pts[s];
      ctx.lineTo(p.x + p.nx * p.w * 0.5, p.y + p.ny * p.w * 0.5);
    }
    for (let s = segs; s >= 0; s--) {
      const p = pts[s];
      ctx.lineTo(p.x - p.nx * p.w * 0.5, p.y - p.ny * p.w * 0.5);
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Jagged bone/chitin barbs protruding along outer edge
    if (spiked) {
      ctx.fillStyle = '#09040f';
      for (let s = 2; s < segs - 1; s += 2) {
        const p = pts[s];
        const prev = pts[s - 1];
        const tipX = p.x + p.nx * (p.w * 0.5 + 10);
        const tipY = p.y + p.ny * (p.w * 0.5 + 10);
        ctx.beginPath();
        ctx.moveTo(prev.x + prev.nx * prev.w * 0.48, prev.y + prev.ny * prev.w * 0.48);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(p.x + p.nx * p.w * 0.46, p.y + p.ny * p.w * 0.46);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Eerie bioluminescent suckers running down the underside ridge
    ctx.fillStyle = suckerColor;
    for (let s = 2; s < segs; s += 2) {
      const p = pts[s];
      const sr = Math.max(1.8, p.w * 0.17);
      ctx.beginPath();
      ctx.arc(p.x - p.nx * p.w * 0.22, p.y - p.ny * p.w * 0.22, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderKrakenAttackTentacles(
    ctx: CanvasRenderingContext2D,
    shakeX: number,
    shakeY: number
  ) {
    if (this.worldBossPhaseState === 'SUBMERGED') return;
    const kraken = this.worldBossEnemies.find((e) => e.kind === 'world_boss_kraken');
    if (!kraken) return;
    const ksc = this.worldToScreen(kraken.x, kraken.y);
    const bx = ksc.x + shakeX;
    let by = ksc.y + shakeY;
    if (this.worldBossJumpAnim > 0) {
      const t =
        this.worldBossJumpMode === 'emerge'
          ? 1 - this.worldBossJumpAnim / 0.85
          : this.worldBossJumpAnim / 0.7;
      by -= Math.sin(t * Math.PI) * 165;
    }

    ctx.save();
    // 1. Telegraph windup tentacles — lifting menacingly high directly from the Kraken's own socket!
    for (const tg of this.telegraphs) {
      if (tg.mapId !== 'WORLD_BOSS' || tg.kind !== 'tentacle') continue;
      const idx = tg.tentacleIndex ?? 0;
      const sock = this.getKrakenTentacleSocket(bx, by, idx);
      const tsc = this.worldToScreen(tg.x, tg.y);
      const tx = tsc.x + shakeX;
      const ty = tsc.y + shakeY;
      const p = Math.min(1, tg.age / tg.duration);

      let tipX: number;
      let tipY: number;
      if (p < 0.72) {
        const up = Math.sin((p / 0.72) * Math.PI * 0.5);
        const tremble = Math.sin(this.animTime * 34 + idx) * (4 + up * 6);
        tipX = sock.x + (tx - sock.x) * (0.45 + up * 0.45) + tremble;
        tipY = sock.y + (ty - sock.y) * (0.2 + up * 0.35) - (85 + up * 135);
      } else {
        const drop = (p - 0.72) / 0.28;
        const slamEase = drop * drop * drop;
        const poiseX = sock.x + (tx - sock.x) * 0.9;
        const poiseY = sock.y + (ty - sock.y) * 0.55 - 220;
        tipX = poiseX + (tx - poiseX) * slamEase;
        tipY = poiseY + (ty - poiseY) * slamEase;
      }
      const midX = (sock.x + tipX) * 0.5;
      const midY = Math.min(sock.y, tipY) - 95 * (1 - p * 0.25);

      this.drawTaperedTentacle(
        ctx,
        sock.x,
        sock.y,
        sock.x + (midX - sock.x) * 0.65,
        midY - 35,
        tipX + (midX - tipX) * 0.35,
        midY + 10,
        tipX,
        tipY,
        30,
        10,
        p > 0.72 ? '#581c87' : '#2e1065',
        '#09040f',
        p > 0.72 ? '#fb7185' : '#f43f5e',
        true
      );

      // Glowing spiked impact tip warning glint
      ctx.fillStyle = p > 0.72 ? '#fde047' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 7 + Math.sin(this.animTime * 28) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Slamming / retracting tentacles pinned straight from the Kraken onto the ground crater
    for (const slam of this.worldBossTentacleSlams) {
      const sock = this.getKrakenTentacleSocket(bx, by, slam.tentacleIndex);
      const ssc = this.worldToScreen(slam.x, slam.y);
      const t = Math.min(1, slam.age / slam.maxAge);
      const tx = ssc.x + shakeX;
      const ty = ssc.y + shakeY;

      let curX = tx;
      let curY = ty;
      let arch = 105;
      if (t > 0.32) {
        const ret = (t - 0.32) / 0.68;
        const ease = ret * ret;
        curX = tx + (sock.x + Math.cos(sock.angle) * 110 - tx) * ease;
        curY = ty + (sock.y + Math.sin(sock.angle) * 80 - ty) * ease;
        arch = 105 * (1 - ease * 0.6);
      }
      const midX = (sock.x + curX) * 0.5;
      const midY = (sock.y + curY) * 0.5 - arch;

      this.drawTaperedTentacle(
        ctx,
        sock.x,
        sock.y,
        sock.x + (midX - sock.x) * 0.6,
        midY - 24,
        curX + (midX - curX) * 0.32,
        midY + 12,
        curX,
        curY,
        32,
        12,
        t < 0.2 ? '#701a75' : '#3b0764',
        '#09040f',
        '#22d3ee',
        true
      );
    }
    ctx.restore();
  }

  private renderKrakenSwimmingInWater(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number
  ) {
    const heading = this.worldBossWaterAngle + Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);

    // 1. Massive dark submerged bulk shadow beneath the waves
    const pulse = 0.8 + Math.sin(this.animTime * 6) * 0.14;
    const bulkGrad = ctx.createRadialGradient(-10, 0, 12, -16, 0, 96);
    bulkGrad.addColorStop(0, `rgba(76, 5, 25, ${0.58 * pulse})`);
    bulkGrad.addColorStop(0.55, `rgba(30, 10, 58, ${0.64 * pulse})`);
    bulkGrad.addColorStop(1, 'rgba(9, 13, 28, 0)');
    ctx.fillStyle = bulkGrad;
    ctx.beginPath();
    ctx.ellipse(-18, 0, 108, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Frothy white V-wake streaming behind the monster as it slices through the ocean
    const wakeWave = Math.sin(this.animTime * 11) * 5;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.quadraticCurveTo(8, -28 + wakeWave, -110, -58);
    ctx.moveTo(46, 0);
    ctx.quadraticCurveTo(8, 28 - wakeWave, -110, 58);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(-18, -20 - wakeWave * 0.6, -92, -38);
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(-18, 20 + wakeWave * 0.6, -92, 38);
    ctx.stroke();

    // 3. Three giant breaching tentacles thrashing & trailing visibly above the waterline
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(this.animTime * 6.5 + i * 1.9) * 18;
      this.drawTaperedTentacle(
        ctx,
        -12,
        i * 15,
        -48,
        i * 26 + sway * 0.5,
        -88,
        i * 34 - sway * 0.6,
        -122 + Math.abs(i) * 18,
        i * 26 + sway,
        20,
        5,
        i === 0 ? '#3b0764' : '#2e1065',
        '#09040f',
        '#f43f5e',
        true
      );
      // White foam splash ring where each breaching tentacle breaks the surface
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-42 + i * 10, i * 22, 16, 8, i * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Giant breached armored Kraken head / spiky dorsal ridge cutting through the waves
    ctx.fillStyle = '#140826';
    ctx.strokeStyle = '#09040f';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(54, 0);
    ctx.quadraticCurveTo(32, -34, -18, -32);
    ctx.lineTo(-42, -16);
    ctx.lineTo(-32, 0);
    ctx.lineTo(-42, 16);
    ctx.lineTo(-18, 32);
    ctx.quadraticCurveTo(32, 34, 54, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Jagged crimson-tipped dorsal spines along its breaching back
    for (let s = 0; s < 3; s++) {
      const sx = 28 - s * 22;
      ctx.fillStyle = '#4c0519';
      ctx.beginPath();
      ctx.moveTo(sx + 8, 0);
      ctx.lineTo(sx - 6, -12 + Math.sin(this.animTime * 9 + s) * 2);
      ctx.lineTo(sx - 12, 0);
      ctx.lineTo(sx - 6, 12 + Math.sin(this.animTime * 9 + s) * 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Sinister glowing fiery-crimson eyes piercing right above the ocean surface
    for (const ey of [-14, 14]) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(26, ey, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(28, ey, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Churning bow wave right in front of its snout
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(38, 0, 24 + Math.sin(this.animTime * 12) * 3, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    ctx.restore();

    // Subtle sinister label above the swimming beast
    this.drawOutlinedText(
      ctx,
      'ABYSSAL KRAKEN',
      x,
      y - 46,
      '#fb7185',
      'bold 10px ui-monospace, monospace',
      'center',
      3
    );
  }

  private renderWorldBossKraken(
    ctx: CanvasRenderingContext2D,
    e: EnemyEntity,
    shakeX: number,
    shakeY: number
  ) {
    const sc = this.worldToScreen(e.x, e.y);
    const x = sc.x + shakeX;
    let y = sc.y + shakeY;

    // Dramatic jump arc when plunging into or bursting out of the ocean!
    if (this.worldBossJumpAnim > 0) {
      const t =
        this.worldBossJumpMode === 'emerge'
          ? 1 - this.worldBossJumpAnim / 0.85
          : this.worldBossJumpAnim / 0.7;
      y -= Math.sin(t * Math.PI) * 165;
    }

    if (this.worldBossPhaseState === 'SUBMERGED') {
      this.renderKrakenSwimmingInWater(ctx, x, y);
      return;
    }

    ctx.save();
    const isDazed = this.worldBossPhaseState === 'DAZED';
    const breathe = isDazed ? -8 : Math.sin(this.animTime * 3.1) * 5;
    const hit = e.hitFlashTimer > 0;

    // 1. Huge swirling abyssal dread aura beneath the colossal Kraken
    const auraPulse = 0.82 + Math.sin(this.animTime * 4.5) * 0.16;
    const auraGrad = ctx.createRadialGradient(x, sc.y + 38 + shakeY, 16, x, sc.y + 38 + shakeY, 128);
    if (isDazed) {
      auraGrad.addColorStop(0, `rgba(250, 204, 21, ${0.42 * auraPulse})`);
      auraGrad.addColorStop(0.55, `rgba(161, 98, 7, ${0.22 * auraPulse})`);
      auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      auraGrad.addColorStop(0, `rgba(76, 5, 25, ${0.58 * auraPulse})`);
      auraGrad.addColorStop(0.55, `rgba(59, 7, 100, ${0.42 * auraPulse})`);
      auraGrad.addColorStop(1, 'rgba(9, 4, 15, 0)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.ellipse(x, sc.y + 42 + shakeY, 130, 50, 0, 0, Math.PI * 2);
    ctx.fill();

    // Determine which tentacle sockets are currently lifted/slamming so we don't duplicate them
    const activeSockets = new Set<number>();
    for (const tg of this.telegraphs) {
      if (tg.mapId === 'WORLD_BOSS' && tg.kind === 'tentacle' && tg.tentacleIndex !== undefined) {
        activeSockets.add(tg.tentacleIndex);
      }
    }
    for (const sl of this.worldBossTentacleSlams) {
      activeSockets.add(sl.tentacleIndex);
    }

    // 2. Massive Tapered Spiked Idle Tentacles (10 sockets, back limbs first, skipping busy attacking limbs)
    const drawTentacle = (i: number) => {
      if (activeSockets.has(i)) return;
      const sock = this.getKrakenTentacleSocket(x, y, i);
      const baseAng = sock.angle + (isDazed ? 0.14 : Math.sin(this.animTime * 1.5 + i) * 0.08);
      const wave = isDazed
        ? Math.sin(this.animTime * 2 + i) * 6
        : Math.sin(this.animTime * 4.4 + i * 1.35) * 26;
      const len = i % 2 === 0 ? 156 : 132;
      const c1x = x + Math.cos(baseAng) * (len * 0.42) - Math.sin(baseAng) * wave * 0.65;
      const c1y = y + Math.sin(baseAng) * (len * 0.34) + Math.cos(baseAng) * wave * 0.5 + 10;
      const c2x = x + Math.cos(baseAng) * (len * 0.78) + Math.sin(baseAng) * wave * 0.9;
      const c2y = y + Math.sin(baseAng) * (len * 0.58) - Math.cos(baseAng) * wave * 0.65 + 22;
      const tipX = x + Math.cos(baseAng) * len + Math.sin(baseAng) * wave * 0.6;
      const tipY = y + Math.sin(baseAng) * (len * 0.72) + 26;

      this.drawTaperedTentacle(
        ctx,
        sock.x,
        sock.y,
        c1x,
        c1y,
        c2x,
        c2y,
        tipX,
        tipY,
        28,
        5,
        hit ? '#f5d0fe' : isDazed ? '#6b21a8' : i % 2 === 0 ? '#1e0b36' : '#3b0764',
        '#09040f',
        isDazed ? '#fde047' : i % 2 === 0 ? '#f43f5e' : '#22d3ee',
        true
      );
    };

    for (let i = 0; i < 10; i++) {
      if (Math.sin((i / 10) * Math.PI * 2) < 0) drawTentacle(i);
    }

    // 3. Sweeping Armored Mantle Horns / Dorsal Wing-Fins (adds huge terrifying silhouette!)
    const hornColor = hit ? '#ffffff' : isDazed ? '#581c87' : '#2a0826';
    for (const side of [-1, 1]) {
      ctx.fillStyle = hornColor;
      ctx.strokeStyle = '#09040f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + side * 32, y - 54 + breathe);
      ctx.quadraticCurveTo(x + side * 102, y - 108 + breathe, x + side * 116, y - 48 + breathe);
      ctx.quadraticCurveTo(x + side * 88, y - 58 + breathe, x + side * 56, y - 14 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Secondary upper jagged horn spike
      ctx.fillStyle = hit ? '#fecdd3' : '#4c0519';
      ctx.beginPath();
      ctx.moveTo(x + side * 26, y - 76 + breathe);
      ctx.lineTo(x + side * 72, y - 126 + breathe);
      ctx.lineTo(x + side * 54, y - 62 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 4. Towering Armored Eldritch Kraken Mantle / Head
    const headGrad = ctx.createRadialGradient(x - 14, y - 68 + breathe, 10, x, y - 30 + breathe, 98);
    if (hit) {
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(1, '#fecdd3');
    } else if (isDazed) {
      headGrad.addColorStop(0, '#a855f7');
      headGrad.addColorStop(0.55, '#4c1d95');
      headGrad.addColorStop(1, '#120821');
    } else {
      headGrad.addColorStop(0, '#701a75');
      headGrad.addColorStop(0.38, '#2e1065');
      headGrad.addColorStop(0.75, '#190524');
      headGrad.addColorStop(1, '#09040f');
    }
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = '#09040f';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 118 + breathe);
    ctx.bezierCurveTo(x + 68, y - 106 + breathe, x + 82, y - 36 + breathe, x + 64, y + 18 + breathe);
    ctx.quadraticCurveTo(x, y + 42 + breathe, x - 64, y + 18 + breathe);
    ctx.bezierCurveTo(x - 82, y - 36 + breathe, x - 68, y - 106 + breathe, x, y - 118 + breathe);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Overlapping forehead carapace ridge plates
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.38)';
    ctx.lineWidth = 2.2;
    for (let r = 0; r < 3; r++) {
      const ry = y - 82 + r * 18 + breathe;
      ctx.beginPath();
      ctx.moveTo(x - (34 + r * 10), ry - 6);
      ctx.quadraticCurveTo(x, ry + 14, x + (34 + r * 10), ry - 6);
      ctx.stroke();
    }

    // Glowing cracked abyssal vein runes along the brow
    ctx.strokeStyle = isDazed ? '#fde047' : '#fb7185';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 104 + breathe);
    ctx.lineTo(x - 6, y - 78 + breathe);
    ctx.lineTo(x + 5, y - 58 + breathe);
    ctx.lineTo(x, y - 42 + breathe);
    ctx.stroke();

    // 5. Gaping Toothed Abyssal Beak / Maw glowing from deep within
    const jawOpen = isDazed ? 24 : 18 + Math.sin(this.animTime * 5.2) * 5;
    ctx.fillStyle = '#050108';
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + 14 + breathe, 28, jawOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eerie furnace glow deep inside the throat
    const mawGrad = ctx.createRadialGradient(x, y + 14 + breathe, 2, x, y + 14 + breathe, 22);
    mawGrad.addColorStop(0, isDazed ? 'rgba(250,204,21,0.55)' : 'rgba(244,63,94,0.65)');
    mawGrad.addColorStop(1, 'rgba(5,1,8,0)');
    ctx.fillStyle = mawGrad;
    ctx.beginPath();
    ctx.ellipse(x, y + 14 + breathe, 24, jawOpen * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Razor-sharp curved white/bone fangs lining upper & lower jaws
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#09040f';
    ctx.lineWidth = 1.5;
    for (let f = -3; f <= 3; f++) {
      const fx = x + f * 7;
      const fangLen = f === 0 || Math.abs(f) === 2 ? 12 : 8;
      // Upper fang
      ctx.beginPath();
      ctx.moveTo(fx - 3.5, y + 14 - jawOpen + 3 + breathe);
      ctx.lineTo(fx, y + 14 - jawOpen + 3 + fangLen + breathe);
      ctx.lineTo(fx + 3.5, y + 14 - jawOpen + 3 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lower fang
      ctx.beginPath();
      ctx.moveTo(fx - 3, y + 14 + jawOpen - 3 + breathe);
      ctx.lineTo(fx, y + 14 + jawOpen - 3 - (fangLen - 2) + breathe);
      ctx.lineTo(fx + 3, y + 14 + jawOpen - 3 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 6. Terrifying Sunken Eye Sockets & Fiery-Crimson Slit Eyes + Smaller Side Eyes
    for (const side of [-1, 1]) {
      const ex = x + side * 26;
      const ey = y - 22 + breathe;
      if (isDazed) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(ex - 12, ey - 12);
        ctx.lineTo(ex + 12, ey + 12);
        ctx.moveTo(ex + 12, ey - 12);
        ctx.lineTo(ex - 12, ey + 12);
        ctx.stroke();
      } else {
        // Sunken black socket with angry angled V-scowl
        ctx.fillStyle = '#050108';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 17, 11, side * -0.34, 0, Math.PI * 2);
        ctx.fill();

        // Hellfire crimson-orange iris
        const eyeGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, 13);
        eyeGrad.addColorStop(0, '#fef08a');
        eyeGrad.addColorStop(0.45, '#ef4444');
        eyeGrad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = eyeGrad;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 12.5, 7.5, side * -0.34, 0, Math.PI * 2);
        ctx.fill();

        // Razor vertical slit pupil
        ctx.fillStyle = '#050108';
        ctx.fillRect(ex - 2.2, ey - 7, 4.4, 14);

        // Heavy overhanging angry brow ridge
        ctx.strokeStyle = '#09040f';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ex + side * 18, ey - 12);
        ctx.lineTo(ex - side * 16, ey + 2);
        ctx.stroke();

        // Secondary smaller eldritch outer eye
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex + side * 20, ey - 14, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#050108';
        ctx.fillRect(ex + side * 20 - 1, ey - 17, 2, 6);
      }
    }

    // Front foreground tentacles drawn last for true 3D depth!
    for (let i = 0; i < 10; i++) {
      if (Math.sin((i / 10) * Math.PI * 2) >= 0) drawTentacle(i);
    }

    // Orbiting Golden Stars when DAZED!
    if (isDazed) {
      for (let i = 0; i < 5; i++) {
        const sa = this.animTime * 4.5 + (i * Math.PI * 2) / 5;
        const sx2 = x + Math.cos(sa) * 66;
        const sy2 = y - 122 + Math.sin(sa) * 16;
        this.drawOutlinedText(ctx, '★', sx2, sy2, '#fde047', 'bold 20px sans-serif');
      }
      this.drawOutlinedText(
        ctx,
        'DAZED! 2X CRIT DAMAGE!',
        x,
        y - 142,
        '#facc15',
        'bold 13px ui-monospace, monospace',
        'center',
        4
      );
    }

    ctx.restore();
  }

  private renderWorldBossGateIndicator(ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (this.phase !== 'PLAYING') return;
    let targetX = 0;
    let targetY = 0;
    let label = '';
    let color = '#e879f9';

    if (this.activeMap.id === 'REALM' && this.realmMap.worldBossGate) {
      const wb = this.computeWorldBossHudState();
      targetX = this.realmMap.worldBossGate.x;
      targetY = this.realmMap.worldBossGate.y;
      const meters = Math.max(1, Math.round(Math.hypot(targetX - this.px, targetY - this.py) / TILE_SIZE));
      if (meters <= 4) return;
      label = wb.gateOpen
        ? `WORLD BOSS GATE OPEN (${meters}m)`
        : wb.phase === 'GATE_WAIT'
        ? `WAIT AT BOSS GATE (${meters}m)`
        : `WORLD BOSS GATE (${meters}m)`;
      color = wb.gateOpen ? '#38bdf8' : '#e879f9';
    } else if (
      this.activeMap.id === 'WORLD_BOSS' &&
      this.worldBossPhaseState === 'SUBMERGED'
    ) {
      const kraken = this.worldBossEnemies.find((e) => e.kind === 'world_boss_kraken');
      if (!kraken) return;
      const sc = this.worldToScreen(kraken.x, kraken.y);
      if (sc.x >= 40 && sc.x <= w - 40 && sc.y >= 40 && sc.y <= h - 40) return;
      targetX = kraken.x;
      targetY = kraken.y;
      label = 'KRAKEN IN WATER';
      color = '#fb7185';
    } else if (
      this.activeMap.id === 'WORLD_BOSS' &&
      !this.worldBossBossSpawned &&
      !this.worldBossDefeated &&
      Math.floor(this.py / TILE_SIZE) > 45
    ) {
      targetX = 55.5 * TILE_SIZE;
      targetY = 44.5 * TILE_SIZE;
      const meters = Math.max(1, Math.round(Math.hypot(targetX - this.px, targetY - this.py) / TILE_SIZE));
      label = `ARENA ENTRANCE (${meters}m)`;
      color = '#facc15';
    } else {
      return;
    }

    const sc = this.worldToScreen(targetX, targetY);
    if (sc.x >= 44 && sc.x <= w - 44 && sc.y >= 44 && sc.y <= h - 44) {
      // On-screen bobbing downward pointer right above the entrance
      const bob = Math.sin(this.animTime * 6) * 5;
      this.drawOutlinedText(ctx, '▼', sc.x, sc.y - 116 + bob, color, 'bold 18px sans-serif', 'center', 3.5);
      return;
    }

    const psc = this.worldToScreen(this.px, this.py);
    const minX = 42;
    const maxX = Math.max(minX + 1, w - 42);
    const minY = 58;
    const maxY = Math.max(minY + 1, h - 46);
    const dx = sc.x - psc.x;
    const dy = sc.y - psc.y;
    const ang = Math.atan2(dy, dx);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const tx = Math.abs(cos) > 1e-4 ? ((cos > 0 ? maxX : minX) - psc.x) / cos : Infinity;
    const ty = Math.abs(sin) > 1e-4 ? ((sin > 0 ? maxY : minY) - psc.y) / sin : Infinity;
    const t = Math.min(tx > 0 ? tx : Infinity, ty > 0 ? ty : Infinity);
    const ax = Number.isFinite(t) ? Math.max(minX, Math.min(maxX, psc.x + cos * t)) : maxX;
    const ay = Number.isFinite(t) ? Math.max(minY, Math.min(maxY, psc.y + sin * t)) : maxY;

    ctx.save();
    ctx.translate(Math.round(ax), Math.round(ay));
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -7.5);
    ctx.lineTo(-3.5, 0);
    ctx.lineTo(-7, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    let align: CanvasTextAlign = 'center';
    let lx = ax;
    let ly = ay;
    if (ax <= minX + 20) {
      align = 'left';
      lx = ax + 15;
      ly = ay + 4;
    } else if (ax >= maxX - 20) {
      align = 'right';
      lx = ax - 15;
      ly = ay + 4;
    } else if (ay <= minY + 20) {
      align = 'center';
      ly = ay + 22;
    } else {
      align = 'center';
      ly = ay - 14;
    }
    this.drawOutlinedText(ctx, label, lx, Math.max(18, Math.min(h - 12, ly)), color, 'bold 11px ui-monospace, monospace', align, 3.4);
  }
}
