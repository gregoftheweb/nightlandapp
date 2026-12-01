// config/monsters.ts
import { MonsterTemplate, GreatPowerTemplate } from './types'

import abhumanIMG from '@assets/images/sprites/monsters/abhuman.webp'
import night_houndIMG from '@assets/images/sprites/monsters/nighthound4.webp'
import giantSlugIMG from '@assets/images/sprites/monsters/giant-slug.webp'
import silentOneIMG from '@assets/images/sprites/monsters/sprite-silent-one.png'
// Source filenames select art by direction; existing board instances keep their IDs and positions.
import watcher_seIMG from '@assets/images/sprites/great-powers/watcher-south-east-circle.webp'
import watcher_nwIMG from '@assets/images/sprites/great-powers/watcher-north-west.webp'
import watcher_neIMG from '@assets/images/sprites/great-powers/watcher-north-east.webp'
import watcher_swIMG from '@assets/images/sprites/great-powers/watcher-south-west.webp'
import watcher_sIMG from '@assets/images/sprites/great-powers/watcher-south.webp'

// -------------------- REGULAR MONSTERS --------------------
// Base monster templates - Static definitions without runtime state
const monsterTemplates: MonsterTemplate[] = [
  {
    kind: 'monster',
    shortName: 'silent_one',
    category: 'regular',
    name: 'Silent One',
    description:
      'A hooded figure on the old road. It does not hunt; approaching it is another matter.',
    image: silentOneIMG,
    maxHP: 45,
    attack: 30,
    ac: 15,
    moveRate: 1,
    moveEveryTurns: 2,
  },
  {
    kind: 'monster',
    shortName: 'abhuman',
    category: 'regular',
    name: 'Abhuman',
    description: 'Mutated humanoid with brute strength.',
    image: abhumanIMG,
    maxHP: 12,
    attack: 5,
    ac: 12,
    moveRate: 2,
  },
  {
    kind: 'monster',
    shortName: 'night_hound',
    category: 'regular',
    name: 'Night Hound',
    description: 'Swift, feral beast that hunts in packs.',
    image: night_houndIMG,
    maxHP: 30,
    attack: 6,
    ac: 14,
    moveRate: 2,
  },
  {
    kind: 'monster',
    shortName: 'giant_slug',
    category: 'regular',
    name: 'Giant Slug',
    description:
      'A vast carrion slug whose swollen stomach churns with flesh-eating acid. It spits a searing line of bile before dragging its bulk onward through the dark.',
    image: giantSlugIMG,
    width: 2,
    height: 2,
    maxHP: 55,
    attack: 8,
    ac: 11,
    moveRate: 1,
    moveEveryTurns: 2,
    rangedAttack: {
      kind: 'bile-beam',
      range: 10,
      minDamage: 15,
      maxDamage: 35,
      color: '#5dff28',
      durationMs: 2000,
    },
  },
]

// -------------------- GREAT POWERS --------------------
// Templates - Static definitions without runtime state
const southEastWatcher: GreatPowerTemplate = {
  kind: 'greatPower',
  shortName: 'watcher_se',
  category: 'greatPower',
  name: 'Watcher of the South East',
  description:
    'An ancient guardian with mystical powers that watches over the southeastern wastes.',
  image: watcher_seIMG,
  width: 6,
  height: 6,
  maxHP: 150,
  attack: 15,
  ac: 16,
  effects: [
    {
      type: 'soulsuck',
    },
  ],
}

// Directional templates share the existing Watcher footprint and default behavior.
// Level 1 placements are authored in worldLayout.ts and levels.ts.
const greatPowerTemplates: GreatPowerTemplate[] = [
  southEastWatcher,
  {
    ...southEastWatcher,
    shortName: 'watcher_nw',
    name: 'Watcher of the North-West',
    description: 'An ancient guardian that watches over the northwestern wastes.',
    image: watcher_nwIMG,
  },
  {
    ...southEastWatcher,
    shortName: 'watcher_ne',
    name: 'Watcher of the North-East',
    description: 'An ancient guardian that watches over the northeastern wastes.',
    image: watcher_neIMG,
  },
  {
    ...southEastWatcher,
    shortName: 'watcher_sw',
    name: 'Watcher of the South-West',
    description: 'An ancient guardian that watches over the southwestern wastes.',
    image: watcher_swIMG,
  },
  {
    ...southEastWatcher,
    shortName: 'watcher_s',
    name: 'Watcher of the South',
    description: 'An ancient guardian that watches over the southern wastes.',
    image: watcher_sIMG,
  },
]

// -------------------- HELPER FUNCTIONS --------------------

// Get monster template by shortName
export const getMonsterTemplate = (shortName: string): MonsterTemplate | undefined => {
  return monsterTemplates.find((monster) => monster.shortName === shortName)
}

// Get great power template by shortName
export const getGreatPowerTemplate = (shortName: string): GreatPowerTemplate | undefined => {
  return greatPowerTemplates.find((power) => power.shortName === shortName)
}
