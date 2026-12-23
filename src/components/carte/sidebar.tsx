"use client"

import { useRef } from "react"
import Image from "next/image"
import { ChartsSection } from "../charts"
import { isNil } from "lodash"
import { CommuneGeoProps, ScoreRecord, ScoreType } from "@/lib/types"
import { Title } from "@tremor/react"
import { SCORE_BANDS, getScoreCss } from "@/lib/colors"
import { Weights } from "@/lib/weights"
import { describeWeights } from "./weights"
import ReactLoading from "react-loading"

export interface SidebarProps {
  scores: Partial<Record<ScoreType, ScoreRecord>>
  selectedCommune?: CommuneGeoProps
  onClear: () => void
  freshness?: string
  failedScores?: ScoreType[]
  customWeights?: Weights
}

const COMPONENTS: { type: ScoreType; label: string; text: string }[] = [
  {
    type: "local",
    label: "Besoin Local",
    text: "À destination des habitants de la commune",
  },
  {
    type: "reseau",
    label: "Besoin Réseau",
    text: "À destination des gens qui passent par la commune",
  },
  {
    type: "tourisme",
    label: "Besoin Tourisme",
    text: "À destination des touristes",
  },
]

const LINKS = [
  {
    label: "Méthodologie",
    href: "https://dataforgood.notion.site/Description-de-la-m-thode-de-calcul-des-besoins-4bc7690c593a4f899dda99485df511b9?pvs=4",
  },
  {
    label: "Code source (UI)",
    href: "https://github.com/Thopiax/batch11_e_cartomobile_ui",
  },
  {
    label: "Code source (Data)",
    href: "https://github.com/dataforgoodfr/batch11_e_cartomobile",
  },
  { label: "Data For Good", href: "https://www.dataforgood.fr/" },
  { label: "Latitudes", href: "https://www.latitudes.cc/" },
]

export const ChiffresGlobauxView = () => {
  return (
    <div className="flex w-full flex-col gap-y-2">
      <Title>Chiffres globaux</Title>
      <ChartsSection />
    </div>
  )
}

export const Brand = () => (
  <div className="flex items-center gap-x-2 text-sm font-semibold leading-6 text-tremor-brand-emphasis">
    <Image src="/static/image/logo.svg" width={32} height={32} alt="" />
    E-CARTOMOBILE
  </div>
)

export const LinksView = () => (
  <nav aria-label="Liens" className="flex flex-wrap gap-x-4">
    {LINKS.map(({ label, href }) => (
      <a
        key={href}
        href={href}
        target="_blank"
        rel="noreferrer"
        className="rounded-sm py-1 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-tremor-brand-emphasis"
      >
        {label}
      </a>
    ))}
  </nav>
)

const formatScore = (score: number) =>
  `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(score * 100)}%`

export const CommuneScore = ({
  score,
  isAvailable,
  label,
  text,
  isMain = false,
}: {
  score?: number
  isAvailable: boolean
  label: string
  text: string
  isMain?: boolean
}) => {
  const value = isNil(score) ? (
    <>
      <span aria-hidden="true">-</span>
      <span className="sr-only">non disponible</span>
    </>
  ) : (
    formatScore(score)
  )
  const spinnerSize = isMain ? 32 : 20

  return (
    <div>
      <div
        className={
          isMain ? "" : "flex h-5 items-center justify-between text-sm"
        }
      >
        <p className="text-sm font-medium text-gray-700">{label}</p>
        <div
          className={`font-semibold tabular-nums text-gray-900 ${
            isMain ? "flex h-11 items-center text-4xl tracking-tight" : ""
          }`}
        >
          {isAvailable ? (
            value
          ) : (
            <>
              <ReactLoading
                type="spinningBubbles"
                color={"gray"}
                height={spinnerSize}
                width={spinnerSize}
              />
              <span className="sr-only">Chargement</span>
            </>
          )}
        </div>
      </div>

      {/* same 0 to 100 scale as the legend; the value is written above */}
      <div
        aria-hidden="true"
        className={`mt-1 overflow-hidden rounded-full bg-gray-200 ${
          isMain ? "h-2.5" : "h-1.5"
        }`}
      >
        {!isNil(score) && (
          <div
            className="h-full"
            style={{
              width: `${score * 100}%`,
              backgroundColor: getScoreCss(score, 255),
            }}
          />
        )}
      </div>

      <p className="mt-1 text-xs text-gray-600">{text}</p>
    </div>
  )
}

