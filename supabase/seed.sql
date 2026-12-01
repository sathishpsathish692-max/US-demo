-- =============================================================================
-- LeadRescue AI — Fictional Demo Seed Data for Summit Air Solutions (HVAC)
-- Note: All names, emails, phone numbers, and addresses are 100% fictional.
-- =============================================================================

INSERT INTO organizations (id, name, slug, industry, country, currency, timezone, is_demo)
VALUES (
  'org_summit_air_001',
  'Summit Air Solutions',
  'summit-air-solutions',
  'HVAC / Heating and Cooling',
  'US',
  'USD',
  'America/New_York',
  TRUE
) ON CONFLICT (id) DO NOTHING;

INSERT INTO business_settings (
  organization_id, business_name, business_email, business_phone, business_address,
  service_zip_codes, timezone, appointment_duration_minutes, demo_mode
) VALUES (
  'org_summit_air_001',
  'Summit Air Solutions',
  'dispatch@summitairsolutions.example.com',
  '(704) 555-0190',
  '4120 South Blvd, Suite 210, Charlotte, NC 28209',
  ARRAY['28202','28203','28204','28205','28207','28209','28210','28211','28226','28277'],
  'America/New_York',
  60,
  TRUE
) ON CONFLICT (organization_id) DO NOTHING;

INSERT INTO services (id, organization_id, name, category, description, default_duration_minutes, is_emergency_eligible) VALUES
  ('srv_ac_repair', 'org_summit_air_001', 'AC Repair & Diagnostics', 'Cooling', 'Full system diagnostic and repair for central AC and heat pumps.', 60, TRUE),
  ('srv_heating_repair', 'org_summit_air_001', 'Furnace & Heating Repair', 'Heating', 'Gas furnace, electric heat, and heat pump troubleshooting and repair.', 60, TRUE),
  ('srv_maintenance', 'org_summit_air_001', 'Seasonal HVAC Tune-Up', 'Maintenance', '21-point seasonal inspection, coil cleaning, and airflow check.', 60, FALSE),
  ('srv_install_quote', 'org_summit_air_001', 'New System Replacement Estimate', 'Installation', 'In-home load calculation and replacement system consultation.', 90, FALSE),
  ('srv_thermostat', 'org_summit_air_001', 'Smart Thermostat Installation', 'Controls', 'Installation and wiring verification for smart Wi-Fi thermostats.', 60, FALSE),
  ('srv_iaq', 'org_summit_air_001', 'Indoor Air Quality & Duct Inspection', 'Air Quality', 'Ductwork airflow testing, filtration, and humidity assessment.', 60, FALSE)
ON CONFLICT (id) DO NOTHING;
