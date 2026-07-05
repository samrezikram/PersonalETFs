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

const send = (client: WebSocket, message: PriceMessage) => {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(message))
  }
}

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
  send(client, { type: 'snapshot', prices: getSnapshot(), ts: Date.now() })
})

setInterval(() => {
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
