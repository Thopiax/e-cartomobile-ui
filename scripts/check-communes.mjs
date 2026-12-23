// Checks the split region files against the source and the client's file list.
// Run: node scripts/check-communes.mjs
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"))

const source = read("public/static/data/communes-2022-simple-lite.json")
const listed = read("src/components/carte/regions.json")
const files = readdirSync(
  new URL("../public/static/data/communes/", import.meta.url)
)

assert.deepEqual(files.sort(), listed.map((id) => `${id}.json`).sort())

const split = files.flatMap(
  (file) => read(`public/static/data/communes/${file}`).features
)

const byCode = (features) =>
  new Map(features.map((f) => [f.properties.com_code, f.properties]))

assert.equal(split.length, source.features.length)
assert.deepEqual(byCode(split), byCode(source.features))

for (const { geometry, properties } of split) {
  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates

  for (const ring of polygons.flat()) {
    assert.ok(ring.length >= 4, `short ring in ${properties.com_code}`)
    assert.deepEqual(ring[0], ring.at(-1), `open ring ${properties.com_code}`)
  }
}

console.log(`ok: ${split.length} communes in ${files.length} files`)
