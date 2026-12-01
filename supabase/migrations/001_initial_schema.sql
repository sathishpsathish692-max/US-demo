-- =============================================================================
-- LeadRescue AI — Multi-Tenant SaaS PostgreSQL Schema (Supabase Compatible)
-- Migration: 001_initial_schema.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Organizations (Tenants)
CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  industry TEXT NOT NULL DEFAULT 'HVAC / Heating and Cooling',
  country TEXT NOT NULL DEFAULT 'US',
  currency TEXT NOT NULL DEFAULT 'USD',
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Organization Members (RBAC & Tenant Isolation)
CREATE TABLE IF NOT EXISTS organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'dispatcher', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, user_id)
);

-- 3. Business Settings (Per-Tenant Configuration)
CREATE TABLE IF NOT EXISTS business_settings (
  organization_id TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  business_email TEXT NOT NULL,
  business_phone TEXT NOT NULL,
  business_address TEXT NOT NULL,
  service_zip_codes TEXT[] NOT NULL DEFAULT '{}',
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  business_hours JSONB NOT NULL DEFAULT '{
    "monday": {"open": "08:00", "close": "18:00", "enabled": true},
    "tuesday": {"open": "08:00", "close": "18:00", "enabled": true},
    "wednesday": {"open": "08:00", "close": "18:00", "enabled": true},
    "thursday": {"open": "08:00", "close": "18:00", "enabled": true},
    "friday": {"open": "08:00", "close": "18:00", "enabled": true},
    "saturday": {"open": "09:00", "close": "14:00", "enabled": true},
    "sunday": {"open": "00:00", "close": "00:00", "enabled": false}
  }'::jsonb,
  appointment_duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (appointment_duration_minutes BETWEEN 15 AND 240),
  followup_config JSONB NOT NULL DEFAULT '{
    "initialResponseDelayMinutes": 5,
    "reminderHoursBefore": 24,
    "maxFollowupsPerLead": 4,
    "autoCancelOnOptOut": true
  }'::jsonb,
  ai_instructions TEXT NOT NULL DEFAULT 'Be warm, concise, and helpful. Collect service request, ZIP code, name, contact info, urgency, and preferred appointment window. Never invent prices, guarantees, discounts, diagnoses, or confirm bookings without system confirmation.',
  demo_mode BOOLEAN NOT NULL DEFAULT TRUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  email_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  google_calendar_connected BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Services Offered
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  default_duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (default_duration_minutes BETWEEN 15 AND 240),
  is_emergency_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Leads
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  zip_code TEXT,
  city_state TEXT,
  service_requested TEXT NOT NULL,
  issue_description TEXT,
  lead_source TEXT NOT NULL CHECK (lead_source IN ('Website Form', 'AI Chat Widget', 'Phone Enquiry', 'Google Business', 'Referral', 'Manual Entry')),
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Qualified', 'Appointment Booked', 'Closed', 'Lost')),
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  qualification_score INTEGER NOT NULL DEFAULT 0 CHECK (qualification_score BETWEEN 0 AND 100),
  qualification_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  preferred_appointment_time TEXT,
  -- US Communication Compliance fields
  email_consent BOOLEAN NOT NULL DEFAULT FALSE,
  sms_consent BOOLEAN NOT NULL DEFAULT FALSE,
  consent_timestamp TIMESTAMPTZ,
  consent_source TEXT,
  opted_out BOOLEAN NOT NULL DEFAULT FALSE,
  do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
  opted_out_at TIMESTAMPTZ,
  first_response_seconds INTEGER,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Lead Notes
CREATE TABLE IF NOT EXISTS lead_notes (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Dispatcher',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('ai_chat', 'website_widget', 'email', 'sms')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'qualified', 'booked', 'closed')),
  collected_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'assistant', 'system')),
  content TEXT NOT NULL,
  engine TEXT NOT NULL DEFAULT 'simulated_fallback' CHECK (engine IN ('openai', 'simulated_fallback', 'human')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Appointments
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL,
  appointment_date DATE NOT NULL,
  start_time TEXT NOT NULL, -- HH:MM 24h in business timezone
  end_time TEXT NOT NULL,   -- HH:MM 24h in business timezone
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 15 AND 240),
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-show')),
  notes TEXT,
  external_calendar_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent double-booking of active appointments at the same organization, date, and start time
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_no_double_book
  ON appointments (organization_id, appointment_date, start_time)
  WHERE status IN ('Scheduled', 'Confirmed');

-- 10. Follow-up Tasks
CREATE TABLE IF NOT EXISTS follow_up_tasks (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  follow_up_type TEXT NOT NULL CHECK (follow_up_type IN ('Initial response', 'Lead follow-up', 'Appointment reminder', 'Post-appointment follow-up')),
  channel TEXT NOT NULL DEFAULT 'Email (Simulated)' CHECK (channel IN ('Email (Simulated)', 'SMS (Simulated)', 'Internal Task')),
  due_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Scheduled', 'Completed', 'Cancelled')),
  message_template TEXT,
  executed_at TIMESTAMPTZ,
  execution_result TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Communication Events
CREATE TABLE IF NOT EXISTS communication_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('Email', 'SMS', 'AI Chat', 'Internal Note')),
  direction TEXT NOT NULL CHECK (direction IN ('Inbound', 'Outbound', 'Internal')),
  subject TEXT,
  content TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'Simulated - Demo' CHECK (delivery_status IN ('Simulated - Demo', 'Blocked - Opted Out', 'Blocked - No Consent', 'Sent', 'Failed')),
  is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Audit Events
CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor TEXT NOT NULL DEFAULT 'demo_user',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_leads_org_status ON leads(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_org_created ON leads(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_org_date ON appointments(organization_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_followups_org_status ON follow_up_tasks(organization_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_comms_org_created ON communication_events(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_lead ON lead_notes(lead_id);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at ASC);

-- =============================================================================
-- Row Level Security (RLS) Policies for Multi-Tenant Isolation
-- =============================================================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_up_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

-- Helper function: checks if authenticated user belongs to the row's organization_id
CREATE OR REPLACE FUNCTION is_org_member(org_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM organization_members
    WHERE organization_id = org_id
      AND user_id = auth.uid()
  );
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

CREATE POLICY org_select ON organizations FOR SELECT USING (is_org_member(id));
CREATE POLICY member_select ON organization_members FOR SELECT USING (user_id = auth.uid() OR is_org_member(organization_id));
CREATE POLICY settings_tenant_isolation ON business_settings FOR ALL USING (is_org_member(organization_id));
CREATE POLICY services_tenant_isolation ON services FOR ALL USING (is_org_member(organization_id));
CREATE POLICY leads_tenant_isolation ON leads FOR ALL USING (is_org_member(organization_id));
CREATE POLICY notes_tenant_isolation ON lead_notes FOR ALL USING (is_org_member(organization_id));
CREATE POLICY convs_tenant_isolation ON conversations FOR ALL USING (is_org_member(organization_id));
CREATE POLICY msgs_tenant_isolation ON messages FOR ALL USING (is_org_member(organization_id));
CREATE POLICY appts_tenant_isolation ON appointments FOR ALL USING (is_org_member(organization_id));
CREATE POLICY followups_tenant_isolation ON follow_up_tasks FOR ALL USING (is_org_member(organization_id));
CREATE POLICY comms_tenant_isolation ON communication_events FOR ALL USING (is_org_member(organization_id));
CREATE POLICY audit_tenant_isolation ON audit_events FOR SELECT USING (is_org_member(organization_id));
