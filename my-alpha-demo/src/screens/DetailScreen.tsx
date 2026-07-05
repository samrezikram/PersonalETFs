import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useObservable } from '../hooks/useObservable'
import { RootStackParamList } from '../navigation/types'
import { priceHistory$, symbolPrice$ } from '../rx/priceStreams'

type Props = NativeStackScreenProps<RootStackParamList, 'Detail'>

export const DetailScreen = ({ route }: Props) => {
  const { symbol } = route.params
  /**
   * Day 4 parameterized stream model:
   *
   * Detail does not receive a copied price object from Home. It receives the
   * symbol and asks the service for streams scoped to that symbol. This is close
   * to alpha's `state((symbol) => streamForSymbol)` pattern.
   */
  const currentPrice$ = useMemo(() => symbolPrice$(symbol), [symbol])
  const history$ = useMemo(() => priceHistory$(symbol), [symbol])
  const currentPrice = useObservable(currentPrice$, null)
  const history = useObservable(history$, [])

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.symbol}>{symbol}</Text>
        <Text style={styles.price}>{currentPrice ? currentPrice.price.toFixed(4) : 'Waiting...'}</Text>
      </View>

      <Text style={styles.sectionTitle}>Rolling History</Text>
      {/* Day 5 UI model: history is already accumulated by scan, so the component only renders rows. */}
      <FlatList
        data={history}
        keyExtractor={item => `${item.symbol}-${item.ts}`}
        ListEmptyComponent={<Text style={styles.empty}>No live ticks yet.</Text>}
        renderItem={({ item, index }) => (
          <View style={styles.historyRow}>
            <Text style={styles.historyIndex}>#{index + 1}</Text>
            <Text style={styles.historyPrice}>{item.price.toFixed(4)}</Text>
            <Text style={styles.historyTime}>{new Date(item.ts).toLocaleTimeString()}</Text>
          </View>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6f7f9',
    padding: 16,
  },
  header: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    marginBottom: 18,
    padding: 18,
  },
  symbol: {
    color: '#17202a',
    fontSize: 28,
    fontWeight: '800',
  },
  price: {
    color: '#1769e0',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 8,
  },
  sectionTitle: {
    color: '#17202a',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  empty: {
    color: '#69737d',
    paddingVertical: 20,
  },
  historyRow: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
    padding: 12,
  },
  historyIndex: {
    color: '#69737d',
    width: 36,
  },
  historyPrice: {
    color: '#17202a',
    flex: 1,
    fontWeight: '700',
  },
  historyTime: {
    color: '#69737d',
  },
})
