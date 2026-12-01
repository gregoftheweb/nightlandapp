/**
 * ============================================================================
 * UNIFIED EFFECTS SYSTEM
 * ============================================================================
 *
 * This module is the SINGLE source of truth for all effect execution in the game.
 * ALL effects (from items, objects, abilities, spells, etc.) MUST flow through
 * the applyEffect() function defined here.
 *
 * ## Architecture
 *
 * Effects are defined in config files:
 * - `/config/objects.ts` - Object/building effects (heal, hide, swarm, etc.)
 * - `/config/levels.ts` - Ability/spell effects
 * - Item templates - Consumable item effects
 *
 * ## Effect Triggers
 *
 * Effects can be triggered by various game events:
 * - `onUseItem` - Player uses a consumable item from inventory
 * - `onEnterTile` - Player steps onto a tile with an object that has effects
 * - `onInteract` - Player explicitly interacts with an object
 * - `onTurnStart` - Beginning of player's turn (passive effects, ticking)
 * - `onTurnEnd` - End of player's turn (passive effects, ticking)
 * - `onCombatHit` - Effect triggers on successful attack
 * - `onGreatPowerCollision` - Player collides with a Great Power
 *
 * ## Duration & Expiration
 *
 * - Effects with `duration` property create timed status effects
 * - Duration is tracked in turns and decremented via DECREMENT_CLOAKING_TURNS action
 * - When duration reaches 0, effect automatically expires
 * - Some effects are instant (heal, damage) with no duration
 *
 * ## Stacking Rules
 *
 * - Most effects refresh duration when reapplied (hide, cloaking)
 * - Healing effects stack (multiple heals add up)
 * - Spawn effects always execute (multiple swarms create more monsters)
 *
 * ## Adding a New Effect
 *
 * 1. Add effect type to Effect interface in `/config/types.ts`
 * 2. Define effect in appropriate config file (objects.ts, levels.ts, etc.)
 * 3. Implement effect handler function here (executeXxxEffect)
 * 4. Register handler in EFFECT_HANDLERS registry
 * 5. Add test cases to `/modules/__tests__/effects.test.ts`
 *
 * ============================================================================
 */

import { GameState, Item, Effect, Monster, Position } from '../config/types'
import { createMonsterFromTemplate } from './monsterUtils'
import { logIfDev } from './utils'
import { settingsManager } from './settingsManager'
import { resolveMessageEffectDisplay } from './messageEffectDisplay'

// ==================== EFFECT EXECUTION INTERFACE ====================

/**
 * Context information for effect execution.
 * Provides all necessary information about the source, target, and trigger of an effect.
 */
export interface EffectContext {
  state: GameState
  dispatch: (action: any) => void
  showDialog?: (message: string, duration?: number, fontFamily?: string) => void

  // Source information
  sourceType: 'player' | 'monster' | 'object' | 'item' | 'system'
  sourceId?: string // ID of the source entity (objectId, monsterId, itemId)

  // Target information
  targetType?: 'player' | 'monster' | 'tile' | 'none'
  targetId?: string // ID of the target entity if applicable

  // Trigger context
  trigger:
    | 'onUseItem'
    | 'onEnterTile'
    | 'onInteract'
    | 'onTurnStart'
    | 'onTurnEnd'
    | 'onCombatHit'
    | 'onGreatPowerCollision'

  // Location context
  position?: Position // Position where effect is triggered

  // Legacy compatibility
  item?: Item // The item being used (if applicable)
}

/**
 * Result of an effect execution.
 */
interface EffectResult {
  success: boolean
  message: string
  consumeItem?: boolean // Should the item be consumed/removed after use?
  logMessage?: string // Optional message for combat/event log
}

// ==================== EFFECT HANDLERS ====================

/**
 * HEAL EFFECT
 * Restores HP to the player, capped at maxHP.
 * Used by: health potions, healing pools, recuperation zones
 */
