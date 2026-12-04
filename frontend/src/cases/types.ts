import type { Balance } from '../wallet/useWallet'

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const
export const CATEGORIES = ['Technologie', 'Sciences', 'Culture'] as const
export type Rarity = typeof RARITIES[number]
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export interface EventRecord {
  id: string
  title: string
  year: number
  category: string
  rarity: Rarity
  image_url: string | null
  is_future: boolean
  description: string | null
  impact: string | null
  sources: Json
  additional_info: Json
}

export interface CollectionEvent extends EventRecord {
  unlocked_at: string | null
  obtained_from: string | null
  origin_name: string | null
}

export interface Progress {
  unlocked: number
  total: number
}

export interface CaseArtwork {
  id: string
  name: string
  image_url: string | null
  accent_color: string
}

export interface Odds {
  rarity: Rarity
  weight: number
  available: number
  unlocked: number
  total: number
  probability: number
}

export interface MuseumCase extends CaseArtwork, Progress {
  description: string
  price: Balance
  is_active: boolean
  effective_total: number
  remaining: number
  odds: Odds[]
  quote: string
}

export interface Opening {
  opening_id: string
  case_id: string
  case: CaseArtwork
  price_paid: Balance
  balance: Balance
  event: EventRecord
  rarity_at_opening: Rarity
  created_at: string
  collection: Progress
}

export interface CollectionStats extends Progress {
  historical: number
  future: number
  by_category: Record<string, number>
  by_rarity: Record<string, number>
  recent: CollectionEvent[]
}

export interface Page<T> {
  items: T[]
  total: number
}

export const RARITY_COLORS = {
  common: '#9CA3AF', uncommon: '#22C55E', rare: '#3B82F6',
  epic: '#A855F7', legendary: '#F59E0B', mythic: '#EF4444',
} as const

export const rarityLabels = {
  common: 'Commune', uncommon: 'Peu commune', rare: 'Rare',
  epic: 'Épique', legendary: 'Légendaire', mythic: 'Mythique',
}
