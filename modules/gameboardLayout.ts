import { parsedWordGridContentResult } from '@/app/sub-games/_shared/word-grid/contentCatalog'
import { parsedTimedEncounterContentResult } from '@/app/sub-games/_shared/timed-encounter/contentCatalog'
import { parsedCurrentLoomContentResult } from '@/app/sub-games/_shared/current-loom/contentCatalog'
import { GAMEBOARD_MANIFEST } from '@config/gameboardManifest'
import {
  createItemInstance,
  createObjectInstance,
  createSubGameEntranceInstance,
} from '@config/levelHelpers'
import { getSubGameDefinition } from '@config/subGames'
import { getBuildingTemplate } from '@config/objects'
import { getMapBoundary, isBoundaryFootprintWalkable } from './mapBoundary'
import { toIntegerTilePosition } from './playerPosition'
import type {
  EncounterPlacement,
  GameboardManifest,
  GameboardRegion,
  GameboardSlot,
  Level,
  LevelObjectInstance,
  Item,
  Position,
  SubGameShapeId,
  ValidationError,
  ValidationResult,
} from '@config/types'
import {
  buildTraversalObstacles,
  generateFootstepDescriptors,
  firstTrunkFootstepPosition,
  generateTrailNetwork,
  type FootstepDescriptor,
  type TrailLocation,
  type TrailNetwork,
} from './trailGeometry'

interface OccupancyFootprint {
  id: string
  position: Position
  width: number
  height: number
}

interface FreeSpaceResult {
  free: boolean
  overlappingIds: string[]
}

/** Owns every fixed and generated footprint used while laying out a board. */
export class BoardOccupancyRegistry {
  private readonly entries: OccupancyFootprint[] = []
  private readonly ids = new Set<string>()
  private nextId = 1

  constructor(
    seed: readonly OccupancyFootprint[] = [],
    private readonly boundary?: ReturnType<typeof getMapBoundary>
  ) {
    seed.forEach((entry) => this.add(entry))
  }

  private add(entry: OccupancyFootprint): void {
    let id = entry.id
    while (this.ids.has(id)) id = `${entry.id}#${this.nextId++}`
    this.ids.add(id)
    this.entries.push({ ...entry, id })
  }

  isFree(position: Position, footprint: { width: number; height: number }): FreeSpaceResult {
    const overlappingIds = this.entries
      .filter((entry) => rectanglesOverlap(position, footprint, entry.position, entry))
      .map(({ id }) => id)
    if (
      this.boundary &&
      !isBoundaryFootprintWalkable(this.boundary, position, footprint.width, footprint.height)
    )
      overlappingIds.push('map-boundary')
    return { free: overlappingIds.length === 0, overlappingIds }
  }

  reserve(label: string, position: Position, footprint: { width: number; height: number }): string {
    const availability = this.isFree(position, footprint)
    if (!availability.free) {
      throw new Error(`would overlap existing object ${availability.overlappingIds.join(', ')}`)
    }
    const id = `generated:${label}:${this.nextId++}`
    this.add({ id, position, ...footprint })
    return id
  }

  snapshot(): readonly OccupancyFootprint[] {
    return this.entries.map((entry) => ({ ...entry, position: { ...entry.position } }))
  }
}

function rectanglesOverlap(
  a: Position,
  aSize: { width: number; height: number },
  b: Position,
  bSize: { width: number; height: number }
): boolean {
  return (
    a.row < b.row + bSize.height &&
    a.row + aSize.height > b.row &&
    a.col < b.col + bSize.width &&
    a.col + aSize.width > b.col
  )
}

