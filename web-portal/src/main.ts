type SymbolCode = 'BTCUSD' | 'ETHUSD' | 'SOLUSD' | 'AAPL' | 'TSLA'

const API_URL = 'http://localhost:8080'
const WS_URL = 'ws://localhost:8080'
const symbols: SymbolCode[] = ['BTCUSD', 'ETHUSD', 'SOLUSD', 'AAPL', 'TSLA']

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('missing app root')
}

app.innerHTML = `
  <section class="shell">
    <h1>Price Control Portal</h1>
    <form id="price-form">
      <label>
        Symbol
        <select id="symbol">
          ${symbols.map(symbol => `<option value="${symbol}">${symbol}</option>`).join('')}
        </select>
      </label>
      <label>
        Price
        <input id="price" type="number" step="0.0001" placeholder="Set absolute price" />
      </label>
      <label>
        Delta
        <input id="delta" type="number" step="0.0001" placeholder="Or add delta" />
      </label>
      <button type="submit">Send Update</button>
      <button id="burst" type="button">Burst +5</button>
    </form>
    <pre id="log"></pre>
  </section>
`

const style = document.createElement('style')
style.textContent = `
  body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f6f7f9; color: #17202a; }
  .shell { max-width: 760px; margin: 32px auto; padding: 24px; }
  form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: end; }
  label { display: grid; gap: 6px; font-weight: 600; }
  input, select, button { min-height: 40px; border: 1px solid #c8d0da; border-radius: 6px; padding: 0 10px; font: inherit; }
  button { background: #1769e0; color: white; border: 0; font-weight: 700; cursor: pointer; }
  pre { min-height: 280px; margin-top: 24px; padding: 16px; background: #101820; color: #d7e9ff; border-radius: 8px; overflow: auto; }
`
document.head.append(style)

const log = (message: unknown) => {
  const logEl = document.querySelector<HTMLPreElement>('#log')
  if (!logEl) {
    return
  }

  logEl.textContent = `${new Date().toLocaleTimeString()} ${JSON.stringify(message)}\n${logEl.textContent}`
}

const postPrice = async (body: { symbol: SymbolCode; price?: number; delta?: number }) => {
  const response = await fetch(`${API_URL}/price`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const data = await response.json()
  log(data)
}

document.querySelector<HTMLFormElement>('#price-form')?.addEventListener('submit', event => {
  event.preventDefault()

  const symbol = document.querySelector<HTMLSelectElement>('#symbol')?.value as SymbolCode
  const priceValue = document.querySelector<HTMLInputElement>('#price')?.value
  const deltaValue = document.querySelector<HTMLInputElement>('#delta')?.value

  void postPrice({
    symbol,
    ...(priceValue ? { price: Number(priceValue) } : {}),
    ...(deltaValue ? { delta: Number(deltaValue) } : {}),
  })
})

document.querySelector<HTMLButtonElement>('#burst')?.addEventListener('click', () => {
  const symbol = document.querySelector<HTMLSelectElement>('#symbol')?.value as SymbolCode

  for (let i = 0; i < 5; i += 1) {
    setTimeout(() => void postPrice({ symbol, delta: 0.25 }), i * 60)
  }
})

const ws = new WebSocket(WS_URL)
ws.onmessage = event => log(JSON.parse(event.data as string))
ws.onopen = () => log({ type: 'portal-ws-open' })
ws.onclose = () => log({ type: 'portal-ws-closed' })
