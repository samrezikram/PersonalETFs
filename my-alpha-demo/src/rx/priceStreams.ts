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

const pricesSubject$ = new BehaviorSubject<PriceRecord>({})
let subscription: Subscription | undefined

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

const applyPrice = (record: PriceRecord, price: PriceState): PriceRecord => ({
  ...record,
  [price.symbol]: price,
})

export const priceRecord$ = pricesSubject$.pipe(shareReplay(1))

export const rawServerMessages$ = messages$.pipe(
  map(parseMessage),
  filter((message): message is ServerMessage => Boolean(message)),
  shareReplay(1)
)

export const symbolPrice$ = (symbol: SymbolCode) =>
  priceRecord$.pipe(
    map(record => record[symbol] ?? null),
    distinctUntilChanged((prev, next) => prev?.price === next?.price && prev?.ts === next?.ts)
  )

// combineLatest mirrors alpha's derived UI state: small source streams become one render-ready view model.
export const homePrices$ = combineLatest(SYMBOLS.map(symbol => symbolPrice$(symbol))).pipe(
  map(prices => prices.filter((price): price is PriceState => Boolean(price))),
  auditTime(250),
  shareReplay(1)
)

export const priceHistory$ = (symbol: SymbolCode) =>
  rawServerMessages$.pipe(
    filter((message): message is Extract<ServerMessage, { type: 'price' }> => {
      return message.type === 'price' && message.symbol === symbol
    }),
    scan<Extract<ServerMessage, { type: 'price' }>, PriceState[]>((history, message) => {
      return [{ symbol: message.symbol, price: message.price, ts: message.ts }, ...history].slice(0, 20)
    }, []),
    shareReplay(1)
  )

const seedFromRest = async () => {
  const response = await fetch(`${API_URL}/prices`)
  const data = (await response.json()) as { prices: PriceState[] }

  pricesSubject$.next(
    data.prices.reduce<PriceRecord>((record, price) => applyPrice(record, price), {})
  )
}

export const initializePriceStreams = () => {
  if (subscription) {
    return
  }

  void seedFromRest().catch(() => {
    // The socket snapshot will seed state when REST is unavailable during startup.
  })

  startSocket()

  subscription = rawServerMessages$.subscribe(message => {
    if (message.type === 'snapshot') {
      pricesSubject$.next(
        message.prices.reduce<PriceRecord>((record, price) => applyPrice(record, price), {})
      )
      return
    }

    pricesSubject$.next(applyPrice(pricesSubject$.getValue(), message))
  })
}
