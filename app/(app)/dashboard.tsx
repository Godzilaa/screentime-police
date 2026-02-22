import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useAuth } from '../../lib/useAuth';
import { supabase } from '../../lib/supabase';
import { startSession, endSession, getSessionState, getFormattedTime, checkLimitAndCreateTicket } from '../../lib/monitoring';
import { getTotalOutstanding } from '../../lib/penalties';

interface ViceApp {
  id: string;
  app_name: string;
  bundle_id: string;
  daily_limit: number;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [viceApps, setViceApps] = useState<ViceApp[]>([]);
  const [selectedApp, setSelectedApp] = useState<ViceApp | null>(null);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [elapsedTime, setElapsedTime] = useState('00:00');
  const [totalOutstanding, setTotalOutstanding] = useState(0);
  const [loading, setLoading] = useState(true);

  // Fetch vice apps and tickets on mount
  useEffect(() => {
    fetchViceApps();
    fetchOutstandingTickets();
  }, []);

  // Timer update effect
  useEffect(() => {
    const interval = setInterval(() => {
      if (isSessionActive) {
        setElapsedTime(getFormattedTime());
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isSessionActive]);

  async function fetchViceApps() {
    if (!user) return;

    const { data, error } = await supabase
      .from('vice_apps')
      .select('id, app_name, bundle_id, daily_limit')
      .eq('user_id', user.id);

    if (error) {
      console.error('Error fetching vice apps:', error);
    } else {
      setViceApps(data || []);
    }
    setLoading(false);
  }

  async function fetchOutstandingTickets() {
    const { total } = await getTotalOutstanding();
    setTotalOutstanding(total);
  }

  async function handleStartSession() {
    if (!selectedApp) {
      Alert.alert('Select an App', 'Please select a vice app to monitor');
      return;
    }

    const result = await startSession(selectedApp.id);
    if (result.success) {
      setIsSessionActive(true);
      setElapsedTime('00:00');
      Alert.alert('Session Started', `Monitoring ${selectedApp.app_name}`);
    } else {
      Alert.alert('Error', result.error?.message || 'Failed to start session');
    }
  }

  async function handleEndSession() {
    const result = await endSession();
    if (result.success) {
      setIsSessionActive(false);
      setElapsedTime('00:00');
      
      // Check if limit was exceeded and create ticket
      if (result.sessionId && selectedApp) {
        const currentDuration = Math.floor(getSessionState().elapsedSeconds / 60);
        if (currentDuration > selectedApp.daily_limit) {
          await checkLimitAndCreateTicket(result.sessionId, currentDuration);
          Alert.alert('Limit Exceeded!', 'A ticket has been created for exceeding your daily limit.');
        } else {
          Alert.alert('Session Ended', `You used ${currentDuration}/${selectedApp.daily_limit} minutes`);
        }
      }
      
      fetchOutstandingTickets();
    } else {
      Alert.alert('Error', result.error?.message || 'Failed to end session');
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ScreenTime Police</Text>
        <Text style={styles.userEmail}>{user?.email}</Text>
      </View>

      {/* Outstanding Tickets */}
      {totalOutstanding > 0 && (
        <View style={styles.alertBox}>
          <Text style={styles.alertText}>
            ⚠️ Outstanding: {totalOutstanding} pushups
          </Text>
        </View>
      )}

      {/* Active Session */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Current Session</Text>
        
        {isSessionActive ? (
          <View style={styles.timerContainer}>
            <Text style={styles.timer}>{elapsedTime}</Text>
            <Text style={styles.timerLabel}>minutes elapsed</Text>
            <TouchableOpacity style={styles.endButton} onPress={handleEndSession}>
              <Text style={styles.endButtonText}>End Session</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.sessionControls}>
            <Text style={styles.label}>Select Vice App:</Text>
            {viceApps.length === 0 ? (
              <Text style={styles.noApps}>No vice apps configured</Text>
            ) : (
              viceApps.map((app) => (
                <TouchableOpacity
                  key={app.id}
                  style={[
                    styles.appButton,
                    selectedApp?.id === app.id && styles.appButtonSelected,
                  ]}
                  onPress={() => setSelectedApp(app)}
                >
                  <Text style={styles.appButtonText}>{app.app_name}</Text>
                  <Text style={styles.appLimit}>{app.daily_limit} min/day</Text>
                </TouchableOpacity>
              ))
            )}
            
            <TouchableOpacity
              style={[styles.startButton, !selectedApp && styles.startButtonDisabled]}
              onPress={handleStartSession}
              disabled={!selectedApp}
            >
              <Text style={styles.startButtonText}>Start Session</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Quick Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Vice Apps</Text>
        {viceApps.map((app) => (
          <View key={app.id} style={styles.appRow}>
            <Text style={styles.appName}>{app.app_name}</Text>
            <Text style={styles.appLimit}>Limit: {app.daily_limit} min</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.signOutButton} onPress={signOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  header: {
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  alertBox: {
    backgroundColor: '#fff3cd',
    borderLeftWidth: 4,
    borderLeftColor: '#ffc107',
    padding: 12,
    marginBottom: 20,
    borderRadius: 4,
  },
  alertText: {
    color: '#856404',
    fontSize: 16,
    fontWeight: '600',
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#1a1a1a',
  },
  timerContainer: {
    alignItems: 'center',
    padding: 20,
  },
  timer: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#dc3545',
    fontVariant: ['tabular-nums'],
  },
  timerLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  endButton: {
    backgroundColor: '#dc3545',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  endButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  sessionControls: {
    gap: 12,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  noApps: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 20,
  },
  appButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    backgroundColor: 'white',
  },
  appButtonSelected: {
    borderColor: '#007bff',
    backgroundColor: '#e7f1ff',
  },
  appButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1a1a1a',
  },
  appLimit: {
    fontSize: 14,
    color: '#666',
  },
  startButton: {
    backgroundColor: '#28a745',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  startButtonDisabled: {
    backgroundColor: '#ccc',
  },
  startButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  appRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  appName: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  signOutButton: {
    backgroundColor: '#6c757d',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  signOutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
});
