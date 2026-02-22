import { AppState, AppStateStatus } from 'react-native';
import { supabase } from './supabase';

interface SessionState {
  isActive: boolean;
  startTime: Date | null;
  currentAppId: string | null;
  elapsedSeconds: number;
}

// In-memory session state (for demo purposes)
let sessionState: SessionState = {
  isActive: false,
  startTime: null,
  currentAppId: null,
  elapsedSeconds: 0,
};

// Timer interval reference
let timerInterval: NodeJS.Timeout | null = null;

// AppState listener reference
let appStateSubscription: any = null;

/**
 * Start a monitoring session for a specific app
 */
export async function startSession(viceAppId: string): Promise<{ success: boolean; error?: any }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    // Get the vice app to find the user ID
    const { data: viceApp, error: appError } = await supabase
      .from('vice_apps')
      .select('id, user_id')
      .eq('id', viceAppId)
      .single();

    if (appError || !viceApp) {
      return { success: false, error: 'Vice app not found' };
    }

    // Create a new session record
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .insert({
        vice_app_id: viceAppId,
        start_time: new Date().toISOString(),
      })
      .select()
      .single();

    if (sessionError) {
      return { success: false, error: sessionError };
    }

    // Update in-memory state
    sessionState = {
      isActive: true,
      startTime: new Date(),
      currentAppId: viceAppId,
      elapsedSeconds: 0,
    };

    // Start the timer
    startTimer();

    // Setup AppState listener to pause/resume on background/foreground
    setupAppStateListener();

    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
}

/**
 * End the current monitoring session
 */
export async function endSession(): Promise<{ success: boolean; error?: any; sessionId?: string }> {
  try {
    if (!sessionState.isActive || !sessionState.currentAppId) {
      return { success: false, error: 'No active session' };
    }

    const elapsedSeconds = sessionState.elapsedSeconds;
    const viceAppId = sessionState.currentAppId;

    // Stop timer and cleanup
    stopTimer();
    if (appStateSubscription) {
      appStateSubscription.remove();
      appStateSubscription = null;
    }

    // Get the session record to update
    const { data: session, error: fetchError } = await supabase
      .from('sessions')
      .select('id')
      .eq('vice_app_id', viceAppId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchError || !session) {
      return { success: false, error: 'Session not found' };
    }

    // Update session with end time and duration
    const durationMinutes = Math.floor(elapsedSeconds / 60);
    const { error: updateError } = await supabase
      .from('sessions')
      .update({
        end_time: new Date().toISOString(),
        duration: durationMinutes,
      })
      .eq('id', session.id);

    if (updateError) {
      return { success: false, error: updateError };
    }

    // Reset state
    sessionState = {
      isActive: false,
      startTime: null,
      currentAppId: null,
      elapsedSeconds: 0,
    };

    return { success: true, sessionId: session.id };
  } catch (error) {
    return { success: false, error };
  }
}

/**
 * Get current session state
 */
export function getSessionState(): SessionState {
  return { ...sessionState };
}

/**
 * Get elapsed time in seconds
 */
export function getElapsedSeconds(): number {
  return sessionState.elapsedSeconds;
}

/**
 * Get elapsed time formatted as MM:SS
 */
export function getFormattedTime(): string {
  const minutes = Math.floor(sessionState.elapsedSeconds / 60);
  const seconds = sessionState.elapsedSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Start the session timer
 */
function startTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
  }

  timerInterval = setInterval(() => {
    if (sessionState.isActive) {
      sessionState.elapsedSeconds += 1;
    }
  }, 1000);
}

/**
 * Stop the session timer
 */
function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

/**
 * Setup AppState listener to handle background/foreground transitions
 */
function setupAppStateListener() {
  appStateSubscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
    if (nextAppState === 'background' || nextAppState === 'inactive') {
      // App went to background - pause timer
      stopTimer();
    } else if (nextAppState === 'active') {
      // App came to foreground - resume timer
      if (sessionState.isActive) {
        startTimer();
      }
    }
  });
}

/**
 * Check if a session has exceeded the daily limit and create a ticket if needed
 */
export async function checkLimitAndCreateTicket(
  sessionId: string,
  durationMinutes: number
): Promise<{ ticketCreated: boolean; ticket?: any; error?: any }> {
  try {
    // Get the session with vice app info
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select(`
        id,
        vice_app_id,
        duration,
        vice_apps:viceApp (
          id,
          daily_limit,
          user_id
        )
      `)
      .eq('id', sessionId)
      .single();

    if (sessionError || !session) {
      return { ticketCreated: false, error: 'Session not found' };
    }

    const viceApp = Array.isArray(session.vice_apps) ? session.vice_apps[0] : session.vice_apps;
    const dailyLimit = viceApp?.daily_limit;
    const userId = viceApp?.user_id;

    // Check if limit exceeded
    if (durationMinutes > dailyLimit) {
      // Get active friendships where this user is the suspect
      const { data: friendships } = await supabase
        .from('friendships')
        .select('cop_id')
        .eq('suspect_id', userId)
        .eq('status', 'active');

      if (friendships && friendships.length > 0) {
        // Create a ticket for each cop
        const tickets = [];
        for (const friendship of friendships) {
          const excessMinutes = durationMinutes - dailyLimit;
          const penaltyAmount = excessMinutes * 10; // 10 pushups per excess minute

          const { data: ticket, error: ticketError } = await supabase
            .from('tickets')
            .insert({
              session_id: sessionId,
              suspect_id: userId,
              cop_id: friendship.cop_id,
              reason: `Exceeded daily limit by ${excessMinutes} minutes (${durationMinutes}/${dailyLimit} min)`,
              amount: penaltyAmount,
              status: 'open',
            })
            .select()
            .single();

          if (ticket) {
            tickets.push(ticket);
          }
        }

        return { ticketCreated: tickets.length > 0, ticket: tickets };
      }
    }

    return { ticketCreated: false };
  } catch (error) {
    return { ticketCreated: false, error };
  }
}
