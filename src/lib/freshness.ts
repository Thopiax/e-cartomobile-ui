import type { ScoreType } from "./types"

export type ScoreSource = "upstream" | "bundled"

export type ScoreSources = Partial<Record<ScoreType, ScoreSource>>

// response header of /api/scores/[besoin], so that the JSON body is unchanged
export const SOURCE_HEADER = "x-scores-source"

const COMMITS =
  "https://api.github.com/repos/dataforgoodfr/batch11_e_cartomobile/commits?path=e_cartomobile/content/df_besoin_cumul.csv&per_page=1"

const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

const DAY = 86400000

export function parseCommitDate(payload: unknown, now = Date.now()) {
  const date = (payload as any)?.[0]?.commit?.committer?.date

  if (typeof date !== "string" || !ISO_DATE.test(date)) return undefined

  // false for an unparsable date too; a day of slack for clock skew
  return Date.parse(date) <= now + DAY ? date : undefined
}

export function formatDataDate(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  })
    .format(new Date(iso))
    .replace(/^1 /, "1er ")
}

// The date and the CSVs are cached separately, so they can be up to a day
// apart. That is acceptable.
export async function fetchDataDate() {
  try {
    const response = await fetch(COMMITS, {
      headers: { "User-Agent": "node" },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5000),
    })

    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const date = parseCommitDate(await response.json())

    return date && formatDataDate(date)
  } catch (error) {
    console.error("Data date unavailable", error)
    return undefined
  }
}

// never claims fresh data unless all four scores are known to be live
export function freshnessLabel(sources: ScoreSources, date?: string) {
  const values = Object.values(sources)

  if (values.includes("bundled")) {
    return "Données de mars 2024 (copie de secours)"
  }

  const allLive =
    values.length === 4 && values.every((source) => source === "upstream")

  return allLive && date ? `Données mises à jour le ${date}` : undefined
}
