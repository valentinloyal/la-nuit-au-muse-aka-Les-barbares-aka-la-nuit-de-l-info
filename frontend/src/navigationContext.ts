import { createContext } from 'react'

export const NavigationContext = createContext<((to: string) => void) | null>(null)
