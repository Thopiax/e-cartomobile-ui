import type { CommuneGeoFeature } from "./types"

export type Place = {
  kind: "department" | "commune"
  code: string
  name: string
  depCode: string
  depName: string
  // the commune itself, or every commune of the department
  features: CommuneGeoFeature[]
  // normalised name: with spaces between words, and without any
  words: string
  key: string
}

// lower case, no accents; hyphens, apostrophes and the like become spaces
export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()

const toPlace = (
  place: Pick<Place, "kind" | "code" | "name" | "depName" | "features">,
  depCode: string
): Place => {
  const words = normalize(place.name)

  return { ...place, depCode, words, key: words.replace(/ /g, "") }
}

const cache = new WeakMap<CommuneGeoFeature[], Place[]>()

// departments never span two regions, so each region is indexed on its own
export function indexRegion(features: CommuneGeoFeature[]) {
  const cached = cache.get(features)

  if (cached) return cached

  const departments = new Map<string, Place>()
  const places: Place[] = []

  for (const feature of features) {
    const { com_code, com_name, dep_code, dep_name } = feature.properties
    const depCode = String(dep_code)

    places.push(
      toPlace(
        {
          kind: "commune",
          code: com_code,
          name: com_name,
          depName: dep_name,
          features: [feature],
        },
        depCode
      )
    )

    const department =
      departments.get(depCode) ??
      toPlace(
        {
          kind: "department",
          code: depCode,
          name: dep_name,
          depName: dep_name,
          features: [],
        },
        depCode
      )

    department.features.push(feature)
    departments.set(depCode, department)
  }

  places.push(...Array.from(departments.values()))
  cache.set(features, places)

  return places
}

// lower is better: exact, prefix, start of a word, anywhere
const rank = (place: Place, words: string, key: string) => {
  if (place.key === key) return 0
  if (place.key.startsWith(key)) return 1
  if (` ${place.words}`.includes(` ${words}`)) return 2
  if (place.key.includes(key)) return 3

  return undefined
}

export function searchPlaces(index: Place[][], query: string, limit = 8) {
  const words = normalize(query)
  const key = words.replace(/ /g, "")

  if (!key) return []

  const matches: { place: Place; rank: number }[] = []

  for (const places of index) {
    for (const place of places) {
      const isDepartment = place.kind === "department"
      const byCode = isDepartment && place.code.toLowerCase().startsWith(key)
      const byName = rank(place, words, key)
      const best = byCode ? (place.code.toLowerCase() === key ? 0 : 1) : byName

      // a department matching mid-word would only push communes out
      if (best === undefined || (isDepartment && best === 3)) continue

      matches.push({ place, rank: best })
    }
  }

  return matches
    .sort(
      (a, b) =>
        Number(a.place.kind === "commune") -
          Number(b.place.kind === "commune") ||
        a.rank - b.rank ||
        a.place.key.length - b.place.key.length ||
        a.place.name.localeCompare(b.place.name, "fr")
    )
    .slice(0, limit)
    .map(({ place }) => place)
}
