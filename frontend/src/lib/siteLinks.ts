import { safeUrl } from '../collection/eventLinks'

export function localUrl(value?: string | null) {
  const path = value?.trim()
  if (!path || !/^\/(?!\/)/.test(path)) return undefined
  return Array.from(path).some((char) => char <= ' ' || char === '\\') ? undefined : path
}

export function imageUrl(value?: string | null) {
  return localUrl(value) ?? safeUrl(value)
}

export function emailUrl(value?: string | null) {
  const address = value?.trim()
  if (!address || !/^[\w.!#$%&'*+/=^{}|~-]+@[\w-]+(?:\.[\w-]+)+$/u.test(address)) return undefined
  return 'mailto:' + encodeURIComponent(address).replace('%40', '@')
}
