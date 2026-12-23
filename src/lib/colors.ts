import type { RGBAColor } from "@deck.gl/core"

// Colour of each band of scores, up to and including `max`: the only source for
// the map, the bars and the legend
export const SCORE_BANDS: { max: number; rgb: [number, number, number] }[] = [
  { max: 0.2, rgb: [255, 102, 102] }, // red
  { max: 0.3, rgb: [255, 153, 51] }, // orange
  { max: 0.5, rgb: [255, 204, 51] }, // yellow
  { max: 0.7, rgb: [153, 204, 51] }, // green
  { max: 0.8, rgb: [51, 153, 102] }, // blue-green
  { max: 1, rgb: [51, 102, 204] }, // blue
]

const NO_SCORE: RGBAColor = [128, 128, 128, 55]

export function getScoreColor(score?: number | null, alpha = 128): RGBAColor {
  if (score === null || score === undefined || score < 0) return NO_SCORE

  const band = SCORE_BANDS.find(({ max }) => score <= max)

  return band ? [...band.rgb, alpha] : NO_SCORE
}

// the same colour for the panel, as on the map unless `alpha` is given
export function getScoreCss(score?: number | null, alpha?: number) {
  const [red, green, blue, opacity = 255] = getScoreColor(score, alpha)

  return `rgba(${red}, ${green}, ${blue}, ${opacity / 255})`
}
