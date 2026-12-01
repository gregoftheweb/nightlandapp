import type { WordGridEncounterContent } from '../content'
import { AVALON_NOTE, HIDDEN_NOTE, SILENT_ONES_NOTE } from '@config/objects'

type LateWordTile = {
  number: string
  word: string
  title: string
  noteTitle: string
  note: string
  rewardId: string
}

function makeLateWordTile({
  number,
  word,
  title,
  noteTitle,
  note,
  rewardId,
}: LateWordTile): WordGridEncounterContent {
  const letters = (word + 'QZVXJPKBMRCYFTG').slice(0, 25).padEnd(25, 'A')
  const rows = Array.from({ length: 5 }, (_, row) => letters.slice(row * 5, row * 5 + 5).split(''))
  return {
    instanceId: `word-tile-crypt-${number}`,
    shapeId: 'word-grid',
    metadata: {
      title,
      description: 'An old ring of lettered stones holds a sealed account of the Night Land.',
      entrance: {
        shortName: 'tesseract',
        category: 'building',
        assetId: 'tesseract-entrance',
        footprint: { width: 6, height: 6 },
        initialActive: true,
        zIndex: 0,
        effects: [{ type: 'hide' }],
        ctaLabel: 'Examine the stones',
        requiresPlayerOnObject: true,
      },
    },
    content: {
      assetId: 'word-grid-board-blank',
      gridRect: { xPct: 0.095, yPct: 0.11, widthPct: 0.805, heightPct: 0.76 },
      rows: 5,
      columns: 5,
      gapPct: 0.005,
      letters: rows,
      targetSequence: word,
    },
    lifecycle: {
      completion: { event: 'success-confirmed', idempotent: true },
      failure: {
        exit: 'death',
        message: `Christos failed to spell ${word}.`,
        killerName: 'Ancient Evil',
        suppressDeathDialog: true,
        deathRoute: '/death',
      },
      waypoint: { createsWaypoint: false },
      revisit: 'success-screen',
      progress: { mode: 'local-only' },
      reward: {
        kind: 'item',
        id: rewardId,
        grantEvent: 'success-screen-entered',
        idempotent: true,
      },
      returnToRpg: { signalRpgResume: true, exitSubGame: true },
    },
    presentation: {
      intro: {
        assetId: 'tesseract-intro',
        leaveLabel: 'Leave the stones.',
        startLabel: 'Trace the letters.',
      },
      puzzle: {
        leaveLabel: 'Withdraw from the stones',
        tapFeedback: {
          selectionFadeMs: 2000,
          selectedBorderWidth: 3,
          selectedBorderColor: '#20e878',
          inactiveOverlayColor: 'rgba(0, 0, 0, 0.5)',
          circleSize: 36,
          circleColor: 'rgba(32, 232, 120, 0.55)',
        },
      },
      failure: {
        assetId: 'tesseract-failure',
        text: `Christos fails to spell ${word}. The stones wake beneath him.`,
        actionLabel: "Christos' doom awaits.",
        foregroundFit: 'cover',
      },
      success: {
        assetId: 'tesseract-success',
        firstVisitText: `Christos spells ${word}. A folded note rises from the stones.`,
        revisitText: 'The stones are still. Their note is already in Christos’s keeping.',
        readRewardLabel: 'Read the note',
        returnLabel: 'Return to the Night Land',
        rewardModalTitle: noteTitle,
        rewardModalText: note,
        rewardModalCloseLabel: 'Close',
      },
    },
  }
}

export const wordTileCrypt03Content = makeLateWordTile({
  number: '03',
  word: 'SILENTONES',
  title: 'The Silent Road',
  noteTitle: 'The Silent Road',
  note: SILENT_ONES_NOTE,
  rewardId: 'silent-ones-note',
})
export const wordTileCrypt04Content = makeLateWordTile({
  number: '04',
  word: 'HIDDEN',
  title: 'The Hidden Work',
  noteTitle: 'The Hidden Inscription',
  note: HIDDEN_NOTE,
  rewardId: 'hidden-note',
})
export const wordTileCrypt05Content = makeLateWordTile({
  number: '05',
  word: 'AVALON',
  title: 'Avalon',
  noteTitle: 'A Vision of Avalon',
  note: AVALON_NOTE,
  rewardId: 'avalon-note',
})
