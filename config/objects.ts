// config/objects.ts
import { GameObject, NonCollisionObject } from './types'

import redoubtImg from '@assets/images/sprites/buildings/gameboard-buildings/redoubt.webp'
import houseOfSilenceImg from '@assets/images/sprites/buildings/gameboard-buildings/house-of-silence.png'
import riverIMG from '@assets/images/sprites/buildings/river1.webp'
import cursedTotemIMG from '@assets/images/sprites/buildings/gameboard-buildings/cursed-totem.webp'
import petrifiedWillowIMG from '@assets/images/sprites/buildings/gameboard-buildings/petrified-willow.webp'
import maguffinRockIMG from '@assets/images/items/equipment/maguffinRock.webp'
import shortSwordIMG from '@assets/images/items/equipment/shortSword.webp'
import potionIMG from '@assets/images/items/consumables/potion.webp'
import jauntJuiceIMG from '@assets/images/items/consumables/jaunt-juice.webp'
import injectaGrandeIMG from '@assets/images/items/consumables/injecta-grande.webp'
import sanctuaryPoolImg from '@assets/images/sprites/buildings/gameboard-buildings/pool-of-peace.webp'
import waterPoolImg from '@assets/images/sprites/buildings/gameboard-buildings/pool-of-water.webp'
import generatedFootprintsBlueIMG from '@assets/images/items/quest/footprints-blue.webp'
import generatedFootprintsGreenIMG from '@assets/images/items/quest/footprints-green.webp'
import generatedFootprintsRedIMG from '@assets/images/items/quest/footprints-red.webp'
import silentRoadIMG from '@assets/images/sprites/buildings/silent-road-segment.png'

// WEAPONS TEMPLATES - Pure templates without position data
const weapons: Record<string, GameObject> = {
  discos: {
    kind: 'object',
    shortName: 'discos',
    category: 'weapon',
    name: 'Discos',
    description:
      'The weapon of man. A spinning disc of the Earth Current on a staff of some length, attuned to the man himself.',
    damage: 10,
    hitBonus: 2,
    type: 'melee',
    weaponType: 'melee',
    range: 1,
    active: true,
  },
  ironSword: {
    kind: 'object',
    shortName: 'ironSword',
    category: 'weapon',
    name: 'Iron Sword',
    description: 'A sturdy iron blade, well-balanced and sharp.',
    image: shortSwordIMG,
    damage: 8,
    hitBonus: 1,
    type: 'melee',
    weaponType: 'melee',
    range: 1,
    active: true,
  },
  valkyries_bow: {
    kind: 'object',
    shortName: 'valkyries_bow',
    category: 'weapon',
    name: "Valkyrie's Bow",
    description:
      'A legendary bow crafted by the Valkyries, it fires arrows of pure light that never miss their mark.',
    damage: 8,
    hitBonus: 3,
    type: 'weapon',
    weaponType: 'ranged',
    range: 10,
    active: true,
    projectileColor: '#0ce9e9ff', // Bright cyan arrow
  },
  shurikens: {
    kind: 'object',
    shortName: 'shurikens',
    category: 'weapon',
    name: 'Shurikens',
    description:
      'Razor-sharp throwing stars forged in the Last Redoubt. Swift and deadly from a distance.',
    damage: 6,
    hitBonus: 1,
    type: 'weapon',
    weaponType: 'ranged',
    range: 6,
    active: true,
    projectileColor: '#C0C0C0', // Silvery steel
  },
}

// CONSUMABLES TEMPLATES
const consumables: Record<string, GameObject> = {
  healthPotion: {
    kind: 'object',
    shortName: 'healthPotion',
    category: 'consumable',
    name: 'Health Potion',
    description: 'A red potion that restores health when consumed.',
    type: 'consumable',
    image: potionIMG,
    active: true,
    effects: [
      {
        type: 'heal',
        value: 25,
      },
    ],
  },
  jauntJuice: {
    kind: 'object',
    shortName: 'jauntJuice',
    category: 'consumable',
    name: 'Jaunt-Juice',
    description: 'Restores the power to jaunt.',
    type: 'consumable',
    image: jauntJuiceIMG,
    active: true,
    effects: [{ type: 'restore_jaunt', value: 1 }],
  },
  injectaGrande: {
    kind: 'object',
    shortName: 'injectaGrande',
    category: 'consumable',
    name: 'Injecta-Grande',
    description: 'Increases attack damage by 50% for ten combat rounds.',
    type: 'consumable',
    image: injectaGrandeIMG,
    active: true,
    effects: [{ type: 'strength_boost', multiplier: 1.5, duration: 10 }],
  },
}

