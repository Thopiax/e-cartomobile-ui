// Run with: node scripts/check-lib.mjs (Node >= 23.6, strips types natively)
import assert from "node:assert/strict"
import {
  formatDataDate,
  freshnessLabel,
  parseCommitDate,
} from "../src/lib/freshness.ts"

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
