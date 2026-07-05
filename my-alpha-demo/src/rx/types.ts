export type SymbolCode = 'BTCUSD' | 'ETHUSD' | 'SOLUSD' | 'AAPL' | 'TSLA'

export type PriceState = {
  symbol: SymbolCode
  price: number
  ts: number
}

export type SnapshotMessage = {
  type: 'snapshot'
  prices: PriceState[]
  ts: number
}

export type PriceMessage = {
  type: 'price'
  symbol: SymbolCode
  price: number
  ts: number
}

export type ServerMessage = SnapshotMessage | PriceMessage

export type ConnectionState = 'connecting' | 'open' | 'closed' | 'retrying'

export const SYMBOLS: SymbolCode[] = ['BTCUSD', 'ETHUSD', 'SOLUSD', 'AAPL', 'TSLA']
