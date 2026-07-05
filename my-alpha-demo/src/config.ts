import { Platform } from 'react-native'

const host =
  process.env.EXPO_PUBLIC_PRICE_SERVER_HOST ??
  (Platform.OS === 'android' ? '10.0.2.2' : 'localhost')

export const API_URL = `http://${host}:8080`
export const WS_URL = `ws://${host}:8080`
