export type GamePhase = 'TITLE' | 'PLAYING' | 'DEAD';

export type ZoneId = 'TUTORIAL' | 'NEXUS' | 'BEACH' | 'LOWLANDS' | 'HIGHLANDS' | 'GODLANDS';

export type ClassId = 'wizard' | 'archer' | 'knight' | 'priest' | 'rogue' | 'necromancer';

export type ItemCategory = 'weapon' | 'ability' | 'armor' | 'neck' | 'ring' | 'consumable';

export type WeaponKind = 'staff' | 'bow' | 'sword' | 'wand' | 'dagger';
export type ArmorKind = 'robe' | 'leather' | 'heavy';
export type AbilityKind = 'spell' | 'quiver' | 'shield' | 'tome' | 'cloak' | 'skull';

export type BagTier = 'brown' | 'purple' | 'blue' | 'crimson' | 'gold';

export interface CharacterStats {
  maxHp: number;
  maxMp: number;
  att: number;
  def: number;
  spd: number;
  dex: number;
  vit: number;
  wis: number;
}

export interface ClassDefinition {
  id: ClassId;
  name: string;
  role: string;
  weaponKind: WeaponKind;
  armorKind: ArmorKind;
  abilityKind: AbilityKind;
  abilityName: string;
  abilityDesc: string;
  weaponDesc: string;
  spritePrefix: string;
  accentColor: string;
  prestigeName: string;
  prestigeRole: string;
  prestigeAccentColor: string;
  startingStats: CharacterStats;
  starterWeaponId: string;
  starterAbilityId: string;
  starterArmorId: string;
}

export interface ItemStatBonuses {
  maxHp?: number;
  maxMp?: number;
  att?: number;
  def?: number;
  spd?: number;
  dex?: number;
  vit?: number;
  wis?: number;
}

export type CrateTierId = 'cove' | 'crypt' | 'lair' | 'forge' | 'sanctum';

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  tier: string; // 'T0'..'T8', 'R', 'UR', 'MR', 'G', 'POT', or 'KEY'
  spriteId: string;
  description: string;
  weaponKind?: WeaponKind;
  armorKind?: ArmorKind;
  abilityKind?: AbilityKind;
  dungeonId?: MapId;
  keyKind?: 'dungeon' | 'raid' | 'crate';
  crateId?: CrateTierId;
  // Weapon stats
  minDmg?: number;
  maxDmg?: number;
  range?: number; // in tiles
  projectileSpeed?: number; // tiles/sec
  rateOfFire?: number; // multiplier (1.0 = normal)
  projectileColor?: string;
  // Ability stats
  mpCost?: number;
  spellMinDmg?: number;
  spellMaxDmg?: number;
  spellProjectiles?: number;
  spellColor?: string;
  healAmount?: number;
  cloakDuration?: number;
  // Equipment bonuses
  bonuses?: ItemStatBonuses;
  // Consumable effects
  healHp?: number;
  healMp?: number;
  permanentStat?: keyof CharacterStats;
  permanentAmount?: number;
  goldMin?: number;
  goldMax?: number;
  fameBonus?: number;
  goldValue?: number;
  isPetEgg?: boolean;
  petId?: string;
}

export interface EquipmentLoadout {
  weapon: ItemDefinition | null;
  ability: ItemDefinition | null;
  armor: ItemDefinition | null;
  neck: ItemDefinition | null;
  ring: ItemDefinition | null;
}

export type EnemyKind =
  | 'slime'
  | 'tutorial_elite'
  | 'tutorial_boss'
  | 'pirate'
  | 'crab'
  | 'goblin'
  | 'mage'
  | 'ent'
  | 'minotaur'
  | 'medusa'
  | 'beholder'
  | 'ghost_god'
  | 'cove_deckhand'
  | 'cove_captain'
  | 'crypt_skeleton'
  | 'crypt_lich'
  | 'lair_spider'
  | 'lair_broodmother'
  | 'forge_golem'
  | 'forge_colossus'
  | 'sanctum_acolyte'
  | 'sanctum_archon'
  | 'raid_crimson_guard'
  | 'raid_crimson_overlord'
  | 'mini_octopus'
  | 'world_boss_kraken'
  | 'world_boss_golem'
  | 'golem_minion'
  | 'world_boss_spider'
  | 'spider_minion'
  | 'dummy';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  zone: ZoneId;
  x: number; // world pixels
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  def: number;
  xp: number;
  speed: number;
  aggroRange: number;
  spriteId: string;
  facing: number; // -1 left, 1 right
  aiTimer: number;
  fireTimer: number;
  patternStep: number;
  hitFlashTimer: number;
  homeX: number;
  homeY: number;
  isGod: boolean;
  isElder?: boolean;
  isFortressGuard?: boolean;
  fortressName?: string;
  isDungeonBoss?: boolean;
  dungeonId?: MapId;
  dmgScale?: number;
  isDummy?: boolean;
  castPhase?: 'idle' | 'windup' | 'throw';
  castTimer?: number;
  castDuration?: number;
  castTargetAngle?: number;
}

