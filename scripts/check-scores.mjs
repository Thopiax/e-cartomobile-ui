// Run with: node scripts/check-scores.mjs (Node >= 23.6, strips types natively)
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { parseScores } from "../src/lib/scores.ts"

for (const type of ["cumul", "local", "reseau", "tourisme"]) {
  const file = new URL(
    `../public/static/data/df_besoin_${type}.csv`,
    import.meta.url
  )
  assert.ok(parseScores(readFileSync(file, "utf8"), type).length >= 30000)
}

const rows = Array.from({ length: 30000 }, () => "2A004,0.5")
const csv = (lastRow, header = "insee,local") =>
  [header, ...rows, lastRow].join("\n") + "\n"

assert.ok(Number.isNaN(parseScores(csv("01001,"), "local").at(-1).besoin))
assert.equal(parseScores(csv("01001,1"), "local").at(-1).besoin, 1)

// one blank-insee row is dropped, a second one rejects the file
assert.equal(parseScores(csv(",0.0"), "local").length, rows.length)
assert.throws(() => parseScores(csv(",0.0\n,0.0"), "local"), /bad row/)

for (const bad of [
  "01001,1.1",
  "01001,-0.1",
  "01001,abc",
  "01001, ",
  "01001,Infinity",
  "01001",
  "01001,0.5,0.5",
  "1001,0.5",
  "",
]) {
  assert.throws(() => parseScores(csv(`${bad}\n01001,0.5`), "local"), bad)
}
assert.throws(() => parseScores(csv("01001,0.5"), "reseau"), /bad header/)
assert.throws(() => parseScores("insee,local\n01001,0.5\n", "local"), /rows/)
assert.throws(() => parseScores("<html></html>", "local"), /bad header/)

console.log("parseScores: ok")
