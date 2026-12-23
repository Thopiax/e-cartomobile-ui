"use client"

import { useEffect, useMemo, useState } from "react"

import DeckGL from "@deck.gl/react"
import { GeoJsonLayer, ScatterplotLayer } from "@deck.gl/layers"
import {
  FlyToInterpolator,
  Position,
  RGBAColor,
  WebMercatorViewport,
} from "@deck.gl/core"

import MapGl, { NavigationControl } from "react-map-gl/maplibre"

import "maplibre-gl/dist/maplibre-gl.css"
import { CommuneGeoFeature, CommuneRegion, ScoreRecord } from "@/lib/types"
import { getScoreColor } from "@/lib/colors"
import { Bounds, boundsOf } from "@/lib/bounds"

// view state starts with all of France centered
const INITIAL_VIEW_STATE = {
  latitude: 46.2276,
  longitude: 2.2137,
  zoom: 5,
  bearing: 0,
  pitch: 0,
}

// a search result to fly to; `id` changes each time, even for the same place
export type Focus = { bounds: Bounds; id: number }

// fits the bounds in the part of the window left free by the sidebar (384px
// from the lg breakpoint) and by the controls at the top
const viewStateFor = ({ bounds, id }: Focus) => {
  const { innerWidth: width, innerHeight: height } = window
  const isWide = width >= 1024

  const viewport = new WebMercatorViewport({
    width,
    height,
  }).fitBounds(bounds, {
    padding: {
      top: isWide ? 80 : 140,
      bottom: 80,
      left: isWide ? 424 : 40,
      right: 40,
    },
    maxZoom: 11,
  })
  // the deck.gl typings in use do not know what fitBounds returns
  const { longitude, latitude, zoom } = viewport as unknown as {
    longitude: number
    latitude: number
    zoom: number
  }

  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  return {
    ...INITIAL_VIEW_STATE,
    longitude,
    latitude,
    zoom,
    id,
    transitionDuration: isStill ? 0 : 1000,
    transitionInterpolator: new FlyToInterpolator(),
  }
}

// a dark line on a wider white one stands out on every score colour
const STROKES: { id: string; color: RGBAColor; width: number }[] = [
  { id: "halo", color: [255, 255, 255], width: 7 },
  { id: "line", color: [23, 45, 57], width: 3 },
]

// below this size in pixels, an outline would hide the colour of the commune:
// a ring around it shows where it is instead
const TINY = 36

// approximate diagonal in pixels, at the latitude of France
const sizeOf = (commune: CommuneGeoFeature, zoom: number) => {
  const [[west, south], [east, north]] = boundsOf(commune)

  return (
    (Math.hypot(east - west, (north - south) * 1.4) * 512 * 2 ** zoom) / 360
  )
}

const centerOf = (commune: CommuneGeoFeature): Position => {
  const [[west, south], [east, north]] = boundsOf(commune)

  return [(west + east) / 2, (south + north) / 2]
}

const layersFor = (commune: CommuneGeoFeature, isTiny: boolean) =>
  STROKES.map(({ id, color, width }) => {
    const stroke = {
      filled: false,
      stroked: true,
      getLineColor: color,
      getLineWidth: width,
      lineWidthUnits: "pixels",
    } as const

    return isTiny
      ? new ScatterplotLayer<CommuneGeoFeature>({
          ...stroke,
          id: `selection-ring-${id}`,
          data: [commune],
          getPosition: centerOf,
          getRadius: 20,
          radiusUnits: "pixels",
        })
      : new GeoJsonLayer<CommuneGeoFeature>({
          ...stroke,
          id: `selection-outline-${id}`,
          data: [commune],
          lineJointRounded: true,
        })
  })

interface CarteProps {
  focus?: Focus
  scores?: ScoreRecord
  regions: CommuneRegion[]
  selected?: CommuneGeoFeature
  onSelect: (commune: CommuneGeoFeature) => void
}

export default function Carte({
  scores,
  regions,
  selected,
  onSelect,
  focus,
}: CarteProps) {
  // deck.gl only moves when this changes: panning and zooming stay free
  const initialViewState = useMemo(
    () => (focus ? viewStateFor(focus) : INITIAL_VIEW_STATE),
    [focus]
  )

  // rounded up, so that zooming seldom renders
  const [zoom, setZoom] = useState(INITIAL_VIEW_STATE.zoom)

  // a move without a transition is not reported by onViewStateChange
  useEffect(() => setZoom(Math.ceil(initialViewState.zoom)), [initialViewState])

  // one layer per region: `data` stays the same array, so neither a new region
  // nor new scores re-tessellate the polygons already on screen
  const layers = useMemo(() => {
    const getFillColor = (feature: CommuneGeoFeature) =>
      getScoreColor(scores?.[feature.properties.com_code])

    return regions.map(
      ({ id, features }) =>
        new GeoJsonLayer<CommuneGeoFeature>({
          id: `communes-${id}`,
          data: features,
          opacity: 0.8,
          pickable: true,
          filled: true,
          stroked: true,
          getFillColor,
          getLineWidth: 50,
          autoHighlight: true,
          getLineColor: [255, 255, 255, 255],
          highlightColor: [255, 255, 255, 128],
          onClick: ({ object }: { object?: CommuneGeoFeature }) => {
            if (object) onSelect(object)
          },
          updateTriggers: {
            getFillColor: [scores],
          },
        })
    )
  }, [regions, onSelect, scores])

  const isTiny = !!selected && sizeOf(selected, zoom) < TINY
  const selectionLayers = useMemo(
    () => (selected ? layersFor(selected, isTiny) : []),
    [selected, isTiny]
  )

  return (
    <>
      {/* explicit size: React 19 ignores the defaultProps that DeckGL sets */}
      <DeckGL
        width="100%"
        height="100%"
        initialViewState={initialViewState}
        controller={true}
        layers={[...layers, ...selectionLayers]}
        onViewStateChange={({ viewState }: { viewState: { zoom: number } }) =>
          setZoom(Math.ceil(viewState.zoom))
        }
      >
        <MapGl
          style={{ width: "100%", height: "100%" }}
          mapStyle="https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"
          attributionControl={{}} // not MapLibre 5's default compact pill
        >
          <NavigationControl showCompass position="bottom-right" />
        </MapGl>
      </DeckGL>
    </>
  )
}
