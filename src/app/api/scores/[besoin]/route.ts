import { Besoin, ScoreType } from "@/lib/types"
import { NextResponse } from "next/server"
import loadCSVData from "@/lib/csv"
import { SOURCE_HEADER, ScoreSource } from "@/lib/freshness"
import serverPath from "@/lib/path"
import { parseScores } from "@/lib/scores"

const UPSTREAM =
  "https://raw.githubusercontent.com/dataforgoodfr/batch11_e_cartomobile/main/e_cartomobile/content"

// Literal paths so that Next's file tracing ships the CSVs with the function
const BUNDLED: Record<ScoreType, string> = {
  local: "/static/data/df_besoin_local.csv",
  reseau: "/static/data/df_besoin_reseau.csv",
  tourisme: "/static/data/df_besoin_tourisme.csv",
  cumul: "/static/data/df_besoin_cumul.csv",
}

async function fetchUpstream(besoin: ScoreType) {
  const response = await fetch(`${UPSTREAM}/df_besoin_${besoin}.csv`, {
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(5000),
  })

  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  return parseScores(await response.text(), besoin)
}

// hasOwnProperty, so that "toString" and friends are unknown too
const isScoreType = (besoin: string): besoin is ScoreType =>
  Object.prototype.hasOwnProperty.call(BUNDLED, besoin)

const respond = (scores: Besoin[], source: ScoreSource) =>
  NextResponse.json(scores, { headers: { [SOURCE_HEADER]: source } })

export async function GET(
  request: Request,
  { params }: { params: Promise<{ besoin: string }> }
) {
  const { besoin } = await params

  if (!isScoreType(besoin)) {
    return NextResponse.json([])
  }

  try {
    return respond(await fetchUpstream(besoin), "upstream")
  } catch (error) {
    console.error(`Upstream ${besoin} scores unavailable, using bundled`, error)
  }

  try {
    return respond(
      await loadCSVData<Besoin>(serverPath(BUNDLED[besoin])),
      "bundled"
    )
  } catch (error) {
    console.error(error)
    return NextResponse.error()
  }
}
