"use client"

import { useRef } from "react"
import Image from "next/image"
import { ChartsSection } from "../charts"
import { isNil } from "lodash"
import { CommuneGeoProps, ScoreRecord, ScoreType } from "@/lib/types"
import { Card, Divider, Text, Metric, Subtitle, Title } from "@tremor/react"
import { getScoreClassname } from "@/lib/colors"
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

export const ChiffresGlobauxView = () => {
  return (
    <div className="flex w-full flex-col gap-y-2">
      <Title>Chiffres globaux</Title>
      <ChartsSection />
    </div>
  )
}

export const LinksView = () => {
  return (
    <div className="flex w-full flex-col gap-y-2">
      <div className="flex flex-col gap-y-2 text-sm font-semibold text-gray-500 text-opacity-80">
        <a
          href="https://dataforgood.notion.site/Description-de-la-m-thode-de-calcul-des-besoins-4bc7690c593a4f899dda99485df511b9?pvs=4"
          target="_blank"
          rel="noreferrer"
          className="hover:underline"
        >
          Méthodologie
        </a>

        <a
          href="https://github.com/Thopiax/batch11_e_cartomobile_ui"
          target="_blank"
          rel="noreferrer"
          className="hover:underline"
        >
          Code source (UI)
        </a>

        <a
          href="https://github.com/dataforgoodfr/batch11_e_cartomobile"
          target="_blank"
          rel="noreferrer"
          className="hover:underline"
        >
          Code source (Data)
        </a>

        <a
          href="https://www.dataforgood.fr/"
          target="_blank"
          rel="noreferrer"
          className="hover:underline"
        >
          Data For Good
        </a>

        <a
          href="https://www.latitudes.cc/"
          target="_blank"
          rel="noreferrer"
          className="hover:underline"
        >
          Latitudes
        </a>
      </div>
    </div>
  )
}

export const CommuneScore = ({
  score,
  isAvailable,
  label,
  text,
}: {
  score?: number
  isAvailable: boolean
  label: string
  text?: string
}) => {
  // 2 decimal places

  const formattedScore = isNil(score)
    ? "-"
    : `${new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
      }).format(score * 100)}%`

  return (
    <div className="flex flex-col items-start justify-start gap-y-2 py-1">
      <Subtitle>{label}</Subtitle>

      {isAvailable ? (
        <Metric className={getScoreClassname(score)}>{formattedScore}</Metric>
      ) : (
        <ReactLoading
          type="spinningBubbles"
          color={"gray"}
          height={32}
          width={32}
        />
      )}

      <Text className="text-sm text-opacity-80">{text}</Text>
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
  // a failed score shows "-" rather than a spinner that never stops
  const isAvailable = (type: ScoreType) =>
    !!scores[type] || failedScores.includes(type)

  const besoinLocal = scores.local?.[commune.com_code]
  const besoinReseau = scores.reseau?.[commune.com_code]
  const besoinTourisme = scores.tourisme?.[commune.com_code]
  const besoinCumul = scores.cumul?.[commune.com_code]

  return (
    <Card>
      <Title>{commune.com_name}</Title>
      <Subtitle>
        {commune.dep_name}, {commune.reg_name}
      </Subtitle>

      <Divider />
      <CommuneScore
        score={besoinCumul}
        isAvailable={isAvailable("cumul")}
        label="Besoin Cumulé"
        text={"Un score global pour la commune basé sur les 3 scores suivants"}
      />
      {customWeights && (
        <Text className="text-xs font-semibold text-tremor-brand-emphasis">
          Pondération personnalisée : {describeWeights(customWeights)}
        </Text>
      )}

      <Divider />
      <CommuneScore
        score={besoinLocal}
        isAvailable={isAvailable("local")}
        label="Besoin Local"
        text={"A destination des habitants de la commune"}
      />

      <Divider />
      <CommuneScore
        score={besoinReseau}
        isAvailable={isAvailable("reseau")}
        label="Besoin Reseau"
        text={"A destination des gens qui passent par la commune"}
      />

      <Divider />
      <CommuneScore
        score={besoinTourisme}
        isAvailable={isAvailable("tourisme")}
        label="Besoin Tourisme"
        text={"A destination des touristes"}
      />
    </Card>
  )
}

export const SelectCommunePlaceholder = () => {
  return (
    <Card>
      <Title>Sélectionnez une commune</Title>
      <Text className="text-sm text-opacity-80">
        Cliquez sur une commune pour afficher ses informations
      </Text>
    </Card>
  )
}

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
      className="flex h-full w-full flex-col items-center gap-2 overflow-y-scroll p-2 focus:outline-none"
    >
      <Image
        src="/static/image/logo.png"
        width={200}
        height={200}
        alt={"logo"}
        priority
        placeholder="empty"
        loading="eager"
        className="mb-4"
      />
      {selectedCommune ? (
        <CommuneSidebarView
          scores={scores}
          commune={selectedCommune}
          failedScores={failedScores}
          customWeights={customWeights}
        />
      ) : (
        <SelectCommunePlaceholder />
      )}

      {selectedCommune && (
        <button
          type="button"
          className="text-sm font-semibold text-tremor-brand-emphasis hover:underline"
          onClick={() => {
            onClear()
            // this button goes away: keep the keyboard focus in the panel
            panel.current?.focus()
          }}
        >
          Désélectionner
        </button>
      )}

      {freshness && <Text className="w-full px-1 text-xs">{freshness}</Text>}

      <Divider />
      <Divider />
      <LinksView />
    </div>
  )
}
