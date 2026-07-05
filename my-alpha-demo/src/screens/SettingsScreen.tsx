import { StyleSheet, Text, View } from 'react-native'
import { API_URL, WS_URL } from '../config'

export const SettingsScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>PersonalETF Local Settings</Text>
      <Text style={styles.label}>REST endpoint</Text>
      <Text style={styles.value}>{API_URL}</Text>
      <Text style={styles.label}>WebSocket endpoint</Text>
      <Text style={styles.value}>{WS_URL}</Text>
      <Text style={styles.note}>
        {/* Day 1 networking model: physical devices cannot use the Mac's localhost directly. */}
        For Expo Go on a physical device, start Expo with EXPO_PUBLIC_PRICE_SERVER_HOST set to your
        machine's LAN IP address.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6f7f9',
    padding: 16,
  },
  title: {
    color: '#17202a',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 18,
  },
  label: {
    color: '#69737d',
    fontWeight: '700',
    marginTop: 14,
  },
  value: {
    color: '#17202a',
    fontSize: 16,
    marginTop: 6,
  },
  note: {
    color: '#3f4a54',
    lineHeight: 20,
    marginTop: 24,
  },
})