export interface WorldChest {
  id: number;
  mapId: MapId;
  zone: ZoneId;
  x: number;
  y: number;
  kind: 'world' | 'boss';
  dungeonId?: MapId;
  minGold: number;
  maxGold: number;
  opened: boolean;
  locked?: boolean;
  respawnAtMs: number;
  ttl?: number;
  label: string;
}

export interface BreakableWall {
  id: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  floorTile: number;
  spriteId: string;
  broken: boolean;
  hintText?: string;
}

export interface DungeonDoor {
  id: string;
  x: number;
  y: number;
  dungeonMapId: MapId;
  label: string;
  biomeZone: ZoneId;
  keyItemId: string;
  keyName: string;
  spriteId: string;
  openedUntilMs: number;
  recommendedLevel: number;
}

export interface GroundTelegraph {
  id: number;
  mapId: MapId;
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
  damage: number;
  color: string;
  kind: 'meteor' | 'shockwave' | 'poison' | 'void' | 'tentacle' | 'web' | 'anvil' | 'slam' | 'colosseum_slam';
  burstCount?: number;
  burstSpeed?: number;
  sourceName?: string;
  tentacleIndex?: number;
}

export interface FortressInfo {
  name: string;
  cx: number; // tile x
  cy: number; // tile y
  halfSize: number; // half width in tiles
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseAngle: number;
  speed: number;
  age: number;
  maxAge: number;
  damage: number;
  radius: number;
  color: string;
  spriteId: string;
  waveAmp?: number;
  waveFreq?: number;
  wavePhase?: number;
  piercing?: boolean;
  hitIds?: Set<number>;
  isBomb?: boolean;
  bombTargetX?: number;
  bombTargetY?: number;
  bombFuse?: number;
  bombSubDmg?: number;
  isHazardBomb?: boolean;
  hazardKind?: 'fire' | 'poison' | 'void' | 'web';
  hazardRadius?: number;
  hazardDuration?: number;
  hazardDamage?: number;
  isWeb?: boolean;
  slowDuration?: number;
  visualOnly?: boolean;
  sourceName?: string;
}

export interface LootBagEntity {
  id: number;
  tier: BagTier;
  x: number;
  y: number;
  items: (ItemDefinition | null)[];
  ttl: number; // seconds remaining (starts at 30)
  maxTtl: number;
  nearbyBagCount?: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  scale?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  maxAge: number;
}

export interface GraveMarker {
  x: number;
  y: number;
  level: number;
  name: string;
}

export interface QuestRecord {
  questId: string;
  progress: Record<string, number>;
  acceptedAtMs: number;
}

export interface CharacterQuestState {
  active: QuestRecord[];
  completedIds: string[];
  repeatCount?: number;
}

export interface SavedCharacter {
  id: string;
  username: string;
  classId: ClassId;
  level: number;
  xp: number;
  totalXp: number;
  fame: number;
  kills: number;
  godKills: number;
  highestZone: ZoneId;
  timeAlive: number;
  tutorialCleared: boolean;
  baseStats: CharacterStats;
  equipmentIds: {
    weapon: string | null;
    ability: string | null;
    armor: string | null;
    neck?: string | null;
    ring: string | null;
  };
  inventoryIds: (string | null)[];
  hpPotions: number;
  mpPotions: number;
  famePenalty?: number;
  prestiged?: boolean;
  questState?: CharacterQuestState;
  createdAt: number;
}

