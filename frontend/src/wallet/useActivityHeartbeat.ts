import { useEffect, useRef, useState } from 'react'
import { ApiError, post } from '../api'
import { tabStorage } from '../storage'

const INTERVAL = 15_000

type Status = {
  active: boolean
  heartbeat_sequence: number
  rewarded_minutes: number
  seconds_to_reward: number | null
  heartbeat_interval_seconds?: number
}

type Presence = { seconds: number | null; reward: number; active: boolean }
const EMPTY: Presence = { seconds: null, reward: 0, active: false }

export function useActivityHeartbeat(
  userId: string | undefined, token: string | undefined, onReward: () => void,
): Presence {
  const latest = useRef({ token, userId, onReward })
  const [presence, setPresence] = useState<Presence & { userId?: string }>(EMPTY)

  useEffect(() => {
    latest.current = { token, userId, onReward }
  }, [token, userId, onReward])

  useEffect(() => {
    const initialToken = latest.current.token
    if (!userId || !initialToken) return

    const storageKey = `museum-activity:${userId}`
    const interruptedKey = `${storageKey}:interrupted`
    let hasLease = tabStorage.get(storageKey) !== null
    let id = tabStorage.get(storageKey) ?? crypto.randomUUID()
    let leaseToken = initialToken
    let status: Status | undefined
    let needsStop = tabStorage.get(interruptedKey) !== null
    let disposed = false
    let running = false
    let restarting = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let countdown: ReturnType<typeof setInterval> | undefined
    let rewardTimer: ReturnType<typeof setTimeout> | undefined

    function onlineAndVisible() {
      return navigator.onLine && document.visibilityState === 'visible'
    }

    function resetLease() {
      if (tabStorage.get(storageKey) === id) tabStorage.remove(storageKey)
      hasLease = false
      id = crypto.randomUUID()
      status = undefined
    }

    function request(action: 'start' | 'heartbeat' | 'stop') {
      const body = action === 'start'
        ? { session_id: id, page: 'site' }
        : action === 'heartbeat'
          ? { session_id: id, sequence: (status?.heartbeat_sequence ?? 0) + 1 }
          : { session_id: id }
      if (latest.current.userId === userId && latest.current.token) leaseToken = latest.current.token
      return post<Status>(`/activity/${action}`, leaseToken, body, {
        keepalive: action === 'stop',
      })
    }

    function display(next: Status, reward: number) {
      clearInterval(countdown)
      if (reward > 0) clearTimeout(rewardTimer)
      const seconds = next.seconds_to_reward ?? 60
      setPresence((current) => ({ userId, seconds, active: true,
        reward: reward || (current.userId === userId ? current.reward : 0) }))
      const received = performance.now()
      countdown = setInterval(() => {
        setPresence((current) => ({
          ...current, seconds: Math.max(0, seconds - Math.floor((performance.now() - received) / 1000)),
        }))
      }, 1000)
      if (reward > 0) {
        latest.current.onReward()
        rewardTimer = setTimeout(() => setPresence((current) => ({ ...current, reward: 0 })), 4000)
      }
    }

    async function stop() {
      if (!hasLease) return
      try {
        await request('stop')
      } catch (error) {
        if (!(error instanceof ApiError) || ![401, 404].includes(error.status)) throw error
      }
      resetLease()
    }

    async function tick() {
      if (running) {
        restarting = true
        return
      }
      running = true
      try {
        if (needsStop && navigator.onLine) {
          await stop()
          needsStop = false
          tabStorage.remove(interruptedKey)
        }
        if (disposed || !onlineAndVisible()) return
        const action = status ? 'heartbeat' : 'start'
        if (!status) {
          tabStorage.set(storageKey, id)
          hasLease = true
        }
        const next = await request(action)
        if (!next.active) {
          resetLease()
          return
        }
        const reward = status ? (next.rewarded_minutes - status.rewarded_minutes) * 10 : 0
        status = next
        if (!disposed && !needsStop) display(next, reward)
      } catch (error) {
        if (disposed) return
        if (error instanceof ApiError && ['activity_not_found', 'activity_inactive', 'activity_sequence_conflict'].includes(error.detail)) {
          resetLease()
        } else if (!(error instanceof ApiError) || error.status >= 500) {
          needsStop = true
          tabStorage.set(interruptedKey, '1')
        }
        clearInterval(countdown)
        setPresence((current) => ({ ...current, userId, active: false, seconds: null }))
      } finally {
        running = false
        if (disposed) {
          if (needsStop && navigator.onLine) void stop().then(() => tabStorage.remove(interruptedKey), () => undefined)
        } else if (restarting) {
          restarting = false
          void tick()
        } else if (onlineAndVisible()) {
          timer = setTimeout(() => void tick(), status?.heartbeat_interval_seconds ? status.heartbeat_interval_seconds * 1000 : INTERVAL)
        }
      }
    }

    function visibility() {
      clearTimeout(timer)
      if (!onlineAndVisible()) {
        needsStop = true
        tabStorage.set(interruptedKey, '1')
        clearInterval(countdown)
        setPresence((current) => ({ ...current, active: false }))
      }
      void tick()
    }

    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('offline', visibility)
    window.addEventListener('online', visibility)
    visibility()
    return () => {
      disposed = true
      clearTimeout(timer)
      clearTimeout(rewardTimer)
      clearInterval(countdown)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('offline', visibility)
      window.removeEventListener('online', visibility)
      queueMicrotask(() => {
        if (latest.current.userId === userId) return
        needsStop = true
        tabStorage.set(interruptedKey, '1')
        if (!running && navigator.onLine) void stop().then(() => tabStorage.remove(interruptedKey), () => undefined)
      })
    }
  }, [userId])

  return presence.userId === userId ? presence : EMPTY
}
