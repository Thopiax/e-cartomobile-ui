import { ScoreType } from "@/lib/types"
import { Select, SelectItem } from "@tremor/react"
import { useCallback } from "react"

export interface ScoreSelectorProps {
  scoreType: ScoreType
  setScoreType: (type: ScoreType) => void
}

export const ScoreSelector: React.FC<ScoreSelectorProps> = ({
  scoreType,
  setScoreType,
}) => {
  const handleSelectScoreType = useCallback(
    (type: string) => {
      setScoreType(type as ScoreType)
    },
    [setScoreType]
  )

  return (
    <div className="max-w-sm space-y-6">
      <Select
        value={scoreType}
        onValueChange={handleSelectScoreType}
        // leaves room for the title on phones
        className="w-32 min-w-0 sm:w-40"
      >
        <SelectItem value={"cumul"}>Cumulé</SelectItem>
        <SelectItem value={"local"}>Local</SelectItem>
        <SelectItem value={"reseau"}>Réseau</SelectItem>
        <SelectItem value={"tourisme"}>Tourisme</SelectItem>
      </Select>
    </div>
  )
}
