import { ArrowLeftRight, BookOpen, Crown, Megaphone, Navigation, Shield, Sparkles, Swords, UserMinus, UserPlus, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminToolPanel } from './components/AdminToolPanel';
import { AuctionHouseModal } from './components/AuctionHouseModal';
import { AuthScreen } from './components/AuthScreen';
import { BankModal } from './components/BankModal';
import { ChatBox } from './components/ChatBox';
import { CollectionLogModal } from './components/CollectionLogModal';
import { CrateRoomModal } from './components/CrateRoomModal';
import { DeathModal } from './components/DeathModal';
import { FriendsModal } from './components/FriendsModal';
import { GameHUD } from './components/GameHUD';
import { GroupUnitFrames } from './components/GroupUnitFrames';
import { HousingModal, HousingStationTab } from './components/HousingModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ProfessionHallModal } from './components/ProfessionHallModal';
import { QuickSellModal } from './components/QuickSellModal';
import { QuestLog } from './components/QuestLog';
import { QuestDialogModal } from './components/QuestDialogModal';
import { TUTORIAL_QUEST_ID } from './game/quests';
import { SettingsModal } from './components/SettingsModal';
import { TabPlayerListOverlay } from './components/TabPlayerListOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { TradeModal } from './components/TradeModal';
import { VaultModal } from './components/VaultModal';
import { WorldPlayersModal } from './components/WorldPlayersModal';
import {
  User,
  UserAccountProfile,
  adjustAccountGold,
  adjustMaterialsAndProfessions,
  adminSetHousingTier,
  adminUnlockAllVip,
  auth,
  adminResetPlayerAccount,
  blockPlayer,
  cancelTradeSession,
  claimPendingRefunds,
  completeHousingUpgrade,
  craftRecipeTransaction,
  createCloudCharacter,
  createTradeRequest,
  deleteCloudCharacter,
  ensureUserProfile,
  fetchUserCharacters,
  fetchWorldOnlinePlayers,
  firestoreDatabaseId,
  formatAccountLabel,
  getSocialSettings,
  getUserRole,
  isAdminAccount,
  kickGroupMember,
  leaveOrDisbandGroup,
  lookupPlayerByName,
  markTradeApplied,
  onAuthStateChanged,
  prestigeCloudCharacter,
  purchaseProfessionRecipeBookTransaction,
  registerPlayerDirectory,
  removeFriend,
  removeOfflineGroupMember,
  resetAccountToStarter,
  subscribeUserForceReset,
  transferGroupLeader,
  respondToFriendRequest,
  respondToGroupInvite,
  respondToTradeRequest,
  claimBankInterest,
  depositGoldToBank,
  saveAccountHousingChest,
  saveAccountKeyPouch,
  saveAccountVault,
  startPetEggIncubation,
  hatchPetEgg,
  instantFinishAllPetIncubators,
  recordPetCollectionEgg,
  setEquippedPet,
  withdrawGoldFromBank,
  saveSocialSettings,
  sendChatMessage,
  sendFriendRequest,
  sendGroupInvite,
  sendWhisperMessage,
  setTradeAccepted,
  signOut,
  sortWorldPlayers,
  startHousingUpgrade,
  subscribeBlocked,
  subscribeFriends,
  subscribeGlobalChat,
  subscribeGroupChat,
  pickRandomWorldBossId,
  subscribeIncomingFriendRequests,
  subscribeInstanceState,
  subscribeMyGroups,
  subscribeMyInvites,
  subscribeMySocialSettings,
  subscribeMyTrades,
  subscribeWhispers,
  subscribeWorldBossSchedule,
  subscribeWorldOnlinePlayers,
  syncLeaderboardEntry,
  syncMemberClassInGroup,
  syncWorldBossLiveState,
  unblockPlayer,
  unlockOrUpgradeProfessionTransaction,
  updateCloudCharacter,
  updateInstanceState,
  updateTradeOffer,
  updateUserProfileStats,
  updateWorldBossSchedule,
} from './firebase';
import { retroAudio, SoundChannel, SoundSettings } from './game/audio';
import { GameEngine } from './game/engine';
import {
  AlchemyRecipe,
  CrateReward,
  createDefaultProfessions,
  createEmptyMaterials,
  getItem,
  MATERIAL_IDS,
  PROFESSION_DEFS,
  PROFESSION_IDS,
  ProfessionRecipe,
  professionXpForLevel,
} from './game/items';
import { PeerMultiplayerClient } from './game/multiplayer';
import { getDefaultEggOddsLabel, getPetDef } from './game/pets';
import { MAX_CHARACTER_SLOTS } from './game/roster';
import { getSpriteBank } from './game/sprites';
import {
  BagTier,
  BlockedPlayerEntry,
  ChatMessageEntry,
  ChatTab,
  ClassId,
  CrateTierId,
  DeathSummary,
  FriendEntry,
  FriendRequest,
  GroupInvite,
  GroupMember,
  HudSnapshot,
  ItemDefinition,
  MapId,
  MaterialId,
  PlayerGroup,
  PlayerRole,
  ProfessionId,
  ProfessionsState,
  RoomPlayerEntry,
  SavedCharacter,
  SocialSettings,
  TradeSession,
  WhisperEntry,
  WorldBossId,
} from './game/types';
import { NpcActionId } from './game/world';

function formatProfsSummary(profs?: ProfessionsState | null, includeVip = false): string {
  if (!profs) return 'None';
  const parts: string[] = [];
  for (const id of PROFESSION_IDS) {
    const p = profs[id];
    if (!p?.unlocked || (PROFESSION_DEFS[id].vipLocked && !includeVip)) continue;
    const short =
      id === 'mining'
        ? 'Mine'
        : id === 'woodcutting'
        ? 'Wood'
        : id === 'enchanting'
        ? 'Ench'
        : id === 'smithing'
        ? 'Smith'
        : id === 'fishing'
        ? 'Fish'
        : id;
    parts.push(`${short} ${p.level}`);
  }
  return parts.length > 0 ? parts.join(' · ').slice(0, 48) : 'None';
}

function npcActionToProfession(action: NpcActionId | null): ProfessionId | null {
  if (action === 'prof_mining') return 'mining';
  if (action === 'prof_woodcutting') return 'woodcutting';
  if (action === 'prof_enchanting') return 'enchanting';
  if (action === 'prof_smithing') return 'smithing';
  if (action === 'prof_fishing') return 'fishing';
  return null;
}

function npcActionToCrate(action: NpcActionId | null): CrateTierId | null {
  if (action === 'crate_cove' || action === 'crate_keeper') return 'cove';
  if (action === 'crate_crypt') return 'crypt';
  if (action === 'crate_lair') return 'lair';
  if (action === 'crate_forge') return 'forge';
  if (action === 'crate_sanctum') return 'sanctum';
  return null;
}

