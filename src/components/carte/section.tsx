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
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react"

import { Dialog } from "primereact/dialog"

import { Sidebar } from "./sidebar"
import { IoMenuOutline } from "react-icons/io5"
import Image from "next/image"
import { useResponsive } from "@/lib/utils"
import ReactLoading from "react-loading"
import { ScoreSelector } from "./scoreSelector"
import Carte, { Focus } from "./map"
import { Search } from "./search"
import { WeightsPanel } from "./weights"
import { boundsOf } from "@/lib/bounds"
import {
  DEFAULT_WEIGHTS,
  isDefaultWeights,
  weightedScores,
} from "@/lib/weights"
import { Place } from "@/lib/search"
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

// what is left to load: cumul comes first, being the default score
type Loads = { scores: ScoreType[]; regions: string[] }

const ALL: Loads = {
  scores: ["cumul", "local", "tourisme", "reseau"],
  regions: REGIONS,
}
const NONE: Loads = { scores: [], regions: [] }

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
  const [request, setRequest] = useState(ALL)
  const [failed, setFailed] = useState(NONE)
  const [selectedCommune, selectCommune] = useState<
    CommuneGeoFeature["properties"] | undefined
  >(undefined)

  const [focus, setFocus] = useState<Focus>()

  // custom weights replace the served "cumul" with one computed here
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS)
  // recolouring 35 000 communes must not hold back the slider
  const appliedWeights = useDeferredValue(weights)
  const customWeights = isDefaultWeights(appliedWeights)
    ? undefined
    : appliedWeights
  const { local, reseau, tourisme } = scores
  const combined = useMemo(
    () =>
      !isDefaultWeights(appliedWeights) && local && reseau && tourisme
        ? weightedScores({ local, reseau, tourisme }, appliedWeights)
        : undefined,
    [appliedWeights, local, reseau, tourisme]
  )
  const shownScores = combined ? { ...scores, cumul: combined } : scores

  const isSettled = (type: ScoreType) =>
    !!scores[type] || failed.scores.includes(type)
  const regionsPending = regions.length + failed.regions.length < REGIONS.length
  const isLoading = regionsPending || !isSettled(scoreType)

  // only once everything has settled: retrying restarts the loading effect,
  // which would abort anything still in flight
  const canRetry =
    !regionsPending &&
    ALL.scores.every(isSettled) &&
    failed.scores.length + failed.regions.length > 0

  const retry = () => {
    setRequest({
      scores: ALL.scores.filter((type) => failed.scores.includes(type)),
      regions: failed.regions,
    })
    setFailed(NONE)
  }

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

  const handleSelectPlace = useCallback(
    ({ kind, features }: Place) => {
      setFocus({ bounds: boundsOf(features), id: Date.now() })

      if (kind === "commune") handleSelectCommune(features[0].properties)
    },
    [handleSelectCommune]
  )

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const loadScores = async (type: ScoreType) => {
      try {
        const { data, source } = await fetchJSON<Besoin[]>(
          `/api/scores/${type}`,
          signal
        )
        if (signal.aborted) return

        setScores((scores) => ({ ...scores, [type]: buildScoreRecord(data) }))
        if (source) setSources((sources) => ({ ...sources, [type]: source }))
      } catch (err) {
        if (signal.aborted) return
        console.error(err)
        setFailed((f) => ({ ...f, scores: [...f.scores, type] }))
      }
    }

    const queue = [...request.regions]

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
          const failedId = id
          setFailed((f) => ({ ...f, regions: [...f.regions, failedId] }))
        }
      }
    }

    // fetch the first score alongside the geometry, then the others
    const [first, ...others] = request.scores

    if (first) {
      loadScores(first).then(() => Promise.all(others.map(loadScores)))
    }

    for (let i = 0; i < CONCURRENT_REGIONS; i++) loadRegions()

    return () => controller.abort()
  }, [request])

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
            scores={shownScores}
            customWeights={combined && customWeights}
            freshness={freshness}
            failedScores={failed.scores}
          />
        </div>
      </Dialog>

      {/* Static sidebar for desktop */}
      <div className="hidden md:w-80 lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-96 lg:flex-col">
        {/* Sidebar component, swap this element with another sidebar if you like */}
        <div className="h-full w-full rounded-none bg-white px-2 py-4 shadow-xl">
          <Sidebar
            selectedCommune={selectedCommune}
            scores={shownScores}
            customWeights={combined && customWeights}
            freshness={freshness}
            failedScores={failed.scores}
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

      {scoreType === "cumul" && (
        <div className="absolute right-3 top-[7.5rem] z-40 lg:right-4 lg:top-16">
          <WeightsPanel
            weights={weights}
            onChange={setWeights}
            disabled={!local || !reseau || !tourisme}
          />
        </div>
      )}

      {/* below the header and its selector on small screens */}
      <div className="absolute left-3 right-3 top-[4.5rem] z-50 sm:max-w-sm lg:left-[25rem] lg:right-auto lg:top-4 lg:w-72">
        <Search
          regions={regions}
          isLoadingRegions={regionsPending}
          onSelect={handleSelectPlace}
        />
      </div>

      <main>
        <Carte
          scores={shownScores[scoreType]}
          regions={regions}
          selectCommune={handleSelectCommune}
          selectedCommune={selectedCommune}
          focus={focus}
        />
      </main>

      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-14 z-50 flex justify-center lg:bottom-6"
      >
        {canRetry && (
          <div className="mx-3 flex items-center gap-x-3 rounded-2xl bg-white py-2 pl-4 pr-2 text-sm text-gray-700 shadow-xl">
            Une partie de la carte n’a pas pu être chargée.
            <button
              type="button"
              onClick={retry}
              className="pointer-events-auto shrink-0 rounded-full bg-tremor-brand-emphasis px-3 py-1.5 font-semibold text-white hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tremor-brand"
            >
              Réessayer
            </button>
          </div>
        )}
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
