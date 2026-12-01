import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  TouchableOpacity,
  Modal,
  NativeSyntheticEvent,
  NativeTouchEvent,
  Animated,
  ScrollView,
} from 'react-native'
import { audioManager } from '../modules/audioManager'
import { settingsManager } from '../modules/settingsManager'
import { isDebugToolsEnabled } from '../modules/debugTools'
import type { GameState } from '@config/types'
import { SafeAreaContent } from './SafeAreaContent'
import DebugMinimap from './DebugMinimap'

type TabType = 'settings' | 'status' | 'debug'

interface SettingsProps {
  visible: boolean
  onClose: () => void
  subGamesCompleted: GameState['subGamesCompleted']
  encounterPlacements: GameState['encounterPlacements']
  greatPowers: NonNullable<GameState['level']['greatPowers']>
  levelObjects: GameState['level']['objects']
  lastRedoubtPosition: GameState['level']['playerSpawn']
  boardSize: GameState['level']['boardSize']
  terrainRegions?: GameState['level']['terrainRegions']
  nonCollisionObjects: NonNullable<GameState['nonCollisionObjects']>
  playerPosition: GameState['player']['position']
  onDebugJump: (position: GameState['player']['position']) => void
  monstersDisabled: boolean
  onToggleMonstersDisabled: (disabled: boolean) => void
}

interface ToggleProps {
  value: boolean
  onToggle: (value: boolean) => void
  label: string
}

function ModernToggle({ value, onToggle, label }: ToggleProps) {
  const [animation] = useState(new Animated.Value(value ? 1 : 0))

  useEffect(() => {
    Animated.timing(animation, {
      toValue: value ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start()
  }, [value, animation])

  const handlePress = () => {
    onToggle(!value)
  }

  const translateX = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 22],
  })

  const backgroundColor = animation.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(120, 120, 120, 0.3)', '#4CAF50'],
  })

  return (
    <View style={styles.toggleContainer}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <TouchableOpacity style={styles.toggleButton} onPress={handlePress} activeOpacity={0.8}>
        <Animated.View style={[styles.toggleTrack, { backgroundColor }]}>
          <Animated.View
            style={[
              styles.toggleThumb,
              {
                transform: [{ translateX }],
                backgroundColor: value ? '#fff' : '#f0f0f0',
              },
            ]}
          />
        </Animated.View>
      </TouchableOpacity>
    </View>
  )
}