function formatWorldClock(ms: number, useLocalTime: boolean): string {
  try {
    const timeStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: useLocalTime ? undefined : 'Europe/London',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(ms);
    return useLocalTime ? `LOCAL: ${timeStr}` : `UK TIME: ${timeStr}`;
  } catch {
    const d = new Date(ms);
    const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    return useLocalTime ? `LOCAL: ${timeStr}` : `UK TIME: ${timeStr}`;
  }
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  zone: 'TUTORIAL',
  mapId: 'TUTORIAL',
  roomLabel: 'TUTORIAL',
  regionLabel: 'Tutorial',
  activeCharacterId: null,
  username: 'PixelHero',
  gold: 0,
  classId: 'wizard',
  className: 'Wizard',
  prestiged: false,
  level: 1,
  xp: 0,
  xpToNext: 127,
  fame: 0,
  bestFame: 0,
  hp: 120,
  mp: 100,
  baseStats: { maxHp: 120, maxMp: 100, att: 12, def: 0, spd: 15, dex: 16, vit: 12, wis: 14 },
  totalStats: { maxHp: 120, maxMp: 110, att: 12, def: 3, spd: 15, dex: 16, vit: 12, wis: 14 },
  equipment: {
    weapon: getItem('staff_t0'),
    ability: getItem('spell_t0'),
    armor: getItem('robe_t0'),
    neck: null,
    ring: null,
  },
  inventory: new Array(8).fill(null),
  hpPotions: 3,
  mpPotions: 2,
  maxPotions: 6,
  nearbyBag: null,
  nearPortal: false,
  nearbyInteractable: null,
  kills: 0,
  godKills: 0,
  cameraAngleDeg: 0,
  offCenterCamera: false,
  autoFire: false,
  muted: false,
  highestZone: 'TUTORIAL',
  tutorialCleared: false,
  tutorialHint: '',
  cloaked: false,
  remoteVitals: [],
  worldBoss: {
    phase: 'COUNTDOWN',
    timerLabel: 'World boss gate opens in: --m --s',
    secondsRemaining: 0,
    gateOpen: false,
    arenaGateClosed: false,
    showBossBar: false,
    bossName: 'Abyssal Kraken',
    bossHp: 85000,
    bossMaxHp: 85000,
    arenaCountdownSec: 0,
    dazedRemainingSec: 0,
    miniOctopusesLeft: 0,
  },
  keyPouch: [null, null, null, null],
  equippedPetId: null,
  questState: { active: [], completedIds: [] },
};

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const multiplayerRef = useRef<PeerMultiplayerClient | null>(null);
  const instanceUnsubRef = useRef<(() => void) | null>(null);
  const currentUserRef = useRef<User | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accountProfile, setAccountProfile] = useState<UserAccountProfile | null>(null);
  const accountProfileRef = useRef<UserAccountProfile | null>(null);
  const [activeNpcModal, setActiveNpcModal] = useState<NpcActionId | null>(null);
  const activeNpcModalRef = useRef<NpcActionId | null>(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [roster, setRoster] = useState<SavedCharacter[]>([]);
  const [deathSummary, setDeathSummary] = useState<DeathSummary | null>(null);
  const [minimapZoom, setMinimapZoom] = useState<number>(1.6);
  const minimapZoomRef = useRef<number>(1.6);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminGodMode, setAdminGodMode] = useState(false);
  const isAdmin = isAdminAccount(user);

  // Social, World Roster, Party/Raid & Chat state
  const [friendsOpen, setFriendsOpen] = useState(false);
  const friendsOpenRef = useRef(false);
  const [worldOpen, setWorldOpen] = useState(false);
  const worldOpenRef = useRef(false);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const friendsRef = useRef<FriendEntry[]>([]);
  const [pendingFriendRequests, setPendingFriendRequests] = useState<FriendRequest[]>([]);
  const pendingFriendRequestsRef = useRef<FriendRequest[]>([]);
  const [blocked, setBlocked] = useState<BlockedPlayerEntry[]>([]);
  const [worldPlayers, setWorldPlayers] = useState<RoomPlayerEntry[]>([]);
  const worldPlayersRef = useRef<RoomPlayerEntry[]>([]);
  const [myGroups, setMyGroups] = useState<PlayerGroup[]>([]);
  const myGroupsRef = useRef<PlayerGroup[]>([]);
  const hudRef = useRef<HudSnapshot>(INITIAL_HUD);
  hudRef.current = hud;
  const adminHelperRefs = useRef({
    teleportToPlayerByUid: (_uid: string, _name: string) => {},
    updateGoldState: (_nextGold: number) => {},
    syncActiveCharacterLeaderboard: (_profile: UserAccountProfile | null) => {},
  });
  const [pendingInvites, setPendingInvites] = useState<GroupInvite[]>([]);
  const pendingInvitesRef = useRef<GroupInvite[]>([]);
  const [socialSettings, setSocialSettings] = useState<SocialSettings>(() => {
    try {
      const raw = localStorage.getItem('rop_social_settings');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SocialSettings>;
        return {
          uid: parsed.uid ?? '',
          allowTrades: parsed.allowTrades !== false,
          allowWhispers: parsed.allowWhispers !== false,
        };
      }
    } catch {}
    return { uid: '', allowTrades: true, allowWhispers: true };
  });

  const [activeChatTab, setActiveChatTab] = useState<ChatTab | null>('world');
  const activeChatTabRef = useRef<ChatTab | null>('world');
  const [globalMessages, setGlobalMessages] = useState<ChatMessageEntry[]>([]);
  const [partyMessages, setPartyMessages] = useState<ChatMessageEntry[]>([]);
  const [raidMessages, setRaidMessages] = useState<ChatMessageEntry[]>([]);
  const [whispers, setWhispers] = useState<WhisperEntry[]>([]);
  const whispersRef = useRef<WhisperEntry[]>([]);
  const [whisperTarget, setWhisperTarget] = useState<{ uid: string; username: string } | null>(null);
  const lastWhisperPeerRef = useRef<{ uid: string; username: string } | null>(null);
  const [announcementBanner, setAnnouncementBanner] = useState<ChatMessageEntry | null>(null);
  const [collectionTickerQueue, setCollectionTickerQueue] = useState<ChatMessageEntry[]>([]);
  const [pendingLinkItem, setPendingLinkItem] = useState<{ seq: number; item: ItemDefinition } | null>(null);
  const linkSeqRef = useRef<number>(0);
  const [chatFocusSignal, setChatFocusSignal] = useState<number>(0);
  const [gameLogs, setGameLogs] = useState<ChatMessageEntry[]>([]);
  const [myTrades, setMyTrades] = useState<TradeSession[]>([]);
  const myTradesRef = useRef<TradeSession[]>([]);
  const autoDismissedProximityIdsRef = useRef<Set<string>>(new Set());
  const [playerContextMenu, setPlayerContextMenu] = useState<{
    uid: string;
    username: string;
    role: PlayerRole;
    x: number;
    y: number;
  } | null>(null);
  const [unreadTabs, setUnreadTabs] = useState<Record<ChatTab, boolean>>({
    world: false,
    game: false,
    party: false,
    raid: false,
    trade: false,
  });
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const appliedTradeIdsRef = useRef<Set<string>>(new Set());
  const globalChatBootstrappedRef = useRef(false);
  const partyChatBootstrappedRef = useRef(false);
  const raidChatBootstrappedRef = useRef(false);
  const whispersBootstrappedRef = useRef(false);
  const [chatSessionStartMs, setChatSessionStartMs] = useState<number>(() => Date.now());
  const [clockMs, setClockMs] = useState<number>(() => Date.now());

  const partyGroup = useMemo(() => myGroups.find((g) => g.type === 'party') ?? null, [myGroups]);
  const raidGroup = useMemo(() => myGroups.find((g) => g.type === 'raid') ?? null, [myGroups]);
  const offlineSinceRef = useRef<Map<string, number>>(new Map());
  const groupMemberUids = useMemo(() => {
    const ids = new Set<string>();
    for (const g of [partyGroup, raidGroup]) {
      if (!g) continue;
      for (const u of g.memberUids) ids.add(u);
      for (const m of g.members) ids.add(m.uid);
    }
    return Array.from(ids);
  }, [partyGroup, raidGroup]);

  // Auto-remove any party/raid member who stays offline continuously for 60 seconds
  useEffect(() => {
    if (!user || (!partyGroup && !raidGroup)) {
      offlineSinceRef.current.clear();
      return;
    }
    const timer = window.setInterval(() => {
      const now = Date.now();
      const onlineUids = new Set<string>([user.uid]);
      for (const p of worldPlayersRef.current) {
        if (p.uid && now - (p.updatedAt ?? 0) <= 45_000) {
          onlineUids.add(p.uid);
        }
      }
      const seenKeys = new Set<string>();
      for (const g of [partyGroup, raidGroup]) {
        if (!g) continue;
        const onlineMembers = g.members
          .filter((m) => onlineUids.has(m.uid))
          .sort((a, b) => a.uid.localeCompare(b.uid));
        const myIsCleaner =
          g.leaderUid === user.uid ||
          (!onlineUids.has(g.leaderUid) && onlineMembers[0]?.uid === user.uid);
        for (const m of g.members) {
          const key = `${g.id}:${m.uid}`;
          seenKeys.add(key);
          if (m.uid === user.uid || onlineUids.has(m.uid)) {
            offlineSinceRef.current.delete(key);
            continue;
          }
          const since = offlineSinceRef.current.get(key) ?? now;
          if (!offlineSinceRef.current.has(key)) {
            offlineSinceRef.current.set(key, now);
          }
          if (myIsCleaner && now - since >= 60_000) {
            offlineSinceRef.current.delete(key);
            void removeOfflineGroupMember(g.id, m.uid).catch(() => {});
          }
        }
      }
      for (const k of Array.from(offlineSinceRef.current.keys())) {
        if (!seenKeys.has(k)) offlineSinceRef.current.delete(k);
      }
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [user, partyGroup, raidGroup]);
  const blockedUidSet = useMemo(() => new Set(blocked.map((b) => b.uid)), [blocked]);

  const activeTrade = useMemo(() => {
    if (!user) return null;
    return (
      myTrades.find(
        (t) => t.status === 'active' || (t.status === 'pending' && t.fromUid === user.uid)
      ) ?? null
    );
  }, [myTrades, user]);
  const activeTradeRef = useRef<TradeSession | null>(null);

  const pendingIncomingTrades = useMemo(() => {
    if (!user || activeTrade) return [];
    return myTrades.filter((t) => t.status === 'pending' && t.toUid === user.uid);
  }, [myTrades, user, activeTrade]);

  const whisperChatEntries = useMemo<ChatMessageEntry[]>(() => {
    if (!user) return [];
    return whispers
      .filter((w) => {
        const peerUid = w.fromUid === user.uid ? w.toUid : w.fromUid;
        return !blockedUidSet.has(peerUid);
      })
      .map((w) => {
        const isMine = w.fromUid === user.uid;
        return {
          id: `wh_${w.id}`,
          channel: 'world',
          senderUid: w.fromUid,
          senderName: isMine ? `[To ${w.toUsername}]` : `[From ${w.fromUsername}]`,
          senderRole: w.fromRole,
          text: w.text,
          isWhisper: true,
          whisperPeerUid: isMine ? w.toUid : w.fromUid,
          whisperPeerName: isMine ? w.toUsername : w.fromUsername,
          createdAtMs: w.createdAtMs,
        };
      });
  }, [whispers, user, blockedUidSet]);

  const announcementMessages = useMemo(
    () => globalMessages.filter((m) => m.channel === 'announcement'),
    [globalMessages]
  );

  const mergeMessages = (
    list: ChatMessageEntry[],
    includeWhispers: boolean
  ): ChatMessageEntry[] => {
    const combined = [
      ...list,
      ...announcementMessages,
      ...(includeWhispers ? whisperChatEntries : []),
    ];
    if (combined.length === list.length) return list;
    return combined.sort((a, b) => a.createdAtMs - b.createdAtMs);
  };

  const worldMessages = useMemo(
    () =>
      mergeMessages(
        globalMessages.filter(
          (m) =>
            (m.channel === 'world' || m.channel === 'collection') &&
            !blockedUidSet.has(m.senderUid)
        ),
        true
      ),
    [globalMessages, blockedUidSet, whisperChatEntries, announcementMessages]
  );
  const visibleGameLogs = useMemo(
    () => mergeMessages(gameLogs, true),
    [gameLogs, announcementMessages, whisperChatEntries]
  );
  const tradeMessages = useMemo(
    () =>
      mergeMessages(
        globalMessages.filter((m) => m.channel === 'trade' && !blockedUidSet.has(m.senderUid)),
        true
      ),
    [globalMessages, blockedUidSet, whisperChatEntries, announcementMessages]
  );
  const visiblePartyMessages = useMemo(
    () => mergeMessages(partyMessages.filter((m) => !blockedUidSet.has(m.senderUid)), true),
    [partyMessages, blockedUidSet, whisperChatEntries, announcementMessages]
  );
  const visibleRaidMessages = useMemo(
    () => mergeMessages(raidMessages.filter((m) => !blockedUidSet.has(m.senderUid)), true),
    [raidMessages, blockedUidSet, whisperChatEntries, announcementMessages]
  );

  useEffect(() => {
    minimapZoomRef.current = minimapZoom;
  }, [minimapZoom]);

  useEffect(() => {
    activeNpcModalRef.current = activeNpcModal;
    if (activeNpcModal) {
      engineRef.current?.clearInputs();
    }
  }, [activeNpcModal]);

  useEffect(() => {
    friendsOpenRef.current = friendsOpen;
  }, [friendsOpen]);

  useEffect(() => {
    worldOpenRef.current = worldOpen;
  }, [worldOpen]);

  useEffect(() => {
    activeTradeRef.current = activeTrade;
  }, [activeTrade]);

  const rosterRef = useRef<SavedCharacter[]>([]);
  useEffect(() => {
    accountProfileRef.current = accountProfile;
  }, [accountProfile]);

  useEffect(() => {
    rosterRef.current = roster;
  }, [roster]);

  useEffect(() => {
    myTradesRef.current = myTrades;
  }, [myTrades]);

  useEffect(() => {
    pendingInvitesRef.current = pendingInvites;
  }, [pendingInvites]);

  useEffect(() => {
    pendingFriendRequestsRef.current = pendingFriendRequests;
  }, [pendingFriendRequests]);

  useEffect(() => {
    worldPlayersRef.current = worldPlayers;
  }, [worldPlayers]);

  useEffect(() => {
    if (!playerContextMenu) return;
    const onDismiss = () => setPlayerContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPlayerContextMenu(null);
    };
    window.addEventListener('mousedown', onDismiss);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDismiss);
      window.removeEventListener('keydown', onKey);
    };
  }, [playerContextMenu]);

  useEffect(() => {
    activeChatTabRef.current = activeChatTab;
  }, [activeChatTab]);

  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);

  useEffect(() => {
    myGroupsRef.current = myGroups;
  }, [myGroups]);

  useEffect(() => {
    whispersRef.current = whispers;
  }, [whispers]);

  useEffect(() => {
    engineRef.current?.setGroupContext(Boolean(partyGroup || raidGroup), groupMemberUids);
  }, [partyGroup, raidGroup, groupMemberUids]);

  useEffect(() => {
    hudRef.current = hud;
  }, [hud]);

  useEffect(() => {
    if (!announcementBanner) return;
    const t = window.setTimeout(() => setAnnouncementBanner(null), 14000);
    return () => window.clearTimeout(t);
  }, [announcementBanner]);

  // Safety fallback timer so the rolling Collection Log ticker always advances even if tab is hidden
  const activeCollectionTicker = collectionTickerQueue[0] ?? null;
  useEffect(() => {
    if (!activeCollectionTicker) return;
    const t = window.setTimeout(() => {
      setCollectionTickerQueue((prev) => prev.slice(1));
    }, 17500);
    return () => window.clearTimeout(t);
  }, [activeCollectionTicker?.id]);

  const handleLinkItemToChat = useCallback((item: ItemDefinition): boolean => {
    if (activeChatTabRef.current === null) return false;
    linkSeqRef.current += 1;
    setPendingLinkItem({ seq: linkSeqRef.current, item });
    return true;
  }, []);

  const handleConsumePendingLink = useCallback(() => {
    setPendingLinkItem(null);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('rop_social_settings', JSON.stringify(socialSettings));
    } catch {}
  }, [socialSettings]);

  // Settings & Optimisations with localStorage persistence
  const [fpsLimit, setFpsLimit] = useState<number>(() => {
    try {
      const v = localStorage.getItem('rop_fps_limit');
      return v ? Number(v) : 60;
    } catch {
      return 60;
    }
  });
  const [vsync, setVsync] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('rop_vsync');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [brightness, setBrightness] = useState<number>(() => {
    try {
      const v = localStorage.getItem('rop_brightness');
      return v ? Number(v) : 100;
    } catch {
      return 100;
    }
  });
  const [showShadows, setShowShadows] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('rop_shadows');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [screenShakeEnabled, setScreenShakeEnabled] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('rop_screen_shake');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [entityActionsEnabled, setEntityActionsEnabled] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('rop_entity_actions');
      return v !== null ? v === 'true' : true;
    } catch {
      return true;
    }
  });
  const [useLocalTime, setUseLocalTime] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('rop_use_local_time');
      return v !== null ? v === 'true' : false;
    } catch {
      return false;
    }
  });
  const [collectionLogOpen, setCollectionLogOpen] = useState(false);
  const [collectionToast, setCollectionToast] = useState<{
    kind: 'egg' | 'hatch';
    title: string;
    subtitle: string;
    spriteId: string;
    accentColor: string;
  } | null>(null);
  const collectionToastTimerRef = useRef<number | null>(null);
  const showCollectionToast = useCallback(
    (toast: {
      kind: 'egg' | 'hatch';
      title: string;
      subtitle: string;
      spriteId: string;
      accentColor: string;
    }) => {
      if (collectionToastTimerRef.current !== null) {
        window.clearTimeout(collectionToastTimerRef.current);
      }
      setCollectionToast(toast);
      collectionToastTimerRef.current = window.setTimeout(() => {
        setCollectionToast(null);
        collectionToastTimerRef.current = null;
      }, 5500);
    },
    []
  );
  useEffect(() => {
    return () => {
      if (collectionToastTimerRef.current !== null) {
        window.clearTimeout(collectionToastTimerRef.current);
      }
    };
  }, []);
  const [autoFireKey, setAutoFireKey] = useState<string>(() => {
    try {
      return localStorage.getItem('rop_key_autofire') || 'T';
    } catch {
      return 'T';
    }
  });
  const [abilityKey, setAbilityKey] = useState<string>(() => {
    try {
      return localStorage.getItem('rop_key_ability') || 'Space';
    } catch {
      return 'Space';
    }
  });
  const [nexusKey, setNexusKey] = useState<string>(() => {
    try {
      return localStorage.getItem('rop_key_nexus') || 'R';
    } catch {
      return 'R';
    }
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isSettingsOpenRef = useRef(false);
  const isRebindingKeyRef = useRef(false);
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(() =>
    retroAudio.getSoundSettings()
  );
  const [tabListOpen, setTabListOpen] = useState(false);

  useEffect(() => {
    isSettingsOpenRef.current = isSettingsOpen;
  }, [isSettingsOpen]);

  useEffect(() => {
    engineRef.current?.setProfessions(accountProfile?.professions ?? null);
  }, [accountProfile?.professions]);

  useEffect(() => {
    engineRef.current?.setKeyPouch(accountProfile?.keyPouch ?? null);
  }, [accountProfile?.keyPouch]);

  useEffect(() => {
    engineRef.current?.setEquippedPetId(accountProfile?.equippedPetId ?? null);
  }, [accountProfile?.equippedPetId]);

  useEffect(() => {
    engineRef.current?.setHousingTier(accountProfile?.housingTier ?? 1);
  }, [accountProfile?.housingTier]);

  useEffect(() => {
    if (hud.phase !== 'PLAYING' || activeNpcModal) {
      setTabListOpen(false);
    }
  }, [hud.phase, activeNpcModal]);

  const fpsLimitRef = useRef(fpsLimit);
  const autoFireKeyRef = useRef(autoFireKey);
  const abilityKeyRef = useRef(abilityKey);
  const nexusKeyRef = useRef(nexusKey);
  const showShadowsRef = useRef(showShadows);
  const screenShakeRef = useRef(screenShakeEnabled);
  const entityActionsRef = useRef(entityActionsEnabled);

  useEffect(() => {
    fpsLimitRef.current = fpsLimit;
    try {
      localStorage.setItem('rop_fps_limit', String(fpsLimit));
    } catch {}
  }, [fpsLimit]);

  useEffect(() => {
    try {
      localStorage.setItem('rop_vsync', String(vsync));
    } catch {}
  }, [vsync]);

  useEffect(() => {
    try {
      localStorage.setItem('rop_brightness', String(brightness));
    } catch {}
  }, [brightness]);

  useEffect(() => {
    showShadowsRef.current = showShadows;
    try {
      localStorage.setItem('rop_shadows', String(showShadows));
    } catch {}
    engineRef.current?.setShowShadows(showShadows);
  }, [showShadows]);

  useEffect(() => {
    screenShakeRef.current = screenShakeEnabled;
    try {
      localStorage.setItem('rop_screen_shake', String(screenShakeEnabled));
    } catch {}
    engineRef.current?.setScreenShakeEnabled(screenShakeEnabled);
  }, [screenShakeEnabled]);

  useEffect(() => {
    entityActionsRef.current = entityActionsEnabled;
    try {
      localStorage.setItem('rop_entity_actions', String(entityActionsEnabled));
    } catch {}
    engineRef.current?.setEntityActionsEnabled(entityActionsEnabled);
  }, [entityActionsEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('rop_use_local_time', String(useLocalTime));
    } catch {}
  }, [useLocalTime]);

  useEffect(() => {
    const t = window.setInterval(() => setClockMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    autoFireKeyRef.current = autoFireKey;
    abilityKeyRef.current = abilityKey;
    nexusKeyRef.current = nexusKey;
    try {
      localStorage.setItem('rop_key_autofire', autoFireKey);
      localStorage.setItem('rop_key_ability', abilityKey);
      localStorage.setItem('rop_key_nexus', nexusKey);
    } catch {}
    engineRef.current?.setKeybinds({
      autoFire: autoFireKey,
      ability: abilityKey,
      nexus: nexusKey,
    });
  }, [autoFireKey, abilityKey, nexusKey]);

  const syncActiveCharacterLeaderboard = (
    profileOverride?: UserAccountProfile | null,
    charOverride?: SavedCharacter | null
  ) => {
    const activeUser = currentUserRef.current;
    const prof = profileOverride ?? accountProfileRef.current;
    if (!activeUser || !prof) return;
    const targetChar =
      charOverride ??
      rosterRef.current.find((c) => c.id === hudRef.current.activeCharacterId) ??
      null;
    if (!targetChar || !targetChar.tutorialCleared) return;
    void syncLeaderboardEntry({
      uid: activeUser.uid,
      character: targetChar,
      role: getUserRole(activeUser),
      gold: prof.gold,
      professions: prof.professions,
      housingTier: prof.housingTier,
    });
  };

  const updateGoldState = (nextGold: number) => {
    let nextProfSnapshot: UserAccountProfile | null = accountProfileRef.current
      ? { ...accountProfileRef.current, gold: nextGold }
      : null;
    if (nextProfSnapshot) {
      accountProfileRef.current = nextProfSnapshot;
    }
    setAccountProfile((prev) => {
      const next = prev ? { ...prev, gold: nextGold } : prev;
      accountProfileRef.current = next;
      nextProfSnapshot = next;
      return next;
    });
    engineRef.current?.setGold(nextGold);
    syncActiveCharacterLeaderboard(nextProfSnapshot);
  };

  // Listen to Firebase Auth state and load player's Firestore profile & characters
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      currentUserRef.current = nextUser;
      setUser(nextUser);
      setAuthReady(true);
      setDeathSummary(null);
      setCloudError(null);

      // Wipe all live chat logs & unread notifications on every sign-out/sign-in transition
      setChatSessionStartMs(Date.now());
      setGlobalMessages([]);
      setPartyMessages([]);
      setRaidMessages([]);
      setWhispers([]);
      whispersRef.current = [];
      setWhisperTarget(null);
      lastWhisperPeerRef.current = null;
      setAnnouncementBanner(null);
      setGameLogs([]);
      setUnreadTabs({ world: false, game: false, party: false, raid: false, trade: false });
      seenMsgIdsRef.current.clear();
      globalChatBootstrappedRef.current = false;
      partyChatBootstrappedRef.current = false;
      raidChatBootstrappedRef.current = false;
      whispersBootstrappedRef.current = false;

      if (!nextUser) {
        setAccountProfile(null);
        setActiveNpcModal(null);
        setFriendsOpen(false);
        setWorldOpen(false);
        setAdminPanelOpen(false);
        setAdminGodMode(false);
        setFriends([]);
        setPendingFriendRequests([]);
        setBlocked([]);
        setWorldPlayers([]);
        setMyGroups([]);
        setPendingInvites([]);
        setMyTrades([]);
        appliedTradeIdsRef.current.clear();
        setRoster([]);
        setLoadingRoster(false);
        engineRef.current?.setIsAdmin(false);
        engineRef.current?.setAccountUid(null);
        engineRef.current?.resetToTitle();
        return;
      }

      const adminUser = isAdminAccount(nextUser);
      engineRef.current?.setIsAdmin(adminUser);
      engineRef.current?.setAccountUid(nextUser.uid);
      if (!adminUser) {
        setAdminPanelOpen(false);
        setAdminGodMode(false);
      }

      setLoadingRoster(true);
      setCloudError(null);
      try {
        const [profileRes, charsRes] = await Promise.allSettled([
          ensureUserProfile(nextUser),
          fetchUserCharacters(nextUser.uid),
        ]);
        if (currentUserRef.current?.uid !== nextUser.uid) return;

        if (charsRes.status === 'fulfilled') {
          setRoster(charsRes.value);
        } else {
          console.error('Failed loading saved characters:', charsRes.reason);
        }

        if (profileRes.status === 'fulfilled') {
          const profile = profileRes.value;
          accountProfileRef.current = profile;
          setAccountProfile(profile);
          engineRef.current?.setAccountContext(profile.bestFame, profile.lastUsername, profile.gold);
          engineRef.current?.setProfessions(profile.professions);
          engineRef.current?.setHousingTier(profile.housingTier);

          if (charsRes.status === 'fulfilled') {
            for (const c of charsRes.value) {
              if (c.tutorialCleared) {
                void syncLeaderboardEntry({
                  uid: nextUser.uid,
                  character: c,
                  role: getUserRole(nextUser),
                  gold: profile.gold,
                  professions: profile.professions,
                  housingTier: profile.housingTier,
                });
              }
            }
          }

          void registerPlayerDirectory(nextUser, profile.lastUsername).catch(() => {});
          void fetchWorldOnlinePlayers()
            .then((list) => {
              if (currentUserRef.current?.uid === nextUser.uid) {
                const sorted = sortWorldPlayers(list);
                setWorldPlayers(sorted);
                multiplayerRef.current?.handlePresenceSnapshot(sorted);
                engineRef.current?.syncPresenceRemotes(sorted);
              }
            })
            .catch(() => {});

          // Claim any outbid auction refunds accrued while away
          void claimPendingRefunds(nextUser.uid)
            .then((res) => {
              if (currentUserRef.current?.uid === nextUser.uid && res.totalGold > 0) {
                updateGoldState(res.newGold);
              }
            })
            .catch(() => {});
        } else {
          console.error('Failed loading player cloud profile:', profileRes.reason);
          setCloudError(
            `Could not load or create your Firestore profile on database "${firestoreDatabaseId}". Make sure the updated firestore.rules are published to that database in Firebase Console.`
          );
        }

        if (charsRes.status === 'rejected' && profileRes.status === 'fulfilled') {
          setCloudError('Could not load saved characters from Firestore. Check your connection.');
        }
      } finally {
        if (currentUserRef.current?.uid === nextUser.uid) {
          setLoadingRoster(false);
        }
      }
    });

    return () => unsub();
  }, []);

  // Real-time Friends, Blocked, World Roster, Groups, Invites, Whispers, Trades & World/Trade chat listeners
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    globalChatBootstrappedRef.current = false;
    whispersBootstrappedRef.current = false;
    const unsubWorldPlayers = subscribeWorldOnlinePlayers((list) => {
      setWorldPlayers(list);
      multiplayerRef.current?.handlePresenceSnapshot(list);
      engineRef.current?.syncPresenceRemotes(list);
    });
    const unsubWorldBoss = subscribeWorldBossSchedule((state) => {
      engineRef.current?.setWorldBossScheduleState(state);
    });
    const unsubForceReset = subscribeUserForceReset(uid, () => {
      const activeUser = currentUserRef.current;
      if (!activeUser || activeUser.uid !== uid) return;
      setDeathSummary(null);
      setActiveNpcModal(null);
      setAdminPanelOpen(false);
      setCollectionLogOpen(false);
      setFriendsOpen(false);
      setWorldOpen(false);
      setIsSettingsOpen(false);
      setPlayerContextMenu(null);
      setActiveChatTab(null);
      setWhisperTarget(null);
      setCollectionToast(null);
      setAnnouncementBanner(null);
      setRoster([]);
      const prevProf = accountProfileRef.current;
      const zeroedProf: UserAccountProfile | null = prevProf
        ? {
            ...prevProf,
            gold: 0,
            bankGold: 0,
            bankDepositedAtMs: 0,
            bestFame: 0,
            vaultSlotsUnlocked: 6,
            vaultItems: new Array(10).fill(null),
            housingTier: 1,
            housingChest: new Array(16).fill(null),
            housingUpgradeTargetTier: 0,
            housingUpgradeCompletesAtMs: 0,
            materials: createEmptyMaterials(),
            professions: createDefaultProfessions(),
            keyPouch: [null, null, null, null],
            ownedPets: [],
            petIncubators: [null, null, null, null],
            equippedPetId: null,
            petCollection: {},
          }
        : null;
      accountProfileRef.current = zeroedProf;
      setAccountProfile(zeroedProf);
      engineRef.current?.forceResetToCharacterSelect();
      setCloudError(
        'Your account was reset by an admin. Create a new character to begin the tutorial!'
      );
      void Promise.allSettled([
        ensureUserProfile(activeUser),
        fetchUserCharacters(uid),
      ]).then(([profRes, charsRes]) => {
        if (currentUserRef.current?.uid !== uid) return;
        if (charsRes.status === 'fulfilled') {
          setRoster(charsRes.value);
        }
        if (profRes.status === 'fulfilled') {
          const profile = profRes.value;
          accountProfileRef.current = profile;
          setAccountProfile(profile);
          engineRef.current?.setAccountContext(
            profile.bestFame,
            profile.lastUsername,
            profile.gold
          );
          engineRef.current?.setProfessions(profile.professions);
          engineRef.current?.setHousingTier(profile.housingTier);
          engineRef.current?.setEquippedPetId(profile.equippedPetId ?? null);
        }
      });
    });
    const unsubFriends = subscribeFriends(uid, setFriends);
    const unsubFriendRequests = subscribeIncomingFriendRequests(uid, setPendingFriendRequests);
    const unsubSocialSettings = subscribeMySocialSettings(uid, setSocialSettings);
    const unsubBlocked = subscribeBlocked(uid, setBlocked);
    const unsubGroups = subscribeMyGroups(uid, setMyGroups);
    const unsubInvites = subscribeMyInvites(uid, setPendingInvites);
    const unsubTrades = subscribeMyTrades(uid, setMyTrades);
    const unsubWhispers = subscribeWhispers(
      uid,
      (list) => {
        setWhispers(list);
        if (!whispersBootstrappedRef.current) {
          for (const w of list) seenMsgIdsRef.current.add(`w_${w.id}`);
          const latestIncoming = [...list].reverse().find((w) => w.fromUid !== uid);
          if (latestIncoming) {
            lastWhisperPeerRef.current = {
              uid: latestIncoming.fromUid,
              username: latestIncoming.fromUsername,
            };
          }
          whispersBootstrappedRef.current = true;
          return;
        }
        let hasNewWhisper = false;
        for (const w of list) {
          if (!seenMsgIdsRef.current.has(`w_${w.id}`)) {
            seenMsgIdsRef.current.add(`w_${w.id}`);
            if (w.fromUid !== uid) {
              lastWhisperPeerRef.current = { uid: w.fromUid, username: w.fromUsername };
              if (activeChatTabRef.current === null) {
                hasNewWhisper = true;
              }
            }
          }
        }
        if (hasNewWhisper) {
          setUnreadTabs((prev) => (prev.world ? prev : { ...prev, world: true }));
        }
      },
      chatSessionStartMs
    );
    const unsubGlobalChat = subscribeGlobalChat(
      (msgs) => {
        setGlobalMessages(msgs);
        if (!globalChatBootstrappedRef.current) {
          for (const m of msgs) seenMsgIdsRef.current.add(m.id);
          globalChatBootstrappedRef.current = true;
          return;
        }
        let markWorld = false;
        let markTrade = false;
        for (const m of msgs) {
          if (!seenMsgIdsRef.current.has(m.id)) {
            seenMsgIdsRef.current.add(m.id);
            if (m.channel === 'announcement') {
              setAnnouncementBanner(m);
              if (activeChatTabRef.current === null) {
                markWorld = true;
              }
            } else if (m.channel === 'collection') {
              setCollectionTickerQueue((prev) =>
                prev.length >= 12 ? [...prev.slice(-11), m] : [...prev, m]
              );
              if (activeChatTabRef.current !== 'world') {
                markWorld = true;
              }
            } else if (m.senderUid !== uid) {
              if (m.channel === 'world' && activeChatTabRef.current !== 'world') markWorld = true;
              if (m.channel === 'trade' && activeChatTabRef.current !== 'trade') markTrade = true;
            }
          }
        }
        if (markWorld || markTrade) {
          setUnreadTabs((prev) => ({
            ...prev,
            world: prev.world || markWorld,
            trade: prev.trade || markTrade,
          }));
        }
      },
      chatSessionStartMs
    );

    return () => {
      unsubWorldPlayers();
      unsubWorldBoss();
      unsubForceReset();
      unsubFriends();
      unsubFriendRequests();
      unsubSocialSettings();
      unsubBlocked();
      unsubGroups();
      unsubInvites();
      unsubTrades();
      unsubWhispers();
      unsubGlobalChat();
      instanceUnsubRef.current?.();
      instanceUnsubRef.current = null;
    };
  }, [user?.uid, chatSessionStartMs]);

  // Execute completed two-party item & gold trades atomically on the live GameEngine inventory
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || myTrades.length === 0) return;

    for (const trade of myTrades) {
      if (trade.status !== 'completed') continue;
      const side: 'from' | 'to' = trade.fromUid === uid ? 'from' : 'to';
      const alreadyApplied = side === 'from' ? trade.fromApplied : trade.toApplied;
      if (alreadyApplied || appliedTradeIdsRef.current.has(trade.id)) continue;

      const removeIndices = side === 'from' ? trade.fromOfferSlots : trade.toOfferSlots;
      const receiveIds = side === 'from' ? trade.toOfferItemIds : trade.fromOfferItemIds;
      const myOfferGold = side === 'from' ? trade.fromOfferGold : trade.toOfferGold;
      const theirOfferGold = side === 'from' ? trade.toOfferGold : trade.fromOfferGold;
      const partnerName = side === 'from' ? trade.toUsername : trade.fromUsername;
      const currentGold = accountProfileRef.current?.gold ?? hudRef.current.gold;

      if (myOfferGold > currentGold) {
        appliedTradeIdsRef.current.add(trade.id);
        engineRef.current?.notifyAction('Trade aborted: insufficient Gold.', '#f87171');
        void markTradeApplied(trade.id, side).catch(() => {});
        continue;
      }

      const receiveItems = receiveIds
        .map((id) => getItem(id))
        .filter((item): item is ItemDefinition => item !== null);

      const ok = engineRef.current?.executeTradeSwap(removeIndices, receiveItems) ?? false;
      if (!ok) {
        engineRef.current?.notifyAction('Trade inventory full!', '#f87171');
        continue;
      }

      appliedTradeIdsRef.current.add(trade.id);
      const goldDelta = theirOfferGold - myOfferGold;
      if (goldDelta !== 0) {
        void adjustAccountGold(uid, goldDelta)
          .then((nextGold) => updateGoldState(nextGold))
          .catch((err) => console.error('Trade Gold settlement failed:', err));
      }

      retroAudio.playPotion();
      engineRef.current?.notifyAction(`Traded with ${partnerName}!`, '#34d399');
      const goldSummary =
        myOfferGold > 0 || theirOfferGold > 0
          ? `, gold -${myOfferGold}g / +${theirOfferGold}g`
          : '';
      const logEntry: ChatMessageEntry = {
        id: `trade_done_${trade.id}`,
        channel: 'game',
        senderUid: 'system',
        senderName: 'Game',
        senderRole: 'player',
        text: `Trade completed with ${partnerName} (gave ${removeIndices.length}, received ${receiveItems.length}${goldSummary}).`,
        color: '#34d399',
        createdAtMs: Date.now(),
      };
      setGameLogs((prev) => [...prev.slice(-79), logEntry]);
      void markTradeApplied(trade.id, side).catch(() => {});
    }
  }, [myTrades, user?.uid]);

  // Proximity guard: auto-cancel/decline trades (>320px or zone change) and party/raid/friend invites (>480px or zone change)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || hud.phase !== 'PLAYING') return;

    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      const activeUser = currentUserRef.current;
      if (!engine || !activeUser || hudRef.current.phase !== 'PLAYING') return;

      const local = engine.getPlayerWorldPos();
      const now = Date.now();

      const checkRange = (
        targetUid: string,
        createdAtMs: number,
        maxDistPx: number,
        declineIfOffline: boolean
      ): boolean => {
        const rv = hudRef.current.remoteVitals.find((r) => r.uid === targetUid);
        if (rv) {
          if (rv.zone !== local.mapId) return false;
          return Math.hypot(rv.x - local.x, rv.y - local.y) <= maxDistPx;
        }
        const wp = worldPlayersRef.current.find((p) => p.uid === targetUid);
        const ageMs = now - createdAtMs;
        if (wp) {
          if (wp.zone !== local.mapId && ageMs > 1800) return false;
          if (ageMs > 2500) {
            const wx = wp.tx * 32 + 16;
            const wy = wp.ty * 32 + 16;
            if (Math.hypot(wx - local.x, wy - local.y) > maxDistPx + 48) return false;
          }
          return true;
        }
        if (declineIfOffline && ageMs > 4500) return false;
        return true;
      };

      for (const trade of myTradesRef.current) {
        if (trade.status !== 'pending' && trade.status !== 'active') continue;
        if (autoDismissedProximityIdsRef.current.has(`tr:${trade.id}`)) continue;
        const partnerUid = trade.fromUid === uid ? trade.toUid : trade.fromUid;
        if (!checkRange(partnerUid, trade.createdAtMs, 320, true)) {
          autoDismissedProximityIdsRef.current.add(`tr:${trade.id}`);
          if (trade.status === 'pending' && trade.toUid === uid) {
            void respondToTradeRequest(trade.id, false).catch(() => {});
          } else {
            void cancelTradeSession(trade.id).catch(() => {});
          }
          engine.notifyAction('Trade cancelled: moved out of range.', '#94a3b8');
          setGameLogs((prev) => [
            ...prev.slice(-79),
            {
              id: `prox_tr_${trade.id}`,
              channel: 'game',
              senderUid: 'system',
              senderName: 'Game',
              senderRole: 'player',
              text: `Trade with ${trade.fromUid === uid ? trade.toUsername : trade.fromUsername} cancelled (moved out of range).`,
              color: '#94a3b8',
              createdAtMs: now,
            },
          ]);
        }
      }

      for (const inv of pendingInvitesRef.current) {
        if (autoDismissedProximityIdsRef.current.has(`inv:${inv.id}`)) continue;
        if (!checkRange(inv.fromUid, inv.createdAtMs, 480, true)) {
          autoDismissedProximityIdsRef.current.add(`inv:${inv.id}`);
          const groups = myGroupsRef.current;
          const sameTypeGroup = groups.find((g) => g.type === inv.groupType) ?? null;
          void respondToGroupInvite({
            invite: inv,
            myUid: uid,
            myUsername: hudRef.current.username,
            myRole: getUserRole(activeUser),
            myClassId: hudRef.current.classId,
            accept: false,
            currentSameTypeGroup: sameTypeGroup,
            currentGroups: groups,
          }).catch(() => {});
          engine.notifyAction(`${inv.groupType === 'raid' ? 'Raid' : 'Party'} invite expired (out of range).`, '#94a3b8');
        }
      }

      for (const req of pendingFriendRequestsRef.current) {
        if (autoDismissedProximityIdsRef.current.has(`fr:${req.id}`)) continue;
        if (!checkRange(req.fromUid, req.createdAtMs, 480, false)) {
          autoDismissedProximityIdsRef.current.add(`fr:${req.id}`);
          void respondToFriendRequest({
            request: req,
            myUid: uid,
            myUsername: hudRef.current.username,
            myRole: getUserRole(activeUser),
            accept: false,
          }).catch(() => {});
          engine.notifyAction('Friend request dismissed (out of range).', '#94a3b8');
        }
      }
    }, 350);

    return () => window.clearInterval(timer);
  }, [user?.uid, hud.phase]);

  // Party chat listener
  useEffect(() => {
    const uid = user?.uid;
    const partyId = partyGroup?.id;
    partyChatBootstrappedRef.current = false;
    if (!uid || !partyId) {
      setPartyMessages([]);
      return;
    }
    return subscribeGroupChat(
      partyId,
      'party',
      (msgs) => {
        setPartyMessages(msgs);
        if (!partyChatBootstrappedRef.current) {
          for (const m of msgs) seenMsgIdsRef.current.add(m.id);
          partyChatBootstrappedRef.current = true;
          return;
        }
        let hasNew = false;
        for (const m of msgs) {
          if (!seenMsgIdsRef.current.has(m.id)) {
            seenMsgIdsRef.current.add(m.id);
            if (m.senderUid !== uid && activeChatTabRef.current !== 'party') {
              hasNew = true;
            }
          }
        }
        if (hasNew) {
          setUnreadTabs((prev) => (prev.party ? prev : { ...prev, party: true }));
        }
      },
      chatSessionStartMs
    );
  }, [user?.uid, partyGroup?.id, chatSessionStartMs]);

  // Raid chat listener
  useEffect(() => {
    const uid = user?.uid;
    const raidId = raidGroup?.id;
    raidChatBootstrappedRef.current = false;
    if (!uid || !raidId) {
      setRaidMessages([]);
      return;
    }
    return subscribeGroupChat(
      raidId,
      'raid',
      (msgs) => {
        setRaidMessages(msgs);
        if (!raidChatBootstrappedRef.current) {
          for (const m of msgs) seenMsgIdsRef.current.add(m.id);
          raidChatBootstrappedRef.current = true;
          return;
        }
        let hasNew = false;
        for (const m of msgs) {
          if (!seenMsgIdsRef.current.has(m.id)) {
            seenMsgIdsRef.current.add(m.id);
            if (m.senderUid !== uid && activeChatTabRef.current !== 'raid') {
              hasNew = true;
            }
          }
        }
        if (hasNew) {
          setUnreadTabs((prev) => (prev.raid ? prev : { ...prev, raid: true }));
        }
      },
      chatSessionStartMs
    );
  }, [user?.uid, raidGroup?.id, chatSessionStartMs]);

  // Keep leader class/name metadata synced on active party & raid groups
  useEffect(() => {
    if (!user || hud.phase !== 'PLAYING') return;
    const role = getUserRole(user);
    if (partyGroup) {
      void syncMemberClassInGroup(partyGroup, user.uid, hud.username, role, hud.classId);
    }
    if (raidGroup) {
      void syncMemberClassInGroup(raidGroup, user.uid, hud.username, role, hud.classId);
    }
  }, [user, hud.phase, hud.classId, hud.username, partyGroup, raidGroup]);

  useEffect(() => {
    const engine = new GameEngine(
      (snapshot) => setHud(snapshot),
      (summary) => {
        setDeathSummary(summary);
        const activeUser = currentUserRef.current;
        if (activeUser && summary.zone !== 'TUTORIAL') {
          const deathText = `[DEATH] ${summary.username} [Lv ${summary.level}] was slain by ${summary.killedBy} (-${summary.fameLostPct}% Fame)`;
          void sendChatMessage({
            channel: 'world',
            senderUid: activeUser.uid,
            senderName: summary.username,
            senderRole: getUserRole(activeUser),
            text: deathText.slice(0, 240),
          }).catch((err) => {
            console.error('World death broadcast failed:', err);
          });
        }
      },
      {
        onCharacterCreated: (char) => {
          const uid = currentUserRef.current?.uid;
          setRoster((prev) => [...prev, char].slice(0, MAX_CHARACTER_SLOTS));
          if (uid) {
            void createCloudCharacter(uid, char).catch((err) => {
              console.error('Cloud character creation failed:', err);
            });
          }
        },
        onCharacterUpdated: (char) => {
          const uid = currentUserRef.current?.uid;
          setRoster((prev) => {
            const idx = prev.findIndex((c) => c.id === char.id);
            if (idx < 0) return prev;
            const next = [...prev];
            next[idx] = char;
            return next;
          });
          if (uid) {
            void updateCloudCharacter(uid, char).catch((err) => {
              console.error('Cloud character save failed:', err);
            });
          }
        },
        onCharacterDeleted: (id) => {
          const uid = currentUserRef.current?.uid;
          setRoster((prev) => prev.filter((c) => c.id !== id));
          if (uid) {
            void deleteCloudCharacter(uid, id).catch((err) => {
              console.error('Cloud character delete failed:', err);
            });
          }
        },
        onBestFameChanged: (bestFame) => {
          const uid = currentUserRef.current?.uid;
          if (!uid) return;
          const prevBest = accountProfileRef.current?.bestFame ?? 0;
          if (bestFame <= prevBest) return;
          setAccountProfile((prev) => (prev ? { ...prev, bestFame } : prev));
          void updateUserProfileStats(uid, { bestFame }).catch((err) => {
            console.error('Best fame update failed:', err);
          });
        },
        onUsernameChanged: (lastUsername) => {
          const activeUser = currentUserRef.current;
          if (!activeUser) return;
          if (accountProfileRef.current?.lastUsername !== lastUsername) {
            setAccountProfile((prev) => (prev ? { ...prev, lastUsername } : prev));
            void updateUserProfileStats(activeUser.uid, { lastUsername }).catch((err) => {
              console.error('Username update failed:', err);
            });
          }
          void registerPlayerDirectory(activeUser, lastUsername).catch(() => {});
        },
        onNpcInteract: (actionId) => {
          const activeUser = currentUserRef.current;
          if (!activeUser) return;
          if (accountProfileRef.current) {
            setActiveNpcModal(actionId);
            return;
          }
            void ensureUserProfile(activeUser)
              .then((profile) => {
                if (currentUserRef.current?.uid !== activeUser.uid) return;
                accountProfileRef.current = profile;
                setAccountProfile(profile);
                setCloudError(null);
                engineRef.current?.setAccountContext(profile.bestFame, profile.lastUsername, profile.gold);
                engineRef.current?.setProfessions(profile.professions);
                engineRef.current?.setHousingTier(profile.housingTier);
                setActiveNpcModal(actionId);
              })
              .catch((err) => {
                console.error('Failed loading profile for NPC interaction:', err);
                const msg =
                  err instanceof Error ? err.message : 'Could not load your account profile.';
                setCloudError(msg);
                engineRef.current?.notifyAction('Could not load account profile.', '#f87171');
              });
          },
          onLeaderboardSyncNeeded: (char) => {
            syncActiveCharacterLeaderboard(undefined, char);
          },
          onKeyPouchChange: (nextPouch) => {
            const activeUser = currentUserRef.current;
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, keyPouch: nextPouch } : prev;
              accountProfileRef.current = next;
              return next;
            });
            if (activeUser) {
              void saveAccountKeyPouch(activeUser.uid, nextPouch).catch((err) =>
                console.error('Failed saving key pouch:', err)
              );
            }
          },
          onPetEggAcquired: (petId, meta) => {
            const activeUser = currentUserRef.current;
            const pet = getPetDef(petId);
            if (!activeUser || !pet) return;
            void recordPetCollectionEgg(activeUser.uid, petId)
              .then((res) => {
                setAccountProfile((prev) => {
                  const next = prev ? { ...prev, petCollection: res.petCollection } : prev;
                  accountProfileRef.current = next;
                  return next;
                });
                if (res.isNew) {
                  const chanceLabel = meta?.chanceLabel ?? getDefaultEggOddsLabel(petId);
                  const sourceText = meta?.sourceName ? ` from ${meta.sourceName}` : '';
                  const playerName = hudRef.current.username || 'Player';
                  retroAudio.playLevelUp();
                  showCollectionToast({
                    kind: 'egg',
                    title: 'Collection Log',
                    subtitle: `New slot: ${pet.eggName} (${chanceLabel})`,
                    spriteId: pet.eggSpriteId,
                    accentColor: '#4ade80',
                  });
                  void sendChatMessage({
                    channel: 'collection',
                    senderUid: activeUser.uid,
                    senderName: playerName,
                    senderRole: getUserRole(activeUser),
                    text: `${playerName} unlocked [[item:${pet.eggItemId}]]${sourceText} (Drop chance: ${chanceLabel})!`,
                  }).catch(() => {});
                }
              })
              .catch((err) => console.error('Failed recording pet collection egg:', err));
          },
        onGoldEarned: (amount) => {
          const activeUser = currentUserRef.current;
          if (!activeUser || amount <= 0) return;
          void adjustAccountGold(activeUser.uid, amount)
            .then((nextGold) => updateGoldState(nextGold))
            .catch((err) => console.error('Failed adding looted gold:', err));
        },
        onMaterialsEarned: (gains, xpGains) => {
          const activeUser = currentUserRef.current;
          if (!activeUser) return;
          setAccountProfile((prev) => {
            if (!prev) return prev;
            const nextMats = { ...prev.materials };
            for (const id of MATERIAL_IDS) {
              const delta = Math.round(gains[id] ?? 0);
              if (delta !== 0) {
                nextMats[id] = Math.max(0, Math.min(1000000, (nextMats[id] ?? 0) + delta));
              }
            }
            const nextProfs: ProfessionsState = {
              mining: { ...prev.professions.mining, unlockedRecipes: [...prev.professions.mining.unlockedRecipes] },
              woodcutting: { ...prev.professions.woodcutting, unlockedRecipes: [...prev.professions.woodcutting.unlockedRecipes] },
              enchanting: { ...prev.professions.enchanting, unlockedRecipes: [...prev.professions.enchanting.unlockedRecipes] },
              smithing: { ...prev.professions.smithing, unlockedRecipes: [...prev.professions.smithing.unlockedRecipes] },
              fishing: { ...prev.professions.fishing, unlockedRecipes: [...prev.professions.fishing.unlockedRecipes] },
            };
            if (xpGains) {
              for (const pid of PROFESSION_IDS) {
                if (!nextProfs[pid].unlocked) continue;
                const add = Math.max(0, Math.round(xpGains[pid] ?? 0));
                if (add <= 0) continue;
                nextProfs[pid].xp = Math.min(10000000, nextProfs[pid].xp + add);
                while (nextProfs[pid].level < 50) {
                  const req = professionXpForLevel(nextProfs[pid].level);
                  if (req <= 0 || nextProfs[pid].xp < req) break;
                  nextProfs[pid].xp -= req;
                  nextProfs[pid].level++;
                }
              }
            }
            engineRef.current?.setProfessions(nextProfs);
            const updated = { ...prev, materials: nextMats, professions: nextProfs };
            accountProfileRef.current = updated;
            return updated;
          });
          void adjustMaterialsAndProfessions(activeUser.uid, gains, xpGains)
            .then((res) => {
              engineRef.current?.setProfessions(res.professions);
              setAccountProfile((prev) => {
                const next = prev ? { ...prev, materials: res.materials, professions: res.professions } : prev;
                accountProfileRef.current = next;
                return next;
              });
            })
            .catch((err) => console.error('Failed updating materials/professions:', err));
        },
        onGameEvent: (ev) => {
          const entry: ChatMessageEntry = {
            id: `game_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            channel: 'game',
            senderUid: 'system',
            senderName: 'Game',
            senderRole: 'player',
            text: ev.text,
            color: ev.color,
            createdAtMs: Date.now(),
          };
          setGameLogs((prev) => [...prev.slice(-79), entry]);
          if (activeChatTabRef.current !== 'game') {
            setUnreadTabs((prev) => (prev.game ? prev : { ...prev, game: true }));
          }
          if (ev.rareDrop) {
            const activeUser = currentUserRef.current;
            const activeGrp = myGroupsRef.current[0];
            if (activeUser && activeGrp) {
              void sendChatMessage({
                channel: activeGrp.type,
                groupId: activeGrp.id,
                senderUid: activeUser.uid,
                senderName: hudRef.current.username || 'Player',
                senderRole: getUserRole(activeUser),
                text: `[Rare Drop] ${ev.text}`,
              }).catch(() => {});
            }
          }
        },
        onWorldEvent: (ev) => {
          multiplayerRef.current?.broadcastWorldEvent(ev);
        },
        onWorldBossLiveSync: (partial) => {
          void syncWorldBossLiveState(partial).catch(() => {});
        },
        onInstanceSync: (mapId, state) => {
          void updateInstanceState(mapId, state).catch(() => {});
        },
        onInstanceEnter: (mapId) => {
          instanceUnsubRef.current?.();
          instanceUnsubRef.current = null;
          if (mapId) {
            instanceUnsubRef.current = subscribeInstanceState(mapId, (st) => {
              engineRef.current?.applySharedInstanceState(mapId, st);
            });
          }
        },
        onWorldBossDefeatedWorldChat: (bossName, arenaPlayerCount) => {
          const activeUser = currentUserRef.current;
          if (!activeUser) return;
          const count = Math.max(1, Math.round(arenaPlayerCount));
          const playerLabel = count === 1 ? '1 player' : `${count} players`;
          void sendChatMessage({
            channel: 'world',
            senderUid: activeUser.uid,
            senderName: 'World Boss',
            senderRole: 'player',
            text: `${bossName} has been defeated successfully by ${playerLabel}!`,
          }).catch(() => {});
        },
      }
    );
    engineRef.current = engine;
    engine.setIsAdmin(isAdminAccount(currentUserRef.current));
    engine.setAccountUid(currentUserRef.current?.uid ?? null);
    engine.setKeybinds({
      autoFire: autoFireKeyRef.current,
      ability: abilityKeyRef.current,
      nexus: nexusKeyRef.current,
    });
    engine.setShowShadows(showShadowsRef.current);
    engine.setScreenShakeEnabled(screenShakeRef.current);
    engine.setEntityActionsEnabled(entityActionsRef.current);

    const resizeCanvas = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const rect = container.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      engine.setCanvasSize(w, h);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resizeCanvas()) : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable)
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentUserRef.current) return;
      if (e.key === 'F9' && isAdminAccount(currentUserRef.current)) {
        e.preventDefault();
        setAdminPanelOpen((open) => !open);
        return;
      }
      if (e.key === 'Escape') {
        if (activeNpcModalRef.current) {
          setActiveNpcModal(null);
          return;
        }
        if (friendsOpenRef.current) {
          setFriendsOpen(false);
          return;
        }
        if (worldOpenRef.current) {
          setWorldOpen(false);
          return;
        }
        if (isSettingsOpenRef.current) {
          setIsSettingsOpen(false);
          return;
        }
      }
      if (activeNpcModalRef.current || isRebindingKeyRef.current) {
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.key === 'Enter') {
        if (
          hudRef.current.phase === 'PLAYING' &&
          !isSettingsOpenRef.current &&
          !friendsOpenRef.current &&
          !worldOpenRef.current
        ) {
          e.preventDefault();
          engine.clearInputs();
          setActiveChatTab((prev) => prev ?? 'world');
          setChatFocusSignal((s) => s + 1);
        }
        return;
      }
      if (e.key === 'Tab') {
        if (
          hudRef.current.phase === 'PLAYING' &&
          !isSettingsOpenRef.current &&
          !friendsOpenRef.current &&
          !worldOpenRef.current
        ) {
          e.preventDefault();
          setTabListOpen(true);
        }
        return;
      }
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      engine.handleKeyDown(e.key === ' ' ? 'Space' : e.key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        setTabListOpen(false);
        return;
      }
      if (!currentUserRef.current) return;
      if (activeNpcModalRef.current || isRebindingKeyRef.current) {
        return;
      }
      if (isTypingTarget(e.target)) return;
      engine.handleKeyUp(e.key === ' ' ? 'Space' : e.key);
    };

    const onBlur = () => {
      engine.clearInputs();
      setTabListOpen(false);
    };
    const onUnlockAudio = () => retroAudio.unlock();
    const onWindowMouseMove = (e: MouseEvent) => {
      const c = canvasRef.current;
      if (!c) return;
      const rect = c.getBoundingClientRect();
      engine.handleMouseMove(e.clientX - rect.left, e.clientY - rect.top);
    };
    const onWindowMouseUp = (e: MouseEvent) => {
      engine.handleMouseUp(e.button);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onUnlockAudio);
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);

    let rafId = 0;
    let lastTime = performance.now();
    let lastRenderTime = performance.now();
    let lastMinimapRenderMs = 0;
    let lastMinimapZoom = -1;
    let lastMinimapMapId = '';

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);

      const targetFps = fpsLimitRef.current;
      if (targetFps > 0 && targetFps < 240) {
        const interval = 1000 / targetFps;
        if (now - lastRenderTime < interval - 1.5) {
          return;
        }
        lastRenderTime = now - ((now - lastRenderTime) % interval);
      } else {
        lastRenderTime = now;
      }

      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      engine.update(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        engine.render(ctx);
      }

      const mm = minimapRef.current;
      const mmCtx = mm?.getContext('2d');
      const curZoom = minimapZoomRef.current;
      const curMapId = hudRef.current.mapId;
      if (
        mm &&
        mmCtx &&
        (now - lastMinimapRenderMs >= 100 ||
          curZoom !== lastMinimapZoom ||
          curMapId !== lastMinimapMapId)
      ) {
        engine.renderMinimap(mmCtx, mm.width, mm.height, curZoom);
        lastMinimapRenderMs = now;
        lastMinimapZoom = curZoom;
        lastMinimapMapId = curMapId;
      }
    };

    rafId = requestAnimationFrame(frame);

    // Initialize PeerJS multiplayer bridge attached to the active GameEngine
    const mpClient = new PeerMultiplayerClient({
      getLocalState: () => engine.getLocalNetworkState(),
      getPresenceExtra: () => {
        const h = hudRef.current;
        const ap = accountProfileRef.current;
        return {
          level: h.level,
          classId: h.classId,
          gold: ap?.gold ?? h.gold,
          profs: formatProfsSummary(ap?.professions, isAdminAccount(currentUserRef.current)),
        };
      },
      onRemoteState: (peerId, payload) => engine.upsertRemotePlayer(peerId, payload),
      onWorldEvent: (ev) => engine.applyNetworkWorldEvent(ev),
      onRemoteLeave: (peerId) => engine.removeRemotePlayer(peerId),
      onClearAllRemotes: () => engine.clearRemotePlayers(),
      onWorldPlayersUpdated: (players) => {
        const sorted = sortWorldPlayers(players);
        setWorldPlayers(sorted);
        engine.syncPresenceRemotes(sorted);
      },
    });
    multiplayerRef.current = mpClient;

    const onBeforeUnload = () => {
      mpClient.destroy();
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      mpClient.destroy();
      multiplayerRef.current = null;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerdown', onUnlockAudio);
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, []);

  // Join rooms/nexus & connect to WebRTC peers whenever player enters a playable zone
  useEffect(() => {
    const client = multiplayerRef.current;
    if (!client) return;

    if (authReady && user && hud.phase === 'PLAYING') {
      void client.enterZone(
        hud.mapId,
        user.uid,
        hud.username,
        getUserRole(user),
        hud.regionLabel
      );
    } else {
      void client.leave();
    }
  }, [authReady, user, hud.phase, hud.mapId, hud.username]);

  // Sync active biome/region (e.g. Beach -> Godrealm) without resetting PeerJS connections
  useEffect(() => {
    const client = multiplayerRef.current;
    if (!client || !authReady || !user || hud.phase !== 'PLAYING') return;
    client.updatePresenceMeta(hud.regionLabel, hud.username, getUserRole(user));
  }, [authReady, user, hud.phase, hud.regionLabel, hud.username]);

  const handlePlayCharacter = (character: SavedCharacter) => {
    setDeathSummary(null);
    engineRef.current?.loadSavedCharacter(character);
  };

  const handleDeleteCharacter = (id: string) => {
    const uid = currentUserRef.current?.uid;
    setRoster((prev) => prev.filter((c) => c.id !== id));
    if (uid) {
      void deleteCloudCharacter(uid, id).catch((err) => {
        console.error('Failed deleting character:', err);
      });
    }
  };

  const handlePrestigeCharacter = async (characterId: string) => {
    const activeUser = currentUserRef.current;
    if (!activeUser) throw new Error('Sign in required.');
    await prestigeCloudCharacter(activeUser.uid, characterId);
    setRoster((prev) =>
      prev.map((c) => (c.id === characterId ? { ...c, prestiged: true } : c))
    );
    engineRef.current?.setActiveCharacterPrestiged(characterId, true);
  };

  const handleStartNewCharacter = (
    classId: ClassId,
    username: string,
    skipTutorial: boolean
  ) => {
    if (roster.length >= MAX_CHARACTER_SLOTS) return;
    setDeathSummary(null);
    engineRef.current?.startGame(skipTutorial, classId, username);
  };

  const handlePlayAgain = () => {
    setDeathSummary(null);
    engineRef.current?.respawnAfterDeath();
  };

  const handleChangeCharacter = () => {
    setDeathSummary(null);
    engineRef.current?.returnToCharacterSelect();
  };

  const handleSignOut = async () => {
    setDeathSummary(null);
    setAdminPanelOpen(false);
    setAdminGodMode(false);
    engineRef.current?.setIsAdmin(false);
    engineRef.current?.resetToTitle();
    await signOut(auth);
  };

  const handleUpdateSocialSettings = (next: SocialSettings) => {
    setSocialSettings(next);
    if (user) {
      void saveSocialSettings(user.uid, next).catch(() => {});
    }
  };

  const resolveWhisperPeerByName = async (name: string): Promise<{ uid: string; username: string } | null> => {
    const clean = name.trim().toLowerCase();
    if (!clean) return null;
    const friendHit = friendsRef.current.find((f) => f.username.toLowerCase() === clean);
    if (friendHit) return { uid: friendHit.uid, username: friendHit.username };
    if (user) {
      const whisperHit = [...whispersRef.current]
        .reverse()
        .find(
          (w) =>
            (w.fromUid !== user.uid && w.fromUsername.toLowerCase() === clean) ||
            (w.toUid !== user.uid && w.toUsername.toLowerCase() === clean)
        );
      if (whisperHit) {
        return whisperHit.fromUid === user.uid
          ? { uid: whisperHit.toUid, username: whisperHit.toUsername }
          : { uid: whisperHit.fromUid, username: whisperHit.fromUsername };
      }
    }
    const onlineHit = worldPlayers.find((p) => p.username.toLowerCase() === clean);
    if (onlineHit) return { uid: onlineHit.uid, username: onlineHit.username };
    const lookedUp = await lookupPlayerByName(name, worldPlayers);
    return lookedUp ? { uid: lookedUp.uid, username: lookedUp.username } : null;
  };

  const verifyCanWhisperTarget = async (target: { uid: string; username: string }) => {
    if (!user) throw new Error('You must be signed in.');
    if (target.uid === user.uid) {
      throw new Error('You cannot whisper yourself.');
    }
    if (blockedUidSet.has(target.uid)) {
      throw new Error(`Unblock ${target.username} before whispering them.`);
    }
    const hasWhisperHistoryWithTarget = whispersRef.current.some(
      (w) =>
        (w.fromUid === target.uid && w.toUid === user.uid) ||
        (w.fromUid === user.uid && w.toUid === target.uid)
    );
    if (
      !isAdminAccount(user) &&
      !friendsRef.current.some((f) => f.uid === target.uid) &&
      !hasWhisperHistoryWithTarget
    ) {
      throw new Error(`${target.username} must accept your friend request before you can whisper them.`);
    }
    const targetSocial = await getSocialSettings(target.uid);
    if (!targetSocial.allowWhispers) {
      throw new Error(`${target.username} has whispers turned off.`);
    }
  };

  const sendVerifiedWhisper = async (toUid: string, toUsername: string, text: string) => {
    if (!user) return;
    await verifyCanWhisperTarget({ uid: toUid, username: toUsername });
    await sendWhisperMessage({
      fromUid: user.uid,
      fromUsername: hud.username,
      fromRole: getUserRole(user),
      toUid,
      toUsername,
      text,
    });
    lastWhisperPeerRef.current = { uid: toUid, username: toUsername };
  };

  const openWhisperComposer = async (
    target: { uid: string; username: string },
    enforceFriendCheck = true
  ) => {
    if (enforceFriendCheck) {
      await verifyCanWhisperTarget(target);
    }
    lastWhisperPeerRef.current = target;
    setWhisperTarget(target);
    setActiveChatTab((prev) => (prev === null ? 'world' : prev));
  };

  const handleSlashCommand = async (rawText: string): Promise<boolean> => {
    if (!user) {
      throw new Error('You must be signed in to use commands.');
    }
    const trimmed = rawText.trim();
    if (!trimmed.startsWith('/')) return false;

    const cmdMatch = trimmed.match(/^\/([a-zA-Z]+)(?:\s+([\s\S]*))?$/);
    if (!cmdMatch) {
      throw new Error('Invalid command. Try /w <name> <msg> or /r <name> <msg>.');
    }
    const cmd = cmdMatch[1].toLowerCase();
    const rest = (cmdMatch[2] ?? '').trim();

    if (cmd === 'announce') {
      if (!isAdminAccount(user)) {
        throw new Error('Only Admin Krozeey can use /announce.');
      }
      if (!rest) {
        throw new Error('Usage: /announce <message>');
      }
      await sendChatMessage({
        channel: 'announcement',
        senderUid: user.uid,
        senderName: hud.username,
        senderRole: getUserRole(user),
        text: rest,
      });
      return true;
    }

    if (cmd === 'w' || cmd === 'whisper' || cmd === 'tell' || cmd === 't' || cmd === 'msg') {
      const argMatch = rest.match(/^(\S+)(?:\s+([\s\S]+))?$/);
      if (!argMatch) {
        throw new Error('Usage: /w <playerName> [message]');
      }
      const targetName = argMatch[1].trim();
      const messageBody = (argMatch[2] ?? '').trim();
      const resolved = await resolveWhisperPeerByName(targetName);
      if (!resolved) {
        throw new Error(`Player "${targetName}" was not found.`);
      }
      if (!messageBody) {
        await openWhisperComposer(resolved, true);
        return true;
      }
      await sendVerifiedWhisper(resolved.uid, resolved.username, messageBody);
      return true;
    }

    if (cmd === 'r' || cmd === 'reply') {
      const latestWhisper = [...whispersRef.current].reverse().find((w) => w.fromUid !== user.uid);
      const currentPeer =
        whisperTarget ??
        lastWhisperPeerRef.current ??
        (latestWhisper ? { uid: latestWhisper.fromUid, username: latestWhisper.fromUsername } : null);
      if (!rest) {
        if (!currentPeer) {
          throw new Error('Usage: /r <playerName> [message]');
        }
        await openWhisperComposer(currentPeer, true);
        return true;
      }
      const argMatch = rest.match(/^(\S+)(?:\s+([\s\S]+))?$/);
      const firstToken = argMatch ? argMatch[1].trim() : rest;
      const remainder = argMatch?.[2]?.trim() ?? '';

      const lowerFirst = firstToken.toLowerCase();
      const knownMatch =
        friendsRef.current.find((f) => f.username.toLowerCase() === lowerFirst) ||
        worldPlayers.find((p) => p.username.toLowerCase() === lowerFirst) ||
        (currentPeer && currentPeer.username.toLowerCase() === lowerFirst
          ? { uid: currentPeer.uid, username: currentPeer.username }
          : null);

      if (knownMatch) {
        const target = { uid: knownMatch.uid, username: knownMatch.username };
        if (!remainder) {
          await openWhisperComposer(target, true);
          return true;
        }
        await sendVerifiedWhisper(target.uid, target.username, remainder);
        return true;
      }

      if (currentPeer) {
        await sendVerifiedWhisper(currentPeer.uid, currentPeer.username, rest);
        return true;
      }

      const lookedUp = await lookupPlayerByName(firstToken, worldPlayers);
      if (lookedUp) {
        const target = { uid: lookedUp.uid, username: lookedUp.username };
        if (!remainder) {
          await openWhisperComposer(target, true);
          return true;
        }
        await sendVerifiedWhisper(target.uid, target.username, remainder);
        return true;
      }

      throw new Error('No recent whisper to reply to. Use /r <name> <message> or /w <name> <message>.');
    }

    throw new Error(`Unknown command "/${cmd}". Try /w <name> <msg> or /r <name> <msg>.`);
  };

  const teleportToPlayerByUid = (targetUid: string, fallbackName: string) => {
    const rv = hudRef.current.remoteVitals.find((r) => r.uid === targetUid);
    if (rv) {
      engineRef.current?.teleportToTeammate({
        mapId: rv.zone as MapId,
        x: rv.x,
        y: rv.y,
        targetName: rv.username,
      });
      return;
    }
    const wp = worldPlayersRef.current.find((p) => p.uid === targetUid);
    if (wp) {
      engineRef.current?.teleportToTeammate({
        mapId: wp.zone as MapId,
        tx: wp.tx,
        ty: wp.ty,
        targetName: wp.username,
      });
      return;
    }
    engineRef.current?.notifyAction(`${fallbackName} is offline`, '#f87171');
  };

  adminHelperRefs.current = {
    teleportToPlayerByUid,
    updateGoldState,
    syncActiveCharacterLeaderboard,
  };

  const handleAdminClose = useCallback(() => setAdminPanelOpen(false), []);
  const getAdminRemoteVitals = useCallback(() => hudRef.current.remoteVitals, []);
  const getAdminPlayerTile = useCallback(
    () => engineRef.current?.getPlayerTileCoords() ?? { tx: 0, ty: 0 },
    []
  );
  const getAdminFortresses = useCallback(
    () => engineRef.current?.getRealmFortresses() ?? [],
    []
  );
  const handleAdminToggleGodMode = useCallback((enabled: boolean) => {
    if (!isAdminAccount(currentUserRef.current)) return;
    setAdminGodMode(enabled);
    engineRef.current?.setAdminGodMode(enabled);
  }, []);
  const handleAdminGiveItem = useCallback((item: ItemDefinition) => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminGiveItem(item);
  }, []);
  const handleAdminSpawnBag = useCallback((tier: BagTier, items: ItemDefinition[]) => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminSpawnBag(tier, items);
  }, []);
  const handleAdminTeleport = useCallback(
    (opts: {
      mapId: MapId;
      tileX?: number;
      tileY?: number;
      realmZone?: 'BEACH' | 'LOWLANDS' | 'HIGHLANDS' | 'GODLANDS';
      fortressIndex?: number;
    }) => {
      if (!isAdminAccount(currentUserRef.current)) return;
      engineRef.current?.adminTeleportToLocation(opts);
    },
    []
  );
  const handleAdminTeleportToPlayer = useCallback(
    (target: { uid: string; username: string }) => {
      if (!isAdminAccount(currentUserRef.current)) return;
      adminHelperRefs.current.teleportToPlayerByUid(target.uid, target.username);
    },
    []
  );
  const handleAdminAdjustGold = useCallback(async (delta: number) => {
    const activeUser = currentUserRef.current;
    if (!activeUser || !isAdminAccount(activeUser)) return;
    const nextGold = await adjustAccountGold(activeUser.uid, delta);
    adminHelperRefs.current.updateGoldState(nextGold);
    retroAudio.playPotion();
    engineRef.current?.notifyAction(
      delta >= 0 ? `+${delta.toLocaleString()}g` : `${delta.toLocaleString()}g`,
      '#facc15'
    );
  }, []);
  const handleAdminAddFame = useCallback((amount: number) => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminAddFame(amount);
  }, []);
  const handleAdminResetPlayerAccount = useCallback(
    async (
      target: { uid: string; username: string },
      options: { wipeProfile: boolean }
    ) => {
      const activeUser = currentUserRef.current;
      if (!activeUser || !isAdminAccount(activeUser)) return;
      if (target.uid === activeUser.uid) {
        engineRef.current?.notifyAction('Cannot live-reset your own admin account here.', '#f87171');
        return;
      }
      try {
        const res = await adminResetPlayerAccount(target.uid, options);
        retroAudio.playLevelUp();
        engineRef.current?.notifyAction(
          `Reset ${target.username}: ${res.deletedCharacters} char(s) wiped${res.wipedProfile ? ' + profile reset' : ''} & kicked live!`,
          '#fbbf24'
        );
      } catch (err) {
        console.error('Failed resetting player account:', err);
        engineRef.current?.notifyAction(
          err instanceof Error ? err.message : 'Failed to reset player account',
          '#ef4444'
        );
      }
    },
    []
  );
  const handleAdminSetHousingTier = useCallback(async (tier: number) => {
    const activeUser = currentUserRef.current;
    if (!activeUser || !isAdminAccount(activeUser)) return;
    try {
      const res = await adminSetHousingTier(activeUser.uid, tier);
      let nextProf: UserAccountProfile | null = null;
      setAccountProfile((prev) => {
        const next = prev
          ? {
              ...prev,
              housingTier: res.housingTier,
              housingUpgradeTargetTier: res.housingUpgradeTargetTier,
              housingUpgradeCompletesAtMs: res.housingUpgradeCompletesAtMs,
            }
          : prev;
        accountProfileRef.current = next;
        nextProf = next;
        return next;
      });
      engineRef.current?.setHousingTier(res.housingTier);
      adminHelperRefs.current.syncActiveCharacterLeaderboard(nextProf ?? accountProfileRef.current);
      retroAudio.playLevelUp();
      engineRef.current?.notifyAction(
        `Homestead set to Tier ${res.housingTier}!`,
        '#2dd4bf'
      );
    } catch (err) {
      console.error(err);
      engineRef.current?.notifyAction(
        err instanceof Error ? err.message : 'Failed to update Homestead tier',
        '#ef4444'
      );
    }
  }, []);
  const handleAdminUnlockAllVip = useCallback(async () => {
    const activeUser = currentUserRef.current;
    if (!activeUser || !isAdminAccount(activeUser)) return;
    try {
      const res = await adminUnlockAllVip(activeUser.uid);
      setAccountProfile((prev) => {
        const next = prev ? { ...prev, professions: res.professions } : prev;
        accountProfileRef.current = next;
        return next;
      });
      engineRef.current?.setProfessions(res.professions);
      retroAudio.playLevelUp();
      engineRef.current?.notifyAction(
        'All VIP unlocks (Smithing, Fishing & VIP perks) unlocked!',
        '#fbbf24'
      );
    } catch (err) {
      console.error(err);
      engineRef.current?.notifyAction(
        err instanceof Error ? err.message : 'Failed to unlock VIP perks',
        '#ef4444'
      );
    }
  }, []);
  const handleAdminRefillAll = useCallback(() => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminRefillVitalsAndPotions();
  }, []);
  const handleAdminLevelUp = useCallback((levels: number) => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminLevelUp(levels);
  }, []);
  const handleAdminResetLevel = useCallback(() => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminResetLevel();
  }, []);
  const handleAdminResetProfessions = useCallback(async () => {
    const activeUser = currentUserRef.current;
    if (!activeUser || !isAdminAccount(activeUser)) return;
    try {
      const starterProfile = await resetAccountToStarter(activeUser.uid);
      accountProfileRef.current = starterProfile;
      setAccountProfile(starterProfile);
      setRoster([]);
      setDeathSummary(null);
      setActiveNpcModal(null);
      setAdminPanelOpen(false);
      setAdminGodMode(false);
      engineRef.current?.setAdminGodMode(false);
      engineRef.current?.setAccountContext(0, starterProfile.lastUsername, 0);
      engineRef.current?.setProfessions(starterProfile.professions);
      engineRef.current?.setHousingTier(starterProfile.housingTier);
      engineRef.current?.initNewRun(false, false, 'wizard', starterProfile.lastUsername);
      retroAudio.playPotion();
    } catch (err) {
      console.error(err);
      engineRef.current?.notifyAction('Failed to reset account', '#ef4444');
    }
  }, []);
  const handleAdminWarpToBeachGate = useCallback((bossId?: WorldBossId) => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminTeleportToBeachGate(bossId ?? 'kraken');
  }, []);
  const handleAdminForceWorldBoss = useCallback((bossId: WorldBossId | 'RANDOM') => {
    if (!isAdminAccount(currentUserRef.current)) return;
    const nextId =
      bossId === 'RANDOM'
        ? pickRandomWorldBossId(hudRef.current.worldBoss.activeBossId)
        : bossId;
    const now = Date.now();
    void updateWorldBossSchedule({
      overrideMode: 'BRIDGE_OPEN',
      activeBossId: nextId,
      cycleKey: `ov_${now}_BRIDGE_OPEN`,
      lastCycleKey: `ov_${now}_BRIDGE_OPEN`,
      phaseStartedAtMs: now,
      phaseEndsAtMs: now + 10 * 60 * 1000,
      arenaLocked: true,
      arenaCountdownEndsAtMs: 0,
      bossSpawned: false,
      bossDefeated: false,
      defeatedMinionIds: [],
      entranceClosed: false,
      entranceClosesAtMs: 0,
      arenaOpensAtMs: 0,
      arenaLocksAtMs: 0,
      arenaStage: 'minions',
    });
    engineRef.current?.adminForceWorldBoss(nextId);
  }, []);
  const handleAdminEquipGodGear = useCallback(() => {
    if (!isAdminAccount(currentUserRef.current)) return;
    engineRef.current?.adminEquipGodGear();
  }, []);
  const handleAdminWorldBossAction = useCallback(
    (mode: 'AUTO' | 'GATE_WAIT' | 'BRIDGE_OPEN' | 'ARENA_COUNTDOWN') => {
      if (!isAdminAccount(currentUserRef.current)) return;
      const now = Date.now();
      if (mode === 'AUTO') {
        void updateWorldBossSchedule({ overrideMode: 'AUTO', phaseStartedAtMs: now, phaseEndsAtMs: 0 });
        engineRef.current?.notifyAction('World Boss set to Hourly Auto Schedule', '#c084fc');
      } else if (mode === 'GATE_WAIT') {
        void updateWorldBossSchedule({
          overrideMode: 'GATE_WAIT',
          cycleKey: `ov_${now}_GATE_WAIT`,
          lastCycleKey: `ov_${now}_GATE_WAIT`,
          phaseStartedAtMs: now,
          phaseEndsAtMs: now + 5 * 60 * 1000,
          arenaLocked: true,
          arenaCountdownEndsAtMs: 0,
          bossSpawned: false,
          bossDefeated: false,
          defeatedMinionIds: [],
          entranceClosed: false,
          entranceClosesAtMs: 0,
          arenaOpensAtMs: 0,
          arenaLocksAtMs: 0,
          arenaStage: 'minions',
        });
        engineRef.current?.resetWorldBossInstance(true);
        engineRef.current?.notifyAction('Started 5m World Boss Gate Wait!', '#facc15');
      } else if (mode === 'BRIDGE_OPEN') {
        void updateWorldBossSchedule({
          overrideMode: 'BRIDGE_OPEN',
          cycleKey: `ov_${now}_BRIDGE_OPEN`,
          lastCycleKey: `ov_${now}_BRIDGE_OPEN`,
          phaseStartedAtMs: now,
          phaseEndsAtMs: now + 10 * 60 * 1000,
          arenaLocked: true,
          arenaCountdownEndsAtMs: 0,
          bossSpawned: false,
          bossDefeated: false,
          defeatedMinionIds: [],
          entranceClosed: false,
          entranceClosesAtMs: 0,
          arenaOpensAtMs: 0,
          arenaLocksAtMs: 0,
          arenaStage: 'minions',
        });
        engineRef.current?.resetWorldBossInstance(true);
        engineRef.current?.notifyAction('World Boss Gate OPENED!', '#38bdf8');
      } else if (mode === 'ARENA_COUNTDOWN') {
        void updateWorldBossSchedule({
          overrideMode: 'BRIDGE_OPEN',
          cycleKey: `ov_${now}_BRIDGE_OPEN`,
          lastCycleKey: `ov_${now}_BRIDGE_OPEN`,
          phaseStartedAtMs: now,
          phaseEndsAtMs: now + 10 * 60 * 1000,
          arenaLocked: false,
          arenaCountdownEndsAtMs: now + 15_000,
          bossSpawned: false,
          bossDefeated: false,
          defeatedMinionIds: [],
          entranceClosed: false,
          entranceClosesAtMs: 0,
          arenaOpensAtMs: 0,
          arenaLocksAtMs: now + 15_000,
          arenaStage: 'open_rush',
        });
        engineRef.current?.adminStartWorldBossArenaCountdown();
      }
    },
    []
  );
  const handleAdminInstantHatchEggs = useCallback(async () => {
    const activeUser = currentUserRef.current;
    if (!activeUser || !isAdminAccount(activeUser)) return;
    const nextIncubators = await instantFinishAllPetIncubators(activeUser.uid);
    setAccountProfile((prev) => {
      const next = prev ? { ...prev, petIncubators: nextIncubators } : prev;
      accountProfileRef.current = next;
      return next;
    });
    retroAudio.playLevelUp();
    engineRef.current?.notifyAction('All incubating eggs are ready to pull!', '#f472b6');
  }, []);

  return (
    <div className="w-screen h-screen bg-[#0b0d12] flex overflow-hidden">
      {/* Main Canvas Viewport */}
      <div ref={containerRef} className="relative flex-1 h-full overflow-hidden">
        <canvas
          ref={canvasRef}
          style={brightness !== 100 ? { filter: `brightness(${brightness}%)` } : undefined}
          className="block w-full h-full cursor-crosshair pixelated"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            engineRef.current?.handleMouseMove(e.clientX - rect.left, e.clientY - rect.top);
          }}
          onMouseDown={(e) => {
            if (e.button === 0 && playerContextMenu) {
              setPlayerContextMenu(null);
            }
            const rect = e.currentTarget.getBoundingClientRect();
            engineRef.current?.handleMouseDown(
              e.button,
              e.clientX - rect.left,
              e.clientY - rect.top
            );
          }}
          onMouseUp={(e) => engineRef.current?.handleMouseUp(e.button)}
          onContextMenu={(e) => {
            e.preventDefault();
            if (!user || hud.phase !== 'PLAYING') {
              setPlayerContextMenu(null);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const hit = engineRef.current?.findRemotePlayerAtScreenPos(
              e.clientX - rect.left,
              e.clientY - rect.top
            );
            if (!hit) {
              setPlayerContextMenu(null);
              return;
            }
            const wp = worldPlayers.find((p) => p.uid === hit.uid);
            setPlayerContextMenu({
              uid: hit.uid,
              username: wp?.username ?? hit.username,
              role: wp?.role ?? (hit.isAdmin ? 'admin' : 'player'),
              x: e.clientX,
              y: e.clientY,
            });
          }}
        />

        {/* Right-Click World Player Context Menu */}
        {user && hud.phase === 'PLAYING' && playerContextMenu && (() => {
          const target = playerContextMenu;
          const isFriend = friends.some((f) => f.uid === target.uid);
          const inMyPartyOrRaid = Boolean(
            partyGroup?.members.some((m) => m.uid === target.uid) ||
              raidGroup?.members.some((m) => m.uid === target.uid)
          );
          const menuLeft = Math.max(8, Math.min(window.innerWidth - 196, target.x + 6));
          const menuTop = Math.max(8, Math.min(window.innerHeight - 236, target.y + 6));
          const fallbackOnline: RoomPlayerEntry[] = [
            {
              peerId: '',
              uid: target.uid,
              username: target.username,
              zone: hud.mapId,
              region: hud.regionLabel,
              tx: 0,
              ty: 0,
              role: target.role,
              updatedAt: Date.now(),
            },
            ...worldPlayers,
          ];
          return (
            <div
              style={{ left: menuLeft, top: menuTop }}
              onMouseDown={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
              className="fixed z-50 w-44 bg-[#111522]/98 border border-[#3a435e] shadow-2xl p-1.5 space-y-1 select-none"
            >
              <div className="px-2 py-1 border-b border-[#252c40] flex items-center gap-1.5">
                {target.role === 'admin' && (
                  <Crown className="w-3 h-3 text-yellow-400 shrink-0" />
                )}
                {target.role === 'vip' && (
                  <Sparkles className="w-3 h-3 text-cyan-400 shrink-0" />
                )}
                <span
                  className={`text-xs font-mono font-semibold truncate ${
                    target.role === 'admin'
                      ? 'text-yellow-300'
                      : target.role === 'vip'
                      ? 'text-cyan-300'
                      : 'text-slate-100'
                  }`}
                >
                  {target.username}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPlayerContextMenu(null);
                  if (isFriend) {
                    void removeFriend(user.uid, target.uid)
                      .then(() =>
                        engineRef.current?.notifyAction(`Removed ${target.username}`, '#94a3b8')
                      )
                      .catch((err) =>
                        engineRef.current?.notifyAction(
                          err instanceof Error ? err.message : 'Remove friend failed',
                          '#f87171'
                        )
                      );
                  } else {
                    void sendFriendRequest({
                      fromUid: user.uid,
                      fromUsername: hud.username,
                      fromRole: getUserRole(user),
                      targetName: target.username,
                      myFriends: friends,
                      onlinePlayersFallback: fallbackOnline,
                    })
                      .then((res) =>
                        engineRef.current?.notifyAction(
                          res.outcome === 'accepted'
                            ? `You and ${res.username} are now friends!`
                            : `Friend request sent to ${res.username}!`,
                          '#38bdf8'
                        )
                      )
                      .catch((err) =>
                        engineRef.current?.notifyAction(
                          err instanceof Error ? err.message : 'Friend request failed',
                          '#f87171'
                        )
                      );
                  }
                }}
                className={`w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono border border-transparent cursor-pointer ${
                  isFriend
                    ? 'text-slate-200 hover:bg-[#1e2436] hover:border-slate-500/60'
                    : 'text-sky-200 hover:bg-sky-950/70 hover:border-sky-500/60'
                }`}
              >
                {isFriend ? (
                  <UserMinus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                )}
                <span>{isFriend ? 'Remove Friend' : 'Add Friend'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlayerContextMenu(null);
                  void sendGroupInvite({
                    fromUid: user.uid,
                    fromUsername: hud.username,
                    fromRole: getUserRole(user),
                    fromClassId: hud.classId,
                    target: { uid: target.uid, username: target.username },
                    groupType: 'party',
                    existingGroup: partyGroup,
                    currentGroups: myGroups,
                    onlinePlayersFallback: fallbackOnline,
                  })
                    .then(() =>
                      engineRef.current?.notifyAction(
                        `Party invite sent to ${target.username}`,
                        '#34d399'
                      )
                    )
                    .catch((err) =>
                      engineRef.current?.notifyAction(
                        err instanceof Error ? err.message : 'Party invite failed',
                        '#f87171'
                      )
                    );
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-emerald-200 hover:bg-emerald-950/70 border border-transparent hover:border-emerald-500/60 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Invite to Party</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlayerContextMenu(null);
                  void sendGroupInvite({
                    fromUid: user.uid,
                    fromUsername: hud.username,
                    fromRole: getUserRole(user),
                    fromClassId: hud.classId,
                    target: { uid: target.uid, username: target.username },
                    groupType: 'raid',
                    existingGroup: raidGroup,
                    currentGroups: myGroups,
                    onlinePlayersFallback: fallbackOnline,
                  })
                    .then(() =>
                      engineRef.current?.notifyAction(
                        `Raid invite sent to ${target.username}`,
                        '#fbbf24'
                      )
                    )
                    .catch((err) =>
                      engineRef.current?.notifyAction(
                        err instanceof Error ? err.message : 'Raid invite failed',
                        '#f87171'
                      )
                    );
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-amber-200 hover:bg-amber-950/70 border border-transparent hover:border-amber-500/60 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Invite to Raid</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlayerContextMenu(null);
                  if (activeTrade) {
                    engineRef.current?.notifyAction('Finish your current trade first!', '#fbbf24');
                    return;
                  }
                  void createTradeRequest({
                    fromUid: user.uid,
                    fromUsername: hud.username,
                    fromRole: getUserRole(user),
                    toUid: target.uid,
                    toUsername: target.username,
                    toRole: target.role,
                  })
                    .then(() =>
                      engineRef.current?.notifyAction(
                        `Trade request sent to ${target.username}`,
                        '#fbbf24'
                      )
                    )
                    .catch((err) =>
                      engineRef.current?.notifyAction(
                        err instanceof Error ? err.message : 'Trade failed',
                        '#f87171'
                      )
                    );
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-amber-100 hover:bg-amber-950/70 border border-transparent hover:border-amber-400/60 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Trade Player</span>
              </button>

              {inMyPartyOrRaid && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayerContextMenu(null);
                      teleportToPlayerByUid(target.uid, target.username);
                    }}
                    className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-sky-200 hover:bg-sky-950/70 border border-transparent hover:border-sky-500/60 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>Teleport to Player</span>
                  </button>
                  {(() => {
                    const managedGroup =
                      (partyGroup &&
                      partyGroup.leaderUid === user.uid &&
                      partyGroup.members.some((m) => m.uid === target.uid)
                        ? partyGroup
                        : null) ||
                      (raidGroup &&
                      raidGroup.leaderUid === user.uid &&
                      raidGroup.members.some((m) => m.uid === target.uid)
                        ? raidGroup
                        : null);
                    if (!managedGroup) return null;
                    const isRaidGrp = managedGroup.type === 'raid';
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPlayerContextMenu(null);
                            void transferGroupLeader(managedGroup.id, user.uid, target.uid)
                              .then(() =>
                                engineRef.current?.notifyAction(
                                  `${target.username} is now ${isRaidGrp ? 'Raid' : 'Party'} Leader!`,
                                  '#fbbf24'
                                )
                              )
                              .catch((err) =>
                                engineRef.current?.notifyAction(
                                  err instanceof Error ? err.message : 'Transfer failed',
                                  '#f87171'
                                )
                              );
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-amber-200 hover:bg-amber-950/70 border border-transparent hover:border-amber-500/60 cursor-pointer"
                        >
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{isRaidGrp ? 'Make Raid Leader' : 'Make Party Leader'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPlayerContextMenu(null);
                            void kickGroupMember(managedGroup.id, user.uid, target.uid)
                              .then(() =>
                                engineRef.current?.notifyAction(
                                  `Kicked ${target.username} from ${isRaidGrp ? 'Raid' : 'Party'}.`,
                                  '#f87171'
                                )
                              )
                              .catch((err) =>
                                engineRef.current?.notifyAction(
                                  err instanceof Error ? err.message : 'Kick failed',
                                  '#f87171'
                                )
                              );
                          }}
                          className="w-full flex items-center gap-2 px-2 py-1 text-[11px] font-mono text-rose-200 hover:bg-rose-950/70 border border-transparent hover:border-rose-500/60 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span>{isRaidGrp ? 'Kick from Raid' : 'Kick from Party'}</span>
                        </button>
                      </>
                    );
                  })()}
                </>
              )}
            </div>
          );
        })()}

        {/* Party & Raid Unit Frames + Top-Left Invite, Friend & Trade Alerts underneath the ZONE box */}
        {user && hud.phase === 'PLAYING' && (
          <GroupUnitFrames
            myUid={user.uid}
            hud={hud}
            partyGroup={partyGroup}
            raidGroup={raidGroup}
            pendingInvites={pendingInvites}
            pendingFriendRequests={pendingFriendRequests}
            pendingIncomingTrades={pendingIncomingTrades}
            worldPlayers={worldPlayers}
            onRespondInvite={async (invite, accept) => {
              await respondToGroupInvite({
                invite,
                myUid: user.uid,
                myUsername: hud.username,
                myRole: getUserRole(user),
                myClassId: hud.classId,
                accept,
                currentSameTypeGroup: invite.groupType === 'party' ? partyGroup : raidGroup,
                currentGroups: myGroups,
              });
              engineRef.current?.notifyAction(
                accept
                  ? `Joined ${invite.fromUsername}'s ${invite.groupType}!`
                  : `Declined ${invite.fromUsername}'s ${invite.groupType} invite.`,
                accept ? '#34d399' : '#94a3b8'
              );
            }}
            onRespondFriendRequest={async (req, accept) => {
              await respondToFriendRequest({
                request: req,
                myUid: user.uid,
                myUsername: hud.username,
                myRole: getUserRole(user),
                accept,
              });
              engineRef.current?.notifyAction(
                accept
                  ? `You and ${req.fromUsername} are now friends!`
                  : `Declined ${req.fromUsername}'s friend request.`,
                accept ? '#38bdf8' : '#94a3b8'
              );
            }}
            onRespondTrade={async (trade, accept) => {
              await respondToTradeRequest(trade.id, accept);
              engineRef.current?.notifyAction(
                accept
                  ? `Trading with ${trade.fromUsername}`
                  : `Declined ${trade.fromUsername}'s trade request.`,
                accept ? '#fbbf24' : '#94a3b8'
              );
            }}
            onWhisperMember={(member: GroupMember) => {
              void openWhisperComposer({ uid: member.uid, username: member.username }, true).catch(
                (err) => {
                  engineRef.current?.notifyAction(
                    err instanceof Error ? err.message : 'Cannot whisper member',
                    '#f87171'
                  );
                }
              );
            }}
            onTeleportMember={(member: GroupMember) => {
              teleportToPlayerByUid(member.uid, member.username);
            }}
            onTradeMember={(member: GroupMember) => {
              if (!user) return;
              if (activeTrade) {
                engineRef.current?.notifyAction('Finish your current trade first!', '#fbbf24');
                return;
              }
              void createTradeRequest({
                fromUid: user.uid,
                fromUsername: hud.username,
                fromRole: getUserRole(user),
                toUid: member.uid,
                toUsername: member.username,
                toRole: member.role,
              }).catch((err) => {
                engineRef.current?.notifyAction(
                  err instanceof Error ? err.message : 'Trade failed',
                  '#f87171'
                );
              });
            }}
            onLeaveGroup={async (group) => {
              if (!user) return;
              await leaveOrDisbandGroup(group, user.uid);
              engineRef.current?.notifyAction(
                group.type === 'raid' ? 'Left Raid group' : 'Left Party',
                '#94a3b8'
              );
            }}
            onMakeLeader={async (group, member) => {
              if (!user) return;
              try {
                await transferGroupLeader(group.id, user.uid, member.uid);
                engineRef.current?.notifyAction(
                  `${member.username} is now ${group.type === 'raid' ? 'Raid' : 'Party'} Leader!`,
                  '#fbbf24'
                );
              } catch (err) {
                engineRef.current?.notifyAction(
                  err instanceof Error ? err.message : 'Failed to transfer leader',
                  '#f87171'
                );
              }
            }}
            onKickMember={async (group, member) => {
              if (!user) return;
              try {
                await kickGroupMember(group.id, user.uid, member.uid);
                engineRef.current?.notifyAction(
                  `Kicked ${member.username} from ${group.type === 'raid' ? 'Raid' : 'Party'}.`,
                  '#f87171'
                );
              } catch (err) {
                engineRef.current?.notifyAction(
                  err instanceof Error ? err.message : 'Failed to kick member',
                  '#f87171'
                );
              }
            }}
          />
        )}

        {/* Krozeey-Exclusive Toggleable Admin Tool */}
        {isAdmin && hud.phase === 'PLAYING' && !adminPanelOpen && (
          <button
            type="button"
            onClick={() => setAdminPanelOpen(true)}
            title="Toggle Krozeey Admin Inspector [F9]"
            className="absolute top-3 left-[254px] z-30 flex items-center gap-1.5 px-2.5 py-1 bg-[#14110b]/95 border border-amber-500/70 hover:border-amber-300 hover:bg-amber-950/70 text-[11px] font-mono font-bold text-amber-300 shadow-lg cursor-pointer transition-colors"
          >
            <Shield className="w-3.5 h-3.5 text-amber-400" />
            <span>ADMIN [F9]</span>
          </button>
        )}

        {/* Top-Right World Boss Gate Countdown Timer */}
        {user && hud.phase === 'PLAYING' && (
          <div
            className={`absolute top-3 right-3 z-20 px-3 py-1.5 border text-[11px] font-mono font-bold tabular-nums shadow-lg pointer-events-none select-none flex items-center gap-2 ${
              hud.worldBoss.gateOpen
                ? hud.worldBoss.activeBossId === 'iron_golem'
                  ? 'bg-[#211608]/92 border-amber-400/80 text-amber-200'
                  : hud.worldBoss.activeBossId === 'giant_spider'
                  ? 'bg-[#081f16]/92 border-emerald-400/80 text-emerald-200'
                  : 'bg-[#081a24]/92 border-cyan-400/80 text-cyan-200'
                : hud.worldBoss.phase === 'ARENA_COUNTDOWN'
                ? 'bg-[#1f1024]/92 border-amber-400/80 text-amber-200'
                : 'bg-[#090b10]/88 border-purple-500/60 text-purple-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                hud.worldBoss.gateOpen
                  ? hud.worldBoss.activeBossId === 'iron_golem'
                    ? 'bg-amber-300 animate-pulse'
                    : hud.worldBoss.activeBossId === 'giant_spider'
                    ? 'bg-emerald-300 animate-pulse'
                    : 'bg-cyan-300 animate-pulse'
                  : hud.worldBoss.phase === 'ARENA_COUNTDOWN'
                  ? 'bg-amber-300 animate-pulse'
                  : 'bg-purple-400'
              }`}
            />
            <span>
              {hud.worldBoss.phase === 'ARENA_COUNTDOWN'
                ? `${hud.worldBoss.bossName} spawns in: ${hud.worldBoss.arenaCountdownSec}s`
                : hud.worldBoss.timerLabel}
            </span>
          </div>
        )}

        {/* World Boss HP Bar (shown while fighting active World Boss) */}
        {user && hud.phase === 'PLAYING' && hud.worldBoss.showBossBar && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-20 w-[440px] max-w-[calc(100vw-80px)] pointer-events-none select-none">
            <div
              className={`bg-[#090b12]/92 border-2 px-3 py-1.5 shadow-2xl ${
                hud.worldBoss.activeBossId === 'iron_golem'
                  ? 'border-amber-500/85'
                  : hud.worldBoss.activeBossId === 'giant_spider'
                  ? 'border-emerald-500/85'
                  : 'border-purple-500/80'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono font-bold mb-1 gap-2">
                <span
                  className={`tracking-wider uppercase flex items-center gap-1.5 flex-wrap ${
                    hud.worldBoss.activeBossId === 'iron_golem'
                      ? 'text-amber-200'
                      : hud.worldBoss.activeBossId === 'giant_spider'
                      ? 'text-emerald-200'
                      : 'text-fuchsia-200'
                  }`}
                >
                  <span>{hud.worldBoss.bossName}</span>
                  {hud.worldBoss.phase === 'FIGHT_DAZED' && (
                    <span className="px-1.5 py-0.5 bg-amber-500/25 border border-amber-400 text-amber-300 text-[10px]">
                      DAZED · 2X CRIT ({hud.worldBoss.dazedRemainingSec}s)
                    </span>
                  )}
                  {hud.worldBoss.phase === 'FIGHT_SUBMERGED' && (
                    <span className="px-1.5 py-0.5 bg-cyan-500/25 border border-cyan-400 text-cyan-200 text-[10px]">
                      SUBMERGED · {hud.worldBoss.miniOctopusesLeft} MINI LEFT
                    </span>
                  )}
                  {hud.worldBoss.phase === 'FIGHT_SHIELDED' && (
                    <span className="px-1.5 py-0.5 bg-slate-500/25 border border-slate-300 text-slate-100 text-[10px]">
                      {hud.worldBoss.minionStatusLabel || 'SHIELDED'}
                    </span>
                  )}
                  {hud.worldBoss.phase === 'FIGHT_ENRAGED' && (
                    <span className="px-1.5 py-0.5 bg-red-600/30 border border-red-400 text-red-200 text-[10px]">
                      ENRAGED
                    </span>
                  )}
                  {hud.worldBoss.phase === 'FIGHT_NORMAL' && hud.worldBoss.minionStatusLabel && (
                    <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/70 text-amber-200 text-[10px]">
                      {hud.worldBoss.minionStatusLabel}
                    </span>
                  )}
                </span>
                <span className="text-slate-100 tabular-nums shrink-0">
                  {hud.worldBoss.bossHp.toLocaleString()} / {hud.worldBoss.bossMaxHp.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-3 bg-[#14101a] border border-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    hud.worldBoss.phase === 'FIGHT_DAZED'
                      ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-400'
                      : hud.worldBoss.phase === 'FIGHT_SUBMERGED'
                      ? 'bg-gradient-to-r from-cyan-600 via-sky-400 to-indigo-500'
                      : hud.worldBoss.phase === 'FIGHT_SHIELDED'
                      ? 'bg-gradient-to-r from-slate-500 via-amber-400 to-slate-400'
                      : hud.worldBoss.phase === 'FIGHT_ENRAGED'
                      ? 'bg-gradient-to-r from-red-700 via-orange-500 to-rose-500'
                      : hud.worldBoss.activeBossId === 'iron_golem'
                      ? 'bg-gradient-to-r from-amber-600 via-orange-500 to-yellow-500'
                      : hud.worldBoss.activeBossId === 'giant_spider'
                      ? 'bg-gradient-to-r from-emerald-600 via-lime-500 to-teal-500'
                      : 'bg-gradient-to-r from-rose-600 via-fuchsia-500 to-purple-500'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        (hud.worldBoss.bossHp / Math.max(1, hud.worldBoss.bossMaxHp)) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Status Effect Indicators (Poisoned / Webbed) */}
        {user && hud.phase === 'PLAYING' && (hud.webbed || hud.poisoned) && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 pointer-events-none select-none">
            {hud.poisoned && (
              <div className="px-3 py-1 bg-lime-950/80 border border-lime-400/80 text-lime-200 text-[11px] font-mono font-bold tracking-wider uppercase shadow-lg tabular-nums">
                POISONED · {hud.poisonSeconds ?? 0}s
              </div>
            )}
            {hud.webbed && (
              <div className="px-3 py-1 bg-[#f1f5f9]/15 backdrop-blur-sm border border-slate-200/75 text-slate-100 text-[11px] font-mono font-bold tracking-wider uppercase shadow-lg">
                WEBBED · SLOWED
              </div>
            )}
          </div>
        )}

        {isAdmin && hud.phase === 'PLAYING' && (
          <AdminToolPanel
            isOpen={adminPanelOpen}
            onClose={handleAdminClose}
            gold={accountProfile?.gold ?? hud.gold}
            fame={hud.fame}
            housingTier={accountProfile?.housingTier ?? 1}
            myUid={user?.uid}
            worldPlayers={worldPlayers}
            getRemoteVitals={getAdminRemoteVitals}
            currentMapId={hud.mapId}
            getPlayerTile={getAdminPlayerTile}
            getFortresses={getAdminFortresses}
            godMode={adminGodMode}
            onToggleGodMode={handleAdminToggleGodMode}
            onGiveItem={handleAdminGiveItem}
            onSpawnBag={handleAdminSpawnBag}
            onTeleport={handleAdminTeleport}
            onTeleportToPlayer={handleAdminTeleportToPlayer}
            onResetPlayerAccount={handleAdminResetPlayerAccount}
            onAdjustGold={handleAdminAdjustGold}
            onAddFame={handleAdminAddFame}
            onSetHousingTier={handleAdminSetHousingTier}
            onUnlockAllVip={handleAdminUnlockAllVip}
            onRefillAll={handleAdminRefillAll}
            onLevelUp={handleAdminLevelUp}
            onResetLevel={handleAdminResetLevel}
            onResetProfessions={handleAdminResetProfessions}
            onWarpToBeachGate={handleAdminWarpToBeachGate}
            onWorldBossAction={handleAdminWorldBossAction}
            onForceWorldBoss={handleAdminForceWorldBoss}
            onInstantHatchEggs={handleAdminInstantHatchEggs}
            onEquipGodGear={handleAdminEquipGodGear}
          />
        )}

        {/* Interactive Portal, Chest, Door, or NPC Prompt */}
        {user && hud.phase === 'PLAYING' && hud.nearbyInteractable && !activeNpcModal && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
            <button
              type="button"
              onClick={() => engineRef.current?.interact()}
              className={`px-5 py-2.5 bg-[#121622]/95 border-2 text-sm font-semibold shadow-xl transition-colors cursor-pointer whitespace-nowrap ${
                hud.nearbyInteractable.kind === 'npc' || hud.nearbyInteractable.kind === 'chest'
                  ? 'border-amber-400 text-amber-100 hover:bg-amber-900/60'
                  : hud.nearbyInteractable.kind === 'door'
                  ? 'border-purple-400 text-purple-100 hover:bg-purple-900/60'
                  : 'border-sky-400 text-sky-100 hover:bg-sky-900/80'
              }`}
            >
              {hud.nearbyInteractable.prompt}
            </button>
          </div>
        )}

        {/* Global Rolling Collection Log Unlock Ticker (smooth CSS transform, distinct from Admin Announcement) */}
        {user && hud.phase === 'PLAYING' && activeCollectionTicker && (
          <div
            key={activeCollectionTicker.id}
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute top-0 left-0 right-0 z-25 pointer-events-none select-none overflow-hidden bg-[#061812]/82 border-b border-emerald-500/45 py-1"
          >
            <div
              className="collection-ticker-track font-mono text-[11px] font-semibold text-emerald-100 gap-2"
              onAnimationEnd={() => setCollectionTickerQueue((prev) => prev.slice(1))}
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="text-emerald-300 font-bold tracking-wide">COLLECTION LOG</span>
              <span className="text-emerald-500">·</span>
              <span>
                {activeCollectionTicker.text.replace(/\[\[item:([a-zA-Z0-9_]+)\]\]/g, (_m, id: string) => {
                  const it = getItem(id);
                  return it ? `${it.name} [${it.tier}]` : id;
                })}
              </span>
            </div>
          </div>
        )}

        {/* Global Admin Announcement Banner (visible across all tabs & even when chat collapsed) */}
        {user && hud.phase === 'PLAYING' && announcementBanner && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className={`absolute left-1/2 -translate-x-1/2 z-30 max-w-[560px] w-max bg-amber-950/95 border-2 border-yellow-400 px-3.5 py-2 shadow-2xl flex items-center justify-start gap-2 font-mono text-xs ${
              hud.worldBoss.showBossBar ? 'top-28' : 'top-14'
            }`}
          >
            <Megaphone className="w-4 h-4 text-yellow-300 shrink-0" />
            <div className="flex items-center justify-start gap-2 text-left leading-[16px]">
              <span className="font-bold text-yellow-300 shrink-0 leading-[16px]">
                [ANNOUNCEMENT]
              </span>
              <span className="text-white font-semibold leading-[16px]">
                {announcementBanner.text}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAnnouncementBanner(null)}
              className="ml-1 text-amber-300 hover:text-white cursor-pointer shrink-0 flex items-center justify-center"
              aria-label="Dismiss announcement"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Collapsible Right-Side Quest Log (always shows Quest Log (x/3)) */}
        {user && hud.phase === 'PLAYING' && (
          <QuestLog questState={hud.questState} />
        )}

        {/* Bottom-Left Toggleable 5-Tab ChatBox */}
        {user && hud.phase === 'PLAYING' && (
          <ChatBox
            key={user.uid}
            activeTab={activeChatTab}
            focusSignal={chatFocusSignal}
            onToggleTab={(tab) => {
              setActiveChatTab((prev) => {
                const next = prev === tab ? null : tab;
                if (next) {
                  setUnreadTabs((u) => (u[next] ? { ...u, [next]: false } : u));
                }
                return next;
              });
            }}
            worldMessages={worldMessages}
            gameLogs={visibleGameLogs}
            partyMessages={visiblePartyMessages}
            raidMessages={visibleRaidMessages}
            tradeMessages={tradeMessages}
            inParty={Boolean(partyGroup)}
            inRaid={Boolean(raidGroup)}
            isAdmin={isAdmin}
            unreadTabs={unreadTabs}
            useLocalTime={useLocalTime}
            whisperTarget={whisperTarget}
            onSelectWhisperTarget={(target) => {
              void openWhisperComposer(target, true).catch((err) => {
                engineRef.current?.notifyAction(
                  err instanceof Error ? err.message : 'Cannot whisper player',
                  '#f87171'
                );
              });
            }}
            onClearWhisperTarget={() => setWhisperTarget(null)}
            onSendMessage={async (channel, text) => {
              if (!user) return;
              const groupId =
                channel === 'party' ? partyGroup?.id : channel === 'raid' ? raidGroup?.id : undefined;
              await sendChatMessage({
                channel,
                groupId,
                senderUid: user.uid,
                senderName: hud.username,
                senderRole: getUserRole(user),
                text,
              });
            }}
            onSendWhisper={sendVerifiedWhisper}
            onSlashCommand={handleSlashCommand}
            pendingLinkItem={pendingLinkItem}
            onConsumePendingLink={handleConsumePendingLink}
          />
        )}

        {/* In-game Collection Log Unlock / Hatch Popup */}
        {user && hud.phase === 'PLAYING' && collectionToast && (
          <button
            type="button"
            onClick={() => {
              setCollectionLogOpen(true);
              setCollectionToast(null);
              if (collectionToastTimerRef.current !== null) {
                window.clearTimeout(collectionToastTimerRef.current);
                collectionToastTimerRef.current = null;
              }
            }}
            className="absolute top-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 bg-[#090d11]/92 border-2 border-emerald-400/80 shadow-[0_0_24px_rgba(16,185,129,0.35)] hover:border-emerald-300 transition-colors cursor-pointer select-none"
          >
            <img
              src={getSpriteBank().dataUrls[collectionToast.spriteId]}
              alt={collectionToast.title}
              className="w-10 h-10 object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
            <div className="flex flex-col items-start text-left">
              <span
                className="text-[11px] font-mono font-bold tracking-wider uppercase"
                style={{ color: collectionToast.accentColor }}
              >
                {collectionToast.title}
              </span>
              <span className="text-[13px] font-mono font-bold text-slate-100">
                {collectionToast.subtitle}
              </span>
              <span className="text-[10px] font-mono text-emerald-300/80">
                Click to view Collection Log
              </span>
            </div>
          </button>
        )}

        {/* Bottom-Right Collection Log Button & World Clock */}
        {user && hud.phase === 'PLAYING' && (
          <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 select-none">
            <button
              type="button"
              onClick={() => setCollectionLogOpen((v) => !v)}
              className="h-[26px] px-2.5 bg-[#090b10]/78 border border-emerald-400/35 hover:border-emerald-300 inline-flex items-center justify-center text-[12px] leading-none font-mono font-bold text-[#4ade80] tabular-nums relative top-[1px] cursor-pointer transition-colors"
            >
              COLLECTION LOG
            </button>
            <div className="h-[26px] px-2.5 bg-[#090b10]/78 border border-white/12 inline-flex items-center justify-center text-[12px] leading-none font-mono font-bold text-[#38bdf8] tabular-nums pointer-events-none">
              {formatWorldClock(clockMs, useLocalTime)}
            </div>
          </div>
        )}

        {/* Pet Collection Log Modal */}
        {user && hud.phase === 'PLAYING' && (
          <CollectionLogModal
            isOpen={collectionLogOpen}
            onClose={() => setCollectionLogOpen(false)}
            petCollection={accountProfile?.petCollection ?? {}}
            ownedPets={accountProfile?.ownedPets ?? []}
          />
        )}

        {/* Hold TAB Minecraft-Style Server Player List */}
        {user && hud.phase === 'PLAYING' && (
          <TabPlayerListOverlay
            isOpen={tabListOpen}
            myUid={user.uid}
            myEntry={{
              peerId: 'local',
              uid: user.uid,
              username: hud.username,
              zone: hud.mapId,
              region: hud.regionLabel,
              tx: engineRef.current?.getPlayerTileCoords().tx ?? 0,
              ty: engineRef.current?.getPlayerTileCoords().ty ?? 0,
              role: getUserRole(user),
              level: hud.level,
              classId: hud.classId,
              prestiged: hud.prestiged,
              gold: accountProfile?.gold ?? hud.gold,
              profs: formatProfsSummary(accountProfile?.professions, isAdmin),
              updatedAt: clockMs,
            }}
            players={worldPlayers}
            clockMs={clockMs}
            useLocalTime={useLocalTime}
          />
        )}

        {cloudError && user && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-red-950/90 border border-red-500 px-4 py-2 text-xs font-mono text-red-100">
            {cloudError}
          </div>
        )}

        {user && hud.phase === 'TITLE' && (
          <TitleOverlay
            userEmail={formatAccountLabel(user)}
            gold={accountProfile?.gold ?? hud.gold}
            loadingRoster={loadingRoster}
            bestFame={hud.bestFame}
            roster={roster}
            initialClassId={hud.classId}
            initialUsername={hud.username}
            onPlayCharacter={handlePlayCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onPrestigeCharacter={handlePrestigeCharacter}
            onStartNewCharacter={handleStartNewCharacter}
            onSignOut={handleSignOut}
          />
        )}

        {user && hud.phase === 'DEAD' && deathSummary && (
          <DeathModal
            summary={deathSummary}
            onPlayAgain={handlePlayAgain}
            onChangeCharacter={handleChangeCharacter}
          />
        )}
        {/* Full Auth Gate over live slowly moving Realm backdrop */}
        {!authReady && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090b10]/70 backdrop-blur-[2px] text-sm font-mono text-slate-300">
            Connecting to Realm of Pixelmancers...
          </div>
        )}
        {authReady && !user && <AuthScreen />}
      </div>

      {/* Classic RotMG Right-Side HUD Panel (shown once signed in) */}
      {authReady && user && (
        <GameHUD
          hud={hud}
          minimapRef={minimapRef}
          minimapZoom={minimapZoom}
          onZoomChange={(delta) =>
            setMinimapZoom((z) => Math.max(0.4, Math.min(5.0, Number((z + delta).toFixed(2)))))
          }
          onUseHpPot={() => engineRef.current?.useHpPotion()}
          onUseMpPot={() => engineRef.current?.useMpPotion()}
          onClickInventory={(idx) => engineRef.current?.clickInventorySlot(idx)}
          onDropInventory={(idx) => engineRef.current?.dropInventorySlot(idx)}
          onUnequip={(slot) => engineRef.current?.unequipSlot(slot)}
          onPickupBagItem={(idx) => engineRef.current?.pickupFromNearbyBag(idx) ?? null}
          onTakeAllBag={() => engineRef.current?.takeAllFromNearbyBag() ?? null}
          onSwapInventory={(fromIdx, toIdx) =>
            engineRef.current?.swapOrMoveInventorySlot(fromIdx, toIdx)
          }
          onEquipFromInventory={(invIdx, slot) =>
            engineRef.current?.equipFromInventoryToSlot(invIdx, slot)
          }
          onUnequipToInventory={(slot, invIdx) =>
            engineRef.current?.unequipToInventorySlot(slot, invIdx)
          }
          onDropEquip={(slot) => engineRef.current?.dropEquipSlot(slot)}
          onPickupBagToSlot={(bagIdx, invIdx) =>
            engineRef.current?.pickupBagItemToSlot(bagIdx, invIdx) ?? null
          }
          onPickupBagToEquip={(bagIdx, slot) =>
            engineRef.current?.pickupBagItemToEquip(bagIdx, slot) ?? null
          }
          onPickupBagToKeyPouch={(bagIdx, pouchIdx) =>
            engineRef.current?.pickupBagItemToKeyPouch(bagIdx, pouchIdx) ?? null
          }
          onMoveKeyInvToPouch={(invIdx, pouchIdx) =>
            engineRef.current?.moveKeyInventoryToPouch(invIdx, pouchIdx) ?? null
          }
          onMoveKeyPouchToInv={(pouchIdx, invIdx) =>
            engineRef.current?.moveKeyPouchToInventory(pouchIdx, invIdx) ?? null
          }
          onSwapKeyPouch={(fromIdx, toIdx) =>
            engineRef.current?.swapKeyPouchSlots(fromIdx, toIdx)
          }
          onDropKeyPouch={(pouchIdx) => engineRef.current?.dropKeyPouchSlot(pouchIdx)}
          onStoreAllKeys={() => engineRef.current?.storeAllInventoryKeysInPouch() ?? 0}
          chatOpen={activeChatTab !== null}
          onLinkItemToChat={handleLinkItemToChat}
          onUnequipPet={() => {
            if (!user) return;
            void setEquippedPet(user.uid, null)
              .then((nextId) => {
                setAccountProfile((prev) => {
                  const next = prev ? { ...prev, equippedPetId: nextId } : prev;
                  accountProfileRef.current = next;
                  return next;
                });
                engineRef.current?.setEquippedPetId(nextId);
                engineRef.current?.notifyAction('Pet returned to Sanctuary', '#f472b6');
              })
              .catch((err) => console.error('Failed unequipping pet:', err));
          }}
          onTeleportNexus={() => engineRef.current?.teleportToNexus()}
          onOpenFriends={() => {
            setWorldOpen(false);
            setIsSettingsOpen(false);
            setFriendsOpen((prev) => {
              const next = !prev;
              if (next) {
                void fetchWorldOnlinePlayers()
                  .then((list) => setWorldPlayers(sortWorldPlayers(list)))
                  .catch(() => {});
              }
              return next;
            });
          }}
          onOpenWorld={() => {
            setFriendsOpen(false);
            setIsSettingsOpen(false);
            setWorldOpen((prev) => {
              const next = !prev;
              if (next) {
                void fetchWorldOnlinePlayers()
                  .then((list) => setWorldPlayers(sortWorldPlayers(list)))
                  .catch(() => {});
              }
              return next;
            });
          }}
          onlinePlayerCount={worldPlayers.length}
          pendingInviteCount={pendingInvites.length + pendingFriendRequests.length}
          onOpenSettings={() => {
            setFriendsOpen(false);
            setWorldOpen(false);
            setIsSettingsOpen((prev) => !prev);
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onReturnToCharacters={handleChangeCharacter}
          materials={accountProfile?.materials ?? null}
          professions={accountProfile?.professions ?? null}
          onCraftProfessionRecipe={async (recipe: ProfessionRecipe) => {
            if (!user) return;
            const outItem = recipe.outputItemId ? getItem(recipe.outputItemId) : null;
            if (recipe.outputItemId && !outItem) {
              throw new Error('Crafted item definition not found.');
            }
            if (outItem && !hud.inventory.some((x) => x === null)) {
              throw new Error('Free 1 inventory slot before crafting this item.');
            }
            const ingredients = (Object.entries(recipe.inputs) as [MaterialId, number][]).map(
              ([id, qty]) => ({ id, qty })
            );
            const res = await craftRecipeTransaction({
              uid: user.uid,
              goldCost: 0,
              ingredients,
              outputMaterial: recipe.outputMaterial,
              xpGains: { [recipe.profession]: recipe.xpReward },
              requiredProfession: {
                id: recipe.profession,
                minTier: recipe.minTier,
                minLevel: recipe.minLevel,
                recipeId: recipe.id,
              },
            });
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    gold: res.gold,
                    materials: res.materials,
                    professions: res.professions,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            if (outItem) {
              engineRef.current?.addItemToInventory(outItem);
              retroAudio.playLootDrop(outItem.tier === 'KEY');
              engineRef.current?.notifyAction(`Crafted ${outItem.name}!`, '#34d399');
            } else {
              retroAudio.playGather();
              engineRef.current?.notifyAction(`Crafted ${recipe.name}!`, '#fbbf24');
            }
          }}
          autoFireKey={autoFireKey}
          abilityKey={abilityKey}
          isVipUnlocked={isAdmin}
        />
      )}

      {/* Friends, Party/Raid & Blocked Players Modal */}
      {user && (
        <FriendsModal
          isOpen={friendsOpen}
          onClose={() => setFriendsOpen(false)}
          myUid={user.uid}
          friends={friends}
          blocked={blocked}
          worldPlayers={worldPlayers}
          partyGroup={partyGroup}
          raidGroup={raidGroup}
          pendingInvites={pendingInvites}
          pendingFriendRequests={pendingFriendRequests}
          onAddFriend={async (name) => {
            const res = await sendFriendRequest({
              fromUid: user.uid,
              fromUsername: hud.username,
              fromRole: getUserRole(user),
              targetName: name,
              myFriends: friends,
              onlinePlayersFallback: worldPlayers,
            });
            return res.outcome === 'accepted'
              ? `You and ${res.username} are now friends!`
              : `Friend request sent to ${res.username}!`;
          }}
          onRemoveFriend={async (targetUid) => {
            await removeFriend(user.uid, targetUid);
          }}
          onBlockPlayer={async (target) => {
            await blockPlayer(user.uid, target, worldPlayers);
          }}
          onUnblockPlayer={async (targetUid) => {
            await unblockPlayer(user.uid, targetUid);
          }}
          onInviteToGroup={async (target, groupType) => {
            await sendGroupInvite({
              fromUid: user.uid,
              fromUsername: hud.username,
              fromRole: getUserRole(user),
              fromClassId: hud.classId,
              target,
              groupType,
              existingGroup: groupType === 'party' ? partyGroup : raidGroup,
              currentGroups: myGroups,
              onlinePlayersFallback: worldPlayers,
            });
          }}
          onRespondInvite={async (invite, accept) => {
            await respondToGroupInvite({
              invite,
              myUid: user.uid,
              myUsername: hud.username,
              myRole: getUserRole(user),
              myClassId: hud.classId,
              accept,
              currentSameTypeGroup: invite.groupType === 'party' ? partyGroup : raidGroup,
              currentGroups: myGroups,
            });
          }}
          onRespondFriendRequest={async (req, accept) => {
            await respondToFriendRequest({
              request: req,
              myUid: user.uid,
              myUsername: hud.username,
              myRole: getUserRole(user),
              accept,
            });
          }}
          onWhisperPlayer={(target) => {
            void openWhisperComposer(target, true)
              .then(() => setFriendsOpen(false))
              .catch((err) => {
                engineRef.current?.notifyAction(
                  err instanceof Error ? err.message : 'Cannot whisper player',
                  '#f87171'
                );
              });
          }}
          onLeaveGroup={async (group) => {
            await leaveOrDisbandGroup(group, user.uid);
          }}
          onKickMember={async (group, targetUid) => {
            await kickGroupMember(group.id, user.uid, targetUid);
          }}
        />
      )}

      {/* World Online Player Roster (Admin > VIP > Players) */}
      {user && (
        <WorldPlayersModal
          isOpen={worldOpen}
          onClose={() => setWorldOpen(false)}
          myUid={user.uid}
          players={worldPlayers}
          friends={friends}
          onRefresh={async () => {
            const list = await fetchWorldOnlinePlayers();
            setWorldPlayers(sortWorldPlayers(list));
          }}
          onAddFriend={async (name) => {
            const res = await sendFriendRequest({
              fromUid: user.uid,
              fromUsername: hud.username,
              fromRole: getUserRole(user),
              targetName: name,
              myFriends: friends,
              onlinePlayersFallback: worldPlayers,
            });
            return res.outcome === 'accepted'
              ? `You and ${res.username} are now friends!`
              : `Friend request sent to ${res.username}!`;
          }}
          onWhisperPlayer={async (target) => {
            await openWhisperComposer(target, true);
            setWorldOpen(false);
          }}
          onInviteToGroup={async (target, groupType) => {
            await sendGroupInvite({
              fromUid: user.uid,
              fromUsername: hud.username,
              fromRole: getUserRole(user),
              fromClassId: hud.classId,
              target,
              groupType,
              existingGroup: groupType === 'party' ? partyGroup : raidGroup,
              currentGroups: myGroups,
              onlinePlayersFallback: worldPlayers,
            });
          }}
          onBlockPlayer={async (target) => {
            await blockPlayer(user.uid, target, worldPlayers);
          }}
        />
      )}

      {/* Live Two-Party Player Trade Modal */}
      {user && activeTrade && (
        <TradeModal
          trade={activeTrade}
          myUid={user.uid}
          playerGold={accountProfile?.gold ?? hud.gold}
          inventory={hud.inventory}
          onUpdateOffer={async (offerSlots, offerItemIds, offerGold) => {
            const side = activeTrade.fromUid === user.uid ? 'from' : 'to';
            await updateTradeOffer({
              tradeId: activeTrade.id,
              side,
              offerSlots,
              offerItemIds,
              offerGold,
            });
          }}
          onSetAccept={async (accept) => {
            const side = activeTrade.fromUid === user.uid ? 'from' : 'to';
            await setTradeAccepted({
              tradeId: activeTrade.id,
              side,
              accept,
            });
          }}
          onCancel={async () => {
            await cancelTradeSession(activeTrade.id);
          }}
        />
      )}

      {/* Tutorial & Nexus Quest NPC Dialog */}
      {user && (
        <QuestDialogModal
          isOpen={
            activeNpcModal === 'quest_tutorial_start' ||
            activeNpcModal === 'quest_nexus_turnin'
          }
          mode={activeNpcModal === 'quest_nexus_turnin' ? 'turnin' : 'start'}
          questId={TUTORIAL_QUEST_ID}
          classId={hud.classId}
          level={hud.level}
          prestiged={Boolean(hud.prestiged)}
          tutorialCleared={hud.tutorialCleared}
          equipment={hud.equipment}
          questState={hud.questState}
          onAccept={(questId) => {
            engineRef.current?.acceptQuest(questId);
          }}
          onClaim={(questId, choices) => {
            engineRef.current?.claimQuestReward(questId, choices);
          }}
          onClose={() => setActiveNpcModal(null)}
        />
      )}

      {/* Quick-Sell Merchant Modal */}
      {user && accountProfile && (
        <QuickSellModal
          isOpen={activeNpcModal === 'quick_sell'}
          onClose={() => setActiveNpcModal(null)}
          gold={accountProfile.gold}
          inventory={hud.inventory}
          hpPotions={hud.hpPotions}
          mpPotions={hud.mpPotions}
          onSellItems={async ({ inventoryIndices, beltHpCount, beltMpCount, totalGold }) => {
            const nextGold = await adjustAccountGold(user.uid, totalGold);
            updateGoldState(nextGold);
            if (inventoryIndices.length > 0) {
              engineRef.current?.removeInventoryItems(inventoryIndices);
            }
            if (beltHpCount > 0 || beltMpCount > 0) {
              engineRef.current?.spendBeltPotions(beltHpCount, beltMpCount);
            }
            retroAudio.playGoldChaChing();
            engineRef.current?.notifyAction(`+${totalGold}g`, '#fbbf24');
          }}
        />
      )}

      {/* Nexus Royal Bank Modal (Gold Deposit/Withdraw + 5% Interest after 4h) */}
      {user && accountProfile && (
        <BankModal
          isOpen={activeNpcModal === 'bank'}
          onClose={() => setActiveNpcModal(null)}
          gold={accountProfile.gold}
          bankGold={accountProfile.bankGold}
          bankDepositedAtMs={accountProfile.bankDepositedAtMs}
          onDeposit={async (amount) => {
            const res = await depositGoldToBank(user.uid, amount);
            engineRef.current?.setGold(res.gold);
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    gold: res.gold,
                    bankGold: res.bankGold,
                    bankDepositedAtMs: res.bankDepositedAtMs,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            retroAudio.playGoldChaChing();
          }}
          onWithdraw={async (amount) => {
            const res = await withdrawGoldFromBank(user.uid, amount);
            engineRef.current?.setGold(res.gold);
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    gold: res.gold,
                    bankGold: res.bankGold,
                    bankDepositedAtMs: res.bankDepositedAtMs,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            retroAudio.playGoldChaChing();
          }}
          onClaimInterest={async () => {
            const res = await claimBankInterest(user.uid);
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    gold: res.gold,
                    bankGold: res.bankGold,
                    bankDepositedAtMs: res.bankDepositedAtMs,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            retroAudio.playLevelUp();
          }}
        />
      )}

      {/* Account Vault Modal (6 unlocked + 4 paywall-locked) */}
      {user && accountProfile && (
        <VaultModal
          isOpen={activeNpcModal === 'vault'}
          onClose={() => setActiveNpcModal(null)}
          vaultSlotsUnlocked={accountProfile.vaultSlotsUnlocked}
          vaultItems={accountProfile.vaultItems}
          inventory={hud.inventory}
          onDepositFromInventory={async (invIdx, vaultIdx) => {
            const prof = accountProfileRef.current;
            if (!prof) throw new Error('Account profile not ready.');
            const item = hudRef.current.inventory[invIdx];
            if (!item) return;
            const nextVault = [...prof.vaultItems];
            nextVault[vaultIdx] = item.id;
            const saved = await saveAccountVault(
              user.uid,
              nextVault,
              prof.vaultSlotsUnlocked
            );
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, vaultItems: saved } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setInventorySlot(invIdx, null);
            retroAudio.playPotion();
          }}
          onWithdrawToInventory={async (vaultIdx, invIdx) => {
            const prof = accountProfileRef.current;
            if (!prof) throw new Error('Account profile not ready.');
            const id = prof.vaultItems[vaultIdx];
            if (!id) return;
            const item = getItem(id);
            if (!item) return;
            const nextVault = [...prof.vaultItems];
            nextVault[vaultIdx] = null;
            const saved = await saveAccountVault(
              user.uid,
              nextVault,
              prof.vaultSlotsUnlocked
            );
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, vaultItems: saved } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setInventorySlot(invIdx, item);
            retroAudio.playPotion();
          }}
        />
      )}

      {/* WoW-Style Grand Auction House Modal */}
      {user && accountProfile && (
        <AuctionHouseModal
          isOpen={activeNpcModal === 'auction'}
          onClose={() => setActiveNpcModal(null)}
          uid={user.uid}
          username={hud.username}
          gold={accountProfile.gold}
          inventory={hud.inventory}
          vaultSlotsUnlocked={accountProfile.vaultSlotsUnlocked}
          vaultItems={accountProfile.vaultItems}
          onGoldChange={(nextGold) => updateGoldState(nextGold)}
          onRemoveInventorySlot={(idx) => engineRef.current?.setInventorySlot(idx, null)}
          onRemoveVaultSlot={async (vaultIdx) => {
            const prof = accountProfileRef.current;
            if (!prof) throw new Error('Account profile not ready.');
            const nextVault = [...prof.vaultItems];
            nextVault[vaultIdx] = null;
            const saved = await saveAccountVault(
              user.uid,
              nextVault,
              prof.vaultSlotsUnlocked
            );
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, vaultItems: saved } : prev;
              accountProfileRef.current = next;
              return next;
            });
          }}
          onDepositItemToVaultOrInventory={async (item: ItemDefinition) => {
            if (engineRef.current?.addItemToInventory(item)) {
              return 'inventory';
            }
            const prof = accountProfileRef.current;
            if (!prof) throw new Error('Account profile not ready.');
            const unlocked = Math.min(10, Math.max(6, prof.vaultSlotsUnlocked));
            const openVaultIdx = prof.vaultItems.findIndex(
              (v, i) => i < unlocked && !v
            );
            if (openVaultIdx !== -1) {
              const nextVault = [...prof.vaultItems];
              nextVault[openVaultIdx] = item.id;
              const saved = await saveAccountVault(user.uid, nextVault, unlocked);
              setAccountProfile((prev) => {
                const next = prev ? { ...prev, vaultItems: saved } : prev;
                accountProfileRef.current = next;
                return next;
              });
              return 'vault';
            }
            throw new Error('Inventory and Vault are both full!');
          }}
        />
      )}

      {/* Personal Housing Modal (Separated Stations & Entrance Upgrade NPC) */}
      {user && accountProfile && (
        <HousingModal
          isOpen={
            activeNpcModal === 'housing_chest' ||
            activeNpcModal === 'pet_home' ||
            activeNpcModal === 'potion_station' ||
            activeNpcModal === 'housing_upgrade'
          }
          initialTab={
            (activeNpcModal === 'pet_home' ||
            activeNpcModal === 'potion_station' ||
            activeNpcModal === 'housing_upgrade'
              ? activeNpcModal
              : 'housing_chest') as HousingStationTab
          }
          onClose={() => setActiveNpcModal(null)}
          gold={accountProfile.gold}
          housingTier={accountProfile.housingTier}
          housingChest={accountProfile.housingChest}
          materials={accountProfile.materials}
          housingUpgradeTargetTier={accountProfile.housingUpgradeTargetTier}
          housingUpgradeCompletesAtMs={accountProfile.housingUpgradeCompletesAtMs}
          inventory={hud.inventory}
          onDepositChest={async (invIdx, chestIdx) => {
            const prof = accountProfileRef.current;
            if (!prof) throw new Error('Account profile not ready.');
            const item = hudRef.current.inventory[invIdx];
            if (!item) return;
            const nextChest = [...prof.housingChest];
            nextChest[chestIdx] = item.id;
            const saved = await saveAccountHousingChest(user.uid, nextChest);
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, housingChest: saved } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setInventorySlot(invIdx, null);
            retroAudio.playPotion();
          }}
          onWithdrawChest={async (chestIdx, invIdx) => {
            const prof = accountProfileRef.current;
            if (!prof) throw new Error('Account profile not ready.');
            const id = prof.housingChest[chestIdx];
            if (!id) return;
            const item = getItem(id);
            if (!item) return;
            const nextChest = [...prof.housingChest];
            nextChest[chestIdx] = null;
            const saved = await saveAccountHousingChest(user.uid, nextChest);
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, housingChest: saved } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setInventorySlot(invIdx, item);
            retroAudio.playPotion();
          }}
          onBrewAlchemy={async (recipe: AlchemyRecipe) => {
            const brewed = getItem(recipe.outputItemId);
            if (!brewed) throw new Error('Unknown potion recipe.');
            if (!hud.inventory.some((x) => x === null)) {
              throw new Error('Free 1 inventory slot to hold the brewed potion.');
            }
            const ingredients = (Object.entries(recipe.materials) as [MaterialId, number][]).map(
              ([id, qty]) => ({ id, qty })
            );
            const res = await craftRecipeTransaction({
              uid: user.uid,
              goldCost: recipe.goldCost,
              ingredients,
              xpGains: { enchanting: 15 },
            });
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    gold: res.gold,
                    materials: res.materials,
                    professions: res.professions,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setGold(res.gold);
            engineRef.current?.addItemToInventory(brewed);
            retroAudio.playPotion();
            engineRef.current?.notifyAction(`Brewed ${brewed.name}!`, '#34d399');
          }}
          onStartHousingUpgrade={async (targetTier: number) => {
            const res = await startHousingUpgrade(user.uid, targetTier);
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    gold: res.gold,
                    materials: res.materials,
                    housingUpgradeTargetTier: res.housingUpgradeTargetTier,
                    housingUpgradeCompletesAtMs: res.housingUpgradeCompletesAtMs,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setGold(res.gold);
            retroAudio.playLootDrop(true);
            engineRef.current?.notifyAction(`Started Tier ${targetTier} Build!`, '#fbbf24');
          }}
          onCompleteHousingUpgrade={async () => {
            const res = await completeHousingUpgrade(user.uid);
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    housingTier: res.housingTier,
                    housingUpgradeTargetTier: res.housingUpgradeTargetTier,
                    housingUpgradeCompletesAtMs: res.housingUpgradeCompletesAtMs,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setHousingTier(res.housingTier);
            syncActiveCharacterLeaderboard(
              accountProfileRef.current
                ? { ...accountProfileRef.current, housingTier: res.housingTier }
                : null
            );
            retroAudio.playLevelUp();
            engineRef.current?.notifyAction(
              `Homestead Tier ${res.housingTier} Complete!`,
              '#4ade80'
            );
          }}
          ownedPets={accountProfile.ownedPets}
          petIncubators={accountProfile.petIncubators}
          equippedPetId={accountProfile.equippedPetId}
          onStartIncubateEgg={async (invIdx, slotIndex) => {
            const item = hudRef.current.inventory[invIdx];
            if (!item) throw new Error('Egg not found in inventory.');
            const unlocked = Math.min(4, Math.max(1, accountProfile.housingTier >= 5 ? 4 : accountProfile.housingTier >= 4 ? 3 : accountProfile.housingTier >= 2 ? 2 : 1));
            const nextIncubators = await startPetEggIncubation(
              user.uid,
              slotIndex,
              item.id,
              unlocked
            );
            engineRef.current?.setInventorySlot(invIdx, null);
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, petIncubators: nextIncubators } : prev;
              accountProfileRef.current = next;
              return next;
            });
            retroAudio.playPotion();
          }}
          onHatchEgg={async (slotIndex, target) => {
            const res = await hatchPetEgg(user.uid, slotIndex, target);
            setAccountProfile((prev) => {
              const next = prev
                ? {
                    ...prev,
                    ownedPets: res.ownedPets,
                    petIncubators: res.petIncubators,
                    equippedPetId: res.equippedPetId,
                    petCollection: res.petCollection,
                  }
                : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setEquippedPetId(res.equippedPetId);
            retroAudio.playLevelUp();
            const hatchedDef = getPetDef(res.hatchedPetId);
            const hatchedName = hatchedDef?.name ?? 'Pet';
            engineRef.current?.notifyAction(
              target === 'equip'
                ? `Hatched & spawned ${hatchedName}!`
                : `Hatched & stored ${hatchedName} in Pet Sanctuary!`,
              '#f472b6'
            );
            if (hatchedDef) {
              showCollectionToast({
                kind: 'hatch',
                title: res.isNewHatch ? 'Collection Log — Hatched!' : 'Pet Hatched!',
                subtitle: `${hatchedDef.name} (${hatchedDef.tierLabel})`,
                spriteId: hatchedDef.spriteId,
                accentColor: res.isNewHatch ? '#4ade80' : '#f472b6',
              });
              if (res.isNewHatch) {
                const playerName = hudRef.current.username || 'Player';
                const oddsLabel = getDefaultEggOddsLabel(hatchedDef.id);
                void sendChatMessage({
                  channel: 'collection',
                  senderUid: user.uid,
                  senderName: playerName,
                  senderRole: getUserRole(user),
                  text: `${playerName} hatched ${hatchedDef.name} (${hatchedDef.tierLabel}) from [[item:${hatchedDef.eggItemId}]] (${oddsLabel})!`,
                }).catch(() => {});
              }
            }
          }}
          onEquipPet={async (petId) => {
            const nextEquipped = await setEquippedPet(user.uid, petId);
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, equippedPetId: nextEquipped } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setEquippedPetId(nextEquipped);
            retroAudio.playPotion();
          }}
        />
      )}

      {/* Nexus Hall of Legends Leaderboard */}
      <LeaderboardModal
        isOpen={Boolean(user && activeNpcModal === 'leaderboard')}
        onClose={() => setActiveNpcModal(null)}
        currentUid={user?.uid ?? null}
      />

      {/* Profession Hall Trainers & Recipe Tome Shop */}
      {user && accountProfile && npcActionToProfession(activeNpcModal) && (
        <ProfessionHallModal
          isOpen
          professionId={npcActionToProfession(activeNpcModal)!}
          onClose={() => setActiveNpcModal(null)}
          gold={accountProfile.gold}
          professions={accountProfile.professions}
          isVipUnlocked={isAdmin}
          onUnlockOrUpgrade={async (profId) => {
            const res = await unlockOrUpgradeProfessionTransaction(user.uid, profId, isAdmin);
            const nextProfile = accountProfileRef.current
              ? { ...accountProfileRef.current, gold: res.gold, professions: res.professions }
              : null;
            if (nextProfile) accountProfileRef.current = nextProfile;
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, gold: res.gold, professions: res.professions } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setGold(res.gold);
            engineRef.current?.setProfessions(res.professions);
            syncActiveCharacterLeaderboard(nextProfile);
            retroAudio.playLevelUp();
            engineRef.current?.notifyAction(
              `Trained ${PROFESSION_DEFS[profId].name} Tier ${res.professions[profId].tier}!`,
              '#2dd4bf'
            );
          }}
          onPurchaseRecipeBook={async (recipeId) => {
            const res = await purchaseProfessionRecipeBookTransaction(user.uid, recipeId, isAdmin);
            setAccountProfile((prev) => {
              const next = prev ? { ...prev, gold: res.gold, professions: res.professions } : prev;
              accountProfileRef.current = next;
              return next;
            });
            engineRef.current?.setGold(res.gold);
            engineRef.current?.setProfessions(res.professions);
            retroAudio.playGoldChaChing();
          }}
        />
      )}

      {/* Crate Opening Room (5 Dungeon Crates with Rolling Jackpot Animation) */}
      {user && accountProfile && npcActionToCrate(activeNpcModal) && (
        <CrateRoomModal
          isOpen
          initialCrateId={npcActionToCrate(activeNpcModal)!}
          onClose={() => setActiveNpcModal(null)}
          gold={accountProfile.gold}
          level={hud.level}
          housingTier={accountProfile.housingTier}
          maxProfTier={Math.max(
            0,
            ...PROFESSION_IDS.map((pid) =>
              accountProfile.professions[pid]?.unlocked ? accountProfile.professions[pid].tier : 0
            )
          )}
          classId={hud.classId}
          inventory={hud.inventory}
          vaultItems={accountProfile.vaultItems}
          vaultSlotsUnlocked={accountProfile.vaultSlotsUnlocked}
          onConsumeKey={async (source) => {
            if (source.kind === 'inv') {
              engineRef.current?.removeInventoryItems([source.idx]);
            } else {
              const prof = accountProfileRef.current;
              if (!prof) throw new Error('Account vault is still loading.');
              const nextVault = [...prof.vaultItems];
              nextVault[source.idx] = null;
              const saved = await saveAccountVault(
                user.uid,
                nextVault,
                prof.vaultSlotsUnlocked
              );
              setAccountProfile((prev) => {
                const next = prev ? { ...prev, vaultItems: saved } : prev;
                accountProfileRef.current = next;
                return next;
              });
            }
          }}
          onAwardReward={async (reward: CrateReward) => {
            if (reward.kind === 'gold') {
              const nextGold = await adjustAccountGold(user.uid, reward.amount);
              updateGoldState(nextGold);
              retroAudio.playGoldChaChing();
              engineRef.current?.notifyAction(
                `+${reward.amount.toLocaleString()}g Jackpot!`,
                '#facc15'
              );
              return;
            }
            const addedToInv = engineRef.current?.addItemToInventory(reward.item) ?? false;
            if (addedToInv) {
              engineRef.current?.notifyAction(
                `Won ${reward.item.name} (${reward.item.tier})!`,
                '#facc15'
              );
              return;
            }
            const prof = accountProfileRef.current;
            if (prof) {
              const openVaultIdx = prof.vaultItems.findIndex(
                (slot, idx) => idx < prof.vaultSlotsUnlocked && slot === null
              );
              if (openVaultIdx !== -1) {
                const nextVault = [...prof.vaultItems];
                nextVault[openVaultIdx] = reward.item.id;
                const saved = await saveAccountVault(
                  user.uid,
                  nextVault,
                  prof.vaultSlotsUnlocked
                );
                setAccountProfile((prev) => {
                  const next = prev ? { ...prev, vaultItems: saved } : prev;
                  accountProfileRef.current = next;
                  return next;
                });
                engineRef.current?.notifyAction(
                  `${reward.item.name} sent to Vault!`,
                  '#38bdf8'
                );
                return;
              }
            }
            engineRef.current?.adminSpawnBag(reward.isJackpot ? 'gold' : 'blue', [reward.item]);
            engineRef.current?.notifyAction(
              `Bag dropped: ${reward.item.name}!`,
              '#fbbf24'
            );
          }}
        />
      )}

      {/* In-Game Settings & Optimisations Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        fpsLimit={fpsLimit}
        onFpsLimitChange={setFpsLimit}
        vsync={vsync}
        onVsyncChange={setVsync}
        brightness={brightness}
        onBrightnessChange={setBrightness}
        showShadows={showShadows}
        onShowShadowsChange={setShowShadows}
        screenShakeEnabled={screenShakeEnabled}
        onScreenShakeEnabledChange={setScreenShakeEnabled}
        entityActionsEnabled={entityActionsEnabled}
        onEntityActionsEnabledChange={setEntityActionsEnabled}
        useLocalTime={useLocalTime}
        onUseLocalTimeChange={setUseLocalTime}
        autoFireKey={autoFireKey}
        onAutoFireKeyChange={setAutoFireKey}
        abilityKey={abilityKey}
        onAbilityKeyChange={setAbilityKey}
        nexusKey={nexusKey}
        onNexusKeyChange={setNexusKey}
        allowTrades={socialSettings.allowTrades}
        onAllowTradesChange={(allowTrades) =>
          handleUpdateSocialSettings({ ...socialSettings, allowTrades })
        }
        allowWhispers={socialSettings.allowWhispers}
        onAllowWhispersChange={(allowWhispers) =>
          handleUpdateSocialSettings({ ...socialSettings, allowWhispers })
        }
        soundSettings={soundSettings}
        onSoundChannelChange={(channel: SoundChannel, value: number) => {
          const next = retroAudio.updateSoundSettings({ [channel]: value });
          setSoundSettings(next);
        }}
        onTestSoundChannel={(channel: SoundChannel) => {
          retroAudio.testSoundChannel(channel);
        }}
        onResetSoundSettings={() => {
          const next = retroAudio.resetSoundSettings();
          setSoundSettings(next);
        }}
        isAdmin={isAdmin}
        onRebindingChange={(rebinding) => {
          isRebindingKeyRef.current = rebinding;
        }}
      />
    </div>
  );
}