const executeHealEffect: EffectHandler<'heal'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  const healAmount = effect.value

  logIfDev('🩹 Executing heal effect:', {
    healAmount,
    currentHP: state.player.currentHP,
    maxHP: state.player.maxHP,
  })

  // Check if player needs healing
  if (state.player.currentHP >= state.player.maxHP) {
    return {
      success: false,
      message: 'You are already at full health!',
      consumeItem: false,
    }
  }

  // Check resource costs if any
  if (effect.cost) {
    if (effect.cost.hp && state.player.currentHP < effect.cost.hp) {
      return {
        success: false,
        message: 'Not enough HP to use this item!',
        consumeItem: false,
      }
    }
  }

  // Calculate actual heal amount (don't exceed max HP)
  const currentHp = state.player.currentHP
  const maxHp = state.player.maxHP
  const actualHealAmount = Math.min(healAmount, maxHp - currentHp)
  const newHp = currentHp + actualHealAmount

  // Update player HP
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: { currentHP: newHp },
    },
  })

  // Pay resource costs
  if (effect.cost?.hp) {
    dispatch({
      type: 'UPDATE_PLAYER',
      payload: {
        updates: { currentHP: newHp - effect.cost.hp },
      },
    })
  }

  // Show feedback
  const message =
    context.sourceType === 'item'
      ? 'You feel healed some.'
      : `Restored ${actualHealAmount} HP! (${newHp}/${maxHp})`
  showDialog?.(message, 3000)

  logIfDev(`✅ Heal effect: ${currentHp} -> ${newHp} (+${actualHealAmount})`)

  return {
    success: true,
    message,
    consumeItem: context.sourceType === 'item', // Only consume if from item
  }
}

/**
 * RECUPERATE EFFECT
 * Similar to heal, but only heals if player is below max HP.
 * Used by: safe zones, rest areas like The Last Redoubt
 */
const executeRecuperateEffect: EffectHandler<'recuperate'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  const healAmount = effect.value

  logIfDev('💤 Executing recuperate effect:', {
    healAmount,
    currentHP: state.player.currentHP,
    maxHP: state.player.maxHP,
  })

  // Only heal if player is below max HP
  if (state.player.currentHP >= state.player.maxHP) {
    logIfDev('Player at max HP, recuperate has no effect')
    return {
      success: false,
      message: 'You are already at full health.',
      consumeItem: false,
    }
  }

  const currentHp = state.player.currentHP
  const maxHp = state.player.maxHP
  const actualHealAmount = Math.min(healAmount, maxHp - currentHp)
  const newHp = currentHp + actualHealAmount

  // Update player HP
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: { currentHP: newHp },
    },
  })

  const message = `You rest and recuperate. +${actualHealAmount} HP (${newHp}/${maxHp})`
  showDialog?.(message, 3000)

  logIfDev(`✅ Recuperate: ${currentHp} -> ${newHp} (+${actualHealAmount})`)

  return {
    success: true,
    message,
    consumeItem: false,
  }
}

/**
 * HIDE EFFECT
 * Sets player invisibility flag, making them hidden from enemies.
 *
 * Intended Behavior (inferred from usage):
 * - Sets `isHidden: true` on player state
 * - Prevents monsters from detecting/targeting player
 * - Infinite duration unless explicitly cleared or player attacks
 * - Used by: safe zones (redoubt, healing pools, wreckage sites)
 *
 * Note: For timed invisibility, use 'cloaking' effect instead
 */
const executeHideEffect: EffectHandler<'hide'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  logIfDev('🥷 Executing hide effect')

  // If already hidden, just refresh the status
  if (state.player.isHidden) {
    logIfDev('Player already hidden, refreshing')
    return {
      success: true,
      message: 'You remain hidden in the shadows.',
      consumeItem: false,
    }
  }

  // Set player to hidden state
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: { isHidden: true },
    },
  })

  const message = effect.description || 'You blend into the shadows, hidden from view.'
  showDialog?.(message, 3000)

  logIfDev('✅ Player is now hidden')

  return {
    success: true,
    message,
    consumeItem: false,
  }
}

/**
 * CLOAKING EFFECT
 * Timed invisibility effect with turn-based duration.
 *
 * Intended Behavior:
 * - Sets `isHidden: true` on player state
 * - Sets `hideTurns` to specified duration
 * - Duration decrements each turn via DECREMENT_CLOAKING_TURNS action
 * - Automatically expires when hideTurns reaches 0
 * - Stacking behavior: refreshes duration to maximum
 */
const executeCloakingEffect: EffectHandler<'cloaking'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  const duration = effect.duration

  logIfDev('🌫️ Executing cloaking effect:', { duration, currentHideTurns: state.player.hideTurns })

  // Set player to hidden state with duration
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: {
        isHidden: true,
        hideTurns: duration,
      },
    },
  })

  const message = `You are cloaked in shadows for ${duration} turns.`
  showDialog?.(message, 3000)

  logIfDev(`✅ Player cloaked for ${duration} turns`)

  return {
    success: true,
    message,
    consumeItem: context.sourceType === 'item',
  }
}

