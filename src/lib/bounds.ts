import type { CommuneGeoFeature } from "./types"

export type Bounds = [[number, number], [number, number]]

// [[west, south], [east, north]] of Polygon and MultiPolygon features
export function boundsOf(features: CommuneGeoFeature[]): Bounds {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity

  const visit = (coordinates: any[]) => {
    if (typeof coordinates[0] !== "number") {
      for (const child of coordinates) visit(child)
      return
    }

    const [lng, lat] = coordinates

    west = Math.min(west, lng)
    south = Math.min(south, lat)
    east = Math.max(east, lng)
    north = Math.max(north, lat)
  }

  for (const { geometry } of features) visit(geometry.coordinates)

  return [
    [west, south],
    [east, north],
  ]
}
