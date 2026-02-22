import { Tabs } from 'expo-router';
import { IconSymbol } from '../../components/ui/icon-symbol';

export default function AppLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#007bff',
        headerStyle: {
          backgroundColor: 'white',
        },
        headerTintColor: '#1a1a1a',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="house.fill" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="cop-view"
        options={{
          title: 'Cop View',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="shield.fill" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: 'Tickets',
          tabBarIcon: ({ color }) => (
            <IconSymbol name="ticket.fill" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
