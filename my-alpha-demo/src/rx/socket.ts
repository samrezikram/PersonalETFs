import { BehaviorSubject, Observable, Subject, share, shareReplay } from 'rxjs'
import { WS_URL } from '../config'
import { ConnectionState } from './types'

const MAX_RECONNECT_MS = 10_000

/**
 * Day 2 mental model: cold Observable means "work starts per subscriber."
 *
 * This factory is intentionally not used by the app. It demonstrates the bug:
 * if Home and Detail both subscribe to a cold socket Observable, each subscriber
 * creates a separate native WebSocket. That duplicates network connections and
 * makes reconnect/state ownership confusing.
 *
 * Alpha-style services avoid this by owning one connection and exposing shared
 * streams to the UI.
 */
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

/**
 * Day 2 hot stream mental model:
 *
 * The native WebSocket is owned by this module, not by a screen. Subjects are the
 * boundary between callback land and stream land:
 *
 * - WebSocket callbacks push events into Subjects.
 * - Other files consume Observables derived from those Subjects.
 *
 * That is the first architecture shift from raw WebSocket to RxJS service.
 */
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
    /**
     * Day 6 mental model: connection state is also data.
     *
     * Instead of only logging "socket opened," the service emits open/retrying/
     * closed states. Screens can render this exactly like prices.
     */
    reconnectAttempt = 0
    connectionStateSubject$.next('open')
  }

  ws.onmessage = event => {
    /**
     * Day 2 boundary:
     *
     * Keep parsing and domain decisions out of the socket layer. The socket
     * service only says "a message arrived." priceStreams.ts decides whether the
     * message is a snapshot, price update, or invalid payload.
     */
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

/**
 * Day 2 shared stream:
 *
 * `messages$` is hot because the WebSocket is already running outside the
 * subscriber. `share()` makes it safe for multiple consumers to observe the same
 * event source without each one causing new socket work.
 */
export const messages$ = messageSubject$.pipe(share())

export const connectionState$ = connectionStateSubject$.pipe(shareReplay(1))
