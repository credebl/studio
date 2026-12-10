'use client'

import { JSX, useEffect } from 'react'
import { getActiveTheme, themeFaviconPath } from '@/lib/theme-assets'
import { getAppTitle } from '@/config/publicConfig'

export function FaviconUpdater(): JSX.Element | null {
  useEffect(() => {
    const updateFaviconAndTitle = (): void => {
      // Pick config from map or fallback
      const favicon = themeFaviconPath(getActiveTheme())
      const title = getAppTitle()

      document
        .querySelectorAll("link[rel~='icon']")
        .forEach((el) => el.remove())

      // Add new favicon
      const link = document.createElement('link')
      link.rel = 'icon'
      link.type = 'image/x-icon'
      link.href = favicon
      document.head.appendChild(link)

      document.title = title
    }

    updateFaviconAndTitle()

    const handleThemeChange = (): void => {
      updateFaviconAndTitle()
    }

    window.addEventListener('themeChanged', handleThemeChange)

    return (): void => {
      window.removeEventListener('themeChanged', handleThemeChange)
    }
  }, [])

  return null
}
