import { GraduationCap } from 'lucide-react-native'
import {
  ActivityIndicator,
  Text,
  View,
} from 'react-native'

export default function AuthCallback() {
  return (
    <View className="flex-1 items-center justify-center bg-admin-bg px-6">
      <View className="h-16 w-16 items-center justify-center rounded-2xl bg-admin-primaryLight">
        <GraduationCap size={30} color="#003366" />
      </View>

      <ActivityIndicator
        className="mt-6"
        size="large"
        color="#003366"
      />

      <Text className="mt-4 text-center text-base text-admin-text">
        Completando inicio de sesión...
      </Text>

      <Text className="mt-1 text-center text-sm text-admin-muted">
        Un momento, por favor.
      </Text>
    </View>
  )
}