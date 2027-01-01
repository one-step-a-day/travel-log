// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import iconUrl from "@logo/icon.png?url"
import { Activity, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
import navAboutIcon from "@/assets/brand/nav/nav_about.png?url"
import navArtifactsIcon from "@/assets/brand/nav/nav_artifacts.png?url"
import navBagstatIcon from "@/assets/brand/nav/nav_bagstat.png?url"
import navChallengesIcon from "@/assets/brand/nav/nav_challenges.png?url"
import navCharactersIcon from "@/assets/brand/nav/nav_characters.png?url"
import navCollectionIcon from "@/assets/brand/nav/nav_collection.png?url"
import navGalleryIcon from "@/assets/brand/nav/nav_gallery.png?url"
import navGearIcon from "@/assets/brand/nav/nav_gear.png?url"
import navHomeIcon from "@/assets/brand/nav/nav_home.png?url"
import navMaterialsIcon from "@/assets/brand/nav/nav_materials.png?url"
import navOverviewIcon from "@/assets/brand/nav/nav_overview.png?url"
import navPlannerIcon from "@/assets/brand/nav/nav_planner.png?url"
import navSettingsIcon from "@/assets/brand/nav/nav_settings.png?url"
import navWeaponsIcon from "@/assets/brand/nav/nav_weapons.png?url"
import navWishesIcon from "@/assets/brand/nav/nav_wishes.png?url"
import siteBettergiIcon from "@/assets/brand/sites/bettergi.png?url"
import siteKongyingIcon from "@/assets/brand/sites/kongying.png?url"
import siteMiyousheIcon from "@/assets/brand/sites/miyoushe.png?url"
import siteObservatoryIcon from "@/assets/brand/sites/observatory.png?url"
import siteOfficialIcon from "@/assets/brand/sites/official.png?url"
import siteSpineIcon from "@/assets/brand/sites/spine.png?url"
import siteStoryIcon from "@/assets/brand/sites/story.png?url"
import siteWikiIcon from "@/assets/brand/sites/wiki.png?url"
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { RollReset } from "@/components/RollingNumber"
import { Tag } from "@/components/Tag"
import { BetterGiLaunchToggle } from "@/features/launcher/BetterGiLaunchToggle"
import { GameLaunchButton } from "@/features/launcher/GameLaunchButton"
import { MessageCenter } from "@/features/messages/MessageCenter"
import { IconDownloadStrip } from "@/features/settings/IconDownloadStrip"
import { BetterGiPage } from "@/features/sites/BetterGiPage"
import { SitePage } from "@/features/sites/SitePage"
import { SyncShade } from "@/features/sync/SyncCard"
import { StaleDot } from "@/features/wishes/StaleWishes"
import { text } from "@/i18n"
import { type SiteLink, setWindowTitle } from "@/lib/backend"
import { cn } from "@/lib/cn"
import { motionAllowed } from "@/lib/motion"
import { WINDOWS } from "@/lib/platform"
import { navigate, type PageKey, useRoute } from "@/lib/route"
import { useAccountStore } from "@/stores/accountStore"
import { useUpdateStore } from "@/stores/updateStore"
import { PAGES, SITE_ITEMS } from "./route"
import { SidePanel } from "./SidePanel"

// Official menu glyphs extracted from the Paimon menu screenshot and the weapon /
// artifact badges, tinted by CSS mask. All menu items share the same icon style.
const NAV_BRAND_ICONS: Record<PageKey, string> = {
  home: navHomeIcon,
  overview: navOverviewIcon,
  characters: navCharactersIcon,
  weapons: navWeaponsIcon,
  artifacts: navArtifactsIcon,
  materials: navMaterialsIcon,
  bagstat: navBagstatIcon,
  challenges: navChallengesIcon,
  collection: navCollectionIcon,
  wishes: navWishesIcon,
  planner: navPlannerIcon,
  gear: navGearIcon,
  gallery: navGalleryIcon,
  settings: navSettingsIcon,
  about: navAboutIcon,
}

const SITE_ICONS: Record<SiteLink, string> = {
  official: siteOfficialIcon,
  observatory: siteObservatoryIcon,
  kongying: siteKongyingIcon,
  wiki: siteWikiIcon,
  miyoushe: siteMiyousheIcon,
  spine: siteSpineIcon,
  story: siteStoryIcon,
  bettergi: siteBettergiIcon,
}

/** How many pages stay mounted: the current one and the last ones visited. */
const KEEP_PAGES = 3

/** How long the outgoing page stays on screen: its transition in index.css. */
const LEAVE_MS = 420

type Props = { pages: Record<PageKey, ReactNode> }

function pageIndex(page: PageKey) {
  return PAGES.findIndex(p => p.key === page)
}

/**
 * Title bar on top, side menu on the left and the page on the right. The last
 * few pages visited stay mounted and are only hidden, so forms, progress and
 * scroll positions survive switching back; older ones are unmounted to free
 * their memory. A hidden page is frozen: its effects stop, so neither new data
 * nor its clocks redraw it, and it catches up when shown again.
 */
type Overlay = { kind: "site"; site: SiteLink } | { kind: "bettergi" }

export function AppShell({ pages }: Props) {
  const route = useRoute()
  const { page } = route
  const [overlayState, setOverlayState] = useState<(Overlay & { page: PageKey }) | null>(null)
  const overlay = overlayState && overlayState.page === page ? overlayState : null
  if (overlayState && overlayState.page !== page) setOverlayState(null)
  const setOverlay = (next: Overlay | null) =>
    setOverlayState(next === null ? null : { ...next, page })
  const index = pageIndex(page)
  // Mounted during render, not in an effect, so a first visit shows in the
  // same frame as the switch.
  // Most recent last. The outgoing page is the one before the current, so it
  // stays mounted while it fades out.
  const [mounted, setMounted] = useState<PageKey[]>(() => [page])
  if (mounted.at(-1) !== page) {
    setMounted([...mounted.filter(k => k !== page), page].slice(-KEEP_PAGES))
  }
  // The incoming page rises when the user moves down the menu, sinks when up.
  // The outgoing one stays on screen behind it while it drops back. When the
  // user goes back before it is gone, the two keep their order: swapping them
  // while both are half transparent made the view jump.
  const [entered, setEntered] = useState({ page, up: true })
  const [leaving, setLeaving] = useState<PageKey | null>(null)
  const [front, setFront] = useState(page)
  if (entered.page !== page) {
    setEntered({ page, up: index > pageIndex(entered.page) })
    setLeaving(motionAllowed() ? entered.page : null)
    if (page !== leaving) setFront(page)
  }
  // Numbers show another account's or snapshot's values at once rather than rolling to them.
  const rollReset = useAccountStore(s => `${s.shownAccount}:${s.shownSelected}`)
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(null), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [leaving])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TitleBar />
      <IconDownloadStrip />
      <div className="flex min-h-0 flex-1">
        {/* Only the menu scrolls in a short window; the account panel and launch button stay put. */}
        <nav
          aria-label={text.nav.label}
          data-side-rail=""
          className="glass flex w-44 flex-none flex-col overflow-hidden border-border border-r bg-surface px-2 py-2 [--glass-shadow:none]"
        >
          <div
            data-menu-scroll=""
            className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
          >
            <SideMenu page={page} overlay={overlay} onOverlay={setOverlay} />
          </div>
          <div className="min-h-1.5 flex-none" />
          <div className="flex-none">
            <SidePanel />
            {WINDOWS && <GameLaunchButton />}
            {WINDOWS && <BetterGiLaunchToggle />}
          </div>
        </nav>
        {/* Each page scrolls on its own and main clips, so a page sliding in
            never makes main overflow and flash a scrollbar. */}
        <main
          className={cn(
            "relative min-h-0 min-w-0 flex-1 overflow-clip",
            entered.up ? "[--page-shift:12px]" : "[--page-shift:-12px]",
          )}
        >
          <RollReset value={rollReset}>
            {PAGES.map(p =>
              mounted.includes(p.key) ? (
                <section
                  key={p.key}
                  data-page={p.key}
                  data-leaving={p.key === leaving || undefined}
                  hidden={overlay !== null || (p.key !== page && p.key !== leaving)}
                  inert={overlay !== null || p.key === leaving}
                  className={cn(
                    "h-full min-h-0 overflow-auto [scrollbar-gutter:stable]",
                    p.key === leaving ? "absolute inset-0" : "relative",
                    p.key === front ? "z-2" : "z-1",
                  )}
                >
                  <ErrorBoundary at={p.key === page ? route : undefined}>
                    <Activity
                      mode={
                        overlay === null && (p.key === page || p.key === leaving)
                          ? "visible"
                          : "hidden"
                      }
                    >
                      {pages[p.key]}
                    </Activity>
                  </ErrorBoundary>
                </section>
              ) : null,
            )}
          </RollReset>
          {overlay?.kind === "site" && (
            <section className="relative z-3 h-full min-h-0">
              <SitePage
                site={overlay.site}
                label={SITE_ITEMS.find(item => item.key === overlay.site)?.label ?? overlay.site}
                onClose={() => setOverlay(null)}
              />
            </section>
          )}
          {overlay?.kind === "bettergi" && (
            <section className="relative z-3 h-full min-h-0 overflow-hidden">
              <BetterGiPage />
            </section>
          )}
          <SyncShade />
        </main>
      </div>
    </div>
  )
}