function Settings({
  visible,
  onClose,
  subGamesCompleted,
  encounterPlacements,
  greatPowers,
  levelObjects,
  lastRedoubtPosition,
  boardSize,
  terrainRegions,
  nonCollisionObjects,
  playerPosition,
  onDebugJump,
  monstersDisabled,
  onToggleMonstersDisabled,
}: SettingsProps) {
  const { width, height } = useWindowDimensions()
  const [backgroundMusicEnabled, setBackgroundMusicEnabled] = useState(audioManager.getIsEnabled())
  const [showCoordinates, setShowCoordinates] = useState(settingsManager.getShowCoordinates())
  const [activeTab, setActiveTab] = useState<TabType>('settings')
  const [showMinimap, setShowMinimap] = useState(false)

  // Puzzle name mapping for friendly display
  const PUZZLE_NAMES: Record<string, string> = {
    'hermit-hollow': 'Hermit Hollow',
    tesseract: 'The Tesseract',
    'aerowreckage-puzzle': 'Aerowreckage Puzzle',
    'dweller-between-flames': 'Dweller Between Flames',
  }

  // Get completed puzzles from state.subGamesCompleted
  // Filter out effect flags (they contain ':' and have format "puzzle-name:effect-name")
  const completedPuzzles = Object.keys(subGamesCompleted || {})
    .filter((key) => {
      // Main puzzle keys don't contain colons; effect flags do (e.g., "hermit-hollow:unlock_hide_ability")
      // This approach is safe because all current puzzle IDs use hyphens, not colons
      return !key.includes(':')
    })
    .filter((key) => subGamesCompleted?.[key] === true)
    .map((key) => PUZZLE_NAMES[key] || key) // Map to friendly names, fallback to key if not found

  // Update local state when modal becomes visible
  useEffect(() => {
    if (visible) {
      setBackgroundMusicEnabled(audioManager.getIsEnabled())
      setShowCoordinates(settingsManager.getShowCoordinates())
      setActiveTab('settings') // Reset to settings tab when opening
      setShowMinimap(false)
    }
  }, [visible])

  const handleClosePress = (event: NativeSyntheticEvent<NativeTouchEvent>) => {
    event.stopPropagation()
    onClose()
  }

  const handleBackgroundMusicToggle = (enabled: boolean) => {
    setBackgroundMusicEnabled(enabled)
    audioManager.setEnabled(enabled)
  }

  const handleShowCoordinatesToggle = (enabled: boolean) => {
    setShowCoordinates(enabled)
    settingsManager.setShowCoordinates(enabled)
  }

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <SafeAreaContent style={styles.overlay} onTouchStart={(event) => event.stopPropagation()}>
        <View style={[styles.settingsContainer, { width: width * 0.8, height: height * 0.6 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {activeTab === 'settings' ? 'Settings' : activeTab === 'status' ? 'Status' : 'Debug'}
            </Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClosePress}
              activeOpacity={0.7}
            >
              <Text style={styles.closeText}>×</Text>
            </TouchableOpacity>
          </View>

          {/* Tab Bar */}
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'settings' && styles.activeTab]}
              onPress={() => setActiveTab('settings')}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeTab === 'settings' && styles.activeTabText]}>
                Settings
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'status' && styles.activeTab]}
              onPress={() => setActiveTab('status')}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeTab === 'status' && styles.activeTabText]}>
                Status
              </Text>
            </TouchableOpacity>

            {isDebugToolsEnabled() && (
              <TouchableOpacity
                style={[styles.tab, activeTab === 'debug' && styles.activeTab]}
                onPress={() => setActiveTab('debug')}
                activeOpacity={0.7}
              >
                <Text style={[styles.tabText, activeTab === 'debug' && styles.activeTabText]}>
                  Debug
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.content}>
            {activeTab === 'settings' ? (
              // Settings Tab Content
              <>
                <View style={styles.section}>
                  <ModernToggle
                    value={backgroundMusicEnabled}
                    onToggle={handleBackgroundMusicToggle}
                    label="Background Music"
                  />

                  <ModernToggle
                    value={showCoordinates}
                    onToggle={handleShowCoordinatesToggle}
                    label="Show Coordinates"
                  />
                </View>
              </>
            ) : activeTab === 'status' ? (
              // Status Tab Content
              <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollViewContent}
                showsVerticalScrollIndicator={true}
              >
                {subGamesCompleted?.['word-tile-crypt-05'] === true && (
                  <>
                    <TouchableOpacity
                      style={styles.debugActionRow}
                      onPress={() => setShowMinimap(true)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.debugActionText}>View the Night Land map</Text>
                    </TouchableOpacity>
                    <DebugMinimap
                      visible={showMinimap}
                      onClose={() => setShowMinimap(false)}
                      boardSize={boardSize}
                      encounterPlacements={encounterPlacements}
                      greatPowers={greatPowers}
                      levelObjects={levelObjects}
                      terrainRegions={terrainRegions}
                      nonCollisionObjects={nonCollisionObjects}
                      playerPosition={playerPosition}
                    />
                  </>
                )}
                <Text style={styles.sectionTitle}>Quest Discoveries</Text>
                {completedPuzzles.length === 0 ? (
                  <Text style={styles.emptyText}>Nothing discovered yet.</Text>
                ) : (
                  <View style={styles.puzzleList}>
                    {completedPuzzles.map((puzzleName, index) => (
                      <Text key={index} style={styles.puzzleItem}>
                        • {puzzleName}
                      </Text>
                    ))}
                  </View>
                )}
              </ScrollView>
            ) : (
              isDebugToolsEnabled() && (
                <>
                  <DebugMinimap
                    visible={showMinimap}
                    onClose={() => setShowMinimap(false)}
                    boardSize={boardSize}
                    encounterPlacements={encounterPlacements}
                    greatPowers={greatPowers}
                    levelObjects={levelObjects}
                    terrainRegions={terrainRegions}
                    nonCollisionObjects={nonCollisionObjects}
                    playerPosition={playerPosition}
                  />
                  <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollViewContent}
                    showsVerticalScrollIndicator={true}
                  >
                    <Text style={styles.sectionTitle}>Encounters</Text>
                    <View style={styles.section}>
                      <ModernToggle
                        value={monstersDisabled}
                        onToggle={onToggleMonstersDisabled}
                        label="Disable Monsters (walkthrough mode)"
                      />
                    </View>

                    <Text style={styles.sectionTitle}>Jump to location</Text>
                    <TouchableOpacity
                      style={styles.debugActionRow}
                      onPress={() => setShowMinimap(true)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.debugActionText}>View minimap</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.debugJumpRow}
                      onPress={() => onDebugJump(lastRedoubtPosition)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.debugJumpInstance}>Last Redoubt</Text>
                      <Text style={styles.debugJumpSlot}>Original player spawn</Text>
                    </TouchableOpacity>
                    {encounterPlacements.map((placement) => (
                      <TouchableOpacity
                        key={placement.occupancyId}
                        style={styles.debugJumpRow}
                        onPress={() => onDebugJump(placement.position)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.debugJumpInstance}>{placement.instanceId}</Text>
                        <Text style={styles.debugJumpSlot}>Slot: {placement.slotId}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )
            )}
          </View>
        </View>
      </SafeAreaContent>
    </Modal>
  )
}

