import { CLASSES } from './classes';
import { ClassId, SavedCharacter } from './types';

export const MAX_CHARACTER_SLOTS = 6;

export function createCharacterRecord(
  classId: ClassId,
  username: string,
  skipTutorial: boolean
): SavedCharacter {
  const cls = CLASSES[classId];
  const cleanName = username.trim().slice(0, 16) || 'PixelHero';
  return {
    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    username: cleanName,
    classId,
    level: 1,
    xp: 0,
    totalXp: 0,
    fame: 0,
    kills: 0,
    godKills: 0,
    highestZone: skipTutorial ? 'NEXUS' : 'TUTORIAL',
    timeAlive: 0,
    tutorialCleared: skipTutorial,
    baseStats: { ...cls.startingStats },
    equipmentIds: {
      weapon: cls.starterWeaponId,
      ability: cls.starterAbilityId,
      armor: cls.starterArmorId,
      neck: null,
      ring: null,
    },
    inventoryIds: new Array(8).fill(null),
    hpPotions: 3,
    mpPotions: 2,
    famePenalty: 0,
    prestiged: false,
    questState: { active: [], completedIds: [] },
    createdAt: Date.now(),
  };
}