export function buildBoardOccupancyRegistry(level: Level): BoardOccupancyRegistry {
  const seed: OccupancyFootprint[] = []
  level.terrainRegions
    ?.filter((r) => r.blocksMovement)
    .forEach((r) =>
      r.shape.forEach((s, i) =>
        seed.push({
          id: `${r.id}-terrain-${i}`,
          position: { row: r.position.row + s.row, col: r.position.col + s.col },
          width: s.width,
          height: s.height,
        })
      )
    )
  level.objects.forEach((object) => {
    if (!object.position) return
    seed.push({
      id: object.id,
      position: object.position,
      width: object.size?.width ?? object.width ?? 1,
      height: object.size?.height ?? object.height ?? 1,
    })
  })
  level.nonCollisionObjects?.forEach((object) => {
    if (object.shortName === 'silent-road') return // visible path, never a placement obstacle
    if (object.collisionMask?.length) {
      object.collisionMask.forEach((segment, index) => {
        seed.push({
          id: `${object.id}-mask-${index}`,
          position: {
            row: object.position.row + segment.row,
            col: object.position.col + segment.col,
          },
          width: segment.width ?? 1,
          height: segment.height ?? 1,
        })
      })
      return
    }
    seed.push({
      id: object.id,
      position: object.position,
      width: object.width || 1,
      height: object.height || 1,
    })
  })
  level.greatPowers?.forEach((greatPower) => {
    seed.push({
      id: greatPower.id,
      position: greatPower.position,
      width: greatPower.width ?? 1,
      height: greatPower.height ?? 1,
    })
  })
  seed.push({ id: 'player-spawn', position: level.playerSpawn, width: 1, height: 1 })
  return new BoardOccupancyRegistry(
    seed,
    level.id === '1'
      ? getMapBoundary(level.boardSize.width, level.boardSize.height, level.id)
      : undefined
  )
}

export interface PathPositionResolver {
  positionAt(progressPct: number): Position
  distanceBetween(aPct: number, bPct: number): number
}

export class RandomSource {
  constructor(private readonly source: () => number = Math.random) {}

  next(): number {
    const value = this.source()
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new Error('RandomSource must produce a finite value in [0, 1)')
    }
    return value
  }
}

interface ParsedContentCatalogsByShape {
  resolve(shapeId: SubGameShapeId, instanceId: string): ReturnType<typeof getSubGameDefinition>
}

export const REAL_PARSED_CONTENT_CATALOGS: ParsedContentCatalogsByShape = {
  resolve(shapeId, instanceId) {
    if (shapeId === 'word-grid') {
      if (!parsedWordGridContentResult.success) {
        throw new Error('Parsed word-grid catalog is invalid')
      }
      const parsed = parsedWordGridContentResult.value[instanceId]
      if (!parsed) throw new Error(`Unknown word-grid encounter '${instanceId}'`)
      return parsed.definition
    }
    if (shapeId === 'timed-encounter') {
      if (!parsedTimedEncounterContentResult.success) {
        throw new Error('Parsed timed-encounter catalog is invalid')
      }
      const parsed = parsedTimedEncounterContentResult.value[instanceId]
      if (!parsed) throw new Error(`Unknown timed encounter '${instanceId}'`)
      return parsed.definition
    }
    if (shapeId === 'current-loom') {
      if (!parsedCurrentLoomContentResult.success) {
        throw new Error('Parsed Current-Loom catalog is invalid')
      }
      const parsed = parsedCurrentLoomContentResult.value[instanceId]
      if (!parsed) throw new Error(`Unknown Current-Loom encounter '${instanceId}'`)
      return parsed.definition
    }
    const definition = getSubGameDefinition(instanceId)
    if (definition.shapeId !== shapeId) {
      throw new Error(`Encounter '${instanceId}' is not shape '${shapeId}'`)
    }
    return definition
  },
}

const MAX_ATTEMPTS_PER_INSTANCE = 500
const START_END_REGION_SIZE = 0.1

function excluded(
  location: TrailLocation,
  regions: readonly GameboardRegion[],
  placed: EncounterPlacement[],
  trailNetwork: TrailNetwork,
  straightLineReference: number
): boolean {
  return regions.some((region) => {
    if (region === 'start') {
      return location.type === 'trunk' && location.progressPct <= START_END_REGION_SIZE
    }
    if (region === 'end') {
      return location.type === 'trunk' && location.progressPct >= 1 - START_END_REGION_SIZE
    }
    const neighbor = placed.find((placement) => placement.slotId === region.nearSlotId)
    return neighbor
      ? trailNetwork.distanceBetween(location, neighbor.location) <=
          region.bufferPct * straightLineReference
      : false
  })
}

