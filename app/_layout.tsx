import { Stack } from 'expo-router';
import { AuthProvider } from '../lib/useAuth';
import '../global.css';

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ title: 'ScreenTime Police' }} />
      </Stack>
    </AuthProvider>
  );
}
