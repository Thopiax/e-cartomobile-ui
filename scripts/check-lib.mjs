// Run with: node scripts/check-lib.mjs (Node >= 23.6, strips types natively)
import assert from "node:assert/strict"
import {
  formatDataDate,
  freshnessLabel,
  parseCommitDate,
} from "../src/lib/freshness.ts"
import { SCORE_BANDS, getScoreColor, getScoreCss } from "../src/lib/colors.ts"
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
const nameOf = ({ name }) => name
const names = (query) => searchPlaces(index, query).communes.map(nameOf)
const groups = (query) =>
  searchPlaces(index, query).departments.map((group) => [
    group.code,
    group.total,
    group.communes.map(nameOf),
    group.hidden,
  ])

assert.equal(normalize(" L’Haÿ-les-Rosés "), "l hay les roses")
// a department lists its communes, in alphabetical order
const bySaone = [["71", 2, ["Charolles", "Lugny-lès-Charolles"], 0]]
for (const query of ["71", "saone et loire", "Saône-et-L"]) {
  assert.deepEqual(names(query), [], query)
  assert.deepEqual(groups(query), bySaone, query)
}
// but not by a word in the middle of its name
assert.deepEqual(groups("loire"), [])
assert.deepEqual(names("lugny les charolles"), ["Lugny-lès-Charolles"])
assert.deepEqual(names("lhay les roses"), ["L'Haÿ-les-Roses"])
assert.deepEqual(names("charolles"), ["Charolles", "Lugny-lès-Charolles"])
// communes by name first, then the departments
assert.deepEqual(names("eu"), ["Eu", "Évreux"])
// Eure (27) only has Évreux, already listed
assert.deepEqual(groups("eu"), [["28", 1, ["Chartres"], 0]])
assert.deepEqual(searchPlaces(index, " -' "), { communes: [], departments: [] })

const many = (code, name, count) =>
  indexRegion(
    Array.from({ length: count }, (_, i) =>
      commune(`${code}${i}`, "Bourg", code, name, [])
    )
  )
const big = [many("62", "Pas-de-Calais", 887), many("63", "Puy-de-Dôme", 101)]
const sizes = (query, places = big) =>
  searchPlaces(places, query).departments.map((group) => [
    group.communes.length,
    group.hidden,
  ])

assert.deepEqual(sizes("62"), [[100, 787]])
assert.deepEqual(sizes("6"), [
  [5, 882],
  [5, 96],
])
// a commune found by its name is not listed again in its department
const paris = indexRegion([commune("75056", "Paris", "75", "Paris", [])])
assert.deepEqual(sizes("paris", [paris]), [])
assert.deepEqual(sizes("75", [paris]), [[1, 0]])

assert.deepEqual(boundsOf(saone[0]), [
  [4.1, 46.4],
  [4.3, 46.5],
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

const rgba = (score) => getScoreColor(score).join()
const none = "128,128,128,55"

// a threshold belongs to the band below it
for (const [score, color] of [
  [0, "255,102,102,128"],
  [0.2, "255,102,102,128"],
  [0.2001, "255,153,51,128"],
  [0.3, "255,153,51,128"],
  [0.5, "255,204,51,128"],
  [0.7, "153,204,51,128"],
  [0.8, "51,153,102,128"],
  [0.8001, "51,102,204,128"],
  [1, "51,102,204,128"],
  [1.1, none],
  [-0.1, none],
  [NaN, none],
  [null, none],
  [undefined, none],
]) {
  assert.equal(rgba(score), color, String(score))
}
assert.equal(SCORE_BANDS.length, 6)
assert.equal(getScoreCss(0.1, 255), "rgba(255, 102, 102, 1)")

console.log("colours: ok")
