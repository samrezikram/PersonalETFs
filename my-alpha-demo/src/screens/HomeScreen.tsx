import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useEffect } from 'react'
import { Button, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { connectionState$ } from '../rx/socket'
import { homePrices$, initializePriceStreams } from '../rx/priceStreams'
import { RootStackParamList } from '../navigation/types'
import { useObservable } from '../hooks/useObservable'

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>

const formatPrice = (price: number) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(price)

export const HomeScreen = ({ navigation }: Props) => {
  useEffect(() => {
    /**
     * Day 3 app start model:
     *
     * The screen kicks off the service, but it does not own socket details. After
     * initialization, Home only observes derived streams. This is the important
     * separation to recognize in alpha mobile: screens render, services stream.
     */
    initializePriceStreams()
  }, [])

  /**
   * Day 3 React bridge:
   *
   * These hooks convert Observables into React state snapshots. Home does not
   * call WebSocket, JSON.parse, or REST directly; it consumes app-ready state.
   */
  const prices = useObservable(homePrices$, [])
  const connectionState = useObservable(connectionState$, 'closed')

  return (
    <View style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>Connection: {connectionState}</Text>
      </View>

      <FlatList
        data={prices}
        keyExtractor={item => item.symbol}
        ListEmptyComponent={<Text style={styles.empty}>Waiting for price snapshot...</Text>}
        renderItem={({ item }) => (
          /**
           * Day 5 navigation model:
           *
           * Passing only the symbol keeps Detail decoupled from Home's list state.
           * Detail can build its own symbol-specific stream from the shared service.
           */
          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate('Detail', { symbol: item.symbol })}
          >
            <View>
              <Text style={styles.symbol}>{item.symbol}</Text>
              <Text style={styles.timestamp}>{new Date(item.ts).toLocaleTimeString()}</Text>
            </View>
            <Text style={styles.price}>{formatPrice(item.price)}</Text>
          </TouchableOpacity>
        )}
      />

      <Button title="Settings" onPress={() => navigation.navigate('Settings')} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6f7f9',
    padding: 16,
  },
  banner: {
    borderRadius: 6,
    backgroundColor: '#17202a',
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  empty: {
    color: '#5c6670',
    paddingVertical: 24,
    textAlign: 'center',
  },
  row: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    padding: 16,
  },
  symbol: {
    color: '#17202a',
    fontSize: 18,
    fontWeight: '700',
  },
  timestamp: {
    color: '#69737d',
    marginTop: 4,
  },
  price: {
    color: '#1769e0',
    fontSize: 18,
    fontWeight: '700',
  },
})
