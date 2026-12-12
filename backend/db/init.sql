CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS members;
CREATE SCHEMA IF NOT EXISTS attendance;
CREATE SCHEMA IF NOT EXISTS billing;

CREATE TABLE IF NOT EXISTS identity.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'trainer', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS identity.password_reset_otps (
  email TEXT PRIMARY KEY,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  consumed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS members.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  price INTEGER NOT NULL CHECK (price > 0),
  duration_months INTEGER NOT NULL CHECK (duration_months > 0),
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  suspended_at TIMESTAMPTZ,
  account_role TEXT NOT NULL DEFAULT 'member' CHECK (account_role IN ('admin', 'trainer', 'member')),
  archived_at TIMESTAMPTZ,
  password_hash TEXT,
  chat_last_sent_at TIMESTAMPTZ,
  date_of_birth DATE,
  height_cm NUMERIC(6, 2),
  weight_kg NUMERIC(6, 2),
  address TEXT NOT NULL DEFAULT '',
  emergency_contact_name TEXT NOT NULL DEFAULT '',
  emergency_contact_phone TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members.member_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('passport', 'aadhaar')),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (member_id, kind)
);

CREATE TABLE IF NOT EXISTS members.membership_events (
  payment_id UUID PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES members.members(id),
  plan_name TEXT NOT NULL,
  duration_months INTEGER NOT NULL CHECK (duration_months > 0),
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id),
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checked_out_at TIMESTAMPTZ,
  UNIQUE (member_id, visit_date),
  CHECK (checked_out_at IS NULL OR checked_out_at >= checked_in_at)
);

CREATE TABLE IF NOT EXISTS billing.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('Cash', 'Razorpay')),
  status TEXT NOT NULL CHECK (status IN ('Pending verification', 'Pending payment', 'Paid', 'Failed')),
  reference TEXT NOT NULL UNIQUE,
  plan_name TEXT NOT NULL,
  duration_months INTEGER NOT NULL CHECK (duration_months > 0),
  recorded_by UUID REFERENCES identity.admin_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES identity.admin_users(id),
  razorpay_order_id TEXT UNIQUE,
  razorpay_payment_id TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS members.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  posted_by UUID NOT NULL REFERENCES identity.admin_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members.group_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id),
  body TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS identity.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES identity.admin_users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  UNIQUE (admin_id, source_key)
);

CREATE TABLE IF NOT EXISTS members.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS identity.admin_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES identity.admin_users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members.food_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members.members(id) ON DELETE CASCADE,
  food_name TEXT NOT NULL,
  calories INTEGER NOT NULL CHECK (calories BETWEEN 1 AND 20000),
  meal_type TEXT NOT NULL CHECK (meal_type IN ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS members.daily_steps (
  member_id UUID NOT NULL REFERENCES members.members(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  steps INTEGER NOT NULL CHECK (steps >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (member_id, activity_date)
);

CREATE INDEX IF NOT EXISTS members_members_expires_idx ON members.members (expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS members_plans_name_case_insensitive_idx ON members.plans (LOWER(name));
CREATE INDEX IF NOT EXISTS attendance_visits_member_date_idx ON attendance.visits (member_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS billing_payments_created_idx ON billing.payments (created_at DESC);
CREATE INDEX IF NOT EXISTS members_group_messages_sent_idx ON members.group_messages (sent_at DESC);
CREATE INDEX IF NOT EXISTS members_notifications_member_created_idx ON members.notifications (member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS identity_admin_notifications_admin_created_idx ON identity.admin_notifications (admin_id, created_at DESC);
CREATE INDEX IF NOT EXISTS members_food_logs_member_logged_idx ON members.food_logs (member_id, logged_at DESC);

INSERT INTO members.plans (name, price, duration_months, description)
VALUES
  ('Monthly', 1800, 1, 'Full gym access, month to month'),
  ('Quarterly', 4800, 3, 'A little more commitment, a little less cost'),
  ('Annual', 16800, 12, 'Best value for your training routine')
ON CONFLICT (name) DO NOTHING;
