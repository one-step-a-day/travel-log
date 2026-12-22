// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

// Applies the saved theme, glass, motion and interface font choices before the
// first paint, so the app never flashes the defaults while it loads. It mirrors
// src/stores/appearanceStore.ts, which takes over once React mounts:
// "heroui-theme" holds "light", "dark" or "system" (following the OS), the glass
// and motion keys hold "off" when turned off, and "moongazer:ui:font" holds the
// interface font choice ("default", "system", or a family name). A classic
// script in public/ rather than an inline one, because the CSP allows only
// same-origin scripts.
try {
  const root = document.documentElement
  const saved = localStorage.getItem("heroui-theme")
  const dark = matchMedia("(prefers-color-scheme: dark)").matches
  const theme = saved === "light" || saved === "dark" ? saved : dark ? "dark" : "light"
  root.classList.add(theme)
  root.setAttribute("data-theme", theme)
  if (localStorage.getItem("moongazer:ui:glass") === "off") root.setAttribute("data-glass", "off")
  if (localStorage.getItem("moongazer:ui:motion") === "off") {
    root.setAttribute("data-reduce-motion", "true")
  }
  const font = localStorage.getItem("moongazer:ui:font")
  if (font && font !== "default") {
    const device =
      'system-ui,"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC","Source Han Sans SC",sans-serif'
    const name =
      font === "system"
        ? ""
        : font
            .replace(/["'\\{};<>]/g, "")
            .replace(/\s+/g, " ")
            .trim()
    root.style.setProperty("--font-sans", name ? `"${name}",${device}` : device)
  }
} catch {
  // Without storage the store applies the defaults once React loads.
}
