/**
 * Demo Seed Script for ScreenTime Police
 * 
 * This script helps set up demo data for testing the app flow.
 * Run this after creating your Supabase project and updating .env
 * 
 * Usage: npx ts-node scripts/seed-demo.ts
 */

import { createClient } from '@supabase/supabase-js';

// You'll need to replace these with your actual Supabase credentials
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'YOUR_SUPABASE_URL';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'YOUR_SERVICE_KEY';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

async function seedDemoData() {
  console.log('🌱 Seeding demo data...\n');

  // Create demo users
  console.log('1. Creating demo users...');
  
  // Note: In a real app, users would sign up through the auth flow
  // This is just for demo/testing purposes
  
  const demoUsers = [
    { email: 'suspect@example.com', name: 'Suspect User' },
    { email: 'cop@example.com', name: 'Cop User' },
  ];

  // Create vice apps (demo data)
  console.log('2. Creating vice apps...');
  const viceApps = [
    { app_name: 'Instagram', bundle_id: 'com.instagram.android', daily_limit: 30 },
    { app_name: 'TikTok', bundle_id: 'com.zhiliaoapp.musically', daily_limit: 20 },
    { app_name: 'Twitter', bundle_id: 'com.twitter.android', daily_limit: 15 },
    { app_name: 'YouTube', bundle_id: 'com.google.android.youtube', daily_limit: 45 },
  ];

  console.log('\n✅ Demo data structure:');
  console.log('─────────────────────────────────────');
  console.log('Vice Apps to create:');
  viceApps.forEach(app => {
    console.log(`  • ${app.app_name}: ${app.daily_limit} min/day`);
  });

  console.log('\n📋 Setup Instructions:');
  console.log('─────────────────────────────────────');
  console.log('1. Create your Supabase project at https://supabase.com');
  console.log('2. Run the SQL migration to create tables (see supabase/migrations/)');
  console.log('3. Update .env with your Supabase URL and anon key');
  console.log('4. Sign up two users through the app:');
  console.log('   - One as the "suspect" (person being monitored)');
  console.log('   - One as the "cop" (person doing the monitoring)');
  console.log('5. Create a friendship between them in the Supabase dashboard');
  console.log('6. Add vice apps for the suspect user');
  console.log('7. Test the flow:');
  console.log('   - Suspect starts a session');
  console.log('   - Exceeds the daily limit');
  console.log('   - Ticket is automatically created');
  console.log('   - Cop sees the ticket in Cop View');
  console.log('   - Suspect can pay the ticket');

  console.log('\n🎯 Test Flow:');
  console.log('─────────────────────────────────────');
  console.log('1. Login as suspect');
  console.log('2. Go to Dashboard');
  console.log('3. Select a vice app (e.g., Instagram - 30 min limit)');
  console.log('4. Click "Start Session"');
  console.log('5. Wait for timer to exceed the limit (or modify for testing)');
  console.log('6. Click "End Session"');
  console.log('7. Check Tickets tab - should see a new ticket');
  console.log('8. Login as cop');
  console.log('9. Go to Cop View');
  console.log('10. See the ticket and mark as paid');

  console.log('\n✨ Ready to test!');
}

seedDemoData().catch(console.error);