export type MapId =
  | 'TUTORIAL'
  | 'NEXUS'
  | 'REALM'
  | 'VAULT'
  | 'AUCTION'
  | 'BANK'
  | 'HOUSING'
  | 'PROFESSIONS'
  | 'CASINO'
  | 'DUNGEON_COVE'
  | 'DUNGEON_CRYPT'
  | 'DUNGEON_LAIR'
  | 'DUNGEON_FORGE'
  | 'DUNGEON_SANCTUM'
  | 'RAID_CITADEL'
  | 'WORLD_BOSS';

export type WorldBossId = 'kraken' | 'iron_golem' | 'giant_spider';

export type WorldBossPhase =
  | 'COUNTDOWN'
  | 'GATE_WAIT'
  | 'BRIDGE_OPEN'
  | 'ARENA_COUNTDOWN'
  | 'FIGHT_NORMAL'
  | 'FIGHT_DAZED'
  | 'FIGHT_SUBMERGED'
  | 'FIGHT_SHIELDED'
  | 'FIGHT_ENRAGED'
  | 'DEFEATED';

export interface WorldBossScheduleState {
  overrideMode?: 'AUTO' | 'GATE_WAIT' | 'BRIDGE_OPEN' | 'ARENA_COUNTDOWN';
  activeBossId?: WorldBossId;
  lastCycleKey?: string;
  cycleKey?: string;
  phaseStartedAtMs?: number;
  phaseEndsAtMs?: number;
  arenaLocked?: boolean;
  arenaCountdownEndsAtMs?: number;
  bossSpawned?: boolean;
  bossDefeated?: boolean;
  bossHp?: number;
  bossMaxHp?: number;
  bossPhaseState?: string;
  minionAliveCount?: number;
  defeatedMinionIds?: number[];
  entranceClosed?: boolean;
  entranceClosesAtMs?: number;
  arenaOpensAtMs?: number;
  arenaLocksAtMs?: number;
  arenaStage?: 'minions' | 'waiting_to_open' | 'open_rush' | 'locked';
  arenaPlayerCount?: number;
  updatedAtMs?: number;
}

export interface SharedInstanceState {
  mapId: MapId;
  seed: number;
  instanceId: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossDefeated?: boolean;
  chestOpened?: boolean;
  defeatedEnemyIds?: number[];
  exitPortal?: { x: number; y: number } | null;
  updatedAtMs: number;
}

export interface WorldBossHudState {
  phase: WorldBossPhase;
  activeBossId?: WorldBossId;
  timerLabel: string;
  secondsRemaining: number;
  gateOpen: boolean;
  arenaGateClosed: boolean;
  showBossBar: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  arenaCountdownSec: number;
  dazedRemainingSec: number;
  miniOctopusesLeft: number;
  minionStatusLabel?: string;
}

export interface NearbyInteractable {
  kind: 'portal' | 'npc' | 'chest' | 'door' | 'key' | 'node';
  id: string;
  label: string;
  prompt: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  zone: ZoneId;
  mapId: MapId;
  roomLabel: string;
  regionLabel: string;
  activeCharacterId: string | null;
  username: string;
  gold: number;
  classId: ClassId;
  className: string;
  level: number;
  xp: number;
  xpToNext: number;
  fame: number;
  bestFame: number;
  hp: number;
  mp: number;
  baseStats: CharacterStats;
  totalStats: CharacterStats;
  equipment: EquipmentLoadout;
  inventory: (ItemDefinition | null)[];
  hpPotions: number;
  mpPotions: number;
  maxPotions: number;
  nearbyBag: LootBagEntity | null;
  nearPortal: boolean;
  nearbyInteractable: NearbyInteractable | null;
  kills: number;
  godKills: number;
  cameraAngleDeg: number;
  offCenterCamera: boolean;
  autoFire: boolean;
  muted: boolean;
  highestZone: ZoneId;
  tutorialCleared: boolean;
  tutorialHint: string;
  cloaked: boolean;
  webbed?: boolean;
  poisoned?: boolean;
  poisonSeconds?: number;
  prestiged?: boolean;
  remoteVitals: RemotePlayerVitals[];
  worldBoss: WorldBossHudState;
  keyPouch: (ItemDefinition | null)[];
  equippedPetId: string | null;
  questState: CharacterQuestState;
}

export interface RemotePlayerVitals {
  uid: string;
  username: string;
  classId: ClassId;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  zone: string;
  region?: string;
  x: number;
  y: number;
}

