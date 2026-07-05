import { BehaviorSubject, Observable, Subject, share, shareReplay } from 'rxjs'
import { WS_URL } from '../config'
import { ConnectionState } from './types'

const MAX_RECONNECT_MS = 10_000

// Day 2 note:
// This intentionally cold factory demonstrates the bug alpha avoids with service-owned streams:
// every subscribe opens a separate WebSocket. Keep it for learning, but do not use it in screens.
export const createColdSocketMessages$ = (url = WS_URL) =>
  new Observable<MessageEvent>(subscriber => {
    const ws = new WebSocket(url)

    ws.onmessage = event => subscriber.next(event)
    ws.onerror = event => subscriber.error(event)
    ws.onclose = () => subscriber.complete()

    return () => ws.close()
  })

const messageSubject$ = new Subject<MessageEvent>()
const connectionStateSubject$ = new BehaviorSubject<ConnectionState>('closed')

let ws: WebSocket | undefined
let reconnectAttempt = 0
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let started = false

const clearReconnectTimer = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = undefined
  }
}

const scheduleReconnect = () => {
  if (!started) {
    return
  }

  reconnectAttempt += 1
  const delay = Math.min(1000 * 2 ** (reconnectAttempt - 1), MAX_RECONNECT_MS)
  connectionStateSubject$.next('retrying')

  reconnectTimer = setTimeout(() => {
    connectSocket()
  }, delay)
}

function connectSocket() {
  clearReconnectTimer()
  connectionStateSubject$.next(reconnectAttempt === 0 ? 'connecting' : 'retrying')

  ws = new WebSocket(WS_URL)

  ws.onopen = () => {
    reconnectAttempt = 0
    connectionStateSubject$.next('open')
  }

  ws.onmessage = event => {
    messageSubject$.next(event)
  }

  ws.onerror = () => {
    connectionStateSubject$.next('retrying')
  }

  ws.onclose = () => {
    ws = undefined
    connectionStateSubject$.next('closed')
    scheduleReconnect()
  }
}

export const startSocket = () => {
  if (started) {
    return
  }

  started = true
  connectSocket()
}

export const stopSocket = () => {
  started = false
  clearReconnectTimer()
  ws?.close()
  ws = undefined
  connectionStateSubject$.next('closed')
}

// Hot/shared stream: alpha's WebSocket services expose one connection and many subscribers.
export const messages$ = messageSubject$.pipe(share())

export const connectionState$ = connectionStateSubject$.pipe(shareReplay(1))
