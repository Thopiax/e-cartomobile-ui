"use client"

import {
  DEFAULT_WEIGHTS,
  WEIGHTED_TYPES,
  Weights,
  isDefaultWeights,
} from "@/lib/weights"

const LABELS: Record<keyof Weights, string> = {
  local: "Local",
  reseau: "Réseau",
  tourisme: "Tourisme",
}

export const describeWeights = (weights: Weights) =>
  WEIGHTED_TYPES.map(
    (type) =>
      `${LABELS[type].toLowerCase()} ${weights[type].toLocaleString("fr-FR")}`
  ).join(", ")

export interface WeightsPanelProps {
  weights: Weights
  onChange: (weights: Weights) => void
  // the three scores are needed to combine them
  disabled: boolean
}

export const WeightsPanel: React.FC<WeightsPanelProps> = ({
  weights,
  onChange,
  disabled,
}) => {
  const isCustom = !isDefaultWeights(weights)

  return (
    <details className="group flex flex-col items-end">
      <summary className="ml-auto w-fit cursor-pointer list-none rounded-tremor-default border border-tremor-border bg-white px-3 py-2 text-sm text-gray-700 shadow-tremor-card hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tremor-brand-emphasis [&::-webkit-details-marker]:hidden">
        Pondération
        {isCustom && (
          <span className="font-semibold text-tremor-brand-emphasis">
            {" "}
            · personnalisée
          </span>
        )}
      </summary>

      <fieldset
        disabled={disabled}
        className="mt-1 w-64 rounded-tremor-default border border-tremor-border bg-white p-3 text-sm text-gray-700 shadow-tremor-dropdown"
      >
        <legend className="sr-only">
          Poids de chaque score dans le cumulé
        </legend>

        {WEIGHTED_TYPES.map((type) => (
          <label key={type} className="flex items-center gap-x-3 py-1">
            <span className="w-16">{LABELS[type]}</span>
            <input
              type="range"
              min={0}
              max={5}
              step={0.5}
              value={weights[type]}
              className="min-w-0 flex-1 accent-tremor-brand-emphasis"
              onChange={(event) => {
                const next = {
                  ...weights,
                  [type]: Number(event.target.value),
                }
                // the last weight above zero stays there
                if (WEIGHTED_TYPES.some((t) => next[t] > 0)) onChange(next)
              }}
            />
            <span className="w-6 text-right tabular-nums">
              {weights[type].toLocaleString("fr-FR")}
            </span>
          </label>
        ))}

        <p className="mt-2 text-xs text-gray-500">
          {disabled
            ? "Disponible une fois les trois scores chargés."
            : "Au moins un poids doit rester au-dessus de 0."}
        </p>

        <button
          type="button"
          disabled={!isCustom}
          onClick={() => onChange(DEFAULT_WEIGHTS)}
          className="mt-2 font-semibold text-tremor-brand-emphasis hover:underline disabled:font-normal disabled:text-gray-400 disabled:no-underline"
        >
          Réinitialiser
        </button>
      </fieldset>
    </details>
  )
}
