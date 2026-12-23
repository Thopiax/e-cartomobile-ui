import useBreakpoint from "use-breakpoint"

// desktop is Tailwind's lg, from which the sidebar sits beside the map
const BREAKPOINTS = { mobile: 0, tablet: 768, desktop: 1024 }

export const useResponsive = () => {
  const { breakpoint } = useBreakpoint(BREAKPOINTS)

  const isMobile = breakpoint === "mobile"
  const isTablet = breakpoint === "tablet"
  const isDesktop = breakpoint === "desktop"

  return { isMobile, isTablet, isDesktop }
}
