"use client"

import { Fragment, useDeferredValue, useMemo, useState } from "react"

import { Combobox } from "@headlessui/react"
import { IoSearchOutline } from "react-icons/io5"

import { Place, indexRegion, searchPlaces } from "@/lib/search"
import { CommuneGeoFeature, CommuneRegion } from "@/lib/types"

export interface SearchProps {
  regions: CommuneRegion[]
  isLoadingRegions: boolean
  selected?: CommuneGeoFeature
  // undefined once the field is emptied
  onSelect: (commune: CommuneGeoFeature | undefined) => void
}

const plural = (count: number) => (count > 1 ? "s" : "")

const CommuneOption = ({
  place,
  withDepartment = false,
}: {
  place: Place
  withDepartment?: boolean
}) => (
  <Combobox.Option
    value={place.feature}
    className={({ active }) =>
      `cursor-pointer px-3 py-2 ${active ? "bg-gray-100" : ""}`
    }
  >
    <span className="block font-medium text-gray-900">{place.name}</span>
    {withDepartment && (
      <span className="block text-xs text-gray-500">
        {place.depName} ({place.depCode})
      </span>
    )}
  </Combobox.Option>
)

export const Search: React.FC<SearchProps> = ({
  regions,
  isLoadingRegions,
  selected,
  onSelect,
}) => {
  const [query, setQuery] = useState("")

  // typing stays responsive while the 35 000 communes are being searched
  const deferredQuery = useDeferredValue(query)
  const index = useMemo(
    () => regions.map(({ features }) => indexRegion(features)),
    [regions]
  )
  const { communes, departments } = useMemo(
    () => searchPlaces(index, deferredQuery),
    [index, deferredQuery]
  )

  return (
    <Combobox
      value={selected ?? null}
      nullable
      onChange={(commune: CommuneGeoFeature | null) =>
        onSelect(commune ?? undefined)
      }
    >
      <div className="relative">
        <IoSearchOutline
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
        />
        <Combobox.Input
          aria-label="Rechercher une commune par son nom, ou par le nom ou le numéro de son département"
          placeholder="Commune ou département"
          autoComplete="off"
          className="w-full rounded-tremor-default border border-tremor-border bg-white py-2 pl-10 pr-3 text-base text-gray-900 shadow-tremor-card placeholder:text-gray-500 focus:border-tremor-brand-emphasis focus:outline-none focus:ring-2 focus:ring-tremor-brand-muted lg:text-sm"
          displayValue={(commune: CommuneGeoFeature | null) =>
            commune?.properties.com_name ?? ""
          }
          onChange={(event) => setQuery(event.target.value)}
        />

        {query.trim() && (
          <Combobox.Options className="absolute mt-1 max-h-80 w-full overflow-auto rounded-tremor-default border border-tremor-border bg-white py-1 text-sm shadow-tremor-dropdown">
            {/* new results start again from the first one */}
            <Fragment key={deferredQuery}>
              {communes.map((place) => (
                <CommuneOption key={place.code} place={place} withDepartment />
              ))}

              {departments.map(({ code, name, total, communes, hidden }) => (
                <li key={code} role="none">
                  <ul
                    role="group"
                    aria-labelledby={`departement-${code}`}
                    aria-describedby={hidden ? `autres-${code}` : undefined}
                  >
                    <li
                      id={`departement-${code}`}
                      role="presentation"
                      className="bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-600"
                    >
                      {name} ({code}) · {total.toLocaleString("fr-FR")} commune
                      {plural(total)}
                    </li>
                    {communes.map((place) => (
                      <CommuneOption key={place.code} place={place} />
                    ))}
                    {hidden > 0 && (
                      <li
                        id={`autres-${code}`}
                        role="presentation"
                        className="px-3 py-2 text-xs text-gray-600"
                      >
                        {hidden > 1
                          ? `${hidden.toLocaleString(
                              "fr-FR"
                            )} autres communes ne sont pas affichées`
                          : "1 autre commune n’est pas affichée"}
                        {" : tapez le nom d’une commune pour la trouver."}
                      </li>
                    )}
                  </ul>
                </li>
              ))}
            </Fragment>

            {communes.length + departments.length === 0 && (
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
