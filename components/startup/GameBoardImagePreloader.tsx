import React from 'react'
import type { ImageSourcePropType } from 'react-native'
import {
  HiddenImagePreloader,
  type ImagePreloadAsset,
  type ImagePreloadResult,
} from '../preload/HiddenImagePreloader'

export const GAMEBOARD_IMAGE_PRELOAD_TIMEOUT_MS = 10_000

interface GameBoardImageAsset extends ImagePreloadAsset {
  source: ImageSourcePropType
}

export const GAMEBOARD_IMAGE_ASSETS: readonly GameBoardImageAsset[] = Object.freeze([
  {
    id: 'terrain-giants-sea',
    source: require('@assets/images/sprites/terrain/giants-sea.webp'),
    width: 571,
    height: 689,
  },
  {
    id: 'terrain-mountains-of-the-voice',
    source: require('@assets/images/sprites/terrain/mountains-of-the-voice.webp'),
    width: 615,
    height: 639,
  },
  {
    id: 'terrain-giants-pit',
    source: require('@assets/images/sprites/terrain/giants-pit.webp'),
    width: 362,
    height: 272,
  },
  {
    id: 'terrain-deep-valley',
    source: require('@assets/images/sprites/terrain/deep-valley.webp'),
    width: 384,
    height: 256,
  },
  {
    id: 'terrain-vale-of-red-fire',
    source: require('@assets/images/sprites/terrain/vale-of-red-fire.webp'),
    width: 444,
    height: 222,
  },
  {
    id: 'terrain-valley-of-the-hounds',
    source: require('@assets/images/sprites/terrain/valley-of-the-hounds.webp'),
    width: 256,
    height: 384,
  },

  {
    id: 'encounter-jaunt-cave',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/jaunt-cave.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'encounter-word-grid',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/tesseract-puzzle.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'encounter-rune-obelisk',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/rune-obelisk.webp'),
    width: 1408,
    height: 768,
  },
  {
    id: 'encounter-aero-wreckage',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/aero-wreckage.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'encounter-deep-silo',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/silo.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'encounter-hermit-hollow',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/hermit-hollow.webp'),
    width: 256,
    height: 256,
  },
  {
    id: 'building-last-redoubt',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/redoubt.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'building-house-of-silence',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/house-of-silence.png'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'silent-road-segment',
    source: require('@assets/images/sprites/buildings/silent-road-segment.png'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'building-pools',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/pool-of-peace.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'building-cursed-totem',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/cursed-totem.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'building-water-pool',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/pool-of-water.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'building-petrified-willow',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/petrified-willow.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'encounter-current-loom',
    source: require('@assets/images/sprites/buildings/gameboard-buildings/loom-entrance.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'great-power-watcher',
    source: require('@assets/images/sprites/great-powers/watcher-south-east-circle.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'great-power-watcher-north-west',
    source: require('@assets/images/sprites/great-powers/watcher-north-west.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'great-power-watcher-north-east',
    source: require('@assets/images/sprites/great-powers/watcher-north-east.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'great-power-watcher-south-west',
    source: require('@assets/images/sprites/great-powers/watcher-south-west.webp'),
    width: 1024,
    height: 1024,
  },
  {
    id: 'great-power-watcher-south',
    source: require('@assets/images/sprites/great-powers/watcher-south.webp'),
    width: 1254,
    height: 1254,
  },
  {
    id: 'environment-river',
    source: require('@assets/images/sprites/buildings/river1.webp'),
    width: 322,
    height: 275,
  },
  {
    id: 'footsteps-green',
    source: require('@assets/images/items/quest/footprints-green.webp'),
    width: 280,
    height: 1080,
  },
  {
    id: 'footsteps-blue',
    source: require('@assets/images/items/quest/footprints-blue.webp'),
    width: 280,
    height: 1080,
  },
  {
    id: 'footsteps-red',
    source: require('@assets/images/items/quest/footprints-red.webp'),
    width: 280,
    height: 1080,
  },
  {
    id: 'player-christos',
    source: require('@assets/images/sprites/characters/christos.webp'),
    width: 603,
    height: 614,
  },
  {
    id: 'terrain-ground-tile',
    source: require('@assets/images/backgrounds/ui_screens/dark-blue-bg-320.webp'),
    width: 320,
    height: 320,
  },
  {
    id: 'monster-abhuman',
    source: require('@assets/images/sprites/monsters/abhuman.webp'),
    width: 263,
    height: 264,
  },
  {
    id: 'monster-night-hound',
    source: require('@assets/images/sprites/monsters/nighthound4.webp'),
    width: 263,
    height: 264,
  },
  {
    id: 'monster-giant-slug',
    source: require('@assets/images/sprites/monsters/giant-slug.webp'),
    width: 263,
    height: 263,
  },
  {
    id: 'monster-silent-one',
    source: require('@assets/images/sprites/monsters/sprite-silent-one.png'),
    width: 262,
    height: 263,
  },
  {
    id: 'item-potion',
    source: require('@assets/images/items/consumables/potion.webp'),
    width: 634,
    height: 980,
  },
  {
    id: 'item-short-sword',
    source: require('@assets/images/items/equipment/shortSword.webp'),
    width: 512,
    height: 512,
  },
  {
    id: 'item-maguffin-rock',
    source: require('@assets/images/items/equipment/maguffinRock.webp'),
    width: 100,
    height: 100,
  },
])

export type GameBoardImagePreloadResult = ImagePreloadResult

interface GameBoardImagePreloaderProps {
  onReady: (result: GameBoardImagePreloadResult) => void
  timeoutMs?: number
}

export function GameBoardImagePreloader({
  onReady,
  timeoutMs = GAMEBOARD_IMAGE_PRELOAD_TIMEOUT_MS,
}: GameBoardImagePreloaderProps) {
  return (
    <HiddenImagePreloader
      assets={GAMEBOARD_IMAGE_ASSETS}
      onReady={onReady}
      timeoutMs={timeoutMs}
      testIDPrefix="gameboard-preload"
      warningPrefix="[startup]"
    />
  )
}
