// config/player.ts
import { Player } from './types'
import { PLAYER_START_POSITION } from './worldLayout'
import christosIMG from '@assets/images/sprites/characters/christos.webp'

export const playerConfig: Player = {
  name: 'Christos',
  shortName: 'christos',
  id: 'christos',
  description:
    'A brave hero from the Last Redoubt. He ventures on a hopeless quest to rescue is brother - Persius.',
  lastComment: '',
  image: christosIMG,
  currentHP: 100,
  maxHP: 100,
  position: PLAYER_START_POSITION,
  zIndex: 500,
  moveSpeed: 1,
  initiative: 10,
  attack: 8,
  ac: 14,
  inventory: [],
  maxInventorySize: 10,
  weapons: [
    {
      id: 'weapon-discos-001',
      equipped: true,
    },
  ],
  maxWeaponsSize: 4,
  meleeWeaponId: 'weapon-discos-001', // Fixed melee weapon (Discos)
  equippedRangedWeaponId: 'weapon-valkyries-bow-001', // Default equipped ranged weapon
  rangedWeaponInventoryIds: ['weapon-valkyries-bow-001', 'weapon-shurikens-001'], // Starting ranged weapons
  isHidden: false,
  hideTurns: 0,
  // Hide ability state (granted by Hermit in hermit-hollow)
  hideUnlocked: false,
  hideChargeTurns: 0,
  hideActive: false,
  hideRechargeProgressTurns: 0,
  // Jaunt ability state (granted by defeating Jaunt Daemon in jaunt-cave)
  jauntUnlocked: false,
  jauntCrystalCharges: 0,
  jauntCrystalReserve: 0,
  isJauntArmed: false,
  // Rune cipher knowledge (granted by rune-learning encounters)
  runeCipherLearned: false,
  graceUnlocked: false,
  strengthDamageMultiplier: 1,
  strengthBoostRounds: 0,
}
