export type ChallengeStatus = 'not_started' | 'in_progress' | 'completed'

export const challengeLabels: Record<ChallengeStatus, string> = {
  not_started: 'À faire',
  in_progress: 'En cours',
  completed: 'Réalisé',
}

export interface Challenge {
  id: string
  name: string
  organizer?: string
  description: string
  solution?: string
  logo?: string
  banner?: string
  officialUrl?: string
  repositoryUrl?: string
  demoUrl?: string
  status: ChallengeStatus
  technologies?: string[]
  features?: string[]
}

export interface ChallengesConfig {
  challenges: Challenge[]
}