export interface DeathSummary {
  username: string;
  className: string;
  classId: ClassId;
  level: number;
  fame: number;
  bestFame: number;
  isNewRecord: boolean;
  kills: number;
  godKills: number;
  killedBy: string;
  zone: ZoneId;
  highestZone: ZoneId;
  timeAliveSec: number;
  fameLost: number;
  fameLostPct: number;
  lostPrestige: boolean;
  itemsLostCount: number;
  tutorialCleared: boolean;
}

export type AuctionDurationHours = 2 | 8 | 24;
export type AuctionStatus = 'active' | 'sold' | 'cancelled' | 'expired';

export interface AuctionListing {
  id: string;
  sellerId: string;
  sellerName: string;
  itemId: string;
  itemName: string;
  category: ItemCategory;
  tier: string;
  usableClasses: ClassId[];
  startingBid: number;
  currentBid: number;
  buyoutPrice: number | null;
  highestBidderId: string | null;
  highestBidderName: string | null;
  durationHours: AuctionDurationHours;
  status: AuctionStatus;
  sellerClaimed: boolean;
  bidderClaimed: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface AuctionRefund {
  id: string;
  auctionId: string;
  recipientId: string;
  amount: number;
  itemName: string;
  claimed: boolean;
  createdAtMs: number;
}

export type PlayerRole = 'admin' | 'vip' | 'player';

export interface RoomPlayerEntry {
  peerId: string;
  uid: string;
  username: string;
  zone: string;
  region: string;
  tx: number;
  ty: number;
  role: PlayerRole;
  level?: number;
  classId?: ClassId;
  gold?: number;
  profs?: string;
  prestiged?: boolean;
  updatedAt: number;
}

export type MaterialId =
  | 'timber'
  | 'stone'
  | 'iron_ore'
  | 'arcane_dust'
  | 'boss_core'
  | 'wild_berry'
  | 'sun_berry'
  | 'moon_berry'
  | 'oak_plank'
  | 'iron_ingot'
  | 'enchant_scroll';

export type MaterialsSatchel = Record<MaterialId, number>;

export type ProfessionId = 'mining' | 'woodcutting' | 'enchanting' | 'smithing' | 'fishing';

export interface ProfessionProgress {
  unlocked: boolean;
  tier: number; // 0 = locked, 1..4 = Trainer Rank Tiers
  level: number;
  xp: number;
  unlockedRecipes: string[];
}

export type ProfessionsState = Record<ProfessionId, ProfessionProgress>;

export type GatherNodeKind =
  | 'berry_wild'
  | 'berry_sun'
  | 'berry_moon'
  | 'tree_oak'
  | 'ore_stone'
  | 'ore_iron'
  | 'ore_arcane';

export interface WorldGatherNode {
  id: number;
  kind: GatherNodeKind;
  x: number;
  y: number;
  zone: ZoneId;
  spriteId: string;
  label: string;
  depletedUntilMs: number;
}

export interface FloorKeyDrop {
  id: number;
  mapId: MapId;
  x: number;
  y: number;
  item: ItemDefinition;
  ttl: number;
}

export interface FloorHazardZone {
  id: number;
  mapId: MapId;
  x: number;
  y: number;
  radius: number;
  damage: number;
  kind: 'fire' | 'poison' | 'void' | 'web';
  color: string;
  age: number;
  maxAge: number;
  tickTimer: number;
  sourceName?: string;
}

export interface PeerStatePayload {
  uid?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  mp?: number;
  maxMp?: number;
  class: ClassId;
  username: string;
  zone: string;
  region?: string;
  timestamp: number;
  isAdmin?: boolean;
  prestiged?: boolean;
  armorGlowTier?: 'R' | 'UR' | 'MR' | 'G' | null;
}

export type WorldSyncEvent =
  | {
      kind: 'world_event';
      type: 'door_relocated';
      removedDoorId: string;
      newDoor: DungeonDoor;
    }
  | {
      kind: 'world_event';
      type: 'chest_relocated';
      chestId: number;
      opened: boolean;
      respawnAtMs: number;
      x: number;
      y: number;
      zone: ZoneId;
      label: string;
      minGold: number;
      maxGold: number;
    }
  | {
      kind: 'world_event';
      type: 'player_attack';
      uid?: string;
      zone?: MapId;
      projectiles: Array<{
        x: number;
        y: number;
        vx: number;
        vy: number;
        baseAngle: number;
        speed: number;
        maxAge: number;
        damage: number;
        radius: number;
        color: string;
        spriteId: string;
        piercing?: boolean;
        waveAmp?: number;
        waveFreq?: number;
        wavePhase?: number;
      }>;
    }
  | {
      kind: 'world_event';
      type: 'world_boss_sync';
      action:
        | 'arena_lock'
        | 'boss_spawn'
        | 'boss_defeated'
        | 'boss_damage'
        | 'minion_damage'
        | 'mini_kill'
        | 'minion_wave'
        | 'phase_change'
        | 'rotate_boss'
        | 'reset';
      uid?: string;
      bossId?: WorldBossId;
      cycleKey?: string;
      damage?: number;
      bossHp?: number;
      bossMaxHp?: number;
      enemyId?: number;
      enemyHp?: number;
      minionIds?: number[];
      bossPhase?: WorldBossPhase | string;
      arenaCountdownSec?: number;
      arenaPlayerCount?: number;
    }
  | {
      kind: 'world_event';
      type: 'instance_sync';
      mapId: MapId;
      action: 'open' | 'enemy_damage' | 'enemy_kill' | 'boss_defeated' | 'chest_opened' | 'reset';
      uid?: string;
      instanceId?: string;
      seed?: number;
      enemyId?: number;
      hp?: number;
      maxHp?: number;
      exitPortal?: { x: number; y: number } | null;
    };

export interface FriendEntry {
  uid: string;
  username: string;
  role: PlayerRole;
  addedAtMs: number;
}

export interface BlockedPlayerEntry {
  uid: string;
  username: string;
  blockedAtMs: number;
}

export type GroupType = 'party' | 'raid';

export interface GroupMember {
  uid: string;
  username: string;
  role: PlayerRole;
  classId: ClassId;
}

export interface PlayerGroup {
  id: string;
  type: GroupType;
  leaderUid: string;
  leaderName: string;
  memberUids: string[];
  members: GroupMember[];
  createdAtMs: number;
}

export interface GroupInvite {
  id: string;
  groupId: string;
  groupType: GroupType;
  fromUid: string;
  fromUsername: string;
  fromRole: PlayerRole;
  toUid: string;
  toUsername: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export type ChatTab = 'world' | 'game' | 'party' | 'raid' | 'trade';
export type ChatChannel = ChatTab | 'announcement' | 'collection';

export interface FriendRequest {
  id: string;
  participants: string[];
  fromUid: string;
  fromUsername: string;
  fromRole: PlayerRole;
  toUid: string;
  toUsername: string;
  toRole: PlayerRole;
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export interface SocialSettings {
  uid: string;
  allowTrades: boolean;
  allowWhispers: boolean;
}

export interface ChatMessageEntry {
  id: string;
  channel: ChatChannel;
  senderUid: string;
  senderName: string;
  senderRole: PlayerRole;
  text: string;
  color?: string;
  whisperPeerUid?: string;
  whisperPeerName?: string;
  isWhisper?: boolean;
  createdAtMs: number;
}

export interface WhisperEntry {
  id: string;
  participants: string[];
  fromUid: string;
  fromUsername: string;
  fromRole: PlayerRole;
  toUid: string;
  toUsername: string;
  text: string;
  createdAtMs: number;
}

export type TradeStatus = 'pending' | 'active' | 'completed' | 'cancelled' | 'declined';

export interface TradeSession {
  id: string;
  participantUids: string[];
  fromUid: string;
  fromUsername: string;
  fromRole: PlayerRole;
  toUid: string;
  toUsername: string;
  toRole: PlayerRole;
  status: TradeStatus;
  fromOfferSlots: number[];
  fromOfferItemIds: string[];
  fromOfferGold: number;
  toOfferSlots: number[];
  toOfferItemIds: string[];
  toOfferGold: number;
  fromAccepted: boolean;
  toAccepted: boolean;
  fromApplied: boolean;
  toApplied: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export type LeaderboardFilter =
  | 'fame'
  | 'level'
  | 'gold'
  | 'miningLevel'
  | 'woodcuttingLevel'
  | 'enchantingLevel'
  | 'housingTier';

export interface LeaderboardEntry {
  id: string;
  uid: string;
  characterId: string;
  username: string;
  role: PlayerRole;
  classId: ClassId;
  prestiged: boolean;
  fame: number;
  level: number;
  gold: number;
  miningLevel: number;
  woodcuttingLevel: number;
  enchantingLevel: number;
  housingTier: number;
  updatedAtMs: number;
}
