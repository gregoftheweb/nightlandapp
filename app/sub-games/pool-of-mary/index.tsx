import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { BackgroundImage } from '../_shared/BackgroundImage'
import { BottomActionBar } from '../_shared/BottomActionBar'
import { useSubGameLifecycle } from '../_shared/lifecycle'
import { subGameTheme } from '../_shared/subGameTheme'
import { useGameState } from '@context/GameContext'

const poolArt = require('@assets/images/sprites/buildings/gameboard-buildings/pool-of-peace.webp')

export default function PoolOfMary() {
  const lifecycle = useSubGameLifecycle('pool-of-mary')
  const state = useGameState()
  const [busy, setBusy] = useState(false)
  const visited = lifecycle.isCompleted()
  const ready = (state.weaponUpgrades['weapon-discos-001']?.damageMultiplier ?? 1) >= 2

  const rise = async () => {
    if (busy || !ready) return
    setBusy(true)
    try {
      await lifecycle.grantReward()
      await lifecycle.completeSubGame()
    } finally {
      setBusy(false)
    }
  }

  return (
    <BackgroundImage source={poolArt} overlayOpacity={0.72}>
      <View style={styles.container}>
        <ScrollView style={styles.story} contentContainerStyle={styles.storyContent}>
          <Text style={styles.title}>The Pool of Mary</Text>
          <Text style={styles.copy}>
            {visited
              ? 'The basin is still. Christos remembers the warmth that found him here, beneath the House.'
              : !ready
                ? 'The sheltered pool lies beneath the House, but the Discos at Christos’s side is still cold. He remembers Persius’s instructions in the Deep Silo and turns back toward the road.'
                : 'Christos comes upon a grotto hidden in the broken stone below the House. His legs fail him beside a dry basin and a statue of a woman with open hands. Water rises around him, cool and living. In sleep, he hears a voice: “Man is not forsaken.” When he wakes, the wound in his side hurts as a healing wound should. A small warmth remains beside his heart.'}
          </Text>
        </ScrollView>
        <BottomActionBar>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            disabled={busy}
            onPress={() => void (visited || !ready ? lifecycle.failSubGame() : rise())}
          >
            <Text style={styles.buttonText}>
              {visited || !ready ? 'Return to the Night Land' : 'Rise and face the House'}
            </Text>
          </TouchableOpacity>
        </BottomActionBar>
      </View>
    </BackgroundImage>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  story: { flex: 1 },
  storyContent: { flexGrow: 1, justifyContent: 'center', padding: 28 },
  title: { color: subGameTheme.white, fontSize: 28, fontWeight: 'bold', marginBottom: 22 },
  copy: {
    color: subGameTheme.white,
    fontSize: 18,
    lineHeight: 29,
    backgroundColor: 'rgba(0,0,0,0.82)',
    padding: 18,
    borderRadius: 12,
  },
  button: { backgroundColor: subGameTheme.blue, padding: 18, borderRadius: 12 },
  buttonText: { color: subGameTheme.white, textAlign: 'center', fontSize: 18, fontWeight: 'bold' },
})