/**
 * SWARM EFFECT
 * Spawns multiple monsters in a circular pattern around a position.
 *
 * Behavior:
 * - Spawns `count` monsters of type `monsterType`
 * - Monsters spawn within `range` tiles of trigger position
 * - Random variance of ±5 tiles applied to each spawn
 * - Monsters are added to activeMonsters array
 *
 * Used by: cursed totems, monster nests, dark rituals
 */
const executeSwarmEffect: EffectHandler<'swarm'> = (effect, context) => {
  const { state, dispatch, position } = context

  logIfDev('🐝 Executing swarm effect:', effect)

  // Debug "walkthrough mode" toggle: totems/rituals still "fire" narratively
  // (the trigger object still consumes its cooldown etc.), they just never
  // actually add monsters to the board while this is on.
  if (settingsManager.getMonstersDisabled()) {
    logIfDev('🐝 Swarm spawn skipped (debug: monsters disabled)')
    return {
      success: true,
      message: 'The dark ritual fizzles - nothing stirs.',
      consumeItem: false,
    }
  }

  const spawnRange = effect.range
  const spawnPosition = position || state.player.position
  const newMonsters: Monster[] = []

  // Create the specified number of monsters
  for (let i = 0; i < effect.count; i++) {
    // Generate random offset within range
    const angle = Math.random() * 2 * Math.PI
    const distance = Math.random() * spawnRange

    // Calculate spawn position relative to trigger position
    const rowOffset = Math.round(Math.sin(angle) * distance)
    const colOffset = Math.round(Math.cos(angle) * distance)

    // Add random variance (±5 grid squares)
    const variance = 5
    const rowVariance = Math.floor(Math.random() * variance * 2) - variance
    const colVariance = Math.floor(Math.random() * variance * 2) - variance

    // Calculate final position, clamped to grid bounds
    const spawnRow = Math.max(
      0,
      Math.min(state.gridHeight - 1, spawnPosition.row + rowOffset + rowVariance)
    )
    const spawnCol = Math.max(
      0,
      Math.min(state.gridWidth - 1, spawnPosition.col + colOffset + colVariance)
    )

    const finalPosition: Position = { row: spawnRow, col: spawnCol }

    // Create monster using the utility function
    const monster = createMonsterFromTemplate(effect.monsterType, finalPosition)

    if (monster) {
      newMonsters.push(monster)
      logIfDev(`Swarm spawned ${monster.name} at ${spawnRow},${spawnCol}`)
    }
  }

  // Add monsters to active monsters
  dispatch({
    type: 'UPDATE_ACTIVE_MONSTERS',
    payload: {
      activeMonsters: [...state.activeMonsters, ...newMonsters],
    },
  })

  const message = `A swarm of ${effect.monsterType}s emerges!`

  logIfDev(`✅ Spawned ${newMonsters.length} ${effect.monsterType}s`)

  return {
    success: true,
    message,
    logMessage: message,
    consumeItem: false,
  }
}

/**
 * SOULSUCK EFFECT
 * Instant death effect used by Great Powers.
 *
 * Behavior:
 * - Sets player HP to 0
 * - Triggers game over state
 * - Displays custom death message
 * - Ends any active combat
 *
 * Used by: Great Powers (Watchers, House of Silence, etc.)
 */
const executeSoulsuckEffect: EffectHandler<'soulsuck'> = (effect, context) => {
  const { dispatch } = context

  logIfDev('💀 Executing soulsuck effect - player soul consumed!')

  const message = effect.description || 'Your soul has been consumed by the Great Power.'

  // Instant death
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: { currentHP: 0 },
    },
  })

  // Trigger game over
  dispatch({
    type: 'GAME_OVER',
    payload: {
      message,
    },
  })

  logIfDev('✅ Soulsuck complete - game over')

  return {
    success: true,
    message,
    logMessage: message,
    consumeItem: false,
  }
}

/**
 * POISON EFFECT
 * Deals damage over time to the player.
 *
 * Behavior:
 * - Applies immediate poison damage
 * - Can be extended to apply DOT (damage over time) status
 *
 * Used by: poison pools, toxic enemies, cursed items
 */
