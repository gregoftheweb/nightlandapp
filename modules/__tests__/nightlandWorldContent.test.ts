import { getMonsterTemplate } from '@config/monsters'
import { SILENT_ROAD } from '@config/worldLayout'
import { applyEffect } from '../effects'
import { getInitialState } from '../gameState'
import { hydrateMonster } from '../hydration'
import { moveMonsters } from '../movement'
import { reducer } from '../../state/reducer'
import { createSubGameLifecycleController } from '../../app/sub-games/_shared/lifecycle'
import { setupCombat } from '../combat'

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
)

describe('northern Night Land content', () => {
  it('completing Mary’s encounter grants Grace and records completion once', async () => {
    let state = getInitialState('1', { skipGameboardLayout: true })
    const dispatch = jest.fn((action) => {
      state = reducer(state, action)
    })
    const controller = createSubGameLifecycleController('pool-of-mary', {
      getState: () => state,
      dispatch,
      signalRpgResume: jest.fn(),
      exit: jest.fn(),
      saveWaypoint: jest.fn(),
      getProgress: jest.fn(),
      setProgress: jest.fn(),
      clearProgress: jest.fn(),
      navigateToDeath: jest.fn(),
    })
    await controller.grantReward()
    await controller.grantReward()
    await controller.completeSubGame()
    expect(state.player.graceUnlocked).toBe(true)
    expect(state.subGamesCompleted?.['pool-of-mary']).toBe(true)
    expect(dispatch.mock.calls.filter(([action]) => action.type === 'UPDATE_PLAYER')).toHaveLength(
      1
    )
  })
  it('Mary grants Grace once, and the state remains durable through the reducer', () => {
    let state = getInitialState('1', { skipGameboardLayout: true })
    const dispatch = jest.fn((action) => {
      state = reducer(state, action)
    })
    const context = {
      state,
      dispatch,
      sourceType: 'object' as const,
      sourceId: 'maryPool',
      trigger: 'onEnterTile' as const,
    }
    expect(applyEffect({ type: 'unlock_grace_ability' }, context).success).toBe(true)
    expect(state.player.graceUnlocked).toBe(true)
    expect(applyEffect({ type: 'unlock_grace_ability' }, { ...context, state }).success).toBe(false)
  })

  it('Silent Ones patrol the road independently of Christos instead of chasing him', () => {
    const template = getMonsterTemplate('silent_one')!
    const monster = hydrateMonster(template, {
      id: 'road-test',
      templateId: 'silent_one',
      currentHP: template.maxHP,
      position: { row: 100, col: SILENT_ROAD.col + 2 },
      patrolDirection: -1,
    })
    const state = getInitialState('1', { skipGameboardLayout: true })
    state.activeMonsters = [monster]
    state.moveCount = 2
    state.player.position = { row: 203, col: 200 }
    const dispatch = jest.fn()
    moveMonsters(state, dispatch)
    expect(dispatch).toHaveBeenCalledWith({
      type: 'MOVE_MONSTER',
      payload: {
        id: monster.id,
        position: { row: 99, col: SILENT_ROAD.col + 2 },
        patrolDirection: -1,
      },
    })
  })

  it('an uncharged Discos cannot save Christos from direct contact', () => {
    const template = getMonsterTemplate('silent_one')!
    const monster = hydrateMonster(template, {
      id: 'road-contact',
      templateId: 'silent_one',
      currentHP: template.maxHP,
      position: { row: 100, col: SILENT_ROAD.col + 2 },
    })
    const state = getInitialState('1', { skipGameboardLayout: true })
    const dispatch = jest.fn()
    setupCombat(state, dispatch, monster)
    expect(dispatch).toHaveBeenCalledWith({
      type: 'GAME_OVER',
      payload: expect.objectContaining({ killerName: 'Silent One' }),
    })
  })
})
