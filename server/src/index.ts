import cors from 'cors'
import express from 'express'
import { createServer } from 'http'
import { WebSocketServer, WebSocket } from 'ws'

type SymbolCode = 'BTCUSD' | 'ETHUSD' | 'SOLUSD' | 'AAPL' | 'TSLA'

type PriceState = {
  symbol: SymbolCode
  price: number
  ts: number
}

type PriceMessage =
  | { type: 'snapshot'; prices: PriceState[]; ts: number }
  | { type: 'price'; symbol: SymbolCode; price: number; ts: number }

const PORT = Number(process.env.PORT ?? 8080)
const SYMBOLS: SymbolCode[] = ['BTCUSD', 'ETHUSD', 'SOLUSD', 'AAPL', 'TSLA']

/**
 * Day 1 mental model: the server is intentionally boring.
 *
 * The mobile learning target is RxJS/WebSocket architecture, so this backend only
 * plays the role of "market data source." Keeping state in memory makes the data
 * flow visible:
 *
 * 1. REST snapshot answers "what is true right now?"
 * 2. WebSocket messages answer "what changed after I connected?"
 * 3. POST /price gives us a manual testing lever from the portal.
 *
 * Alpha mobile has real authenticated gateway services. This demo keeps only the
 * shape of that system: snapshot + live deltas + explicit message contracts.
 */
const prices = new Map<SymbolCode, PriceState>(
  [
    ['BTCUSD', 63500],
    ['ETHUSD', 3400],
    ['SOLUSD', 148],
    ['AAPL', 192],
    ['TSLA', 248],
  ].map(([symbol, price]) => [
    symbol as SymbolCode,
    { symbol: symbol as SymbolCode, price: price as number, ts: Date.now() },
  ])
)

const app = express()
app.use(cors({ origin: true }))
app.use(express.json())

const server = createServer(app)
const wss = new WebSocketServer({ server })

const getSnapshot = (): PriceState[] => Array.from(prices.values())

/**
 * Day 1 WebSocket baseline:
 *
 * A WebSocket server does not "return" data like REST. It pushes messages to any
 * connected client whose socket is open. This helper keeps that rule in one
 * place, so every broadcast path has the same readyState guard.
 */
const send = (client: WebSocket, message: PriceMessage) => {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(message))
  }
}

/**
 * Day 1 broadcast idea:
 *
 * This is the simplest possible fan-out model: one state change becomes one JSON
 * message sent to all connected consumers. Later, the mobile app treats these
 * messages as a stream and starts composing/filtering them with RxJS.
 */
const broadcast = (message: PriceMessage) => {
  wss.clients.forEach(client => send(client, message))
}

const updatePrice = (symbol: SymbolCode, nextPrice: number): PriceState => {
  const state = {
    symbol,
    price: Number(nextPrice.toFixed(4)),
    ts: Date.now(),
  }

  prices.set(symbol, state)
  broadcast({ type: 'price', ...state })

  return state
}

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/prices', (_req, res) => {
  res.json({ prices: getSnapshot(), ts: Date.now() })
})

/**
 * Day 1 REST control path:
 *
 * The portal uses this endpoint to create a known event on demand. That matters
 * for learning because random ticks are hard to reason about; a manual POST lets
 * you say "I changed AAPL" and then watch the exact update arrive in WebSocket,
 * RxJS services, and React screens.
 */
app.post('/price', (req, res) => {
  const { symbol, price, delta } = req.body as {
    symbol?: SymbolCode
    price?: number
    delta?: number
  }

  if (!symbol || !SYMBOLS.includes(symbol)) {
    res.status(400).json({ error: `symbol must be one of ${SYMBOLS.join(', ')}` })
    return
  }

  const current = prices.get(symbol)
  if (!current) {
    res.status(404).json({ error: 'symbol not found' })
    return
  }

  if (typeof price !== 'number' && typeof delta !== 'number') {
    res.status(400).json({ error: 'send numeric price or delta' })
    return
  }

  const nextPrice = typeof price === 'number' ? price : current.price + (delta as number)
  const next = updatePrice(symbol, nextPrice)
  res.json(next)
})

wss.on('connection', client => {
  /**
   * Day 1 cold-start rule:
   *
   * Always send the current snapshot first. If a mobile app only listened for
   * future deltas, it would render empty state until each symbol happened to
   * tick. Production systems often do this as REST snapshot + socket deltas; this
   * server also sends the snapshot on socket connect to make the flow obvious.
   */
  send(client, { type: 'snapshot', prices: getSnapshot(), ts: Date.now() })
})

setInterval(() => {
  /**
   * Day 1 fake market:
   *
   * This interval exists only to keep the stream alive without manual portal
   * input. The exact pricing math is unimportant; what matters is that mobile
   * receives frequent, small, timestamped events.
   */
  const symbol = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]
  const current = prices.get(symbol)

  if (!current) {
    return
  }

  const changePercent = (Math.random() - 0.5) * 0.006
  updatePrice(symbol, Math.max(0.01, current.price * (1 + changePercent)))
}, 1500)

server.listen(PORT, () => {
  console.log(`Price server listening on http://localhost:${PORT}`)
})