const executePoisonEffect: EffectHandler<'poison'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  const damage = effect.value

  logIfDev('☠️ Executing poison effect:', { damage, currentHP: state.player.currentHP })

  const currentHp = state.player.currentHP
  const newHp = Math.max(0, currentHp - damage)

  // Apply poison damage
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: { currentHP: newHp },
    },
  })

  const message = `Poison courses through your veins! -${damage} HP (${newHp}/${state.player.maxHP})`
  showDialog?.(message, 3000)

  logIfDev(`✅ Poison damage: ${currentHp} -> ${newHp} (-${damage})`)

  // Check if player died from poison
  if (newHp <= 0) {
    dispatch({
      type: 'GAME_OVER',
      payload: {
        message: 'You succumb to the poison...',
      },
    })
  }

  return {
    success: true,
    message,
    logMessage: message,
    consumeItem: false,
  }
}

/**
 * SHOW MESSAGE EFFECT
 * Displays a message to the player without consuming the item.
 * Used for: readable items like scrolls, notes, and letters.
 */
const executeShowMessageEffect: EffectHandler<'showMessage'> = (effect, context) => {
  const { showDialog, item, state, sourceId } = context
  const display = resolveMessageEffectDisplay(state, effect, item?.id ?? sourceId)

  logIfDev('📜 Executing showMessage effect')

  showDialog?.(display.text, 5000, display.fontFamily)

  const itemName = item?.name || 'item'
  return {
    success: true,
    message: `You read the ${itemName}.`,
    consumeItem: false,
  }
}

/**
 * UNLOCK HIDE ABILITY EFFECT
 * Unlocks the hide ability for the player and grants initial charge.
 * This is a one-time effect granted by the Hermit in hermit-hollow.
 *
 * Behavior:
 * - Sets hideUnlocked to true
 * - Grants full charge (10 turns)
 * - Does not activate the ability (player must toggle it)
 */
const executeUnlockHideAbilityEffect: EffectHandler<'unlock_hide_ability'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  logIfDev('🎁 Executing unlock_hide_ability effect')

  // Check if already unlocked
  if (state.player.hideUnlocked) {
    logIfDev('Hide ability already unlocked, skipping')
    return {
      success: false,
      message: 'You already possess this ability.',
      consumeItem: false,
    }
  }

  // Unlock the ability with full charge
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: {
        hideUnlocked: true,
        hideChargeTurns: 10, // Start with full charge
        hideActive: false,
        hideRechargeProgressTurns: 0,
      },
    },
  })

  const message = 'You have gained the power to Hide!'
  showDialog?.(message, 3000)

  logIfDev('✅ Hide ability unlocked with 10 charges')

  return {
    success: true,
    message,
    consumeItem: false,
  }
}

/** Unlocks the permanent ability to read the shared rune cipher. */
const executeUnlockRuneCipherEffect: EffectHandler<'unlock_rune_cipher'> = (effect, context) => {
  const { state, dispatch, showDialog } = context

  logIfDev('\ud83c\udf81 Executing unlock_rune_cipher effect')

  if (state.player.runeCipherLearned) {
    logIfDev('Rune cipher already learned, skipping')
    return {
      success: false,
      message: 'You already understand the rune cipher.',
      consumeItem: false,
    }
  }

  dispatch({
    type: 'UPDATE_PLAYER',
    payload: {
      updates: {
        runeCipherLearned: true,
      },
    },
  })

  // Deliberately no "you can now read runes!" dialog here - the design intent
  // (docs/GAMEPLAY_STORY_DESIGN.md) is for this to be discovered organically,
  // by the player revisiting an old rune-locked note and simply noticing it
  // now reads in plain script. An explicit mechanical announcement would spoil that.
  const message = 'The obelisk falls still, its runes settling into silence.'
  showDialog?.(message, 3000)

  logIfDev('\u2705 Rune cipher learned (silently)')

  return {
    success: true,
    message,
    consumeItem: false,
  }
}

