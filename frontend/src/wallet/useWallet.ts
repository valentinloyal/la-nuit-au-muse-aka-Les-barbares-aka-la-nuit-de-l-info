import { createContext, useContext } from 'react'

export type Balance = number | string
const emptyWallet = {
  token: undefined as string | undefined,
  userId: undefined as string | undefined,
  ready: true,
  balance: undefined as Balance | undefined,
  revision: 0,
  refresh: () => {},
}
export const WalletContext = createContext(emptyWallet)

export function useWallet() {
  return useContext(WalletContext)
}
