"use client"

import { useDeferredValue, useMemo, useState } from "react"

import { Combobox } from "@headlessui/react"
import { IoSearchOutline } from "react-icons/io5"

import { Place, indexRegion, searchPlaces } from "@/lib/search"
import { CommuneRegion } from "@/lib/types"

export interface SearchProps {
  regions: CommuneRegion[]
  isLoadingRegions: boolean
  onSelect: (place: Place) => void
}

export const Search: React.FC<SearchProps> = ({
  regions,
  isLoadingRegions,
  onSelect,
}) => {
  const [query, setQuery] = useState("")
  const [chosen, setChosen] = useState<Place | null>(null)

  // typing stays responsive while the 35 000 communes are being searched
  const deferredQuery = useDeferredValue(query)
  const index = useMemo(
    () => regions.map(({ features }) => indexRegion(features)),
    [regions]
  )
  const results = useMemo(
    () => searchPlaces(index, deferredQuery),
    [index, deferredQuery]
  )

  return (
    <Combobox
      value={chosen}
      nullable
      onChange={(place: Place | null) => {
        setChosen(place)
        if (place) onSelect(place)
      }}
    >
      <div className="relative">
        <IoSearchOutline
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
        />
        <Combobox.Input
          aria-label="Rechercher un département ou une commune"
          placeholder="Département ou commune"
          autoComplete="off"
          className="w-full rounded-tremor-default border border-tremor-border bg-white py-2 pl-10 pr-3 text-base text-gray-900 shadow-tremor-card placeholder:text-gray-500 focus:border-tremor-brand-emphasis focus:outline-none focus:ring-2 focus:ring-tremor-brand-muted lg:text-sm"
          displayValue={(place: Place | null) => place?.name ?? ""}
          onChange={(event) => setQuery(event.target.value)}
        />

        {query.trim() && (
          <Combobox.Options className="absolute mt-1 max-h-80 w-full overflow-auto rounded-tremor-default border border-tremor-border bg-white py-1 text-sm shadow-tremor-dropdown">
            {results.map((place) => (
              <Combobox.Option
                key={`${place.kind}-${place.code}`}
                value={place}
                className={({ active }) =>
                  `cursor-pointer px-3 py-2 ${active ? "bg-gray-100" : ""}`
                }
              >
                <span className="block font-medium text-gray-900">
                  {place.name}
                </span>
                <span className="block text-xs text-gray-500">
                  {place.kind === "department"
                    ? `Département ${place.code}`
                    : `${place.depName} (${place.depCode})`}
                </span>
              </Combobox.Option>
            ))}
            {results.length === 0 && (
              <li className="px-3 py-2 text-gray-600">Aucun résultat</li>
            )}
            {isLoadingRegions && (
              <li className="px-3 py-2 text-xs text-gray-500">
                La carte se charge encore : d’autres résultats peuvent
                apparaître.
              </li>
            )}
          </Combobox.Options>
        )}
      </div>
    </Combobox>
  )
}