/** Mary's pool grants a permanent protection for the final approach. */
const executeUnlockGraceAbilityEffect: EffectHandler<'unlock_grace_ability'> = (_, context) => {
  const { state, dispatch, showDialog } = context
  if (state.player.graceUnlocked) {
    return { success: false, message: 'The water is still.', consumeItem: false }
  }
  dispatch({
    type: 'UPDATE_PLAYER',
    payload: { updates: { graceUnlocked: true, currentHP: state.player.maxHP } },
  })
  const message =
    'Christos falls beside the worn statue. The dry basin fills around him, and the cold leaves his wound. In a waking dream he hears: “Man is not forsaken.” When he rises, a quiet warmth remains beside his heart.'
  showDialog?.(message, 8000)
  return { success: true, message, consumeItem: false }
}

// ==================== EFFECT HANDLER REGISTRY ====================

/**
 * Type mapping for effect discrimination.
 * Maps each effect type string to its specific Effect subtype.
 */
type EffectByType = {
  restore_jaunt: Extract<Effect, { type: 'restore_jaunt' }>
  strength_boost: Extract<Effect, { type: 'strength_boost' }>
  heal: Extract<Effect, { type: 'heal' }>
  stun: Extract<Effect, { type: 'stun' }>
  poison: Extract<Effect, { type: 'poison' }>
  teleport: Extract<Effect, { type: 'teleport' }>
  spawn: Extract<Effect, { type: 'spawn' }>
  swarm: Extract<Effect, { type: 'swarm' }>
  hide: Extract<Effect, { type: 'hide' }>
  recuperate: Extract<Effect, { type: 'recuperate' }>
  soulsuck: Extract<Effect, { type: 'soulsuck' }>
  showMessage: Extract<Effect, { type: 'showMessage' }>
  unlock_hide_ability: Extract<Effect, { type: 'unlock_hide_ability' }>
  unlock_rune_cipher: Extract<Effect, { type: 'unlock_rune_cipher' }>
  unlock_grace_ability: Extract<Effect, { type: 'unlock_grace_ability' }>
  cloaking: Extract<Effect, { type: 'cloaking' }>
}

/**
 * Generic handler type that receives the correctly narrowed effect type.
 */
type EffectHandler<K extends keyof EffectByType> = (
  effect: EffectByType[K],
  context: EffectContext
) => EffectResult

/**
 * Registry of all effect handlers.
 * Maps effect type to its handler function with proper typing.
 */
const EFFECT_HANDLERS: {
  [K in keyof EffectByType]?: EffectHandler<K>
} = {
  restore_jaunt: (effect, { state, dispatch, showDialog }) => {
    dispatch({
      type: 'UPDATE_PLAYER',
      payload: {
        updates: {
          jauntUnlocked: true,
          jauntCrystalCharges: Math.min(5, state.player.jauntCrystalCharges + effect.value),
          isJauntArmed: true,
        },
      },
    })
    const message = 'You feel ready to jaunt. Tap on the map to jaunt.'
    showDialog?.(message, 4000)
    return { success: true, message, consumeItem: true }
  },
  strength_boost: (effect, { dispatch, showDialog }) => {
    dispatch({
      type: 'UPDATE_PLAYER',
      payload: {
        updates: {
          strengthDamageMultiplier: effect.multiplier,
          strengthBoostRounds: effect.duration,
        },
      },
    })
    const message = 'A new strength swells through your limbs.'
    showDialog?.(message, 4000)
    return { success: true, message, consumeItem: true }
  },
  heal: executeHealEffect,
  recuperate: executeRecuperateEffect,
  hide: executeHideEffect,
  cloaking: executeCloakingEffect,
  swarm: executeSwarmEffect,
  soulsuck: executeSoulsuckEffect,
  poison: executePoisonEffect,
  showMessage: executeShowMessageEffect,
  unlock_hide_ability: executeUnlockHideAbilityEffect,
  unlock_rune_cipher: executeUnlockRuneCipherEffect,
  unlock_grace_ability: executeUnlockGraceAbilityEffect,
  // Add new effect handlers here as they are implemented
}

// ==================== MAIN EFFECT EXECUTOR ====================

/**
 * Dispatches an effect to the correct handler with proper type narrowing.
 * Uses a switch statement to ensure each handler receives the correctly typed effect.
 *
 * @param effect - The effect definition from config
 * @param context - Full context including source, target, trigger, and game state
 * @returns EffectResult with success status and message
 */
