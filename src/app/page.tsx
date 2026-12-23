import * as React from "react"

import { CarteSection } from "@/components/carte/section"
import { fetchDataDate } from "@/lib/freshness"

// also set here, so that a failed date fetch at build time is retried
export const revalidate = 86400

export default async function Home() {
  return <CarteSection dataDate={await fetchDataDate()} />
}
