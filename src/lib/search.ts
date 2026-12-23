import type { CommuneGeoFeature } from "./types"

// normalised name: with spaces between words, and without any
type Named = { name: string; words: string; key: string }

export type Place = Named & {
  code: string
  depCode: string
  depName: string
  feature: CommuneGeoFeature
}

type Department = Named & { code: string; communes: Place[] }

export type RegionIndex = { communes: Place[]; departments: Department[] }

export type DepartmentGroup = Pick<Department, "code" | "name"> & {
  total: number
  communes: Place[]
  // communes listed neither here nor among the name matches
  hidden: number
}

export type SearchResults = {
  communes: Place[]
  departments: DepartmentGroup[]
}

const MAX_COMMUNES = 8
const MAX_PER_DEPARTMENT = 100
// when several departments match
const FEW_PER_DEPARTMENT = 5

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

const named = (name: string): Named => {
  const words = normalize(name)

  return { name, words, key: words.replace(/ /g, "") }
}

const byName = (a: Named, b: Named) => a.name.localeCompare(b.name, "fr")

const cache = new WeakMap<CommuneGeoFeature[], RegionIndex>()

// departments never span two regions, so each region is indexed on its own
export function indexRegion(features: CommuneGeoFeature[]): RegionIndex {
  const cached = cache.get(features)

  if (cached) return cached

  const departments = new Map<string, Department>()
  const communes: Place[] = []

  for (const feature of features) {
    const { com_code, com_name, dep_code, dep_name } = feature.properties
    const depCode = String(dep_code)
    const commune = {
      ...named(com_name),
      code: com_code,
      depCode,
      depName: dep_name,
      feature,
    }
    const department = departments.get(depCode) ?? {
      ...named(dep_name),
      code: depCode,
      communes: [],
    }

    communes.push(commune)
    department.communes.push(commune)
    departments.set(depCode, department)
  }

  const index = { communes, departments: Array.from(departments.values()) }

  for (const { communes } of index.departments) communes.sort(byName)

  cache.set(features, index)

  return index
}

// lower is better: exact, prefix, start of a word, anywhere
const rank = (place: Named, words: string, key: string) => {
  if (place.key === key) return 0
  if (place.key.startsWith(key)) return 1
  if (` ${place.words}`.includes(` ${words}`)) return 2
  if (place.key.includes(key)) return 3

  return undefined
}

// communes by name first, then the communes of the departments that match by
// code or by the start of their name; never the same commune twice
export function searchPlaces(
  index: RegionIndex[],
  query: string
): SearchResults {
  const words = normalize(query)
  const key = words.replace(/ /g, "")

  if (!key) return { communes: [], departments: [] }

  const matches: { place: Place; rank: number }[] = []

  for (const { communes } of index) {
    for (const place of communes) {
      const best = rank(place, words, key)

      if (best !== undefined) matches.push({ place, rank: best })
    }
  }

  const communes = matches
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.place.key.length - b.place.key.length ||
        byName(a.place, b.place)
    )
    .slice(0, MAX_COMMUNES)
    .map(({ place }) => place)

  const departments = index
    .flatMap(({ departments }) => departments)
    .filter(
      (department) =>
        department.key.startsWith(key) ||
        department.code.toLowerCase().startsWith(key)
    )
    .sort((a, b) => a.code.localeCompare(b.code))
  const limit = departments.length > 1 ? FEW_PER_DEPARTMENT : MAX_PER_DEPARTMENT

  return {
    communes,
    departments: departments
      .map(({ code, name, communes: all }) => {
        const others = all.filter((place) => !communes.includes(place))
        const shown = others.slice(0, limit)

        return {
          code,
          name,
          total: all.length,
          communes: shown,
          hidden: others.length - shown.length,
        }
      })
      .filter(({ communes }) => communes.length > 0),
  }
}
