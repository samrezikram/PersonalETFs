import { Platform } from 'react-native'

/**
 * Day 1 device networking mental model:
 *
 * "localhost" means different things depending on where code runs.
 * - iOS simulator: localhost usually points to the Mac.
 * - Android emulator: 10.0.2.2 is the special address for the Mac host.
 * - Physical phone: use EXPO_PUBLIC_PRICE_SERVER_HOST with the Mac LAN IP.
 *
 * Keeping this in one config file prevents socket/REST URLs from drifting.
 */
const host =
  process.env.EXPO_PUBLIC_PRICE_SERVER_HOST ??
  (Platform.OS === 'android' ? '10.0.2.2' : 'localhost')

export const API_URL = `http://${host}:8080`
export const WS_URL = `ws://${host}:8080`
