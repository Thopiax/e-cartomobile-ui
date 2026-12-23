import type { Besoin, ScoreType } from "./types"

const MIN_ROWS = 30000
const INSEE = /^\d[\dAB]\d{3}$/

// Parses an upstream score CSV, throwing on anything unexpected: the whole
// file is rejected rather than partially served. An empty score stays NaN
// (serialised as null).
export function parseScores(csv: string, type: ScoreType): Besoin[] {
  const [header, ...lines] = csv.replace(/\r?\n$/, "").split(/\r?\n/)
  // Upstream currently ships one junk row with no insee (",0.0"): drop it.
  // More than one means something else is wrong.
  const junk = lines.findIndex((line) => line.startsWith(","))
  const rows = lines.filter((_, index) => index !== junk)

  if (header !== `insee,${type}`) throw new Error(`bad header: ${header}`)
  if (rows.length < MIN_ROWS) throw new Error(`only ${rows.length} rows`)

  return rows.map((row) => {
    const [insee, score, ...rest] = row.split(",")
    const besoin = score?.trim() ? Number(score) : NaN
    const validScore = score === "" || (besoin >= 0 && besoin <= 1)

    if (!INSEE.test(insee) || !validScore || rest.length) {
      throw new Error(`bad row: ${row}`)
    }

    return { insee, besoin }
  })
}