const dispatchEffect = (effect: Effect, context: EffectContext): EffectResult => {
  const effectType = effect.type

  switch (effect.type) {
    case 'restore_jaunt': {
      const handler = EFFECT_HANDLERS.restore_jaunt
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'strength_boost': {
      const handler = EFFECT_HANDLERS.strength_boost
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'heal': {
      const handler = EFFECT_HANDLERS.heal
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'recuperate': {
      const handler = EFFECT_HANDLERS.recuperate
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'hide': {
      const handler = EFFECT_HANDLERS.hide
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'cloaking': {
      const handler = EFFECT_HANDLERS.cloaking
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'swarm': {
      const handler = EFFECT_HANDLERS.swarm
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'soulsuck': {
      const handler = EFFECT_HANDLERS.soulsuck
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'poison': {
      const handler = EFFECT_HANDLERS.poison
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'showMessage': {
      const handler = EFFECT_HANDLERS.showMessage
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'unlock_hide_ability': {
      const handler = EFFECT_HANDLERS.unlock_hide_ability
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'unlock_rune_cipher': {
      const handler = EFFECT_HANDLERS.unlock_rune_cipher
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'unlock_grace_ability': {
      const handler = EFFECT_HANDLERS.unlock_grace_ability
      return handler ? handler(effect, context) : unknownEffectResult(effect.type)
    }
    case 'stun':
    case 'teleport':
    case 'spawn':
      // TODO: Implement these placeholder effect types
      return unknownEffectResult(effect.type)
    default:
      // Exhaustiveness check - TypeScript will error if we miss a case
      const _exhaustive: never = effect
      void _exhaustive
      return unknownEffectResult(effectType)
  }
}

/**
 * Helper to create a result for unknown/unimplemented effects.
 */
const unknownEffectResult = (effectType: string): EffectResult => {
  console.warn(`❌ Unknown or unimplemented effect type: ${effectType}`)
  return {
    success: false,
    message: `Unknown effect: ${effectType}`,
    consumeItem: false,
  }
}

/**
 * UNIFIED EFFECT APPLICATION
 *
 * This is the SINGLE entry point for ALL effect execution in the game.
 * All code paths (items, objects, abilities, etc.) MUST call this function.
 *
 * @param effect - The effect definition from config
 * @param context - Full context including source, target, trigger, and game state
 * @returns EffectResult with success status and message
 */
export const applyEffect = (effect: Effect, context: EffectContext): EffectResult => {
  logIfDev(`🎯 Applying effect: ${effect.type}`, {
    source: `${context.sourceType}${context.sourceId ? ':' + context.sourceId : ''}`,
    trigger: context.trigger,
    position: context.position,
  })

  // Dispatch to the correct handler with type narrowing
  const result = dispatchEffect(effect, context)

  logIfDev(
    `${result.success ? '✅' : '❌'} Effect ${effect.type} ${result.success ? 'succeeded' : 'failed'}: ${result.message}`
  )

  return result
}

// ==================== ITEM USAGE HANDLER ====================

/**
 * Handle item usage from inventory.
 * Executes all effects on the item and determines if item should be consumed.
 */
export const applyItem = (
  item: Item,
  state: GameState,
  dispatch: (action: any) => void,
  showDialog?: (message: string, duration?: number, fontFamily?: string) => void
): EffectResult => {
  logIfDev(`📦 Using item: ${item.name}`)

  // Check if item has effects
  if (!item.effects || item.effects.length === 0) {
    return {
      success: false,
      message: `${item.name} cannot be used.`,
      consumeItem: false,
    }
  }

  // Execute all effects on the item
  let overallSuccess = true
  let messages: string[] = []
  let shouldConsume = false

  for (const effect of item.effects) {
    const context: EffectContext = {
      state,
      dispatch,
      showDialog,
      sourceType: 'item',
      sourceId: item.id,
      trigger: 'onUseItem',
      item,
    }

    const result = applyEffect(effect, context)

    if (result.success) {
      messages.push(result.message)
      if (result.consumeItem) {
        shouldConsume = true
      }
    } else {
      overallSuccess = false
      messages.push(result.message)
    }
  }

  return {
    success: overallSuccess,
    message: messages.join(' '),
    consumeItem: shouldConsume,
  }
}

// ==================== UTILITY FUNCTIONS ====================

export const canUseItem = (item: Item): boolean => {
  console.log('Checking if item can be used:', item.name)
  console.log('Item effects:', item.effects)
  console.log('Effects length:', item.effects?.length)

  const canUse = !!(item.effects && item.effects.length > 0)
  console.log('Can use result:', canUse)

  return canUse
}
