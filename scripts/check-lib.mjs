// Run with: node scripts/check-lib.mjs (Node >= 23.6, strips types natively)
import assert from "node:assert/strict"
import {
  formatDataDate,
  freshnessLabel,
  parseCommitDate,
} from "../src/lib/freshness.ts"
import { boundsOf } from "../src/lib/bounds.ts"
import { indexRegion, normalize, searchPlaces } from "../src/lib/search.ts"
import {
  DEFAULT_WEIGHTS,
  isDefaultWeights,
  weightedScores,
} from "../src/lib/weights.ts"
import { parseScores } from "../src/lib/scores.ts"
import { readFileSync } from "node:fs"

const commit = (date) => [{ commit: { committer: { date } } }]
const now = Date.parse("2026-12-23T12:00:00Z")

assert.equal(
  parseCommitDate(commit("2026-12-23T11:43:28Z"), now),
  "2026-12-23T11:43:28Z"
)

for (const bad of [
  commit("yesterday"),
  commit("2026-13-45T00:00:00Z"),
  commit("2031-01-01T00:00:00Z"),
  commit(12),
  [],
  { message: "API rate limit exceeded" },
  null,
]) {
  assert.equal(parseCommitDate(bad, now), undefined, JSON.stringify(bad))
}

assert.equal(formatDataDate("2026-12-23T11:43:28Z"), "23 décembre 2026")
assert.equal(formatDataDate("2024-03-01T11:00:00Z"), "1er mars 2024")

const live = {
  cumul: "upstream",
  local: "upstream",
  reseau: "upstream",
  tourisme: "upstream",
}
const fallback = "Données de mars 2024 (copie de secours)"

assert.equal(
  freshnessLabel(live, "1er mars"),
  "Données mises à jour le 1er mars"
)
assert.equal(freshnessLabel(live, undefined), undefined)
assert.equal(freshnessLabel({ cumul: "upstream" }, "1er mars"), undefined)
assert.equal(
  freshnessLabel({ ...live, local: "bundled" }, "1er mars"),
  fallback
)
assert.equal(freshnessLabel({ local: "bundled" }), fallback)

console.log("lib: ok")

const commune = (com_code, com_name, dep_code, dep_name, coordinates) => ({
  type: "Feature",
  properties: { com_code, com_name, dep_code, dep_name },
  geometry: { type: "Polygon", coordinates },
})

const saone = [
  commune("71268", "Lugny-lès-Charolles", "71", "Saône-et-Loire", [
    [
      [4.1, 46.4],
      [4.3, 46.5],
    ],
  ]),
  commune("71106", "Charolles", "71", "Saône-et-Loire", [
    [
      [4.2, 46.3],
      [4.4, 46.45],
    ],
  ]),
]
const others = [
  commune("94037", "L'Haÿ-les-Roses", "94", "Val-de-Marne", []),
  commune("76255", "Eu", "76", "Seine-Maritime", []),
  commune("27229", "Évreux", "27", "Eure", []),
  commune("28085", "Chartres", "28", "Eure-et-Loir", []),
  commune("55545", "Verdun", "55", "Meuse", []),
]
const index = [indexRegion(saone), indexRegion(others)]
const names = (query, limit) =>
  searchPlaces(index, query, limit).map(({ name }) => name)

assert.equal(normalize(" L’Haÿ-les-Rosés "), "l hay les roses")
assert.deepEqual(names("71"), ["Saône-et-Loire"])
assert.deepEqual(names("saone et loire"), ["Saône-et-Loire"])
assert.deepEqual(names("lugny les charolles"), ["Lugny-lès-Charolles"])
assert.deepEqual(names("lhay les roses"), ["L'Haÿ-les-Roses"])
assert.deepEqual(names("charolles"), ["Charolles", "Lugny-lès-Charolles"])
// departments first, without the mid-word ones (Meuse) crowding out communes
assert.deepEqual(names("eu"), ["Eure", "Eure-et-Loir", "Eu", "Évreux"])
assert.equal(names("e", 2).length, 2)
assert.deepEqual(names(" -' "), [])

assert.deepEqual(boundsOf(saone), [
  [4.1, 46.3],
  [4.4, 46.5],
])

console.log("search and bounds: ok")

const scores = {
  local: { a: 0.2, b: 0.4, c: 0.5 },
  reseau: { a: 0.4, b: 0.4 },
  tourisme: { a: 0.9, c: 0.5 },
}
const weights = (local, reseau, tourisme) => ({ local, reseau, tourisme })

assert.deepEqual(weightedScores(scores, DEFAULT_WEIGHTS), { a: 0.5 })
assert.deepEqual(weightedScores(scores, weights(3, 1, 0)), { a: 0.25, b: 0.4 })
assert.deepEqual(weightedScores(scores, weights(0, 0, 2)), { a: 0.9, c: 0.5 })
assert.deepEqual(weightedScores(scores, weights(0, 0, 0)), {})
assert.ok(isDefaultWeights(DEFAULT_WEIGHTS))
assert.ok(!isDefaultWeights(weights(1, 1, 0)))

// the premise: the served "cumul" is the plain mean of the three others
const bundled = (type) =>
  Object.fromEntries(
    parseScores(
      readFileSync(
        new URL(`../public/static/data/df_besoin_${type}.csv`, import.meta.url),
        "utf8"
      ),
      type
    )
      .filter(({ besoin }) => !Number.isNaN(besoin))
      .map(({ insee, besoin }) => [insee, besoin])
  )
const mean = weightedScores(
  {
    local: bundled("local"),
    reseau: bundled("reseau"),
    tourisme: bundled("tourisme"),
  },
  DEFAULT_WEIGHTS
)

for (const [insee, cumul] of Object.entries(bundled("cumul"))) {
  // a few communes without local nor reseau scores are served a cumul of 0
  if (mean[insee] === undefined) assert.equal(cumul, 0, insee)
  else assert.ok(Math.abs(mean[insee] - cumul) < 1e-6, insee)
}

console.log("weights: ok")