function withinBounds(
  position: Position,
  footprint: { width: number; height: number },
  level: Level
): boolean {
  return (
    position.row >= 0 &&
    position.col >= 0 &&
    position.row + footprint.height <= level.boardSize.height &&
    position.col + footprint.width <= level.boardSize.width
  )
}

function countEligibleScatteredInstances(
  manifest: GameboardManifest,
  catalogs: ParsedContentCatalogsByShape
): number {
  let count = 0
  for (const slot of manifest.slots) {
    if (slot.kind !== 'scattered-group') continue
    for (const instanceId of slot.instances) {
      if (slot.shapeId === 'world-object') {
        if (getBuildingTemplate(instanceId)) count += 1
        continue
      }
      try {
        if (catalogs.resolve(slot.shapeId, instanceId).entrance) count += 1
      } catch {
        // The placement pass reports the existing detailed validation error.
      }
    }
  }
  return count
}

function randomScatteredLocation(trailNetwork: TrailNetwork, random: RandomSource): TrailLocation {
  if (
    trailNetwork.branches.length === 0 ||
    random.next() < 1 / (trailNetwork.branches.length + 1)
  ) {
    return { type: 'trunk', progressPct: random.next() }
  }
  const branch = trailNetwork.branches[Math.floor(random.next() * trailNetwork.branches.length)]
  return { type: 'branch', branchId: branch.branchId, branchProgressPct: random.next() }
}

function branchTerminusLocation(trailNetwork: TrailNetwork, random: RandomSource): TrailLocation {
  const branch = trailNetwork.branches[Math.floor(random.next() * trailNetwork.branches.length)]
  return {
    type: 'branch',
    branchId: branch.branchId,
    branchProgressPct: 0.8 + random.next() * 0.2,
  }
}

/** Retry rejected geometry/placement seeds, never replace them with an unsafe route. */
export function generateLayout(
  manifest: GameboardManifest,
  catalogs: ParsedContentCatalogsByShape,
  level: Level,
  random: RandomSource
): ReturnType<typeof generateLayoutAttempt> {
  let result = generateLayoutAttempt(manifest, catalogs, level, random)
  for (let attempt = 1; !result.success && attempt < 12; attempt++) {
    if (
      !result.errors.every(
        (error) =>
          error.code === 'layout-slot-unplaceable' || error.code === 'trail-route-unavailable'
      )
    )
      break
    result = generateLayoutAttempt(manifest, catalogs, level, random)
  }
  return result
}