// Persius Note 2 text constant
const PERSIUS_NOTE_2_TEXT = `A Note from Persius

Christos,

I feared you would follow me into the Night Land. I had hoped you would remain within the safety of the Last Redoubt, yet I know your heart too well. Once you decide upon a path, nothing living can turn you aside.

Since you are here, I will at least give you what aid I can.

In this room stands an old Earth Current generator. Place your Discos upon the metal plate on the table so that it touches the copper contacts. Then go to the control panel and apply power. The current beneath the earth will flow into the weapon and strengthen it.

Stand clear while it charges.

The creatures that roam the Night Land are terrible beyond telling; you will need every advantage to survive them.

I wish you had never come, Christos… yet I am glad you still live.

— Persius`

// Scroll text constant - single source of truth
const PERSIUS_SCROLL_TEXT = `Christos,

Return to the Redoubt. Do not follow me. Do not hinder me!

I can free mankind from this horror of the black night and all the dark evils.

Do not stop me in my quest.

I go now in search of the Tesseract, the device of the ancient science-wizards.

I must.

— Persius`

export const SALAMANDER_LETTER_TEXT = `To whoever finds this,

I am called the Salamander, one of the last of the Science-Wizards of the old world. It was I who wrought the Tesseract — the golden orb — in the age before the dark swallowed the sun. I made it as the catalyst, the one true means by which mankind might yet be delivered from the Night Land.

It is complete. I have only to find the place where the Earth Current is strong enough to harness. I go now in search of such a place.

There is a second thing I made, long before the Tesseract, that few now remember came from my hand: the Discos, the small bright blade every boy of the Pyramid is given on his naming day. I bound it to the Earth Current itself, so faithfully that it has outlived my own name. It does not fail its bearer easily. But it was built for a brighter age than this one, and alone it is a poor match for what now walks beyond the Circle.

I have raised Current-Looms at certain old stations — regulators of the Earth Current, the same vein that quickens every Discos. A bearer who restores enough of them, and stands with his blade in a place where the Current runs strong, may yet feel it answer him as it never has before. I cannot say how many. I did not live to find out.

The Watchers know what I made. They circle closer with each turn of the world's slow dying.

If I fall, seek what I have hidden. The cure is real. The escape is real. Carry it forward, and let this be a blessing upon you, and upon all who still draw breath in the Night Land.

— The Salamander`

export const SILENT_ONES_NOTE = `The road is older than the stones beside it. Christos sees figures moving along it in solemn procession: hooded, silent, and indifferent to all who leave them room. They walk between the wastes and the House of Silence, whose open door has never closed.

The old accounts agree on one warning. A Silent One need not hunt. If approached, it can still the heart with a touch. Steel and ordinary Discos light pass through it. Christos must give the procession its road until the Earth Current can strengthen his weapon.`

export const HIDDEN_NOTE = `The Salamander's last chart carries the Tesseract's mark across the Night Land. Its line ends at the House of Silence, not at the hill beyond. Beneath the drawing of its open door, one word is cut so deeply the stone has cracked: HIDDEN.

Christos turns the tablet over. There is no road drawn out of the House.`

export const AVALON_NOTE = `Avalon was once a name for green fields and sweet summer air. The Salamander's Tesseract may make such a morning real again: sunlight on the faces of children who have known only the Pyramid's lamps, warm rain, and a world where no road belongs to the dead. Christos reads the promise and thinks of all who still wait behind the Circle.`

