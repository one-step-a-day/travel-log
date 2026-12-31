// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { Button } from "@heroui/react"
import {
  BookOpen,
  CircleArrowUp,
  Database,
  FolderInput,
  FolderOpen,
  Gamepad2,
  Palette,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { PageHeader } from "@/components/PageHeader"
import { ROW_BUTTON, Row, Segments } from "@/components/SettingRow"
import { Switch } from "@/components/Switch"
import { lang, text } from "@/i18n"
import {
  type DataDir,
  getDataDir,
  moveDataDir,
  openDataDir,
  planDataDir,
  toBackendError,
} from "@/lib/backend"
import type { NumberStyle } from "@/lib/format"
import { WINDOWS } from "@/lib/platform"
import { type ThemeMode, useAppearanceStore } from "@/stores/appearanceStore"
import { useCaptureStore } from "@/stores/captureStore"
import { GUIDE_SETTINGS } from "@/stores/guideStore"
import { useRestartStore } from "@/stores/restartStore"
import { useWishStore } from "@/stores/wishStore"
import { AppFontRow } from "./AppFontRow"
import { CaptureMethodRows } from "./CaptureMethod"
import { ElevationSettings } from "./ElevationSettings"
import { GuideSettings } from "./GuideSettings"
import { LauncherSettings } from "./LauncherSettings"
import { FlashContext, Section } from "./parts"
import { ReportRow } from "./ReportRow"
import {
  AutoStartRow,
  CloseWindowRow,
  IconPrefetchRow,
  LanguageRow,
  NotifyRow,
  StartupRows,
  WishAutoReadRow,
  WishFilesRow,
} from "./rows"
import { type NavGroup, SettingsNav, useGroupNav } from "./SettingsNav"
import { AutoCheckRow } from "./updateRows"

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: "system", label: text.theme.system },
  { value: "light", label: text.theme.light },
  { value: "dark", label: text.theme.dark },
]

const NUMBER_STYLES: { value: NumberStyle; label: string }[] = [
  { value: "wan", label: text.settings.numberStyles.wan },
  { value: "kmb", label: text.settings.numberStyles.kmb },
]

type Group = NavGroup & { card: () => ReactNode; windows?: boolean }

/** The page's cards in order. A group's key is its card's link (`Section`'s `link`). */
const GROUPS = (
  [
    { key: "general", label: text.settings.general, icon: SlidersHorizontal, card: GeneralPanel },
    { key: "ui", label: text.settings.ui, icon: Palette, card: AppearancePanel },
    { key: GUIDE_SETTINGS, label: text.settings.guideSources, icon: BookOpen, card: GuideSettings },
    {
      key: "launcher",
      label: text.launcher.title,
      icon: Gamepad2,
      card: LauncherSettings,
      windows: true,
    },
    { key: "sync", label: text.settings.sync, icon: RefreshCw, card: SyncSection },
    {
      key: "ingame",
      label: text.ingame.settings.title,
      icon: Shield,
      card: ElevationSettings,
      windows: true,
    },
    { key: "wishes", label: text.wishes.settings.title, icon: Sparkles, card: WishSection },
    { key: "data", label: text.settings.data, icon: Database, card: DataPanel },
    {
      key: "updates",
      label: text.update.title,
      icon: CircleArrowUp,
      card: UpdatesPanel,
      windows: true,
    },
  ] satisfies Group[]
).filter(group => WINDOWS || !group.windows)

export function SettingsPage() {
  const page = useRef<HTMLDivElement>(null)
  const nav = useGroupNav(page, "general")
  return (
    <div ref={page} className="@container/settings mx-auto flex max-w-[1240px] flex-col gap-4 p-6">
      <PageHeader title={text.settings.title} />
      <div className="flex items-start gap-4">
        <SettingsNav
          label={text.settings.groups}
          groups={GROUPS}
          current={nav.current}
          onPick={nav.pick}
        />
        <FlashContext value={nav.flash}>
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {GROUPS.map(({ key, card: Card }) => (
              <Card key={key} />
            ))}
          </div>
        </FlashContext>
      </div>
    </div>
  )
}

/** The wishes page's settings. */
function WishSection() {
  const hideEmpty = useWishStore(s => s.hideEmpty)
  const hideNovice = useWishStore(s => s.hideNovice)
  const store = useWishStore.getState
  const t = text.wishes
  return (
    <Section title={t.settings.title} link="wishes">
      <WishAutoReadRow />
      <WishFilesRow />
      <Row title={t.display.hideEmpty} hint={t.settings.hideEmptyHint}>
        <Switch checked={hideEmpty} label={t.display.hideEmpty} onChange={store().setHideEmpty} />
      </Row>
      <Row title={t.display.hideNovice} hint={t.settings.hideNoviceHint}>
        <Switch
          checked={hideNovice}
          label={t.display.hideNovice}
          onChange={store().setHideNovice}
        />
      </Row>
    </Section>
  )
}

