"use client"

import { useCallback, useMemo } from "react"

import DeckGL from "@deck.gl/react"
import { GeoJsonLayer } from "@deck.gl/layers"
import { FlyToInterpolator, WebMercatorViewport } from "@deck.gl/core"

import MapGl, { NavigationControl } from "react-map-gl/maplibre"

import "maplibre-gl/dist/maplibre-gl.css"
import {
  CommuneGeoFeature,
  CommuneGeoProps,
  CommuneRegion,
  ScoreRecord,
} from "@/lib/types"
import { getScoreColor } from "@/lib/colors"
import type { Bounds } from "@/lib/bounds"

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

interface CarteProps {
  focus?: Focus
  scores?: ScoreRecord
  regions: CommuneRegion[]
  selectedCommune?: CommuneGeoProps | undefined
  selectCommune: (commune: CommuneGeoProps) => void
}

export default function Carte({
  scores,
  regions,
  selectCommune,
  focus,
}: CarteProps) {
  // deck.gl only moves when this changes: panning and zooming stay free
  const initialViewState = useMemo(
    () => (focus ? viewStateFor(focus) : INITIAL_VIEW_STATE),
    [focus]
  )

  // const [layers, setLayers] = useState<any[]>([])

  const handleClick = useCallback(
    (info: any) => {
      const commune = info.object as CommuneGeoFeature

      if (!commune) {
        return
      }

      selectCommune(commune.properties)
    },
    [selectCommune]
  )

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
          onClick: handleClick,
          updateTriggers: {
            getFillColor: [scores],
          },
        })
    )
  }, [regions, handleClick, scores])

  return (
    <>
      {/* explicit size: React 19 ignores the defaultProps that DeckGL sets */}
      <DeckGL
        width="100%"
        height="100%"
        initialViewState={initialViewState}
        controller={true}
        layers={layers}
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
