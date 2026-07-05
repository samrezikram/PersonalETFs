import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { DetailScreen } from '../screens/DetailScreen'
import { HomeScreen } from '../screens/HomeScreen'
import { SettingsScreen } from '../screens/SettingsScreen'
import { RootStackParamList } from './types'

const Stack = createNativeStackNavigator<RootStackParamList>()

/**
 * Day 1 navigation baseline:
 *
 * Three screens are enough for learning architecture:
 * - Home proves a shared stream can render a list.
 * - Detail proves a screen can derive a symbol-specific stream.
 * - Settings makes local endpoint assumptions visible while testing on devices.
 */
export const AppNavigator = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Prices' }} />
        <Stack.Screen name="Detail" component={DetailScreen} options={{ title: 'Price Detail' }} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
