// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { text } from "@/i18n"
import type { SiteLink } from "@/lib/backend"
import type { PageKey } from "@/lib/route"

/**
 * The side menu, in order. `group` starts a labelled group; `divider` puts a
 * line above the item; `tag` is a small label after the name.
 */
export const PAGES: {
  key: PageKey
  label: string
  group?: string
  divider?: true
  tag?: string
}[] = [
  { key: "home", label: text.nav.home },
  { key: "overview", label: text.nav.overview, group: text.nav.accountGroup },
  { key: "characters", label: text.nav.characters, group: text.nav.accountGroup },
  { key: "weapons", label: text.nav.weapons, group: text.nav.accountGroup },
  { key: "artifacts", label: text.nav.artifacts, group: text.nav.accountGroup },
  { key: "materials", label: text.nav.materials, group: text.nav.accountGroup },
  { key: "bagstat", label: text.nav.bagstat, group: text.nav.accountGroup },
  { key: "challenges", label: text.nav.challenges, group: text.nav.accountGroup },
  { key: "collection", label: text.nav.collection, group: text.nav.accountGroup },
  { key: "wishes", label: text.wishes.nav, group: text.nav.accountGroup },
  { key: "planner", label: text.nav.planner, group: text.nav.toolGroup },
  {
    key: "gear",
    label: text.nav.gear,
    group: text.nav.toolGroup,
    tag: text.gear.experimental.tag,
  },
  { key: "gallery", label: text.nav.gallery, group: text.nav.galleryGroup },
  { key: "settings", label: text.nav.settings, divider: true },
  { key: "about", label: text.nav.about },
]

/** Sites in the side menu, below the app's own pages and above Settings. */
export const SITE_ITEMS: {
  key: SiteLink
  label: string
  group: string
}[] = [
  {
    key: "bettergi",
    label: text.nav.siteBettergi,
    group: text.nav.toolGroup,
  },
  {
    key: "observatory",
    label: text.nav.siteObservatory,
    group: text.nav.mapGroup,
  },
  {
    key: "kongying",
    label: text.nav.siteKongying,
    group: text.nav.mapGroup,
  },
  {
    key: "official",
    label: text.nav.siteOfficial,
    group: text.nav.siteGroup,
  },
  {
    key: "spine",
    label: text.nav.siteSpine,
    group: text.nav.siteGroup,
  },
  {
    key: "story",
    label: text.nav.siteStory,
    group: text.nav.siteGroup,
  },
  {
    key: "wiki",
    label: text.nav.siteWiki,
    group: text.nav.siteGroup,
  },
  {
    key: "miyoushe",
    label: text.nav.siteMiyoushe,
    group: text.nav.siteGroup,
  },
]