export default React.memo(Settings, (previous, next) => {
  if (previous.visible !== next.visible) return false
  if (!next.visible) return true
  return (
    previous.onClose === next.onClose &&
    previous.onDebugJump === next.onDebugJump &&
    previous.subGamesCompleted === next.subGamesCompleted &&
    previous.encounterPlacements === next.encounterPlacements &&
    previous.greatPowers === next.greatPowers &&
    previous.levelObjects === next.levelObjects &&
    previous.lastRedoubtPosition === next.lastRedoubtPosition &&
    previous.boardSize === next.boardSize &&
    previous.terrainRegions === next.terrainRegions &&
    previous.nonCollisionObjects === next.nonCollisionObjects &&
    previous.playerPosition === next.playerPosition &&
    previous.monstersDisabled === next.monstersDisabled &&
    previous.onToggleMonstersDisabled === next.onToggleMonstersDisabled
  )
})

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#990000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
    position: 'relative',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  closeButton: {
    position: 'absolute',
    right: 10,
    top: 8,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#990000',
  },
  closeText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    lineHeight: 28,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  activeTab: {
    backgroundColor: 'rgba(153, 0, 0, 0.3)',
    borderBottomWidth: 2,
    borderBottomColor: '#990000',
  },
  tabText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 16,
    fontWeight: '500',
  },
  activeTabText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    flexGrow: 1,
  },
  puzzleList: {
    marginTop: 5,
  },
  puzzleItem: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
    paddingVertical: 8,
    paddingHorizontal: 10,
    lineHeight: 24,
  },
  debugJumpRow: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.15)',
  },
  debugActionRow: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#990000',
    backgroundColor: 'rgba(153, 0, 0, 0.25)',
  },
  debugActionText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  debugJumpInstance: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  debugJumpSlot: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 13,
    marginTop: 3,
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 30,
    fontStyle: 'italic',
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(161, 26, 26, 0.3)',
    paddingBottom: 5,
  },
  toggleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 5,
  },
  toggleLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  toggleButton: {
    padding: 2,
  },
  toggleTrack: {
    width: 50,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    position: 'relative',
  },
  toggleThumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
})