function generateLayoutAttempt(
  manifest: GameboardManifest,
  catalogs: ParsedContentCatalogsByShape,
  level: Level,
  random: RandomSource
): ValidationResult<{
  placements: EncounterPlacement[]
  trailNetwork: TrailNetwork
  generatedFootsteps: FootstepDescriptor[]
  generatedItems: Item[]
}> {
  const placements: EncounterPlacement[] = []
  const errors: ValidationError[] = []
  const eligibleScatteredCount = countEligibleScatteredInstances(manifest, catalogs)
  const branchCount = Math.min(2 + Math.floor(random.next() * 3), eligibleScatteredCount)
  const occupancy = buildBoardOccupancyRegistry(level)
  const trailResult = generateTrailNetwork(
    buildTraversalObstacles(level),
    occupancy,
    random,
    branchCount,
    level.playerSpawn
  )
  if (!trailResult.success) return trailResult
  const trailNetwork = trailResult.value
  const firstFootstep = firstTrunkFootstepPosition(trailNetwork, occupancy)
  const trailEnd = trailNetwork.resolve({ type: 'trunk', progressPct: 1 })
  const straightLineReference = Math.hypot(
    level.playerSpawn.row - trailEnd.row,
    level.playerSpawn.col - trailEnd.col
  )
  let mustAllocateBranchTerminus = eligibleScatteredCount > 0 && trailNetwork.branches.length > 0

  for (const slot of manifest.slots) {
    const instanceIds = slot.kind === 'scattered-group' ? slot.instances : [slot.contentRef]
    for (const instanceId of instanceIds) {
      let footprint: { width: number; height: number }
      if (slot.shapeId === 'world-object') {
        const template = getBuildingTemplate(instanceId)
        if (!template) {
          errors.push({
            code: 'unresolved-layout-content',
            path: slot.slotId,
            message: `Unknown world-object template '${instanceId}'`,
          })
          continue
        }
        footprint = { width: template.width ?? 1, height: template.height ?? 1 }
      } else {
        let definition: ReturnType<typeof getSubGameDefinition>
        try {
          definition = catalogs.resolve(slot.shapeId, instanceId)
        } catch (error) {
          errors.push({
            code: 'unresolved-layout-content',
            path: slot.slotId,
            message: String(error),
          })
          continue
        }
        if (!definition.entrance) {
          errors.push({
            code: 'missing-entrance-contract',
            path: slot.slotId,
            message: `Encounter '${instanceId}' has no entrance contract`,
          })
          continue
        }
        footprint = { width: definition.entrance.width, height: definition.entrance.height }
      }
      let lastReason = 'no candidate was attempted'
      let accepted: EncounterPlacement | undefined
      const attempts = slot.kind === 'end' ? 1 : MAX_ATTEMPTS_PER_INSTANCE

      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          let location: TrailLocation
          if (slot.kind === 'end') location = { type: 'trunk', progressPct: 1 }
          else if (slot.kind === 'range') {
            location = {
              type: 'trunk',
              progressPct:
                slot.placement.minPct +
                random.next() * (slot.placement.maxPct - slot.placement.minPct),
            }
          } else {
            location = mustAllocateBranchTerminus
              ? branchTerminusLocation(trailNetwork, random)
              : randomScatteredLocation(trailNetwork, random)
            if (
              excluded(
                location,
                slot.placement.exclude,
                placements,
                trailNetwork,
                straightLineReference
              )
            ) {
              lastReason = 'candidate is inside an excluded region'
              continue
            }
            const minSpacing = (slot.placement.minSpacingPct ?? 0) * straightLineReference
            if (
              placements.some(
                (placement) =>
                  trailNetwork.distanceBetween(location, placement.location) < minSpacing
              )
            ) {
              lastReason = `candidate violates minSpacingPct ${slot.placement.minSpacingPct ?? 0}`
              continue
            }
          }
          // location/progressPct stay fractional (the trail itself is a continuous
          // path), but every placed object must sit on a true grid tile.
          const position = toIntegerTilePosition(trailNetwork.resolve(location))
          if (!withinBounds(position, footprint, level)) {
            lastReason = `candidate at (${position.row}, ${position.col}) is outside level bounds`
            continue
          }
          if (
            firstFootstep &&
            rectanglesOverlap(position, footprint, firstFootstep, { width: 2, height: 2 })
          ) {
            lastReason = 'candidate would obscure the first trail marker'
            continue
          }
          const free = occupancy.isFree(position, footprint)
          if (!free.free) {
            lastReason = `would overlap existing object ${free.overlappingIds.join(', ')}`
            continue
          }
          const occupancyId = occupancy.reserve(instanceId, position, footprint)
          accepted = {
            instanceId,
            shapeId: slot.shapeId,
            slotId: slot.slotId,
            location,
            position,
            footprint,
            occupancyId,
          }
          placements.push(accepted)
          if (location.type === 'branch' && location.branchProgressPct >= 0.8) {
            mustAllocateBranchTerminus = false
          }
          break
        } catch (error) {
          lastReason = error instanceof Error ? error.message : String(error)
          break
        }
      }
      if (!accepted) {
        errors.push({
          code: 'layout-slot-unplaceable',
          path: slot.slotId,
          message: `Could not place '${instanceId}' after ${attempts} attempts: ${lastReason}`,
        })
      }
    }
  }

  if (errors.length > 0) return { success: false, errors }
  const generatedItems = [
    ...generateTrailItems(trailNetwork, occupancy, random, firstFootstep),
    ...generateWordGridClues(placements, occupancy),
  ]
  return {
    success: true,
    value: {
      placements,
      trailNetwork,
      generatedItems,
      generatedFootsteps: generateFootstepDescriptors(trailNetwork, random, {
        occupancy,
        placements,
      }),
    },
  }
}

