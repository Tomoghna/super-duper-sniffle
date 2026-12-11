ALTER TABLE identity.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE identity.admin_users ADD CONSTRAINT admin_users_role_check
  CHECK (role IN ('admin', 'trainer', 'member'));

ALTER TABLE members.members ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE members.members ADD COLUMN IF NOT EXISTS chat_last_sent_at TIMESTAMPTZ;
ALTER TABLE members.members ADD COLUMN IF NOT EXISTS account_role TEXT NOT NULL DEFAULT 'member';
ALTER TABLE members.members ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE members.members DROP CONSTRAINT IF EXISTS members_account_role_check;
ALTER TABLE members.members ADD CONSTRAINT members_account_role_check
  CHECK (account_role IN ('admin', 'trainer', 'member'));

ALTER TABLE billing.payments ALTER COLUMN recorded_by DROP NOT NULL;
ALTER TABLE billing.payments ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT UNIQUE;
ALTER TABLE billing.payments ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT UNIQUE;
ALTER TABLE billing.payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE billing.payments ADD CONSTRAINT payments_status_check
  CHECK (status IN ('Pending verification', 'Pending payment', 'Paid', 'Failed'));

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

CREATE INDEX IF NOT EXISTS members_group_messages_sent_idx ON members.group_messages (sent_at DESC);
CREATE INDEX IF NOT EXISTS members_notifications_member_created_idx ON members.notifications (member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS identity_admin_notifications_admin_created_idx ON identity.admin_notifications (admin_id, created_at DESC);
CREATE INDEX IF NOT EXISTS members_food_logs_member_logged_idx ON members.food_logs (member_id, logged_at DESC);
