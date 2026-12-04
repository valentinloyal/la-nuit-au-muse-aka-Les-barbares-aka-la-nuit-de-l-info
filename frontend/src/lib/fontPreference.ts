import { useSyncExternalStore } from 'react'

const key = 'museum-external-fonts'
const listeners = new Set<() => void>()
let enabled = readPreference()

function readPreference() {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function subscribe(listener: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === key || event.key === null) {
      enabled = readPreference()
      listener()
    }
  }

  listeners.add(listener)
  window.addEventListener('storage', sync)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', sync)
  }
}

export function useExternalFonts() {
  return useSyncExternalStore(subscribe, () => enabled)
}

export function setExternalFonts(value: boolean) {
  enabled = value
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Le choix reste actif pendant la visite.
  }
  listeners.forEach((listener) => listener())
}