export const collectible: Record<string, GameObject> = {
  silentOnesNote: {
    kind: 'object',
    shortName: 'silentOnesNote',
    category: 'collectible',
    name: 'The Silent Road',
    description: SILENT_ONES_NOTE,
    type: 'collectible',
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [{ type: 'showMessage', message: SILENT_ONES_NOTE }],
  },
  hiddenNote: {
    kind: 'object',
    shortName: 'hiddenNote',
    category: 'collectible',
    name: 'The Hidden Inscription',
    description: HIDDEN_NOTE,
    type: 'collectible',
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [
      {
        type: 'showMessage',
        message: HIDDEN_NOTE,
        lockedUntilFlag: 'runeCipherLearned',
        lockedSeed: 'hidden-note',
      },
    ],
  },
  avalonNote: {
    kind: 'object',
    shortName: 'avalonNote',
    category: 'collectible',
    name: 'A Vision of Avalon',
    description: AVALON_NOTE,
    type: 'collectible',
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [
      {
        type: 'showMessage',
        message: AVALON_NOTE,
        lockedUntilFlag: 'runeCipherLearned',
        lockedSeed: 'avalon-note',
      },
    ],
  },
  silentOnesClue: {
    kind: 'object',
    shortName: 'silentOnesClue',
    category: 'collectible',
    name: 'Carved Word: Silent Ones',
    description: 'A loose stone bears the answer SILENTONES.',
    type: 'collectible',
    image: maguffinRockIMG,
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [{ type: 'showMessage', message: 'A loose stone bears one clear word: SILENTONES.' }],
  },
  hiddenClue: {
    kind: 'object',
    shortName: 'hiddenClue',
    category: 'collectible',
    name: 'Carved Word: Hidden',
    description: 'A loose stone bears the answer HIDDEN.',
    type: 'collectible',
    image: maguffinRockIMG,
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [{ type: 'showMessage', message: 'A loose stone bears one clear word: HIDDEN.' }],
  },
  avalonClue: {
    kind: 'object',
    shortName: 'avalonClue',
    category: 'collectible',
    name: 'Carved Word: Avalon',
    description: 'A loose stone bears the answer AVALON.',
    type: 'collectible',
    image: maguffinRockIMG,
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [{ type: 'showMessage', message: 'A loose stone bears one clear word: AVALON.' }],
  },
  persiusNote2: {
    kind: 'object',
    shortName: 'persiusNote2',
    category: 'collectible',
    name: 'Persius Note 2',
    description: PERSIUS_NOTE_2_TEXT,
    type: 'collectible',
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [
      {
        type: 'showMessage',
        message: PERSIUS_NOTE_2_TEXT,
      },
    ],
  },
  persiusScroll: {
    kind: 'object',
    shortName: 'persiusScroll',
    category: 'collectible',
    name: 'Persius Scroll',
    description: PERSIUS_SCROLL_TEXT,
    type: 'collectible',
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [
      {
        type: 'showMessage',
        message: PERSIUS_SCROLL_TEXT,
      },
    ],
  },
  salamanderLetter: {
    kind: 'object',
    shortName: 'salamanderLetter',
    category: 'collectible',
    name: "The Salamander's Letter",
    description: SALAMANDER_LETTER_TEXT,
    type: 'collectible',
    collectible: true,
    active: true,
    usable: true,
    consumeOnUse: false,
    effects: [
      {
        type: 'showMessage',
        message: SALAMANDER_LETTER_TEXT,
        lockedUntilFlag: 'runeCipherLearned',
        lockedSeed: 'salamander-letter',
      },
    ],
  },
  maguffinRock: {
    kind: 'object',
    shortName: 'maguffinRock',
    category: 'collectible',
    name: 'Maguffin Rock',
    description: 'A mysterious rock formation with unknown properties.',
    type: 'collectible',
    image: maguffinRockIMG,
    active: true,
    zIndex: 0,
  },
}

const nonCollisionTemplates: Record<
  string,
  Omit<NonCollisionObject, 'id' | 'position' | 'rotation'>
> = {
  'silent-road': {
    kind: 'nonCollision',
    shortName: 'silent-road',
    category: 'decoration',
    name: 'The Road of the Silent Ones',
    description: 'A long stone road leads toward the House. Hooded figures have worn it smooth.',
    width: 6,
    height: 10,
    image: silentRoadIMG,
    zIndex: 0,
    type: 'decoration',
    canTap: false,
    active: true,
  },
  'generated-footsteps-green': {
    kind: 'nonCollision',
    shortName: 'generated-footsteps-green',
    category: 'decoration',
    name: "Persius' Trail",
    description: 'A fresh trail of footprints winds onward through the Night Land.',
    width: 2,
    height: 2,
    image: generatedFootprintsGreenIMG,
    zIndex: 1,
    type: 'footstep',
    canTap: true,
    active: true,
  },
  'generated-footsteps-blue': {
    kind: 'nonCollision',
    shortName: 'generated-footsteps-blue',
    category: 'decoration',
    name: "Persius' Trail",
    description: 'A fresh trail of footprints winds onward through the Night Land.',
    width: 2,
    height: 2,
    image: generatedFootprintsBlueIMG,
    zIndex: 1,
    type: 'footstep',
    canTap: true,
    active: true,
  },
  'generated-footsteps-red': {
    kind: 'nonCollision',
    shortName: 'generated-footsteps-red',
    category: 'decoration',
    name: "Persius' Trail",
    description: 'A fresh trail of footprints winds onward through the Night Land.',
    width: 2,
    height: 2,
    image: generatedFootprintsRedIMG,
    zIndex: 1,
    type: 'footstep',
    canTap: true,
    active: true,
  },
  river: {
    kind: 'nonCollision',
    shortName: 'river',
    category: 'decoration',
    name: 'Ancient River',
    description: 'A dried riverbed from ages past.',
    width: 2,
    height: 2,
    image: riverIMG,
    zIndex: 0,
    type: 'river',
    canTap: false,
    active: true,
    collisionEffects: [
      {
        type: 'heal',
        value: 5,
        description: 'The cool river water refreshes you.',
      },
    ],
  },
}

