// Splits the communes GeoJSON into one file per region, with coordinates
// rounded to 4 decimals (about 11 m). Run: node scripts/split-communes.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

const DATA = new URL("../public/static/data/", import.meta.url)
const OUT = new URL("communes/", DATA)

const source = JSON.parse(
  readFileSync(new URL("communes-2022-simple-lite.json", DATA), "utf8")
)

const round = (n) => Math.round(n * 1e4) / 1e4

const roundRing = (ring) => {
  const rounded = ring.map((point) => point.map(round))
  const deduped = rounded.filter(
    (point, i) => i === 0 || String(point) !== String(rounded[i - 1])
  )

  // a ring needs 4 positions: keep the duplicates rather than break a tiny one
  return deduped.length >= 4 ? deduped : rounded
}

const roundGeometry = ({ type, coordinates }) => ({
  type,
  coordinates:
    type === "Polygon"
      ? coordinates.map(roundRing)
      : coordinates.map((polygon) => polygon.map(roundRing)),
})

// overseas codes ("01".."06", "975".."989") are tiny: one file for all
const fileOf = ({ reg_code }) =>
  reg_code.length === 2 && !reg_code.startsWith("0") ? reg_code : "om"

const files = source.features.reduce((acc, feature) => {
  const file = fileOf(feature.properties)
  const rounded = { ...feature, geometry: roundGeometry(feature.geometry) }

  return acc.set(file, [...(acc.get(file) ?? []), rounded])
}, new Map())

mkdirSync(OUT, { recursive: true })

for (const [file, features] of files) {
  writeFileSync(
    new URL(`${file}.json`, OUT),
    JSON.stringify({ type: "FeatureCollection", features })
  )
}
