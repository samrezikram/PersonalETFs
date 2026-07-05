import {
  BehaviorSubject,
  Subscription,
  auditTime,
  combineLatest,
  distinctUntilChanged,
  filter,
  map,
  scan,
  shareReplay,
} from 'rxjs'
import { API_URL } from '../config'
import { messages$, startSocket } from './socket'
import { PriceState, ServerMessage, SymbolCode, SYMBOLS } from './types'

type PriceRecord = Record<string, PriceState>

/**
 * Day 3 mental model: service-owned state.
 *
 * Screens should not each maintain their own copy of prices. The service owns
 * the latest dictionary, and every screen derives from the same source of truth.
 * This is the simplified equivalent of alpha mobile's state/bind service files.
 */
const pricesSubject$ = new BehaviorSubject<PriceRecord>({})
let subscription: Subscription | undefined

/**
 * Day 4 safety model: parse at the edge.
 *
 * WebSocket data arrives as untrusted JSON text. Before any UI code sees it, the
 * stream layer narrows it to the message contract this app understands. Invalid
 * messages become null and are filtered out below.
 */
const isServerMessage = (value: unknown): value is ServerMessage => {
  if (!value || typeof value !== 'object') {
    return false
  }

  return (value as { type?: unknown }).type === 'snapshot' || (value as { type?: unknown }).type === 'price'
}

const parseMessage = (event: MessageEvent): ServerMessage | null => {
  try {
    const parsed = JSON.parse(String(event.data)) as unknown
    return isServerMessage(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * Day 3 immutable update model:
 *
 * Every price update returns a new record object instead of mutating the old one.
 * That makes downstream distinctUntilChanged checks and React rendering easier
 * to reason about: a new state object means "the store advanced."
 */
const applyPrice = (record: PriceRecord, price: PriceState): PriceRecord => ({
  ...record,
  [price.symbol]: price,
})

export const priceRecord$ = pricesSubject$.pipe(shareReplay(1))

/**
 * Day 2 -> Day 3 bridge:
 *
 * rawServerMessages$ converts socket events into typed domain events once. This
 * prevents every screen from repeating JSON.parse/filter logic and matches the
 * alpha-mobile pattern of hiding transport details behind service streams.
 */
export const rawServerMessages$ = messages$.pipe(
  map(parseMessage),
  filter((message): message is ServerMessage => Boolean(message)),
  shareReplay(1)
)

/**
 * Day 4 operator model: derive a focused stream.
 *
 * A screen usually does not need the whole price dictionary. symbolPrice$ maps
 * the dictionary to one symbol, then distinctUntilChanged prevents duplicate
 * emissions from causing pointless React renders.
 */
export const symbolPrice$ = (symbol: SymbolCode) =>
  priceRecord$.pipe(
    map(record => record[symbol] ?? null),
    distinctUntilChanged((prev, next) => prev?.price === next?.price && prev?.ts === next?.ts)
  )

/**
 * Day 5 aggregation model:
 *
 * combineLatest turns five focused symbol streams into one list-ready stream.
 * auditTime caps UI update frequency, which matters when Burst +5 creates
 * several rapid events. The service still processes data; the UI renders at a
 * calmer cadence.
 */
export const homePrices$ = combineLatest(SYMBOLS.map(symbol => symbolPrice$(symbol))).pipe(
  map(prices => prices.filter((price): price is PriceState => Boolean(price))),
  auditTime(250),
  shareReplay(1)
)

export const priceHistory$ = (symbol: SymbolCode) =>
  rawServerMessages$.pipe(
    /**
     * Day 4 filter model:
     *
     * Detail screen only cares about one symbol. Filtering here keeps the screen
     * simple and makes the service responsible for stream selection.
     */
    filter((message): message is Extract<ServerMessage, { type: 'price' }> => {
      return message.type === 'price' && message.symbol === symbol
    }),
    /**
     * Day 5 scan model:
     *
     * scan is "reduce for streams that never end." A live WebSocket does not
     * complete, so reduce would never produce a useful value. scan emits the
     * rolling history after every matching tick.
     */
    scan<Extract<ServerMessage, { type: 'price' }>, PriceState[]>((history, message) => {
      return [{ symbol: message.symbol, price: message.price, ts: message.ts }, ...history].slice(0, 20)
    }, []),
    shareReplay(1)
  )

const seedFromRest = async () => {
  /**
   * Day 3 cold-start model:
   *
   * REST gives the current truth before live deltas apply. Without this seed,
   * the app would have to wait for future socket messages before rendering a
   * complete list.
   */
  const response = await fetch(`${API_URL}/prices`)
  const data = (await response.json()) as { prices: PriceState[] }

  pricesSubject$.next(
    data.prices.reduce<PriceRecord>((record, price) => applyPrice(record, price), {})
  )
}

export const initializePriceStreams = () => {
  if (subscription) {
    /**
     * Day 3 app-level subscription model:
     *
     * initializePriceStreams may be called by React more than once. This guard
     * keeps the app from creating duplicate socket subscriptions, similar to how
     * alpha keeps gateway subscriptions at the app/service layer.
     */
    return
  }

  void seedFromRest().catch(() => {
    // The socket snapshot will seed state when REST is unavailable during startup.
  })

  startSocket()

  subscription = rawServerMessages$.subscribe(message => {
    if (message.type === 'snapshot') {
      /**
       * Day 1 + Day 3 snapshot model:
       *
       * Snapshot replaces the whole dictionary because it represents complete
       * server truth at a point in time.
       */
      pricesSubject$.next(
        message.prices.reduce<PriceRecord>((record, price) => applyPrice(record, price), {})
      )
      return
    }

    /**
     * Day 3 delta model:
     *
     * A price message updates one symbol while preserving the rest of the record.
     * This is the basic "event builds state" pattern used throughout stream-heavy
     * apps.
     */
    pricesSubject$.next(applyPrice(pricesSubject$.getValue(), message))
  })
}