export const CommuneSidebarView = ({
  commune,
  scores,
  failedScores = [],
  customWeights,
}: {
  commune: CommuneGeoProps
  scores: SidebarProps["scores"]
  failedScores?: ScoreType[]
  customWeights?: Weights
}) => {
  const propsFor = (type: ScoreType) => ({
    score: scores[type]?.[commune.com_code],
    // a failed score shows "-" rather than a spinner that never stops
    isAvailable: !!scores[type] || failedScores.includes(type),
  })

  return (
    <>
      <div>
        <CommuneScore
          {...propsFor("cumul")}
          isMain
          label="Besoin Cumulé"
          text="Un score global pour la commune basé sur les 3 scores suivants"
        />
        {customWeights && (
          <p className="mt-1 text-xs font-semibold text-tremor-brand-emphasis">
            Pondération personnalisée : {describeWeights(customWeights)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-y-4">
        {COMPONENTS.map(({ type, label, text }) => (
          <CommuneScore
            key={type}
            {...propsFor(type)}
            label={label}
            text={text}
          />
        ))}
      </div>
    </>
  )
}

const RANGES = SCORE_BANDS.map(({ max }, index) => ({
  from: (SCORE_BANDS[index - 1]?.max ?? 0) * 100,
  to: max * 100,
  color: getScoreCss(max),
}))

// drawn to scale, so that it lines up with the bars above it
export const Legend = () => (
  <section aria-label="Légende">
    <p className="text-xs font-medium text-gray-700">
      Couleurs de la carte, score en %
    </p>

    <p className="sr-only">
      Une couleur par tranche :{" "}
      {RANGES.map(({ from, to }) => `${from} à ${to} %`).join(", ")}.
    </p>
    <div aria-hidden="true">
      <div className="mt-2 flex h-3 gap-px overflow-hidden rounded-sm">
        {RANGES.map(({ from, to, color }) => (
          <div
            key={to}
            style={{ width: `${to - from}%`, backgroundColor: color }}
          />
        ))}
      </div>
      <div className="relative mt-1 h-4 text-xs tabular-nums text-gray-600">
        <span className="absolute left-0">0</span>
        {RANGES.map(({ to }) => (
          <span
            key={to}
            className={`absolute ${
              to === 100 ? "-translate-x-full" : "-translate-x-1/2"
            }`}
            style={{ left: `${to}%` }}
          >
            {to}
          </span>
        ))}
      </div>
    </div>

    <p className="mt-2 flex items-center gap-x-2 text-xs text-gray-600">
      <span
        aria-hidden="true"
        className="h-3 w-5 rounded-sm"
        style={{ backgroundColor: getScoreCss() }}
      />
      Aucune donnée
    </p>
  </section>
)

export const Sidebar: React.FC<SidebarProps> = ({
  scores,
  selectedCommune,
  onClear,
  freshness,
  failedScores,
  customWeights,
}) => {
  const panel = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={panel}
      tabIndex={-1}
      className="flex w-full flex-1 flex-col gap-y-6 focus:outline-none"
    >
      <div>
        <div className="flex items-baseline justify-between gap-x-4">
          <h2 className="min-w-0 break-words text-xl font-semibold leading-7 text-gray-900">
            {selectedCommune?.com_name ?? "Sélectionnez une commune"}
          </h2>
          {selectedCommune && (
            <button
              type="button"
              className="shrink-0 rounded-sm text-xs font-semibold text-tremor-brand-emphasis underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tremor-brand-emphasis"
              onClick={() => {
                onClear()
                // this button goes away: keep the keyboard focus in the panel
                panel.current?.focus()
              }}
            >
              Désélectionner
            </button>
          )}
        </div>
        <p className="mt-0.5 text-sm text-gray-600">
          {selectedCommune
            ? `${selectedCommune.dep_name}, ${selectedCommune.reg_name}`
            : "Recherchez une commune par son nom ou son département, ou cliquez sur la carte pour afficher ses informations."}
        </p>
      </div>

      {selectedCommune && (
        <CommuneSidebarView
          scores={scores}
          commune={selectedCommune}
          failedScores={failedScores}
          customWeights={customWeights}
        />
      )}

      <Legend />

      <footer className="mt-auto border-t border-gray-200 pt-3 text-xs text-gray-600">
        {freshness && <p className="mb-1">{freshness}</p>}
        <LinksView />
      </footer>
    </div>
  )
}