/** The menu items, with one highlight that slides to the current page. */
function SideMenu({
  page,
  overlay,
  onOverlay,
}: {
  page: PageKey
  overlay: Overlay | null
  onOverlay: (overlay: Overlay | null) => void
}) {
  const items = useRef(new Map<string, HTMLButtonElement>())
  const menu = useRef<HTMLDivElement>(null)
  // Measured, since group labels and dividers make the rows uneven. Before
  // paint, so the highlight never shows at the old place. Offsets are from
  // this menu's own box.
  const [highlight, setHighlight] = useState<{ top: number; height: number } | null>(null)
  const [sitesOpen, setSitesOpen] = useState(false)
  useEffect(() => {
    if (overlay !== null) setSitesOpen(true)
  }, [overlay])
  const target = overlay
    ? overlay.kind === "site"
      ? `site:${overlay.site}`
      : "site:bettergi"
    : page
  useLayoutEffect(() => {
    if (!sitesOpen && target.startsWith("site:") && target !== "site:bettergi") {
      // The active site row is folded away: keep no ghost pill over the rows below.
      setHighlight(null)
      return
    }
    const item = items.current.get(target)
    if (!item) {
      setHighlight(null)
      return
    }
    const measure = () => setHighlight({ top: item.offsetTop, height: item.offsetHeight })
    measure()
    // The menu scrolls in a short window: keep the current row in view
    // without scrolling anything else.
    const box = item.closest<HTMLElement>("[data-menu-scroll]")
    if (box) {
      const top = item.offsetTop
      const bottom = top + item.offsetHeight
      if (top < box.scrollTop) box.scrollTop = top
      else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
    }
    const observer = new ResizeObserver(measure)
    observer.observe(item)
    // The rows also move without changing size, as the lowest windows close their gaps.
    if (menu.current) observer.observe(menu.current)
    return () => observer.disconnect()
  }, [target, sitesOpen])

  return (
    <div ref={menu} className="relative flex flex-col gap-0.5 [@media(max-height:645px)]:gap-0">
      {highlight && (
        <span
          aria-hidden
          className="mg-selection pointer-events-none absolute inset-x-0 top-0 rounded-[6px] bg-(--accent-soft) before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
          style={{ height: highlight.height, translate: `0 ${highlight.top}px` }}
        />
      )}
      {PAGES.map((p, i) => {
        const active = overlay === null && p.key === page
        const brandIcon = NAV_BRAND_ICONS[p.key]
        return (
          <div key={p.key} className="contents">
            {p.key === "settings" && (
              <SiteMenuSection
                open={sitesOpen}
                onToggle={() => setSitesOpen(open => !open)}
                overlay={overlay}
                onOverlay={onOverlay}
                register={(key, element) => {
                  if (element) items.current.set(key, element)
                  else items.current.delete(key)
                }}
              />
            )}
            {p.group && p.group !== PAGES[i - 1]?.group && (
              <span className="px-3 pt-1.5 pb-0 text-[12px] text-muted leading-4 tracking-[0.08em]">
                {p.group}
              </span>
            )}
            {p.divider && <span aria-hidden className="mx-3 my-1 h-px bg-(--separator)" />}
            <button
              ref={element => {
                if (element) items.current.set(p.key, element)
                else items.current.delete(p.key)
              }}
              type="button"
              onClick={() => {
                onOverlay(null)
                navigate(p.key)
              }}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-7 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[6px] px-3 text-left text-sm transition-colors motion-reduce:transition-none [@media(min-height:900px)]:h-8 [@media(min-height:1000px)]:h-9",
                active
                  ? "font-normal text-foreground"
                  : "text-muted hover:bg-default/60 hover:text-foreground",
              )}
            >
              <span
                className="brand-nav-icon"
                style={{ WebkitMaskImage: `url(${brandIcon})`, maskImage: `url(${brandIcon})` }}
                aria-hidden
              />
              {p.label}
              {p.tag && (
                <Tag small tone="warn" className="brand-nav-tag ml-auto">
                  {p.tag}
                </Tag>
              )}
              {p.key === "wishes" && <StaleDot />}
            </button>
            {p.key === "gear" && (
              <button
                ref={element => {
                  if (element) items.current.set("site:bettergi", element)
                  else items.current.delete("site:bettergi")
                }}
                type="button"
                onClick={() => onOverlay({ kind: "bettergi" })}
                title={text.nav.opensInApp}
                aria-current={overlay?.kind === "bettergi" ? "page" : undefined}
                className={cn(
                  "relative flex h-7 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[6px] px-3 text-left text-sm transition-colors motion-reduce:transition-none [@media(min-height:900px)]:h-8 [@media(min-height:1000px)]:h-9",
                  overlay?.kind === "bettergi"
                    ? "font-normal text-foreground"
                    : "text-muted hover:bg-default/60 hover:text-foreground",
                )}
              >
                <img
                  src={siteBettergiIcon}
                  alt=""
                  aria-hidden
                  className="size-4 flex-none rounded-[3px] object-contain"
                />
                {text.nav.siteBettergi}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** A collapsed group holding the in-app sites, so Settings and About stay in view. */
function SiteMenuSection({
  open,
  onToggle,
  overlay,
  onOverlay,
  register,
}: {
  open: boolean
  onToggle: () => void
  overlay: Overlay | null
  onOverlay: (overlay: Overlay | null) => void
  register: (key: string, element: HTMLButtonElement | null) => void
}) {
  const active = overlay?.kind === "site" && SITE_ITEMS.some(s => s.key === overlay.site)
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "flex h-7 cursor-pointer items-center gap-1 rounded-[6px] px-3 text-left text-[12px] leading-4 tracking-[0.08em] transition-colors hover:bg-default/60 hover:text-foreground motion-reduce:transition-none [@media(min-height:900px)]:h-8 [@media(min-height:1000px)]:h-9",
          active ? "text-foreground" : "text-muted",
        )}
      >
        <span aria-hidden className={cn("w-3 transition-transform", open && "rotate-90")}>
          ▸
        </span>
        {text.nav.commonSites}
      </button>
      {open && <SiteMenuLinks overlay={overlay} onOverlay={onOverlay} register={register} />}
    </>
  )
}

/** Map and reference sites; BetterGI opens its own in-app page. */
function SiteMenuLinks({
  overlay,
  onOverlay,
  register,
}: {
  overlay: Overlay | null
  onOverlay: (overlay: Overlay | null) => void
  register: (key: string, element: HTMLButtonElement | null) => void
}) {
  return (
    <>
      {SITE_ITEMS.map(s => {
        const icon = SITE_ICONS[s.key]
        const active = overlay?.kind === "site" && overlay.site === s.key
        return (
          <div key={s.key} className="contents">
            <button
              ref={element => register(`site:${s.key}`, element)}
              type="button"
              onClick={() => onOverlay({ kind: "site", site: s.key })}
              title={text.nav.opensInApp}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-7 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[6px] px-3 text-left text-sm transition-colors motion-reduce:transition-none [@media(min-height:900px)]:h-8 [@media(min-height:1000px)]:h-9",
                active
                  ? "font-normal text-foreground"
                  : "text-muted hover:bg-default/60 hover:text-foreground",
              )}
            >
              <img
                src={icon}
                alt=""
                aria-hidden
                className="size-4 flex-none rounded-[3px] object-contain"
              />
              {s.label}
            </button>
          </div>
        )
      })}
    </>
  )
}

/**
 * The window is frameless; tauri-plugin-decorum finds this element by its
 * data attribute and appends the minimize, maximize and close buttons.
 * Only elements that carry data-tauri-drag-region themselves drag the window,
 * so the icon and the label ignore the pointer.
 *
 * decorum looks for this element at DOMContentLoaded, before React renders,
 * so it also adds its own fixed drag strip (z-index 100) across the top. The
 * z-[101] keeps this bar and its buttons above that strip.
 */
function TitleBar() {
  const testBuild = useUpdateStore(s => s.info?.testBuild ?? false)
  // The window's own title too, which the taskbar shows.
  useEffect(() => {
    if (!testBuild) return
    const title = `${text.appName} ${text.testBuild}`
    document.title = title
    void setWindowTitle(title)
  }, [testBuild])
  // v12.9: decorum's three window buttons carry no names; label them for screen readers,
  // including if decorum appends them after this bar mounts.
  useEffect(() => {
    const header = document.querySelector("header[data-tauri-decorum-tb]")
    if (!header) return
    const label = () => {
      const names: [string, string][] = [
        ["decorum-tb-minimize", text.windowMinimize],
        ["decorum-tb-maximize", text.windowMaximize],
        ["decorum-tb-close", text.windowClose],
      ]
      for (const [id, name] of names) {
        const button = document.getElementById(id)
        if (!button) continue
        if (!button.getAttribute("aria-label")) button.setAttribute("aria-label", name)
        if (!button.getAttribute("title")) button.setAttribute("title", name)
      }
    }
    label()
    const observer = new MutationObserver(label)
    observer.observe(header, { childList: true })
    return () => observer.disconnect()
  }, [])
  return (
    <header
      data-tauri-decorum-tb=""
      className="glass relative z-[101] box-content flex h-8 flex-none items-stretch border-border border-b bg-surface [--glass-shadow:none]"
    >
      <div data-tauri-drag-region="" className="flex flex-1 items-center gap-2 px-3">
        <img
          src={iconUrl}
          alt=""
          width={16}
          height={16}
          className="pointer-events-none size-4 rounded"
        />
        <span className="pointer-events-none font-semibold text-xs tracking-[0.04em]">
          {text.appName}
        </span>
        <span aria-hidden className="brand-eyebrow">
          TRAVEL LOG
        </span>
        {/* Under the dev server, or in a test build, so neither is taken for a release. */}
        {(import.meta.env.DEV || testBuild) && (
          <span className="pointer-events-none rounded-[6px] border border-(--warn) px-1.5 text-(--warn) text-[10px] leading-4">
            {import.meta.env.DEV ? text.devBuild : text.testBuild}
          </span>
        )}
      </div>
      {/* The window controls are added after it, at the end of the bar. */}
      <MessageCenter />
    </header>
  )
}
