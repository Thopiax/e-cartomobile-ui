"use client"

import { useCallback, useMemo } from "react"

import DeckGL from "@deck.gl/react"
import { GeoJsonLayer } from "@deck.gl/layers"

import MapGl, { NavigationControl } from "react-map-gl/maplibre"

import "maplibre-gl/dist/maplibre-gl.css"
import {
  CommuneGeoFeature,
  CommuneGeoProps,
  CommuneRegion,
  ScoreRecord,
} from "@/lib/types"
import { getScoreColor } from "@/lib/colors"

// view state starts with all of France centered
const INITIAL_VIEW_STATE = {
  latitude: 46.2276,
  longitude: 2.2137,
  zoom: 5,
  bearing: 0,
  pitch: 0,
}

interface CarteProps {
  scores?: ScoreRecord
  regions: CommuneRegion[]
  selectedCommune?: CommuneGeoProps | undefined
  selectCommune: (commune: CommuneGeoProps) => void
}

export default function Carte({ scores, regions, selectCommune }: CarteProps) {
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
        initialViewState={INITIAL_VIEW_STATE}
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
