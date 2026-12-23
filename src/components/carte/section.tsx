"use client"

import {
  Besoin,
  CommuneGeoFeature,
  CommuneGeoJSON,
  CommuneGeoProps,
  CommuneRegion,
  ScoreRecord,
  ScoreType,
} from "@/lib/types"
import { useCallback, useEffect, useState } from "react"

import { Dialog } from "primereact/dialog"

import { Sidebar } from "./sidebar"
import { IoMenuOutline } from "react-icons/io5"
import Image from "next/image"
import { useResponsive } from "@/lib/utils"
import ReactLoading from "react-loading"
import { ScoreSelector } from "./scoreSelector"
import Carte from "./map"
import { buildScoreRecord } from "@/lib/prisma"
import REGIONS from "./regions.json"
import {
  SOURCE_HEADER,
  ScoreSource,
  ScoreSources,
  freshnessLabel,
} from "@/lib/freshness"

// const Carte = dynamic(() => import("./map"), { ssr: false })

const CONCURRENT_REGIONS = 4

type Scores = Partial<Record<ScoreType, ScoreRecord>>

const fetchJSON = async <T,>(url: string, signal: AbortSignal) => {
  const response = await fetch(url, { signal })

  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)

  const source = response.headers.get(SOURCE_HEADER) as ScoreSource | null

  return { data: (await response.json()) as T, source }
}

export interface CarteSectionProps {
  dataDate?: string
}

export const CarteSection: React.FC<CarteSectionProps> = ({ dataDate }) => {
  const { isMobile } = useResponsive()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [scoreType, setScoreType] = useState<ScoreType>("cumul")
  const [scores, setScores] = useState<Scores>({})
  const [sources, setSources] = useState<ScoreSources>({})

  const [regions, setRegions] = useState<CommuneRegion[]>([])
  const [pendingRegions, setPendingRegions] = useState(REGIONS.length)
  const [selectedCommune, selectCommune] = useState<
    CommuneGeoFeature["properties"] | undefined
  >(undefined)

  const isLoading = pendingRegions > 0 || !scores[scoreType]

  const handleSelectCommune = useCallback(
    (commune: CommuneGeoProps | undefined) => {
      selectCommune(commune)

      console.debug("CarteSection: handleSelectCommune", commune)

      if (isMobile) {
        setSidebarOpen(true)
      }
    },
    [isMobile, setSidebarOpen]
  )

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    // a failed score ends up empty, so that nothing waits for it forever
    const loadScores = async (type: ScoreType) => {
      const record = await fetchJSON<Besoin[]>(`/api/scores/${type}`, signal)
        .then(({ data, source }) => {
          if (source && !signal.aborted) {
            setSources((sources) => ({ ...sources, [type]: source }))
          }
          return buildScoreRecord(data)
        })
        .catch((err): ScoreRecord => {
          if (!signal.aborted) console.error(err)
          return {}
        })

      if (!signal.aborted) {
        setScores((scores) => ({ ...scores, [type]: record }))
      }
    }

    const queue = [...REGIONS]

    const loadRegions = async () => {
      for (let id = queue.shift(); id && !signal.aborted; id = queue.shift()) {
        try {
          const { data } = await fetchJSON<CommuneGeoJSON>(
            `/static/data/communes/${id}.json`,
            signal
          )
          const region = { id, features: data.features }

          setRegions((regions) => [...regions, region])
        } catch (err) {
          if (signal.aborted) return
          console.error(`Region ${id} failed to load`, err)
        }

        setPendingRegions((pending) => pending - 1)
      }
    }

    // cumul is the default score: fetch it first, alongside the geometry
    loadScores("cumul").then(() =>
      Promise.all(
        (["local", "tourisme", "reseau"] as const).map((type) =>
          loadScores(type)
        )
      )
    )

    for (let i = 0; i < CONCURRENT_REGIONS; i++) loadRegions()

    return () => controller.abort()
  }, [])

  const freshness = freshnessLabel(sources, dataDate)

  return (
    <div>
      <Dialog
        visible={sidebarOpen}
        className="z-50 lg:hidden"
        onHide={() => setSidebarOpen(false)}
        position={"left"}
      >
        <div className="w-full pt-10">
          <Sidebar
            selectedCommune={selectedCommune}
            scores={scores}
            freshness={freshness}
          />
        </div>
      </Dialog>

      {/* Static sidebar for desktop */}
      <div className="hidden md:w-80 lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-96 lg:flex-col">
        {/* Sidebar component, swap this element with another sidebar if you like */}
        <div className="h-full w-full rounded-none bg-white px-2 py-4 shadow-xl">
          <Sidebar
            selectedCommune={selectedCommune}
            scores={scores}
            freshness={freshness}
          />
        </div>
      </div>

      <div className="sticky top-0 z-50 flex items-center gap-x-6 bg-white px-4 py-4 shadow-xl sm:px-6 lg:hidden">
        <button
          type="button"
          className="-m-2.5 p-2.5 text-gray-700 lg:hidden"
          onClick={() => setSidebarOpen(true)}
        >
          <span className="sr-only">Open sidebar</span>
          <IoMenuOutline className="h-6 w-6" aria-hidden="true" />
        </button>
        <div className="flex flex-1 items-center gap-x-2 text-tremor-brand-emphasis">
          <Image
            src="/static/image/logo.svg"
            className="fill-current"
            width={32}
            height={32}
            alt="tiny-logo"
          />
          <div className="flex-1 text-sm font-semibold leading-6 text-tremor-brand-emphasis">
            E-CARTOMOBILE
          </div>
        </div>
      </div>

      <div className="absolute right-0 top-0 z-50 p-3 lg:p-4">
        <ScoreSelector setScoreType={setScoreType} scoreType={scoreType} />
      </div>

      <main>
        <Carte
          scores={scores[scoreType]}
          regions={regions}
          selectCommune={handleSelectCommune}
          selectedCommune={selectedCommune}
        />
      </main>

      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center"
      >
        {isLoading && (
          <div className="flex items-center gap-x-2 rounded-full bg-white px-4 py-2 text-sm text-gray-600 shadow-xl">
            <ReactLoading
              type="spinningBubbles"
              color={"gray"}
              height={20}
              width={20}
            />
            Chargement de la carte…
          </div>
        )}
      </div>
    </div>
  )
}
