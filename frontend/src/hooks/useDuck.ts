import { useContext } from 'react'
import { DuckContext } from '../contexts/duckContext'

export function useDuck() {
  return useContext(DuckContext)
}
