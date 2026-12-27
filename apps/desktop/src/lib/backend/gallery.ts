// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { listen, type UnlistenFn } from "@tauri-apps/api/event"
import {
  call,
  isNullableString,
  isNumber,
  isRecord,
  isStrings,
  protocolError,
} from "@/lib/backend/shared"
import { protocolUrl } from "@/lib/protocolUrl"

/** Whether a local icon library folder is connected for the originals. */
export type GalleryState = {
  connected: boolean
  library: string | null
  count: number
}

export function parseGalleryState(value: unknown): GalleryState | null {
  if (!isRecord(value)) return null
  const { connected, library, count } = value
  if (typeof connected !== "boolean" || !isNullableString(library) || !isNumber(count)) {
    return null
  }
  return { connected, library, count }
}

export async function galleryState(): Promise<GalleryState> {
  const value = await call("gallery_state")
  const state = parseGalleryState(value)
  if (!state) throw protocolError("gallery state")
  return state
}

/** Asks for an icon library folder and connects it; null when the user cancels. */
export async function galleryConnect(): Promise<GalleryState | null> {
  const value = await call("gallery_connect")
  if (value === null) return null
  const state = parseGalleryState(value)
  if (!state) throw protocolError("gallery state")
  return state
}

export type SavedOriginal = { path: string; bytes: number }

/** Saves one icon's original file where the user picks; null when cancelled. */
export async function gallerySaveOriginal(id: number): Promise<SavedOriginal | null> {
  const value = await call("gallery_save_original", { id })
  if (value === null) return null
  if (isRecord(value) && typeof value.path === "string" && isNumber(value.bytes)) {
    return { path: value.path, bytes: value.bytes }
  }
  throw protocolError("saved original")
}

export type GalleryExport = {
  dir: string
  saved: number
  missing: number
  failed: number
}

export type GalleryExportProgress = { done: number; total: number }

export function parseGalleryExport(value: unknown): GalleryExport | null {
  if (!isRecord(value)) return null
  const { dir, saved, missing, failed } = value
  if (typeof dir !== "string" || !isNumber(saved) || !isNumber(missing) || !isNumber(failed)) {
    return null
  }
  return { dir, saved, missing, failed }
}

function parseExportProgress(value: unknown): GalleryExportProgress | null {
  if (!isRecord(value) || !isNumber(value.done) || !isNumber(value.total)) return null
  return { done: value.done, total: value.total }
}

/** Saves many icons' original files into a folder the user picks, keeping folders. */
export async function gallerySaveOriginals(
  ids: readonly number[],
  onProgress?: (progress: GalleryExportProgress) => void,
): Promise<GalleryExport | null> {
  let unlisten: UnlistenFn | undefined
  try {
    if (onProgress) {
      unlisten = await listen<unknown>("gallery-export", event => {
        const progress = parseExportProgress(event.payload)
        if (progress) onProgress(progress)
      })
    }
    const value = await call("gallery_save_originals", { ids })
    if (value === null) return null
    const result = parseGalleryExport(value)
    if (!result) throw protocolError("saved originals")
    return result
  } finally {
    unlisten?.()
  }
}

/** One icon of the gallery, as the bundled index lists it. `id` is its place in the list. */
export type GalleryItem = {
  id: number
  name: string
  category: number
  sub: string
  kind: string
  region: string
  rarity: string
  gameId: string
  iconName: string
  width: number
  height: number
  bytes: number
  /** Relative to the library folder, `/` separated. */
  path: string
  source: number
  /** Filed on a rarity background plate. */
  bg: boolean
}

export type GalleryIndex = {
  /** Changes whenever the bundled pack does; used to cache thumbnails. */
  rev: string
  thumbSize: number
  categories: readonly string[]
  sources: readonly string[]
  items: readonly GalleryItem[]
}

function parseGalleryItem(value: unknown, id: number): GalleryItem {
  if (!Array.isArray(value) || value.length < 16) throw protocolError("gallery item")
  const [
    name,
    category,
    sub,
    kind,
    region,
    rarity,
    gameId,
    iconName,
    width,
    height,
    bytes,
    path,
    source,
    bg,
  ] = value
  if (
    typeof name !== "string" ||
    !isNumber(category) ||
    typeof sub !== "string" ||
    typeof kind !== "string" ||
    typeof region !== "string" ||
    typeof rarity !== "string" ||
    typeof gameId !== "string" ||
    typeof iconName !== "string" ||
    !isNumber(width) ||
    !isNumber(height) ||
    !isNumber(bytes) ||
    typeof path !== "string" ||
    !isNumber(source) ||
    (bg !== 0 && bg !== 1)
  ) {
    throw protocolError("gallery item")
  }
  return {
    id,
    name,
    category,
    sub,
    kind,
    region,
    rarity,
    gameId,
    iconName,
    width,
    height,
    bytes,
    path,
    source,
    bg: bg === 1,
  }
}

export function parseGalleryIndex(value: unknown): GalleryIndex {
  if (
    !isRecord(value) ||
    typeof value.rev !== "string" ||
    !isNumber(value.thumbSize) ||
    !isStrings(value.categories) ||
    !isStrings(value.sources) ||
    !Array.isArray(value.items)
  ) {
    throw protocolError("gallery index")
  }
  const items = value.items.map((item, id) => parseGalleryItem(item, id))
  return {
    rev: value.rev,
    thumbSize: value.thumbSize,
    categories: value.categories,
    sources: value.sources,
    items,
  }
}

let indexPromise: Promise<GalleryIndex> | undefined

/** The bundled index, read once over the gallery protocol. */
export function loadGalleryIndex(): Promise<GalleryIndex> {
  if (!indexPromise) {
    indexPromise = fetch(protocolUrl("gallery", "index"))
      .then(response => {
        if (!response.ok) throw new Error(`gallery index: HTTP ${response.status}`)
        return response.json() as Promise<unknown>
      })
      .then(parseGalleryIndex)
      .catch((error: unknown) => {
        indexPromise = undefined
        throw error
      })
  }
  return indexPromise
}

export function galleryThumbUrl(rev: string, id: number) {
  return protocolUrl("gallery", `t/${id}?v=${rev}`)
}

export function galleryOriginalUrl(rev: string, id: number) {
  return protocolUrl("gallery", `o/${id}?v=${rev}`)
}
