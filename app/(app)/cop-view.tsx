import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, Alert, Linking } from 'react-native';
import { useAuth } from '../../lib/useAuth';
import { supabase } from '../../lib/supabase';
import { getCopTickets, markTicketAsPaid, getPaymentLink } from '../../lib/penalties';

interface Suspect {
  id: string;
  email: string;
  name: string;
  status: string;
  currentApp?: string;
  elapsedTime?: number;
}

interface Ticket {
  id: string;
  reason: string;
  amount: number;
  status: string;
  created_at: string;
  users?: {
    email: string;
    name: string;
  };
  sessions?: {
    duration: number;
    vice_apps?: {
      app_name: string;
    };
  };
}

export default function CopView() {
  const { user } = useAuth();
  const [suspects, setSuspects] = useState<Suspect[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [activeTab, setActiveTab] = useState<'suspects' | 'tickets'>('suspects');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSuspects();
    fetchTickets();
  }, []);

  async function fetchSuspects() {
    if (!user) return;

    const { data, error } = await supabase
      .from('friendships')
      .select(`
        id,
        status,
        users:suspect (
          id,
          email,
          name
        )
      `)
      .eq('cop_id', user.id)
      .eq('status', 'active');

    if (error) {
      console.error('Error fetching suspects:', error);
    } else {
      setSuspects(data?.map((f: any) => ({
        id: f.users.id,
        email: f.users.email,
        name: f.users.name,
        status: f.status,
      })) || []);
    }
    setLoading(false);
  }

  async function fetchTickets() {
    const { tickets: userTickets } = await getCopTickets();
    setTickets(userTickets);
  }

  async function handleMarkAsPaid(ticketId: string) {
    Alert.alert(
      'Mark as Paid?',
      'Confirm that this ticket has been paid/completed',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Paid',
          onPress: async () => {
            const result = await markTicketAsPaid(ticketId);
            if (result.success) {
              Alert.alert('Success', 'Ticket marked as paid');
              fetchTickets();
            } else {
              Alert.alert('Error', 'Failed to update ticket');
            }
          },
        },
      ]
    );
  }

  async function handlePayNow(amount: number, ticketId: string) {
    const paymentUrl = getPaymentLink(amount, ticketId);
    const canOpen = await Linking.canOpenURL(paymentUrl);
    
    if (canOpen) {
      await Linking.openURL(paymentUrl);
    } else {
      Alert.alert(
        'Payment',
        `Amount: ${amount} pushups ($${(amount * 0.10).toFixed(2)})\n\nPlease send payment manually via Venmo or CashApp`,
        [{ text: 'OK' }]
      );
    }
  }

  const renderSuspectItem = ({ item }: { item: Suspect }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{item.name || item.email}</Text>
        <View style={[styles.statusBadge, styles.statusActive]}>
          <Text style={styles.statusText}>Active</Text>
        </View>
      </View>
      <Text style={styles.cardEmail}>{item.email}</Text>
      <Text style={styles.cardInfo}>Monitoring since: {new Date().toLocaleDateString()}</Text>
    </View>
  );

  const renderTicketItem = ({ item }: { item: Ticket }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>
          {item.users?.name || item.users?.email || 'Unknown'}
        </Text>
        <View style={[
          styles.statusBadge,
          item.status === 'open' ? styles.statusOpen : 
          item.status === 'paid' ? styles.statusPaid : styles.statusDisputed
        ]}>
          <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
        </View>
      </View>
      
      <Text style={styles.ticketReason}>{item.reason}</Text>
      
      <View style={styles.ticketDetails}>
        <Text style={styles.ticketAmount}>🎯 {item.amount} pushups</Text>
        <Text style={styles.ticketValue}>💰 ${(item.amount * 0.10).toFixed(2)}</Text>
      </View>
      
      {item.sessions?.vice_apps && (
        <Text style={styles.ticketApp}>App: {item.sessions.vice_apps.app_name}</Text>
      )}
      
      <Text style={styles.ticketDate}>
        {new Date(item.created_at).toLocaleString()}
      </Text>
      
      {item.status === 'open' && (
        <View style={styles.ticketActions}>
          <TouchableOpacity
            style={styles.payButton}
            onPress={() => handlePayNow(item.amount, item.id)}
          >
            <Text style={styles.payButtonText}>Pay Now</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.markPaidButton}
            onPress={() => handleMarkAsPaid(item.id)}
          >
            <Text style={styles.markPaidButtonText}>Mark Paid</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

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
        <Text style={styles.headerTitle}>Cop Dashboard</Text>
        <Text style={styles.subtitle}>Monitor your friends</Text>
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'suspects' && styles.tabActive]}
          onPress={() => setActiveTab('suspects')}
        >
          <Text style={[styles.tabText, activeTab === 'suspects' && styles.tabTextActive]}>
            Suspects ({suspects.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'tickets' && styles.tabActive]}
          onPress={() => setActiveTab('tickets')}
        >
          <Text style={[styles.tabText, activeTab === 'tickets' && styles.tabTextActive]}>
            Tickets ({tickets.filter(t => t.status === 'open').length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'suspects' ? (
        suspects.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>👮</Text>
            <Text style={styles.emptyText}>No suspects yet</Text>
            <Text style={styles.emptySubtext}>Add friends to start monitoring</Text>
          </View>
        ) : (
          <FlatList
            data={suspects}
            renderItem={renderSuspectItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
          />
        )
      ) : tickets.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🎫</Text>
          <Text style={styles.emptyText}>No tickets</Text>
          <Text style={styles.emptySubtext}>Tickets will appear here when suspects exceed limits</Text>
        </View>
      ) : (
        <FlatList
          data={tickets}
          renderItem={renderTicketItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
        />
      )}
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
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#007bff',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  tabTextActive: {
    color: 'white',
  },
  listContent: {
    paddingBottom: 20,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    flex: 1,
  },
  cardEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  cardInfo: {
    fontSize: 13,
    color: '#999',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusActive: {
    backgroundColor: '#d4edda',
  },
  statusOpen: {
    backgroundColor: '#f8d7da',
  },
  statusPaid: {
    backgroundColor: '#d4edda',
  },
  statusDisputed: {
    backgroundColor: '#fff3cd',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  ticketReason: {
    fontSize: 14,
    color: '#333',
    marginBottom: 12,
    lineHeight: 20,
  },
  ticketDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  ticketAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#dc3545',
  },
  ticketValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#28a745',
  },
  ticketApp: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  ticketDate: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
  },
  ticketActions: {
    flexDirection: 'row',
    gap: 8,
  },
  payButton: {
    flex: 1,
    backgroundColor: '#007bff',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  payButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  markPaidButton: {
    flex: 1,
    backgroundColor: '#28a745',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  markPaidButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});
