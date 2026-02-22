-- ScreenTime Police - Initial Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Policies for users
CREATE POLICY "Users can view their own data"
  ON users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own data"
  ON users FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own data"
  ON users FOR UPDATE
  USING (auth.uid() = id);

-- Friendships table (cop-suspect relationships)
CREATE TABLE IF NOT EXISTS friendships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cop_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  suspect_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(cop_id, suspect_id)
);

ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view friendships where they are cop or suspect"
  ON friendships FOR SELECT
  USING (auth.uid() = cop_id OR auth.uid() = suspect_id);

CREATE POLICY "Users can create friendships"
  ON friendships FOR INSERT
  WITH CHECK (auth.uid() = cop_id);

CREATE POLICY "Users can update friendships they are part of"
  ON friendships FOR UPDATE
  USING (auth.uid() = cop_id OR auth.uid() = suspect_id);

-- Vice Apps table (apps to monitor)
CREATE TABLE IF NOT EXISTS vice_apps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bundle_id TEXT NOT NULL,
  app_name TEXT NOT NULL,
  daily_limit INTEGER NOT NULL CHECK (daily_limit > 0),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE vice_apps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own vice apps"
  ON vice_apps FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own vice apps"
  ON vice_apps FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own vice apps"
  ON vice_apps FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own vice apps"
  ON vice_apps FOR DELETE
  USING (auth.uid() = user_id);

-- Sessions table (tracking app usage)
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vice_app_id UUID NOT NULL REFERENCES vice_apps(id) ON DELETE CASCADE,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE,
  duration INTEGER, -- in minutes
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sessions for their vice apps"
  ON sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM vice_apps 
      WHERE vice_apps.id = sessions.vice_app_id 
      AND vice_apps.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert sessions for their vice apps"
  ON sessions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM vice_apps 
      WHERE vice_apps.id = sessions.vice_app_id 
      AND vice_apps.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update sessions for their vice apps"
  ON sessions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM vice_apps 
      WHERE vice_apps.id = sessions.vice_app_id 
      AND vice_apps.user_id = auth.uid()
    )
  );

-- Tickets table (penalties)
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  suspect_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cop_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'paid', 'disputed')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Suspects can view their own tickets"
  ON tickets FOR SELECT
  USING (auth.uid() = suspect_id);

CREATE POLICY "Cops can view tickets they issued"
  ON tickets FOR SELECT
  USING (auth.uid() = cop_id);

CREATE POLICY "Cops can create tickets"
  ON tickets FOR INSERT
  WITH CHECK (auth.uid() = cop_id);

CREATE POLICY "Cops can update tickets they issued"
  ON tickets FOR UPDATE
  USING (auth.uid() = cop_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_friendships_cop ON friendships(cop_id);
CREATE INDEX IF NOT EXISTS idx_friendships_suspect ON friendships(suspect_id);
CREATE INDEX IF NOT EXISTS idx_vice_apps_user ON vice_apps(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_vice_app ON sessions(vice_app_id);
CREATE INDEX IF NOT EXISTS idx_tickets_suspect ON tickets(suspect_id);
CREATE INDEX IF NOT EXISTS idx_tickets_cop ON tickets(cop_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);

-- Function to create user record on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create user on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
