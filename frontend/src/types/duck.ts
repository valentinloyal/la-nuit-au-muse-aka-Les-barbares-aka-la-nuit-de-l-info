export type DuckMode = 'museum' | 'casino' | 'collection' | 'neutral'

export type DuckAnimationState = 'idle' | 'talking' | 'happy' | 'laughing' | 'angry' | 'surprised'
export type DuckReaction = Exclude<DuckAnimationState, 'idle' | 'talking'>

export type CasinoDuckEvent =
  | 'casino_entered'
  | 'game_started'
  | 'game_won'
  | 'game_lost'
  | 'game_draw'
  | 'insufficient_balance'
  | 'case_opened'
  | 'rare_event_unlocked'

export type FocusedEvent = { id: string; impact?: string | null; isFuture?: boolean }
export type DuckSpeech = { text: string; isFuture?: boolean; reaction?: DuckReaction }
export type DuckDialogue = DuckSpeech & { id: number }