// BUILDINGS TEMPLATES - Pure templates without position data
const buildings: Record<string, GameObject> = {
  houseOfSilence: {
    kind: 'object',
    shortName: 'houseOfSilence',
    category: 'building',
    name: 'House of Silence',
    description: 'Its lights do not flicker. Its door has never closed.',
    width: 16,
    height: 16,
    image: houseOfSilenceImg,
    active: true,
    zIndex: 0,
    subGame: {
      instanceId: 'house-of-silence',
      ctaLabel: 'Approach the open door',
      requiresPlayerOnObject: true,
    },
  },
  maryPool: {
    kind: 'object',
    shortName: 'maryPool',
    category: 'building',
    name: 'The Pool of Mary',
    description:
      'A still basin in a sheltered fold of stone below the House. A worn statue stands beside it.',
    width: 4,
    height: 4,
    image: sanctuaryPoolImg,
    active: true,
    zIndex: 0,
    subGame: {
      instanceId: 'pool-of-mary',
      ctaLabel: 'Enter the hidden grotto',
      requiresPlayerOnObject: true,
    },
  },
  redoubt: {
    kind: 'object',
    shortName: 'redoubt',
    category: 'building',
    name: 'The Last Redoubt',
    description: 'The Last home of the remnant of Mankind.',
    width: 16,
    height: 16,
    image: redoubtImg,
    active: true,
    zIndex: 0,
    effects: [
      {
        type: 'recuperate',
        value: 10,
      },
      {
        type: 'hide',
      },
    ],
  },
  river: {
    kind: 'object',
    shortName: 'river',
    category: 'building',
    name: 'Ancient River',
    description: 'A dried riverbed from ages past.',
    width: 2,
    height: 6,
    image: riverIMG,
    active: true,
    zIndex: 0,
  },
  cursedTotem: {
    kind: 'object',
    shortName: 'cursedTotem',
    category: 'building',
    name: 'Cursed Totem',
    description: 'An ancient totem radiating malevolent energy.',
    width: 4,
    height: 8,
    image: cursedTotemIMG,
    active: true,
    zIndex: 1,
    effects: [
      {
        type: 'swarm',
        monsterType: 'abhuman',
        count: 4,
        range: 12,
      },
    ],
  },
  petrifiedWillow: {
    kind: 'object',
    shortName: 'petrifiedWillow',
    category: 'building',
    name: 'Petrified Willow',
    description: 'A once-living tree, now turned to stone.',
    width: 3,
    height: 3,
    image: petrifiedWillowIMG,
    active: true,
    zIndex: 0,
  },
  healingPool: {
    kind: 'object',
    shortName: 'healingPool',
    category: 'building',
    name: 'Healing Pool',
    description: 'A serene pool of restorative waters.',
    width: 4,
    height: 4,
    image: sanctuaryPoolImg,
    active: true,
    zIndex: 0,
    effects: [
      {
        type: 'recuperate',
        value: 10,
      },
      {
        type: 'hide',
      },
    ],
  },
  poisonPool: {
    kind: 'object',
    shortName: 'poisonPool',
    category: 'building',
    name: 'Poison Pool',
    description: 'A bubbling pool of toxic sludge.',
    width: 2,
    height: 2,
    image: waterPoolImg,
    active: true,
    zIndex: 0,
    effects: [
      {
        type: 'poison',
        value: 10,
      },
    ],
  },
}

// UTILITY FUNCTIONS TO GET TEMPLATES
export const getWeaponTemplate = (shortName: string): GameObject | undefined => {
  return weapons[shortName]
}

export const getBuildingTemplate = (shortName: string): GameObject | undefined => {
  return buildings[shortName]
}

export const getConsumableTemplate = (shortName: string): GameObject | undefined => {
  return consumables[shortName]
}

export const getCollectibleTemplate = (shortName: string): GameObject | undefined => {
  return collectible[shortName]
}

export const getItemTemplate = (shortName: string): GameObject | undefined => {
  return weapons[shortName] || consumables[shortName]
}

export const getNonCollisionTemplate = (shortName: string) => {
  return nonCollisionTemplates[shortName]
}
