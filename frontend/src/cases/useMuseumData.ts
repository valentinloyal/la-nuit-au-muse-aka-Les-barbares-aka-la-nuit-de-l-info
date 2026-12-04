import { useEffect, useState } from 'react'
import { api, ApiError } from '../api'

export function useMuseumData<T>(path: string | null, token?: string, revision = 0) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ path: string; token?: string; data?: T; error?: unknown }>()
  const retry = () => setAttempt((n) => n + 1)

  useEffect(() => {
    if (!path) return
    const request = new AbortController()
    api<T>(path, token, { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setState({ path, token, data })
      })
      .catch((error: unknown) => {
        if (!request.signal.aborted) setState({ path, token, error })
      })
    return () => request.abort()
  }, [path, token, revision, attempt])

  const current = state && state.path === path && state.token === token ? state : undefined
  return { data: current?.data, error: current?.error, previousData: state?.token === token ? state?.data : undefined, retry }
}

const messages: Record<string, string> = {
  case_not_found: 'Cette caisse est introuvable.',
  case_inactive: 'Cette caisse est désactivée.',
  case_complete: 'Vous avez terminé la collection de cette caisse.',
  case_quote_changed: 'Le prix ou le contenu a changé. Vérifiez les nouvelles conditions avant de confirmer.',
  invalid_case_configuration: 'Cette caisse est temporairement indisponible.',
  insufficient_balance: 'Votre solde est insuffisant.',
  idempotency_conflict: 'Cette demande correspond à une autre opération.',
  transaction_conflict: 'Une autre opération est en cours. Vous pouvez réessayer.',
  invalid_access_token: 'Reconnectez-vous pour accéder à votre compte.',
  wallet_not_found: 'Votre portefeuille est indisponible.',
  case_schema_unavailable: 'Les caisses et la collection ne sont pas encore disponibles sur ce serveur.',
  database_unavailable: 'Le musée ne peut pas accéder aux données pour le moment.',
  invalid_year_range: 'L’année de fin doit suivre l’année de début.',
  prediction_not_found: 'Cette proposition est introuvable.',
  prediction_closed: 'Les mises sont closes pour cette proposition. Rechargez la page pour voir la nouvelle année.',
  proposal_limit_reached: 'Vous avez déjà fait vos trois propositions pour cette année.',
  invalid_prediction: 'Vérifiez le thème, le titre (4 à 120 caractères) et la description (10 à 600 caractères).',
  prediction_schema_unavailable: 'L’agora n’est pas encore disponible sur ce serveur.',
}

export function museumError(error: unknown) {
  return error instanceof ApiError
    ? messages[error.detail] ?? 'La demande a échoué. Réessayez dans un instant.'
    : 'La connexion a été interrompue. Réessayez dans un instant.'
}
