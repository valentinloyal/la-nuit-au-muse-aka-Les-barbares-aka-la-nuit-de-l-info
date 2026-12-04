export type PredictionStatus = 'open' | 'selected' | 'rejected'

export interface Prediction {
  id: string
  year: number
  theme: string
  title: string
  description: string
  author: string
  mine: boolean
  total_bid: number
  supporters: number
  my_bid: number
  status: PredictionStatus
  created_at: string
}

export interface Board {
  round: { year: number; starts_at: string; ends_at: string }
  themes: { id: string; label: string }[]
  predictions: Prediction[]
  winners: Prediction[]
}

export interface BidResult {
  prediction: Prediction
  balance: number
}

/** Nombre de propositions retenues par thème à chaque clôture. */
export const KEPT_PER_THEME = 2
/** Nombre maximal de propositions par visiteur et par année. */
export const PROPOSALS_PER_ROUND = 3

/** Classe les propositions d’un thème comme le fait la clôture : mise totale, puis ancienneté. */
export function ranked(predictions: Prediction[], theme: string) {
  return predictions
    .filter((prediction) => prediction.theme === theme)
    .sort((a, b) => b.total_bid - a.total_bid || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
}

/** Une proposition est en tête si elle fait partie des deux premières et a reçu au moins une mise. */
export function isLeading(prediction: Prediction, position: number) {
  return position < KEPT_PER_THEME && prediction.total_bid > 0
}
