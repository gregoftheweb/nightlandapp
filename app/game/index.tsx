import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { View, StyleSheet, Pressable, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { PositionDisplay } from '../../components/PositionDisplay'
import { useGameActions, useGameState } from '../../context/GameContext'
import GameBoard, { CELL_SIZE, type GameBoardState } from '../../components/GameBoard'
import PlayerHUD from '../../components/PlayerHUD'
import Settings from '../../components/Settings'
import Inventory from '../../components/Inventory'
import { calculateCameraOffset, getObjectAtPoint } from '../../modules/utils'
import {
  handleMovePlayer,
  handleCombatAction,
  handlePassTurn,
  initializeStartingMonsters,
} from '../../modules/turnManager'
import {
  Monster,
  LevelObjectInstance,
  Item,
  GreatPower,
  NonCollisionObject,
  Position,
} from '@config/types'
import { audioManager } from '../../modules/audioManager'
import { settingsManager } from '../../modules/settingsManager'
import { isDebugToolsEnabled, isUnlimitedJauntEnabled } from '../../modules/debugTools'
import { UI_CONSTANTS, TIMING_CONSTANTS } from '../../constants/Game'
import {
  executeRangedAttack,
  processRangedAttackImpact,
  checkCombatEnd,
} from '../../modules/combat'
import { enterSubGame } from '../../modules/subGames'
import { jauntExecutionActions } from '../../state/slices/jauntSlice'
import { canTraverseTerrain, getTerrainAtPoint } from '../../modules/terrain'
import { calculateGameViewport } from '../../modules/viewport'
import GameBoardZoomControls from '../../components/GameBoardZoomControls'
import {
  DEFAULT_GAMEBOARD_ZOOM_LEVEL,
  GAMEBOARD_ZOOM_MULTIPLIERS,
  getRenderedGameBoardTileSize,
  screenPointToTile,
  stepGameBoardZoom,
  type GameBoardZoomLevel,
} from '../../modules/gameboardZoom'
import {
  loadGameBoardZoomLevel,
  saveGameBoardZoomLevel,
} from '../../modules/gameboardZoomPreference'
import {
  findNearestMonsterInEquippedRangedWeaponRange,
  isMonsterInEquippedRangedWeaponRange,
} from '../../modules/weaponStats'
import { getRuntimeNonCollisionObjects } from '../../modules/runtimeNonCollisionObjects'
import {
  clearHeldMovementQueue,
  completeHeldMove,
  heldMoveCanProgress,
  heldMovementMustStop,
  queueHeldMove,
  type HeldMoveDirection,
} from '../../modules/heldMovementQueue'
import ExpeditionJournal from '../../components/ExpeditionJournal'

type Direction = 'up' | 'down' | 'left' | 'right' | 'stay' | null

export default function Game() {
  const state = useGameState()
  const { dispatch, setOverlay } = useGameActions()
  const [settingsVisible, setSettingsVisible] = useState(false)
  const [inventoryVisible, setInventoryVisible] = useState(false)
  const [journalVisible, setJournalVisible] = useState(false)
  const [targetId, setTargetId] = useState<string | undefined>()
  const [showCoordinates, setShowCoordinates] = useState(settingsManager.getShowCoordinates())
  const [monstersDisabled, setMonstersDisabled] = useState(settingsManager.getMonstersDisabled())
  const [zoomLevel, setZoomLevel] = useState<GameBoardZoomLevel>(DEFAULT_GAMEBOARD_ZOOM_LEVEL)
  const router = useRouter()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const safeAreaInsets = useSafeAreaInsets()
  const zoomMultiplier = GAMEBOARD_ZOOM_MULTIPLIERS[zoomLevel]
  const renderedCellSize = getRenderedGameBoardTileSize(CELL_SIZE, zoomMultiplier)
  const viewport = useMemo(
    () => calculateGameViewport(windowWidth, windowHeight, safeAreaInsets, renderedCellSize),
    [windowHeight, windowWidth, safeAreaInsets, renderedCellSize, zoomMultiplier]
  )

  useEffect(() => {
    let active = true
    void loadGameBoardZoomLevel().then((storedZoomLevel) => {
      if (active) setZoomLevel(storedZoomLevel)
    })
    return () => {
      active = false
    }
  }, [])

  // Generate unique instance ID for this component
  const instanceId = useRef(`Game-${Math.random().toString(36).substr(2, 9)}`)
  const initialStateRef = useRef(state)

  // Prevent multiple death navigations from the same instance
  const isNavigatingToDeath = useRef(false)

  // Log component lifecycle
  useEffect(() => {
    const id = instanceId.current
    const initialState = initialStateRef.current
    console.log(`🎯🎯🎯 [${id}] Game component MOUNTED`)
    console.log(`🎯🎯🎯 [${id}] Initial state currentLevelId:`, initialState.currentLevelId)
    console.log(`🎯🎯🎯 [${id}] Initial state player position:`, initialState.player?.position)
    console.log(`🎯🎯🎯 [${id}] Initial state player HP:`, initialState.player?.currentHP)
    console.log(`🎯🎯🎯 [${id}] Initial state moveCount:`, initialState.moveCount)
    // Count only actual sub-games (keys without colons are main sub-games)
    const mainSubGames = Object.keys(initialState.subGamesCompleted || {}).filter(
      (key) => !key.includes(':')
    )
    console.log(
      `🎯🎯🎯 [${id}] Initial state subGamesCompleted (main):`,
      mainSubGames.length,
      mainSubGames
    )

    return () => {
      console.log(`🎯🎯🎯 [${id}] Game component UNMOUNTED`)
      // Reset navigation guard on unmount
      isNavigatingToDeath.current = false
    }
  }, [])

  // Map to track projectile ID -> target monster ID for impact handling
  const projectileTargets = useRef<Map<string, string>>(new Map())

  // Ref to access GameBoard's showInfo function
  const showInfoRef = useRef<
    | ((
        name: string,
        description: string,
        image?: any,
        ctaLabel?: string,
        onCtaPress?: () => void,
        scrollableDescription?: boolean,
        descriptionFontFamily?: string
      ) => void)
    | null
  >(null)

  // Ref to access GameBoard's closeInfo function
  const closeInfoRef = useRef<(() => void) | null>(null)

  // Refs
  const stateRef = useRef(state)
  const longPressInterval = useRef<ReturnType<typeof setInterval> | null>(null)
  const currentDirection = useRef<Direction>(null)
  const heldMoveInFlight = useRef(false)
  const pendingHeldMove = useRef<HeldMoveDirection | null>(null)
  const lastZapPressTime = useRef<number>(0)
  const didLongPress = useRef<boolean>(false)

  // Keep state ref in sync
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const getGameState = useCallback(() => stateRef.current, [])

  const authoredNonCollisionObjects = state.nonCollisionObjects
  const generatedFootstepDescriptors = state.generatedFootsteps
  const runtimeNonCollisionObjects = useMemo(
    () =>
      getRuntimeNonCollisionObjects({
        nonCollisionObjects: authoredNonCollisionObjects,
        generatedFootsteps: generatedFootstepDescriptors,
      }),
    [authoredNonCollisionObjects, generatedFootstepDescriptors]
  )

  // Keep the expensive board behind a narrow identity boundary. State used only
  // by menus, saving, or other screens no longer invalidates the board tree.
  const boardState = useMemo<GameBoardState>(
    () => ({
      activeMonsters: state.activeMonsters,
      activeProjectiles: state.activeProjectiles,
      activeTeleportFlashes: state.activeTeleportFlashes,
      activeVictoryPopups: state.activeVictoryPopups,
      attackSlots: state.attackSlots,
      combatLog: state.combatLog,
      gameOver: state.gameOver,
      gameOverMessage: state.gameOverMessage,
      inCombat: state.inCombat,
      items: state.items,
      level: state.level,
      nonCollisionObjects: runtimeNonCollisionObjects,
      player: state.player,
      rangedAttackMode: state.rangedAttackMode,
      suppressDeathDialog: state.suppressDeathDialog,
      targetedMonsterId: state.targetedMonsterId,
    }),
    [
      state.activeMonsters,
      state.activeProjectiles,
      state.activeTeleportFlashes,
      state.activeVictoryPopups,
      state.attackSlots,
      state.combatLog,
      state.gameOver,
      state.gameOverMessage,
      state.inCombat,
      state.items,
      state.level,
      runtimeNonCollisionObjects,
      state.player,
      state.rangedAttackMode,
      state.suppressDeathDialog,
      state.targetedMonsterId,
    ]
  )

  // Memoized camera offset calculation
  const cameraOffset = useMemo(
    () =>
      calculateCameraOffset(
        state.player.position,
        viewport.cols,
        viewport.rows,
        state.gridWidth,
        state.gridHeight
      ),
    [
      state.player.position,
      state.gridWidth,
      state.gridHeight,
      viewport.cols,
      viewport.rows,
      zoomMultiplier,
    ]
  )

  // Audio management
  useFocusEffect(
    useCallback(() => {
      audioManager.playBackgroundMusic()
      return () => audioManager.pauseBackgroundMusic()
    }, [])
  )

  // Game over handling
  useEffect(() => {
    if (!state.gameOver) return

    if (__DEV__) {
      console.log(
        `🔴🔴🔴 [${instanceId.current}] Game Over detected - gameOver state changed to true`
      )
    }
    audioManager.pauseBackgroundMusic()
  }, [state.gameOver])

  // Initialize starting monsters
  useEffect(() => {
    if (state.activeMonsters.length === 0 && state.moveCount === 0) {
      if (__DEV__) {
        console.log('Initializing starting monsters')
      }
      initializeStartingMonsters(state, dispatch)
    }
  }, [state.activeMonsters.length, state.moveCount, state, dispatch])

  // Tap position calculation
  const calculateTapPosition = useCallback(
    (pageX: number, pageY: number) =>
      screenPointToTile(pageX, pageY, viewport.left, viewport.top, cameraOffset, renderedCellSize),
    [cameraOffset, renderedCellSize, viewport.left, viewport.top, zoomMultiplier]
  )

  const isTapInViewport = useCallback(
    (x: number, y: number) =>
      x >= viewport.left &&
      x < viewport.left + viewport.width &&
      y >= viewport.top &&
      y < viewport.top + viewport.height,
    [viewport.height, viewport.left, viewport.top, viewport.width, zoomMultiplier]
  )

  // Movement direction calculation
  const getMovementDirectionFromTap = useCallback(
    (
      tapRow: number,
      tapCol: number,
      playerRow: number,
      playerCol: number,
      minDistance: number
    ): Direction => {
      const deltaRow = tapRow - playerRow
      const deltaCol = tapCol - playerCol
      const absRow = Math.abs(deltaRow)
      const absCol = Math.abs(deltaCol)

      if (absRow < minDistance && absCol < minDistance) return null

      // Determine primary direction based on larger delta
      if (absRow > absCol) {
        return deltaRow > 0 ? 'down' : 'up'
      } else if (absCol > absRow) {
        return deltaCol > 0 ? 'right' : 'left'
      } else {
        // Equal deltas - prioritize vertical movement
        return deltaRow !== 0 ? (deltaRow > 0 ? 'down' : 'up') : deltaCol > 0 ? 'right' : 'left'
      }
    },
    []
  )

  // Movement execution
  const performMove = useCallback(
    (direction: Direction) => {
      if (!direction || stateRef.current.inCombat) return
      handleMovePlayer(stateRef.current, dispatch, direction, setOverlay)
    },
    [dispatch, setOverlay]
  )

  const executeHeldMove = useCallback(
    (direction: HeldMoveDirection) => {
      if (
        !heldMoveCanProgress(
          direction,
          stateRef.current.player.position,
          stateRef.current.gridWidth,
          stateRef.current.gridHeight,
          1 // the cliff wall occupies the outermost ring, so holding stops one cell early
        )
      )
        return false
      performMove(direction)
      return true
    },
    [performMove]
  )

  const stopLongPressInterval = useCallback(() => {
    if (longPressInterval.current) clearInterval(longPressInterval.current)
    longPressInterval.current = null
    currentDirection.current = null
    clearHeldMovementQueue({ inFlight: heldMoveInFlight, pending: pendingHeldMove })
  }, [])

  const tickHeldMove = useCallback(
    (direction: HeldMoveDirection) =>
      queueHeldMove(
        direction,
        { inFlight: heldMoveInFlight, pending: pendingHeldMove },
        executeHeldMove,
        stopLongPressInterval
      ),
    [executeHeldMove, stopLongPressInterval]
  )

  // Long press interval management
  const startLongPressInterval = useCallback(
    (direction: Direction) => {
      stopLongPressInterval()
      currentDirection.current = direction

      longPressInterval.current = setInterval(() => {
        const direction = currentDirection.current
        if (stateRef.current.inCombat || !direction || direction === 'stay') {
          stopLongPressInterval()
          return
        }
        tickHeldMove(direction)
      }, TIMING_CONSTANTS.MOVEMENT_INTERVAL)
    },
    [stopLongPressInterval, tickHeldMove]
  )

  useEffect(() => {
    if (
      heldMovementMustStop({
        inCombat: state.inCombat,
        settingsVisible,
        inventoryVisible,
        gameOver: !!state.gameOver,
      })
    ) {
      stopLongPressInterval()
      return
    }
    completeHeldMove(
      { inFlight: heldMoveInFlight, pending: pendingHeldMove },
      executeHeldMove,
      stopLongPressInterval
    )
  }, [
    state.moveCount,
    state.player.position.row,
    state.player.position.col,
    state.inCombat,
    settingsVisible,
    inventoryVisible,
    state.gameOver,
    executeHeldMove,
    stopLongPressInterval,
  ])

  useEffect(() => {
    if (
      heldMovementMustStop({
        inCombat: state.inCombat,
        settingsVisible,
        inventoryVisible,
        gameOver: !!state.gameOver,
      })
    ) {
      stopLongPressInterval()
    }
  }, [state.inCombat, settingsVisible, inventoryVisible, state.gameOver, stopLongPressInterval])

  // Cleanup interval on unmount
  useEffect(() => {
    return () => stopLongPressInterval()
  }, [stopLongPressInterval])

  // Check if overlay is blocking interaction
  const isOverlayVisible = useMemo(
    () => settingsVisible || inventoryVisible || journalVisible,
    [settingsVisible, inventoryVisible, journalVisible]
  )

  /**
   * GESTURE HANDLING RULES
   * ======================
   *
   * Single Tap (onPress):
   * - ALWAYS triggers navigation, regardless of what's tapped (empty cell, object, monster, etc.)
   * - Exception: If a long press was just completed, the release is suppressed (via didLongPress flag)
   *
   * Long Press (onLongPress):
   * - On EMPTY SPACE: Starts continuous movement in the tapped direction
   * - On OBJECT (monster, building, item, player, etc.): Opens InfoBox for that object
   * - Sets didLongPress flag to prevent the subsequent onPress from triggering navigation
   *
   * Long Press Suppression:
   * - React Native Pressable fires both onLongPress and onPress events
   * - We use a didLongPress ref flag to prevent double-firing
   * - When long press is detected, we set didLongPress.current = true
   * - The next onPress checks this flag and returns early if true
   * - The flag is reset after being checked to allow future taps
   *
   * Hit Testing Priority (highest to lowest):
   * 1. Player
   * 2. Monsters (active + combat slots)
   * 3. Great Powers
   * 4. Items
   * 5. Buildings
   * 6. Non-collision objects
   */

  // Helper functions to show InfoBox for different object types
  const showPlayerInfo = useCallback(() => {
    if (!showInfoRef.current) return
    const player = state.player
    showInfoRef.current(
      player.name || 'Christos',
      `${
        player.description || 'The brave hero of the Last Redoubt.'
      }\n\n Level: ${state.level.name}\n${state.level.description}\n${
        player.position.row
      }- ${player.position.col}`,
      player.image || require('@assets/images/sprites/characters/christos.webp')
    )
  }, [state.player, state.level])

  const showMonsterInfo = useCallback(
    (monster: Monster) => {
      if (!showInfoRef.current) return
      // Don't show info dialog if in ranged attack mode (player is targeting/retargeting)
      if (state.rangedAttackMode) {
        if (!isMonsterInEquippedRangedWeaponRange(state, monster)) {
          dispatch({
            type: 'ADD_COMBAT_LOG',
            payload: { message: `${monster.name || 'Target'} is out of range.` },
          })
          return
        }
        // In ranged mode, retarget instead
        dispatch({
          type: 'SET_TARGET_MONSTER',
          payload: { monsterId: monster.id },
        })
        return
      }

      const monsterImage = monster.image || require('@assets/images/sprites/monsters/abhuman.webp')
      showInfoRef.current(
        monster.name || monster.shortName || 'Monster',
        monster.description || `A dangerous creature. HP: ${monster.currentHP || 'Unknown'}`,
        monsterImage
      )
    },
    [state, dispatch]
  )

  const showGreatPowerInfo = useCallback((greatPower: GreatPower) => {
    if (!showInfoRef.current) return
    const greatPowerImage =
      greatPower.image ||
      require('@assets/images/sprites/great-powers/watcher-south-east-circle.webp')
    showInfoRef.current(
      greatPower.name || greatPower.shortName || 'Great Power',
      greatPower.description || 'An ancient entity of immense power.',
      greatPowerImage
    )
  }, [])

  const showItemInfo = useCallback((item: Item) => {
    if (!showInfoRef.current) return
    const itemImage = item.image || require('@assets/images/items/consumables/potion.webp')
    showInfoRef.current(
      item.name || item.shortName || 'Item',
      item.description || 'An object of interest.',
      itemImage
    )
  }, [])

  const showBuildingInfo = useCallback(
    (building: LevelObjectInstance) => {
      if (!showInfoRef.current) return

      // Check if building has sub-game launch config
      const launch = building.subGame
      const buildingWidth = building.size?.width || building.width || 1
      const buildingHeight = building.size?.height || building.height || 1

      const playerOnObject =
        launch && building.position
          ? state.player.position.row >= building.position.row &&
            state.player.position.row < building.position.row + buildingHeight &&
            state.player.position.col >= building.position.col &&
            state.player.position.col < building.position.col + buildingWidth
          : false

      const needsGrace = building.shortName === 'houseOfSilence' && !state.player.graceUnlocked
      const canLaunch = launch && !needsGrace && (!launch.requiresPlayerOnObject || playerOnObject)

      if (canLaunch && launch) {
        const handleCtaPress = () => {
          // Close InfoBox before entering sub-game
          if (closeInfoRef.current) {
            closeInfoRef.current()
          }
          enterSubGame(launch.instanceId, { objectId: building.id })
        }

        showInfoRef.current(
          building.name || building.shortName || 'Building',
          building.description || 'An interesting structure in the world.',
          building.image,
          launch.ctaLabel,
          handleCtaPress
        )
      } else {
        showInfoRef.current(
          building.name || building.shortName || 'Building',
          needsGrace
            ? `${building.description ?? ''} Christos cannot cross the threshold while the cold still reaches his heart. The pool below the House may hold an answer.`
            : building.description || 'An interesting structure in the world.',
          building.image
        )
      }
    },
    [state.player.position, state.player.graceUnlocked]
  )

  const showNonCollisionObjectInfo = useCallback((obj: NonCollisionObject) => {
    if (!showInfoRef.current) return
    showInfoRef.current(
      obj.name || obj.shortName || 'Object',
      obj.description || 'A decorative object in the world.',
      obj.image
    )
  }, [])

  // Press handlers
  const handlePress = useCallback(
    (event: any) => {
      // If long press was triggered, suppress this tap to prevent navigation
      if (didLongPress.current) {
        didLongPress.current = false
        return
      }

      if (isOverlayVisible) return

      const { pageX, pageY } = event.nativeEvent
      if (
        pageY > windowHeight - safeAreaInsets.bottom - UI_CONSTANTS.HUD_HEIGHT ||
        !isTapInViewport(pageX, pageY)
      )
        return

      const { tapCol, tapRow } = calculateTapPosition(pageX, pageY)

      // If in ranged attack mode, check if tapping on a monster to retarget
      if (state.rangedAttackMode) {
        const objectAtPoint = getObjectAtPoint(tapRow, tapCol, state)

        // If tapping on a monster, retarget to it (don't clear mode, don't navigate)
        if (objectAtPoint && objectAtPoint.type === 'monster') {
          if (!isMonsterInEquippedRangedWeaponRange(state, objectAtPoint.data)) {
            dispatch({
              type: 'ADD_COMBAT_LOG',
              payload: { message: `${objectAtPoint.data.name || 'Target'} is out of range.` },
            })
            return
          }
          if (__DEV__) {
            console.log(
              'Retargeting to monster:',
              objectAtPoint.data.name,
              'ID:',
              objectAtPoint.data.id
            )
          }
          dispatch({
            type: 'SET_TARGET_MONSTER',
            payload: { monsterId: objectAtPoint.data.id },
          })
          return // Don't proceed with navigation
        }

        // If tapping on empty space or non-monster, clear ranged mode and proceed with navigation
        dispatch({ type: 'CLEAR_RANGED_MODE' })
      }

      // Don't allow movement during combat
      if (state.inCombat) return

      const { row: playerRow, col: playerCol } = state.player.position

      const direction = getMovementDirectionFromTap(
        tapRow,
        tapCol,
        playerRow,
        playerCol,
        UI_CONSTANTS.MIN_MOVE_DISTANCE
      )

      if (direction) performMove(direction)
    },
    [
      state,
      isOverlayVisible,
      calculateTapPosition,
      getMovementDirectionFromTap,
      performMove,
      dispatch,
      isTapInViewport,
      safeAreaInsets.bottom,
      windowHeight,
    ]
  )

  // -------------------- tap handlers --------------------

  const handlePlayerTap = useCallback(() => {}, [])

  const handleBuildingTap = useCallback((building: LevelObjectInstance) => {
    // optional logic later
  }, [])

  const handleItemTap = useCallback((item: Item) => {
    // optional logic later
  }, [])

  const handleNonCollisionObjectTap = useCallback((obj: NonCollisionObject) => {
    if (__DEV__) {
      console.log('Non-collision object tapped:', obj.name, 'Type:', obj.type)
    }
  }, [])

  const handleMonsterTap = useCallback(
    (monster: Monster) => {
      // If in ranged attack mode, retarget to the tapped monster
      if (state.rangedAttackMode) {
        if (!isMonsterInEquippedRangedWeaponRange(state, monster)) {
          dispatch({
            type: 'ADD_COMBAT_LOG',
            payload: { message: `${monster.name || 'Target'} is out of range.` },
          })
          return
        }
        if (__DEV__) {
          console.log('Retargeting to:', monster.name, 'ID:', monster.id)
        }
        dispatch({
          type: 'SET_TARGET_MONSTER',
          payload: { monsterId: monster.id },
        })
        return
      }

      // If in combat (not ranged mode), set as combat target
      if (state.inCombat) {
        if (__DEV__) {
          console.log('Monster tapped during combat:', monster.name, 'ID:', monster.id)
        }
        setTargetId(monster.id)
      }
    },
    [state, dispatch]
  )

  const handleGreatPowerTap = useCallback((_greatPower: GreatPower) => {}, [])

  const handleLongPress = useCallback(
    (event: any) => {
      if (state.inCombat || isOverlayVisible) return

      const { pageX, pageY } = event.nativeEvent
      if (
        pageY > windowHeight - safeAreaInsets.bottom - UI_CONSTANTS.HUD_HEIGHT ||
        !isTapInViewport(pageX, pageY)
      )
        return

      const { tapCol, tapRow } = calculateTapPosition(pageX, pageY)

      // Check if there's an object at this position
      const objectAtPoint = getObjectAtPoint(tapRow, tapCol, {
        ...state,
        nonCollisionObjects: runtimeNonCollisionObjects,
      })

      // Foreground entities keep priority; only solid terrain cells are inspectable.
      const terrain = !objectAtPoint
        ? getTerrainAtPoint(state.level, { row: tapRow, col: tapCol })
        : undefined
      if (terrain) {
        didLongPress.current = true
        showInfoRef.current?.(
          terrain.name,
          terrain.description || 'A region of the Night Land.',
          terrain.image
        )
        return
      }

      if (objectAtPoint) {
        // Long press on object - set flag and show InfoBox
        didLongPress.current = true

        // Call the appropriate info display function based on object type
        switch (objectAtPoint.type) {
          case 'player':
            showPlayerInfo()
            // Also call the callback for any game logic
            handlePlayerTap()
            break
          case 'monster':
            showMonsterInfo(objectAtPoint.data)
            // Also call the callback for targeting logic
            handleMonsterTap(objectAtPoint.data)
            break
          case 'greatPower':
            showGreatPowerInfo(objectAtPoint.data)
            // Also call the callback for awakening logic
            handleGreatPowerTap(objectAtPoint.data)
            break
          case 'item':
            showItemInfo(objectAtPoint.data)
            handleItemTap(objectAtPoint.data)
            break
          case 'building':
            showBuildingInfo(objectAtPoint.data)
            handleBuildingTap(objectAtPoint.data)
            break
          case 'nonCollisionObject':
            showNonCollisionObjectInfo(objectAtPoint.data)
            handleNonCollisionObjectTap(objectAtPoint.data)
            break
        }
      } else {
        // Long press on empty space - start continuous movement
        const { row: playerRow, col: playerCol } = state.player.position

        const direction = getMovementDirectionFromTap(
          tapRow,
          tapCol,
          playerRow,
          playerCol,
          UI_CONSTANTS.MIN_MOVE_DISTANCE
        )

        if (direction) {
          didLongPress.current = true
          startLongPressInterval(direction)
        }
      }
    },
    [
      state,
      runtimeNonCollisionObjects,
      isOverlayVisible,
      calculateTapPosition,
      isTapInViewport,
      safeAreaInsets.bottom,
      windowHeight,
      getMovementDirectionFromTap,
      startLongPressInterval,
      showPlayerInfo,
      showMonsterInfo,
      showGreatPowerInfo,
      showItemInfo,
      showBuildingInfo,
      showNonCollisionObjectInfo,
      handlePlayerTap,
      handleMonsterTap,
      handleGreatPowerTap,
      handleItemTap,
      handleBuildingTap,
      handleNonCollisionObjectTap,
    ]
  )

  // UI interaction handlers
  const handleGearPress = useCallback(() => {
    if (!state.inCombat) setSettingsVisible(true)
  }, [state.inCombat])

  const handleCloseSettings = useCallback(() => {
    setSettingsVisible(false)
    setShowCoordinates(settingsManager.getShowCoordinates())
    setMonstersDisabled(settingsManager.getMonstersDisabled())
  }, [])

  const handleToggleMonstersDisabled = useCallback(
    (disabled: boolean) => {
      if (!isDebugToolsEnabled()) return
      setMonstersDisabled(disabled)
      void settingsManager.setMonstersDisabled(disabled)

      // Clear out anything already on the board/in combat so flipping this on
      // mid-playthrough gives a genuinely clean, encounter-free walkthrough
      // immediately, not just from the next spawn onward.
      if (disabled) {
        dispatch({ type: 'UPDATE_ACTIVE_MONSTERS', payload: { activeMonsters: [] } })
        dispatch({
          type: 'SET_COMBAT',
          payload: {
            inCombat: false,
            attackSlots: [],
            waitingMonsters: [],
            turnOrder: [state.player],
            combatTurn: state.player,
            combatLog: [],
          },
        })
      }
    },
    [dispatch, state.player]
  )

  const changeZoom = useCallback((direction: 'in' | 'out') => {
    setZoomLevel((current) => {
      const next = stepGameBoardZoom(current, direction)
      if (next !== current) void saveGameBoardZoomLevel(next)
      return next
    })
  }, [])

  const handleZoomIn = useCallback(() => changeZoom('in'), [changeZoom])
  const handleZoomOut = useCallback(() => changeZoom('out'), [changeZoom])

  const handleDebugJump = useCallback(
    (position: Position) => {
      if (!isDebugToolsEnabled()) return
      dispatch({ type: 'DEBUG_TELEPORT_PLAYER', payload: { targetPosition: position } })
      setSettingsVisible(false)
    },
    [dispatch]
  )

  const handleInventoryPress = useCallback(() => {
    // Cancel Jaunt if armed
    if (state.player.isJauntArmed) {
      dispatch({ type: 'CANCEL_JAUNT' })
    }

    // Exit ranged attack mode before opening inventory
    if (state.rangedAttackMode) {
      dispatch({ type: 'CLEAR_RANGED_MODE' })
    }
    if (!state.inCombat) setInventoryVisible(true)
  }, [state.inCombat, state.rangedAttackMode, state.player.isJauntArmed, dispatch])

  const handleCloseInventory = useCallback(() => {
    setInventoryVisible(false)
  }, [])

  // Handler for when a projectile animation completes
  const handleProjectileComplete = useCallback(
    (projectileId: string) => {
      // Get the target monster ID for this projectile
      const targetMonsterId = projectileTargets.current.get(projectileId)

      if (__DEV__) {
        console.log('🎯 Projectile complete:', projectileId, 'target:', targetMonsterId)
      }

      // Remove projectile from state
      dispatch({
        type: 'REMOVE_PROJECTILE',
        payload: { id: projectileId },
      })

      // Remove from tracking map
      projectileTargets.current.delete(projectileId)

      // Process the impact if we have a target
      if (targetMonsterId) {
        const targetDied = processRangedAttackImpact(stateRef.current, dispatch, targetMonsterId)

        // Check if combat should end (if in combat and all monsters defeated)
        if (stateRef.current.inCombat) {
          checkCombatEnd(stateRef.current, dispatch)
        }

        // If not in combat AND target didn't die, trigger enemy turn
        if (!stateRef.current.inCombat && !targetDied) {
          handlePassTurn(stateRef.current, dispatch)
        }
      }
    },
    [dispatch]
  )

  const handleTeleportFlashComplete = useCallback(
    (flashId: string) => {
      if (__DEV__) {
        console.log('✨ Teleport flash complete:', flashId)
      }

      // Remove flash from state
      dispatch({
        type: 'REMOVE_TELEPORT_FLASH',
        payload: { id: flashId },
      })
    },
    [dispatch]
  )

  const handleVictoryPopupComplete = useCallback(
    (popupId: string) => {
      if (__DEV__) {
        console.log('🏆 Victory popup complete:', popupId)
      }

      dispatch({
        type: 'REMOVE_VICTORY_POPUP',
        payload: { id: popupId },
      })
    },
    [dispatch]
  )

  const handleZapPress = useCallback(() => {
    // Cancel Jaunt if armed
    if (state.player.isJauntArmed) {
      dispatch({ type: 'CANCEL_JAUNT' })
    }

    // Throttle rapid button presses to prevent overwhelming the system
    const now = Date.now()
    const timeSinceLastPress = now - lastZapPressTime.current

    if (timeSinceLastPress < TIMING_CONSTANTS.ZAP_BUTTON_THROTTLE) {
      if (__DEV__) {
        console.log(
          '🎯 handleZapPress throttled - too soon since last press:',
          timeSinceLastPress,
          'ms'
        )
      }
      return
    }

    lastZapPressTime.current = now

    if (__DEV__) {
      console.log(
        '🎯 handleZapPress - rangedAttackMode:',
        state.rangedAttackMode,
        'targetedMonsterId:',
        state.targetedMonsterId,
        'inCombat:',
        state.inCombat
      )
    }

    // Hard-stop: Don't allow ranged attack mode when in melee combat
    if (state.inCombat) {
      if (__DEV__) {
        console.log('🎯 Cannot use ranged attack in melee combat')
      }
      dispatch({
        type: 'ADD_COMBAT_LOG',
        payload: { message: 'Cannot use ranged attacks in melee combat!' },
      })
      return
    }

    // If ranged attack mode is OFF, turn it ON and target nearest enemy
    if (!state.rangedAttackMode) {
      // Get all living monsters (both active and in attack slots)
      const allMonsters = [...state.activeMonsters, ...state.attackSlots]
      const nearestMonster = findNearestMonsterInEquippedRangedWeaponRange(state, allMonsters)

      if (!nearestMonster) {
        // No enemies available
        if (__DEV__) {
          console.log('🎯 No enemies found to target')
        }
        dispatch({
          type: 'ADD_COMBAT_LOG',
          payload: { message: 'No enemies in range' },
        })
        return
      }

      if (__DEV__) {
        console.log('🎯 Entering ranged mode, targeting:', nearestMonster.name)
      }

      // Enter ranged attack mode and target the nearest enemy
      dispatch({
        type: 'TOGGLE_RANGED_MODE',
        payload: { active: true, targetId: nearestMonster.id },
      })

      // Add targeting message to combat log
      const monsterName = nearestMonster.name || nearestMonster.shortName || 'enemy'
      dispatch({
        type: 'ADD_COMBAT_LOG',
        payload: { message: `Christos has the ${monsterName} in his sight!` },
      })

      if (__DEV__) {
        console.log('🎯 Entered ranged attack mode, targeting:', nearestMonster.name)
      }
    } else {
      // If ranged attack mode is ON, execute the ranged attack
      if (!state.targetedMonsterId) {
        if (__DEV__) {
          console.log('🎯 No target, attempting auto-retarget')
        }

        // No target selected (maybe previous target died)
        // Try to auto-target the nearest monster
        const allMonsters = [...state.activeMonsters, ...state.attackSlots]
        const nearestMonster = findNearestMonsterInEquippedRangedWeaponRange(state, allMonsters)

        if (!nearestMonster) {
          // No enemies available at all
          if (__DEV__) {
            console.log('🎯 No enemies for auto-retarget, clearing ranged mode')
          }
          dispatch({
            type: 'ADD_COMBAT_LOG',
            payload: { message: 'No enemies in range' },
          })
          dispatch({ type: 'CLEAR_RANGED_MODE' })
          return
        }

        if (__DEV__) {
          console.log('🎯 Auto-targeting nearest:', nearestMonster.name)
        }

        // Auto-target the nearest monster
        dispatch({
          type: 'SET_TARGET_MONSTER',
          payload: { monsterId: nearestMonster.id },
        })

        // Add targeting message
        const monsterName = nearestMonster.name || nearestMonster.shortName || 'enemy'
        dispatch({
          type: 'ADD_COMBAT_LOG',
          payload: { message: `Christos has the ${monsterName} in his sight!` },
        })

        if (__DEV__) {
          console.log('🎯 Auto-targeted nearest monster:', nearestMonster.name)
        }
        return
      }

      if (__DEV__) {
        console.log('🎯 Executing ranged attack on target:', state.targetedMonsterId)
      }

      // Find the target monster to get its position
      let targetMonster = state.activeMonsters.find(
        (m) => m.id === state.targetedMonsterId && m.currentHP > 0
      )
      if (!targetMonster) {
        targetMonster = state.attackSlots.find(
          (m) => m.id === state.targetedMonsterId && m.currentHP > 0
        )
      }

      if (!targetMonster) {
        if (__DEV__) {
          console.log('🎯 Target not found, clearing ranged mode')
        }
        dispatch({ type: 'CLEAR_RANGED_MODE' })
        return
      }

      // Calculate screen positions for player and monster
      const playerScreenX =
        (state.player.position.col - cameraOffset.offsetX) * renderedCellSize + renderedCellSize / 2
      const playerScreenY =
        (state.player.position.row - cameraOffset.offsetY) * renderedCellSize + renderedCellSize / 2
      const monsterScreenX =
        (targetMonster.position.col - cameraOffset.offsetX) * renderedCellSize +
        renderedCellSize / 2
      const monsterScreenY =
        (targetMonster.position.row - cameraOffset.offsetY) * renderedCellSize +
        renderedCellSize / 2

      // Execute the ranged attack (spawns projectile)
      const projectileId = executeRangedAttack(
        state,
        dispatch,
        state.targetedMonsterId,
        playerScreenX,
        playerScreenY,
        monsterScreenX,
        monsterScreenY
      )

      if (projectileId) {
        // Track the projectile -> target mapping for impact processing
        projectileTargets.current.set(projectileId, state.targetedMonsterId)

        if (__DEV__) {
          console.log('🎯 Projectile spawned:', projectileId)
        }
      }

      if (__DEV__) {
        console.log('🎯 handleZapPress complete')
      }
    }
  }, [state, dispatch, cameraOffset, renderedCellSize, zoomMultiplier])

  const handleHidePress = useCallback(() => {
    if (!state.player.hideUnlocked) {
      if (__DEV__) {
        console.log('🥷 Hide ability not unlocked')
      }
      return
    }

    // Cancel Jaunt if armed
    if (state.player.isJauntArmed) {
      dispatch({ type: 'CANCEL_JAUNT' })
    }

    if (__DEV__) {
      console.log('🥷 handleHidePress - toggling hide', {
        current: state.player.hideActive,
        charge: state.player.hideChargeTurns,
      })
    }

    dispatch({ type: 'TOGGLE_HIDE' })
  }, [
    state.player.hideUnlocked,
    state.player.hideActive,
    state.player.hideChargeTurns,
    state.player.isJauntArmed,
    dispatch,
  ])

  const handleJauntPress = useCallback(() => {
    if (!state.player.jauntUnlocked && !isUnlimitedJauntEnabled()) {
      if (__DEV__) {
        console.log('🌀 Jaunt ability not unlocked')
      }
      return
    }

    if (__DEV__) {
      console.log('🌀 handleJauntPress - arming/disarming jaunt')
    }

    // Dispatch ARM_JAUNT which handles toggle logic
    dispatch({ type: 'ARM_JAUNT' })
  }, [state.player.jauntUnlocked, dispatch])

  const handleJauntTargetTap = useCallback(
    (event: any) => {
      if (!state.player.isJauntArmed) {
        return
      }

      // Get tap coordinates
      const { locationX, locationY } = event.nativeEvent

      if (!isTapInViewport(locationX, locationY)) return

      // Convert to world coordinates
      const { tapCol, tapRow } = calculateTapPosition(locationX, locationY)

      if (__DEV__) {
        console.log('🌀 Jaunt target tapped', {
          screen: { x: locationX, y: locationY },
          world: { col: tapCol, row: tapRow },
        })
      }

      // Reject blocked targets before emitting charge-depletion messages.
      if (
        !canTraverseTerrain(state, state.player.position, {
          col: tapCol,
          row: tapRow,
        })
      ) {
        dispatch({ type: 'ADD_COMBAT_LOG', payload: { message: 'The terrain blocks the way.' } })
        return
      }

      // Execute the jaunt teleport
      jauntExecutionActions(state.player, { col: tapCol, row: tapRow }).forEach(dispatch)
    },
    [state, calculateTapPosition, dispatch, isTapInViewport]
  )

  const handleTurnPress = useCallback(() => {
    if (state.inCombat) return
    handlePassTurn(state, dispatch)
  }, [state, dispatch])

  const handleAttackPress = useCallback(() => {
    if (!state.inCombat || !state.attackSlots) return

    const targetMonster = targetId
      ? state.attackSlots.find((m) => m.id === targetId)
      : state.attackSlots[0]

    if (!targetMonster) {
      console.warn('No target monster in attack slots')
      // Edge case fix: Exit attack mode when no monsters are present
      // This prevents the game from getting stuck in attack mode
      dispatch({
        type: 'ADD_COMBAT_LOG',
        payload: { message: 'No enemies remain!' },
      })
      dispatch({
        type: 'SET_COMBAT',
        payload: {
          inCombat: false,
          attackSlots: [],
          waitingMonsters: state.waitingMonsters || [],
          turnOrder: [state.player],
          combatTurn: state.player,
        },
      })
      return
    }

    handleCombatAction(state, dispatch, 'attack', targetMonster.id)
  }, [state, dispatch, targetId])

  const handleDeathInfoBoxClose = useCallback(() => {
    // Guard against multiple navigation calls
    if (isNavigatingToDeath.current) {
      if (__DEV__) {
        console.log(
          `💀💀💀 [${instanceId.current}] Death navigation already in progress, ignoring duplicate call`
        )
      }
      return
    }

    isNavigatingToDeath.current = true

    if (__DEV__) {
      console.log(
        `💀💀💀 [${instanceId.current}] Death InfoBox closed, navigating to death screen immediately`
      )
    }
    router.replace('/death')
  }, [router])

  // Create showDialog wrapper for inventory items
  const showDialog = useCallback(
    (message: string, _duration?: number, scrollable = false, fontFamily?: string) => {
      if (showInfoRef.current) {
        // Use showInfo to display the message
        showInfoRef.current(
          'Message',
          message,
          undefined,
          undefined,
          undefined,
          scrollable,
          fontFamily
        )
      } else {
        // Fallback: just log if showInfo not available
        console.log('[showDialog]', message)
      }
    },
    []
  )

  return (
    <Pressable
      style={styles.container}
      onPress={handlePress}
      onLongPress={handleLongPress}
      onPressOut={stopLongPressInterval}
    >
      <View style={styles.gameContainer}>
        <GameBoard
          state={boardState}
          viewport={viewport}
          cameraOffset={cameraOffset}
          zoomMultiplier={zoomMultiplier}
          onPlayerTap={handlePlayerTap}
          onMonsterTap={handleMonsterTap}
          onBuildingTap={handleBuildingTap}
          onItemTap={handleItemTap}
          onGreatPowerTap={handleGreatPowerTap}
          onNonCollisionObjectTap={handleNonCollisionObjectTap}
          onDeathInfoBoxClose={handleDeathInfoBoxClose}
          onProjectileComplete={handleProjectileComplete}
          onTeleportFlashComplete={handleTeleportFlashComplete}
          onVictoryPopupComplete={handleVictoryPopupComplete}
          onShowInfoRef={showInfoRef}
          onCloseInfoRef={closeInfoRef}
        />
        <GameBoardZoomControls
          zoomLevel={zoomLevel}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
        />
        <ExpeditionJournal
          state={state}
          visible={journalVisible}
          onOpen={() => setJournalVisible(true)}
          onClose={() => setJournalVisible(false)}
        />
        {showCoordinates && (
          <PositionDisplay position={state.player.position} level={state.level} />
        )}
        {/* Jaunt tap-to-target overlay - shown when Jaunt is armed */}
        {state.player.isJauntArmed && (
          <Pressable style={styles.jauntTargetOverlay} onPress={handleJauntTargetTap} />
        )}
        <PlayerHUD
          currentHP={state.player.currentHP}
          maxHP={state.player.maxHP}
          onGearPress={handleGearPress}
          onTurnPress={handleTurnPress}
          onAttackPress={handleAttackPress}
          onInventoryPress={handleInventoryPress}
          onZapPress={handleZapPress}
          onHidePress={handleHidePress}
          onJauntPress={handleJauntPress}
          hideUnlocked={state.player.hideUnlocked}
          hideChargeTurns={state.player.hideChargeTurns}
          hideActive={state.player.hideActive}
          jauntUnlocked={state.player.jauntUnlocked || isUnlimitedJauntEnabled()}
          jauntCrystalCharges={isUnlimitedJauntEnabled() ? 5 : state.player.jauntCrystalCharges}
          jauntCrystalReserve={state.player.jauntCrystalReserve}
          isJauntArmed={state.player.isJauntArmed}
          inCombat={state.inCombat}
        />
        <Settings
          visible={settingsVisible}
          onClose={handleCloseSettings}
          subGamesCompleted={state.subGamesCompleted}
          encounterPlacements={state.encounterPlacements}
          greatPowers={state.level.greatPowers ?? []}
          levelObjects={state.level.objects}
          lastRedoubtPosition={state.level.playerSpawn}
          boardSize={state.level.boardSize}
          terrainRegions={state.level.terrainRegions}
          nonCollisionObjects={runtimeNonCollisionObjects}
          playerPosition={state.player.position}
          onDebugJump={handleDebugJump}
          monstersDisabled={monstersDisabled}
          onToggleMonstersDisabled={handleToggleMonstersDisabled}
        />
        <Inventory
          visible={inventoryVisible}
          onClose={handleCloseInventory}
          inventory={state.player.inventory}
          playerPosition={state.player.position}
          rangedWeaponInventoryIds={state.player.rangedWeaponInventoryIds}
          equippedRangedWeaponId={state.player.equippedRangedWeaponId}
          weapons={state.weapons}
          dispatch={dispatch}
          getGameState={getGameState}
          showDialog={showDialog}
        />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  gameContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  jauntTargetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 900, // Above gameplay, below HUD
  },
})
