import type { ScoreRecord } from "./types"

export const WEIGHTED_TYPES = ["local", "reseau", "tourisme"] as const

export type Weights = Record<(typeof WEIGHTED_TYPES)[number], number>

export type WeightedScores = Record<keyof Weights, ScoreRecord>

export const DEFAULT_WEIGHTS: Weights = { local: 1, reseau: 1, tourisme: 1 }

export const isDefaultWeights = (weights: Weights) =>
  WEIGHTED_TYPES.every((type) => weights[type] === 1)

// (a·local + b·reseau + c·tourisme) / (a + b + c). A commune missing a score
// with a non-zero weight gets none; so does every commune if all are zero.
export function weightedScores(scores: WeightedScores, weights: Weights) {
  const used = WEIGHTED_TYPES.filter((type) => weights[type] > 0)
  const total = used.reduce((sum, type) => sum + weights[type], 0)
  const result: ScoreRecord = {}

  if (!used.length) return result

  for (const code in scores[used[0]]) {
    let sum = 0

    // a missing score makes the sum NaN
    for (const type of used) sum += weights[type] * scores[type][code]

    // rounding keeps float noise from moving a score across a colour threshold
    if (!Number.isNaN(sum)) result[code] = Math.round((sum / total) * 1e9) / 1e9
  }

  return result
}
