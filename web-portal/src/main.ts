type SymbolCode = 'BTCUSD' | 'ETHUSD' | 'SOLUSD' | 'AAPL' | 'TSLA'

const API_URL = 'http://localhost:8080'
const WS_URL = 'ws://localhost:8080'
const symbols: SymbolCode[] = ['BTCUSD', 'ETHUSD', 'SOLUSD', 'AAPL', 'TSLA']

/**
 * Day 1 mental model: the portal is not the product.
 *
 * It is a small control surface that lets us create known price events while
 * learning the mobile app. Keeping this separate from React Native prevents a
 * common learning trap: building admin tooling inside the app and confusing
 * "producer of data" with "consumer of data."
 */
const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('missing app root')
}

app.innerHTML = `
  <section class="shell">
    <h1>PersonalETF Price Portal</h1>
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
    <section class="log-panel" aria-label="WebSocket log">
      <div class="log-toolbar">
        <h2>Live log</h2>
        <button id="clear-log" class="secondary" type="button">Clear</button>
      </div>
      <pre id="log"></pre>
    </section>
  </section>
`

const style = document.createElement('style')
style.textContent = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f6f7f9; color: #17202a; }
  .shell { display: grid; grid-template-rows: auto auto minmax(0, 1fr); height: 100vh; max-width: 760px; margin: 0 auto; padding: 24px; }
  h1 { margin: 0 0 24px; }
  form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: end; }
  label { display: grid; gap: 6px; font-weight: 600; }
  input, select, button { min-height: 40px; border: 1px solid #c8d0da; border-radius: 6px; padding: 0 10px; font: inherit; }
  button { background: #1769e0; color: white; border: 0; font-weight: 700; cursor: pointer; }
  button.secondary { background: #e7edf5; color: #17202a; }
  .log-panel { display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; margin-top: 24px; }
  .log-toolbar { align-items: center; display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
  .log-toolbar h2 { font-size: 16px; margin: 0; }
  pre { min-height: 0; margin: 0; padding: 16px; background: #101820; color: #d7e9ff; border-radius: 8px; overflow: auto; white-space: pre-wrap; }
`
document.head.append(style)

const log = (message: unknown) => {
  const logEl = document.querySelector<HTMLPreElement>('#log')
  if (!logEl) {
    return
  }

  logEl.textContent = `${new Date().toLocaleTimeString()} ${JSON.stringify(message)}\n${logEl.textContent}`
}

document.querySelector<HTMLButtonElement>('#clear-log')?.addEventListener('click', () => {
  const logEl = document.querySelector<HTMLPreElement>('#log')
  if (logEl) {
    logEl.textContent = ''
  }
})

/**
 * Day 1 REST producer:
 *
 * This function does not touch WebSocket directly. It sends a normal HTTP
 * request to the server, and the server decides to update memory and broadcast.
 * That separation mirrors real systems: commands often go over REST, while
 * changing state is observed over a stream.
 */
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

  /**
   * Day 4 preview:
   *
   * Burst creates several updates close together. Later, mobile operators like
   * auditTime/throttleTime make the difference between "process every tick" and
   * "render at a controlled UI rate" visible.
   */
  for (let i = 0; i < 5; i += 1) {
    setTimeout(() => void postPrice({ symbol, delta: 0.25 }), i * 60)
  }
})

/**
 * Day 1 raw WebSocket consumer:
 *
 * The portal deliberately uses native browser WebSocket callbacks. Compare this
 * with the mobile RxJS service: both receive the same messages, but RxJS gives
 * us composable streams instead of isolated onmessage handlers.
 */
const ws = new WebSocket(WS_URL)
ws.onmessage = event => log(JSON.parse(event.data as string))
ws.onopen = () => log({ type: 'portal-ws-open' })
ws.onclose = () => log({ type: 'portal-ws-closed' })