/** Auto sync's settings. */
function SyncSection() {
  const loaded = useCaptureStore(s => s.status !== null)
  const loadError = useCaptureStore(s => s.loadError)
  const store = useCaptureStore.getState
  return (
    <Section title={text.settings.sync} link="sync">
      <AutoStartRow />
      <Row
        title={text.settings.status}
        hint={text.settings.statusHint}
        error={loadError && text.withReason(text.settings.syncLoadFailed, loadError)}
      >
        <Button
          variant="outline"
          aria-label={text.settings.viewStatus}
          isDisabled={!loaded}
          onPress={() => store().setPanelOpen(true)}
          className={ROW_BUTTON}
        >
          {text.settings.view}
        </Button>
      </Row>
      {WINDOWS && <CaptureMethodRows />}
    </Section>
  )
}

function GeneralPanel() {
  return (
    <Section title={text.settings.general} link="general">
      <LanguageRow />
      <AppFontRow />
      {WINDOWS && <StartupRows />}
      <CloseWindowRow />
      <NotifyRow />
    </Section>
  )
}

function UpdatesPanel() {
  return (
    <Section title={text.update.title} link="updates">
      <AutoCheckRow />
    </Section>
  )
}

function moveFailed(e: unknown) {
  const error = toBackendError(e)
  return text.withReason(
    text.settings.moveFailed,
    text.settings.locationErrors.get(error.kind) ?? error.message,
  )
}

function DataPanel() {
  const [data, setData] = useState<DataDir | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getDataDir().then(setData, (e: unknown) => setError(toBackendError(e).message))
  }, [])
  // The default folder, or one picked in a dialog; then a restart moves the data there.
  const change = async (useDefault: boolean) => {
    setError(null)
    try {
      const plan = await planDataDir(useDefault)
      if (!plan) return
      const s = text.settings
      await useRestartStore.getState().ask(
        {
          title: useDefault ? s.resetTitle : s.moveTitle,
          body: [plan.existing ? s.switchTo(plan.dir) : s.moveTo(plan.dir), s.moveNote],
          run: () => moveDataDir(plan.dir).catch((e: unknown) => setError(moveFailed(e))),
        },
        true,
      )
    } catch (e) {
      setError(moveFailed(e))
    }
  }
  return (
    <Section title={text.settings.data} link="data">
      <Row title={text.settings.snapshots} hint={text.settings.snapshotsHint} />
      <IconPrefetchRow />
      <ReportRow />
      <Row
        title={text.settings.dataDir}
        path={data?.dir}
        hint={data && !data.movable ? text.settings.dataDirFixedHint : text.settings.dataDirHint}
        error={error}
      >
        <div className="flex flex-none gap-2">
          {data?.movable && !data.isDefault && (
            <Button variant="outline" onPress={() => void change(true)} className={ROW_BUTTON}>
              <RotateCcw aria-hidden className="m-0 size-[15px]" />
              {text.settings.resetDir}
            </Button>
          )}
          {data?.movable && (
            <Button variant="outline" onPress={() => void change(false)} className={ROW_BUTTON}>
              <FolderInput aria-hidden className="m-0 size-[15px]" />
              {text.settings.changeDir}
            </Button>
          )}
          <Button
            variant="outline"
            onPress={() => {
              setError(null)
              openDataDir().catch((e: unknown) =>
                setError(text.withReason(text.settings.openFailed, toBackendError(e).message)),
              )
            }}
            className={ROW_BUTTON}
          >
            <FolderOpen aria-hidden className="m-0 size-[15px]" />
            {text.settings.openDir}
          </Button>
        </div>
      </Row>
    </Section>
  )
}

function AppearancePanel() {
  const theme = useAppearanceStore(s => s.theme)
  const glass = useAppearanceStore(s => s.glass)
  const motion = useAppearanceStore(s => s.motion)
  const maskUid = useAppearanceStore(s => s.maskUid)
  const numbers = useAppearanceStore(s => s.numbers)
  const store = useAppearanceStore.getState
  return (
    <Section title={text.settings.ui} link="ui">
      <Segments
        label={text.settings.theme}
        value={theme}
        options={THEMES}
        onPick={(picked, from) => store().setTheme(picked, from)}
      />
      <Row title={text.settings.glass} hint={text.settings.glassHint}>
        <Switch checked={glass} label={text.settings.glass} onChange={on => store().setGlass(on)} />
      </Row>
      <Row title={text.settings.motion} hint={text.settings.motionHint}>
        <Switch
          checked={motion}
          label={text.settings.motion}
          onChange={on => store().setMotion(on)}
        />
      </Row>
      <Segments
        label={text.settings.numbers}
        value={numbers}
        options={NUMBER_STYLES}
        onPick={picked => store().setNumbers(picked)}
        disabledHint={lang === "en" ? text.settings.numbersEnglish : undefined}
      />
      <Row title={text.settings.maskUid} hint={text.settings.maskUidHint}>
        <Switch
          checked={maskUid}
          label={text.settings.maskUid}
          onChange={on => store().setMaskUid(on)}
        />
      </Row>
    </Section>
  )
}
