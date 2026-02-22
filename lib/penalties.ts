import { supabase } from './supabase';

/**
 * Create a penalty ticket for a user
 */
export async function createTicket(
  userId: string,
  amount: number,
  reason: string,
  sessionId?: string,
  copId?: string
): Promise<{ success: boolean; ticket?: any; error?: any }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data: ticket, error } = await supabase
      .from('tickets')
      .insert({
        suspect_id: userId,
        cop_id: copId || user.id,
        reason,
        amount,
        session_id: sessionId,
        status: 'open',
      })
      .select()
      .single();

    if (error) {
      return { success: false, error };
    }

    return { success: true, ticket };
  } catch (error) {
    return { success: false, error };
  }
}

/**
 * Get all open tickets for the current user (as suspect)
 */
export async function getUserTickets(): Promise<{ tickets: any[]; error?: any }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { tickets: [], error: 'Not authenticated' };
    }

    const { data: tickets, error } = await supabase
      .from('tickets')
      .select(`
        id,
        reason,
        amount,
        status,
        created_at,
        sessions:session (
          id,
          duration,
          vice_apps:viceApp (
            app_name
          )
        ),
        users:cop (
          id,
          email,
          name
        )
      `)
      .eq('suspect_id', user.id)
      .eq('status', 'open')
      .order('created_at', { ascending: false });

    if (error) {
      return { tickets: [], error };
    }

    return { tickets: tickets || [] };
  } catch (error) {
    return { tickets: [], error };
  }
}

/**
 * Get tickets where current user is the cop
 */
export async function getCopTickets(): Promise<{ tickets: any[]; error?: any }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { tickets: [], error: 'Not authenticated' };
    }

    const { data: tickets, error } = await supabase
      .from('tickets')
      .select(`
        id,
        reason,
        amount,
        status,
        created_at,
        sessions:session (
          id,
          duration,
          vice_apps:viceApp (
            app_name
          )
        ),
        users:suspect (
          id,
          email,
          name
        )
      `)
      .eq('cop_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return { tickets: [], error };
    }

    return { tickets: tickets || [] };
  } catch (error) {
    return { tickets: [], error };
  }
}

/**
 * Mark a ticket as paid
 */
export async function markTicketAsPaid(ticketId: string): Promise<{ success: boolean; error?: any }> {
  try {
    const { error } = await supabase
      .from('tickets')
      .update({ status: 'paid' })
      .eq('id', ticketId);

    if (error) {
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
}

/**
 * Dispute a ticket
 */
export async function disputeTicket(ticketId: string): Promise<{ success: boolean; error?: any }> {
  try {
    const { error } = await supabase
      .from('tickets')
      .update({ status: 'disputed' })
      .eq('id', ticketId);

    if (error) {
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
}

/**
 * Get payment deep link URL for a ticket
 */
export function getPaymentLink(amount: number, ticketId: string): string {
  // Using Venmo as example - amount in dollars (assuming 1 pushup = $0.10 or similar)
  const dollarAmount = (amount * 0.10).toFixed(2);
  const note = `ScreenTime Police Ticket #${ticketId.substring(0, 8)}`;
  
  // Venmo deep link format
  return `venmo://paycharge?txn=pay&recipients=screentime-police&amount=${dollarAmount}&note=${encodeURIComponent(note)}`;
  
  // Alternative: CashApp
  // return `cashapp://$screentime-police?amount=${dollarAmount}&note=${encodeURIComponent(note)}`;
}

/**
 * Get total outstanding amount for user
 */
export async function getTotalOutstanding(): Promise<{ total: number; error?: any }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { total: 0, error: 'Not authenticated' };
    }

    const { data: tickets, error } = await supabase
      .from('tickets')
      .select('amount')
      .eq('suspect_id', user.id)
      .eq('status', 'open');

    if (error) {
      return { total: 0, error };
    }

    const total = tickets?.reduce((sum, ticket) => sum + ticket.amount, 0) || 0;
    return { total };
  } catch (error) {
    return { total: 0, error };
  }
}
