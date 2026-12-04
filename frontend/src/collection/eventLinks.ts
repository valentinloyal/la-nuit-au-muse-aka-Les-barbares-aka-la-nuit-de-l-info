import type { Json } from '../cases/types'

export function safeUrl(value: string | null | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
      return url.href
    }
  } catch {
    // Relative and malformed values are not external links.
  }
  return undefined
}

export function resourceEntries(value: Json, label?: string): { label: string; url?: string }[] {
  if (typeof value === 'string') {
    const url = safeUrl(value)
    return [{ label: url ? label ?? new URL(url).hostname : value, url }]
  }
  if (Array.isArray(value)) return value.flatMap((item) => resourceEntries(item, label))
  if (!value || typeof value !== 'object') return []
  const title = typeof value.title === 'string' ? value.title : label
  const link = [value.url, value.link, value.href].find((item) => typeof item === 'string')
  if (typeof link === 'string') return resourceEntries(link, title)
  return Object.entries(value).flatMap(([key, item]) => resourceEntries(item, key))
}