const TRAIL_ITEM_COUNTS = {
  healthPotion: 3,
  jauntJuice: 2,
  injectaGrande: 2,
} as const

const WORD_GRID_CLUES: Record<string, string> = {
  'word-tile-crypt-03': 'silentOnesClue',
  'word-tile-crypt-04': 'hiddenClue',
  'word-tile-crypt-05': 'avalonClue',
}

/** Put a usable answer stone beside each late word-grid entrance, not on its footprint. */
function generateWordGridClues(
  placements: readonly EncounterPlacement[],
  occupancy: BoardOccupancyRegistry
): Item[] {
  const clues: Item[] = []
  for (const placement of placements) {
    const template = WORD_GRID_CLUES[placement.instanceId]
    if (!template) continue
    const { row, col } = placement.position
    const candidates = [
      { row: row + placement.footprint.height, col: col + 2 },
      { row: row - 1, col: col + 2 },
      { row: row + 2, col: col + placement.footprint.width },
      { row: row + 2, col: col - 1 },
    ]
    const position = candidates.find(
      (candidate) => occupancy.isFree(candidate, { width: 1, height: 1 }).free
    )
    if (!position) continue
    const id = occupancy.reserve(template, position, { width: 1, height: 1 })
    clues.push(createItemInstance(template, position, { id }))
  }
  return clues
}

function generateTrailItems(
  trailNetwork: TrailNetwork,
  occupancy: BoardOccupancyRegistry,
  random: RandomSource,
  firstFootstep: Position | undefined
): Item[] {
  const items: Item[] = []
  for (const [template, count] of Object.entries(TRAIL_ITEM_COUNTS)) {
    for (let index = 0; index < count; index += 1) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_INSTANCE; attempt += 1) {
        const location = randomScatteredLocation(trailNetwork, random)
        // The trail is a continuous interpolated path, so resolve() lands on sub-tile
        // coordinates - snap to a tile before reserving/placing, or the item renders
        // off the grid line and can never exactly overlap the (always-integer) player.
        const position = toIntegerTilePosition(trailNetwork.resolve(location))
        if (
          firstFootstep &&
          rectanglesOverlap(position, { width: 1, height: 1 }, firstFootstep, {
            width: 2,
            height: 2,
          })
        )
          continue
        if (!occupancy.isFree(position, { width: 1, height: 1 }).free) continue
        const occupancyId = occupancy.reserve(template, position, { width: 1, height: 1 })
        items.push(createItemInstance(template, position, { id: occupancyId }))
        break
      }
    }
  }
  return items
}

export function placementsToLevelObjects(
  placements: readonly EncounterPlacement[]
): LevelObjectInstance[] {
  return placements.map((placement) => {
    const slot: GameboardSlot | undefined = GAMEBOARD_MANIFEST.slots.find((candidate) =>
      candidate.kind === 'scattered-group'
        ? candidate.instances.includes(placement.instanceId)
        : candidate.contentRef === placement.instanceId
    )
    if (!slot) throw new Error(`No manifest slot found for '${placement.instanceId}'`)
    if (slot.shapeId === 'world-object') {
      return createObjectInstance(placement.instanceId, placement.position, {
        id: placement.occupancyId,
      })
    }
    const definition = REAL_PARSED_CONTENT_CATALOGS.resolve(slot.shapeId, placement.instanceId)
    return createSubGameEntranceInstance(
      placement.instanceId,
      placement.position,
      { id: placement.occupancyId },
      definition
    )
  })
}
