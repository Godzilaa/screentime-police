import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Linking, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getUserTickets, markTicketAsPaid, disputeTicket, getPaymentLink } from '../../lib/penalties';

interface Ticket {
  id: string;
  reason: string;
  amount: number;
  status: string;
  created_at: string;
  sessions?: {
    duration: number;
    vice_apps?: {
      app_name: string;
    };
  };
  users?: {
    email: string;
    name: string;
  };
}

export default function TicketScreen() {
  const { ticketId } = useLocalSearchParams<{ ticketId?: string }>();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  useEffect(() => {
    fetchTickets();
  }, []);

  useEffect(() => {
    if (ticketId && tickets.length > 0) {
      const ticket = tickets.find(t => t.id === ticketId);
      if (ticket) {
        setSelectedTicket(ticket);
      }
    }
  }, [ticketId, tickets]);

  async function fetchTickets() {
    const { tickets: userTickets, error } = await getUserTickets();
    if (error) {
      Alert.alert('Error', 'Failed to load tickets');
    } else {
      setTickets(userTickets);
      if (ticketId) {
        const ticket = userTickets.find(t => t.id === ticketId);
        if (ticket) {
          setSelectedTicket(ticket);
        }
      }
    }
    setLoading(false);
  }

  async function handlePayNow(ticket: Ticket) {
    const paymentUrl = getPaymentLink(ticket.amount, ticket.id);
    const canOpen = await Linking.canOpenURL(paymentUrl);
    
    if (canOpen) {
      await Linking.openURL(paymentUrl);
    } else {
      Alert.alert(
        'Payment Instructions',
        `Amount: ${ticket.amount} pushups\nValue: $${(ticket.amount * 0.10).toFixed(2)}\n\nSend to: @screentime-police\nNote: Ticket ${ticket.id.substring(0, 8)}`.replace(/'/g, "\\'"),
        [{ text: 'OK' }]
      );
    }
  }

  async function handleMarkPaid(ticket: Ticket) {
    Alert.alert(
      'Mark as Paid?',
      'Confirm that you have completed this penalty',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'I Paid It',
          onPress: async () => {
            const result = await markTicketAsPaid(ticket.id);
            if (result.success) {
              Alert.alert('Success', 'Ticket marked as paid!');
              fetchTickets();
              setSelectedTicket(null);
            } else {
              Alert.alert('Error', 'Failed to update ticket');
            }
          },
        },
      ]
    );
  }

  async function handleDispute(ticket: Ticket) {
    Alert.alert(
      'Dispute Ticket?',
      'This will mark the ticket as disputed. Your cop will be notified.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Dispute',
          style: 'destructive',
          onPress: async () => {
            const result = await disputeTicket(ticket.id);
            if (result.success) {
              Alert.alert('Disputed', 'Ticket has been marked as disputed');
              fetchTickets();
              setSelectedTicket(null);
            } else {
              Alert.alert('Error', 'Failed to dispute ticket');
            }
          },
        },
      ]
    );
  }

  const renderTicketDetail = (ticket: Ticket) => (
    <View style={styles.detailCard}>
      <View style={styles.detailHeader}>
        <Text style={styles.detailTitle}>Ticket Details</Text>
        <View style={[
          styles.statusBadge,
          ticket.status === 'open' ? styles.statusOpen : 
          ticket.status === 'paid' ? styles.statusPaid : styles.statusDisputed
        ]}>
          <Text style={styles.statusText}>{ticket.status.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.detailSection}>
        <Text style={styles.detailLabel}>Reason</Text>
        <Text style={styles.detailValue}>{ticket.reason}</Text>
      </View>

      <View style={styles.detailSection}>
        <Text style={styles.detailLabel}>Penalty</Text>
        <View style={styles.penaltyRow}>
          <Text style={styles.penaltyAmount}>🎯 {ticket.amount} pushups</Text>
          <Text style={styles.penaltyValue}>💰 ${(ticket.amount * 0.10).toFixed(2)}</Text>
        </View>
      </View>

      {ticket.sessions?.vice_apps && (
        <View style={styles.detailSection}>
          <Text style={styles.detailLabel}>Vice App</Text>
          <Text style={styles.detailValue}>{ticket.sessions.vice_apps.app_name}</Text>
        </View>
      )}

      {ticket.sessions?.duration && (
        <View style={styles.detailSection}>
          <Text style={styles.detailLabel}>Session Duration</Text>
          <Text style={styles.detailValue}>{ticket.sessions.duration} minutes</Text>
        </View>
      )}

      <View style={styles.detailSection}>
        <Text style={styles.detailLabel}>Issued By</Text>
        <Text style={styles.detailValue}>{ticket.users?.name || ticket.users?.email || 'System'}</Text>
      </View>

      <View style={styles.detailSection}>
        <Text style={styles.detailLabel}>Date</Text>
        <Text style={styles.detailValue}>{new Date(ticket.created_at).toLocaleString()}</Text>
      </View>

      {ticket.status === 'open' && (
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.payButton}
            onPress={() => handlePayNow(ticket)}
          >
            <Text style={styles.payButtonText}>Pay Now</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.markPaidButton}
            onPress={() => handleMarkPaid(ticket)}
          >
            <Text style={styles.markPaidButtonText}>Mark Paid</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.disputeButton}
            onPress={() => handleDispute(ticket)}
          >
            <Text style={styles.disputeButtonText}>Dispute</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => setSelectedTicket(null)}
      >
        <Text style={styles.backButtonText}>Back to Tickets</Text>
      </TouchableOpacity>
    </View>
  );

  const renderTicketItem = (ticket: Ticket) => (
    <TouchableOpacity
      key={ticket.id}
      style={styles.ticketCard}
      onPress={() => setSelectedTicket(ticket)}
    >
      <View style={styles.ticketHeader}>
        <Text style={styles.ticketApp}>
          {ticket.sessions?.vice_apps?.app_name || 'Unknown App'}
        </Text>
        <View style={[
          styles.statusBadge,
          ticket.status === 'open' ? styles.statusOpen : 
          ticket.status === 'paid' ? styles.statusPaid : styles.statusDisputed
        ]}>
          <Text style={styles.statusText}>{ticket.status}</Text>
        </View>
      </View>
      <Text style={styles.ticketReason} numberOfLines={2}>
        {ticket.reason}
      </Text>
      <View style={styles.ticketFooter}>
        <Text style={styles.ticketAmount}>{ticket.amount} pushups</Text>
        <Text style={styles.ticketDate}>
          {new Date(ticket.created_at).toLocaleDateString()}
        </Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Loading tickets...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Tickets</Text>
        <Text style={styles.headerSubtitle}>
          {tickets.filter(t => t.status === 'open').length} outstanding
        </Text>
      </View>

      {selectedTicket ? (
        renderTicketDetail(selectedTicket)
      ) : tickets.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>✨</Text>
          <Text style={styles.emptyText}>No tickets!</Text>
          <Text style={styles.emptySubtext}>You are doing great. Keep it up!</Text>
        </View>
      ) : (
        <View style={styles.ticketList}>
          {tickets.map(renderTicketItem)}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  ticketList: {
    padding: 20,
  },
  ticketCard: {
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
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketApp: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  ticketReason: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
    lineHeight: 20,
  },
  ticketFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ticketAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#dc3545',
  },
  ticketDate: {
    fontSize: 12,
    color: '#999',
  },
  detailCard: {
    backgroundColor: 'white',
    margin: 20,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  detailSection: {
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 12,
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 15,
    color: '#1a1a1a',
  },
  penaltyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  penaltyAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#dc3545',
  },
  penaltyValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#28a745',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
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
    fontSize: 12,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  actionButtons: {
    marginTop: 20,
    gap: 10,
  },
  payButton: {
    backgroundColor: '#007bff',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  payButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  markPaidButton: {
    backgroundColor: '#28a745',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  markPaidButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  disputeButton: {
    backgroundColor: '#ffc107',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  disputeButtonText: {
    color: '#1a1a1a',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    marginTop: 16,
    padding: 16,
    alignItems: 'center',
  },
  backButtonText: {
    color: '#007bff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    padding: 60,
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});
