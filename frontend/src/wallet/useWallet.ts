import { createContext, useContext } from 'react'

export type Balance = number | string
export type Presence = { seconds: number | null; reward: number; active: boolean }
const emptyWallet = {
  token: undefined as string | undefined,
  userId: undefined as string | undefined,
  ready: true,
  balance: undefined as Balance | undefined,
  revision: 0,
  refresh: () => {},
}
export const WalletContext = createContext<typeof emptyWallet & { presence?: Presence }>(emptyWallet)

export function useWallet() {
  return useContext(WalletContext)
}
