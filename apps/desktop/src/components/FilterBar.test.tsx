// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { text } from "@/i18n"
import { FilterBar } from "./FilterBar"
import type { FilterOption } from "./filterOption"
import { fitting } from "./PickedFilters"

const option = (id: string, picked = false, count = 1): FilterOption => ({
  id,
  label: id,
  count,
  picked,
  onPress: () => {},
})

const bar = (options: FilterOption[], searched = false) =>
  renderToStaticMarkup(
    <FilterBar
      groups={[{ label: "FakeGroup", options }]}
      shown={1}
      total={3}
      format={(shown, total) => `shown ${shown} of ${total}`}
      searched={searched}
      onClear={() => {}}
    >
      {null}
    </FilterBar>,
  )

describe("FilterBar", () => {
  it("names each picked choice on the bar by its token and says how many there are", () => {
    const html = bar([{ ...option("FakeA", true), token: "FakeToken" }, option("FakeB")])
    expect(html).toContain(`aria-label="${text.filters.remove("FakeToken")}"`)
    expect(html).not.toContain(text.filters.remove("FakeB"))
    expect(html).toContain(text.filters.pickedCount(1))
  })

  it("has something to clear with a choice picked or a search, and nothing otherwise", () => {
    expect(bar([option("FakeA")])).toContain('aria-disabled="true"')
    expect(bar([option("FakeA")])).toContain(text.filters.unfiltered)
    expect(bar([option("FakeA", true)])).not.toContain("aria-disabled")
    expect(bar([option("FakeA")], true)).not.toContain("aria-disabled")
  })
})

describe("fitting", () => {
  it("shows them all when they fit, gaps included", () => {
    expect(fitting([50, 50], 106)).toEqual({ shown: 2, more: 0 })
    expect(fitting([], 0)).toEqual({ shown: 0, more: 0 })
  })

  it("leaves room for the number of those that do not fit", () => {
    expect(fitting([50, 50, 50], 148)).toEqual({ shown: 2, more: 1 })
    expect(fitting([50, 50, 50], 147)).toEqual({ shown: 1, more: 2 })
    expect(fitting([50, 50], 40)).toEqual({ shown: 0, more: 2 })
  })

  it("passes over those not drawn", () => {
    expect(fitting([0, 50, 50], 106)).toEqual({ shown: 2, more: 0 })
    expect(fitting([0, 50, 50], 100)).toEqual({ shown: 1, more: 1 })
  })
})
