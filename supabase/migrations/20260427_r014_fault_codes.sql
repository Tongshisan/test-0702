-- R014: Fault Code Database Schema
-- Run this in your Supabase SQL Editor

CREATE TABLE IF NOT EXISTS fault_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand TEXT NOT NULL,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  model TEXT,
  code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical', 'fatal')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  common_causes TEXT[] DEFAULT '{}',
  fix_steps TEXT[] DEFAULT '{}',
  affected_products TEXT[] DEFAULT '{}',
  ai_enhanced BOOLEAN DEFAULT false,
  confidence_score NUMERIC(3,2) DEFAULT 0.5,
  source_url TEXT,
  community_verified_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(brand, code)
);

CREATE INDEX IF NOT EXISTS idx_fault_codes_brand ON fault_codes(brand);
CREATE INDEX IF NOT EXISTS idx_fault_codes_code ON fault_codes(code);
CREATE INDEX IF NOT EXISTS idx_fault_codes_severity ON fault_codes(severity);
CREATE INDEX IF NOT EXISTS idx_fault_codes_product ON fault_codes(product_id);

ALTER TABLE fault_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read fault_codes" ON fault_codes FOR SELECT USING (true);
CREATE POLICY "Admin write fault_codes" ON fault_codes FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- Seed Victron MPPT error codes
INSERT INTO fault_codes (brand, code, severity, title, description, common_causes, fix_steps, affected_products, source_url) VALUES
  ('Victron', '1', 'warning', 'Battery temperature too high', 'The battery temperature sensor reports a temperature above safe charging limits.', ARRAY['High ambient temperature', 'Poor ventilation around battery', 'Faulty temperature sensor'], ARRAY['Check battery ventilation', 'Move battery to cooler location', 'Verify temperature sensor connection'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '2', 'warning', 'Battery temperature too low', 'The battery temperature sensor reports a temperature below safe charging limits.', ARRAY['Cold weather conditions', 'Faulty temperature sensor'], ARRAY['Insulate battery compartment', 'Use battery heater if available', 'Verify temperature sensor connection'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '3', 'critical', 'Battery voltage too high', 'The battery voltage has exceeded the maximum safe charging voltage.', ARRAY['Incorrect battery type setting', 'Battery overcharging', 'Faulty voltage sensor'], ARRAY['Verify battery type setting in VE.Configure', 'Check battery condition', 'Verify voltage sensor calibration'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT', 'Victron MultiPlus'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '4', 'critical', 'Battery voltage too low', 'The battery voltage has dropped below the minimum safe operating voltage.', ARRAY['Battery deeply discharged', 'Battery failure', 'Loose battery connections'], ARRAY['Charge battery immediately', 'Check battery connections', 'Test battery capacity', 'Replace battery if failed'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT', 'Victron MultiPlus'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '5', 'warning', 'PV array voltage too high', 'The solar panel array voltage has exceeded the MPPT maximum input voltage.', ARRAY['Too many panels in series', 'Cold weather increasing Voc', 'Incorrect panel configuration'], ARRAY['Reduce number of panels in series', 'Check panel Voc at lowest expected temperature', 'Reconfigure panel array'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '6', 'critical', 'PV array voltage too low', 'The solar panel array voltage is below the MPPT minimum operating voltage.', ARRAY['Shading on panels', 'Panel disconnection', 'Insufficient panels for battery voltage'], ARRAY['Check for shading', 'Verify panel connections', 'Ensure sufficient panels in series'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '7', 'warning', 'PV array short circuit', 'A short circuit has been detected in the solar panel array wiring.', ARRAY['Damaged panel wiring', 'Water ingress in junction box', 'Incorrect wiring'], ARRAY['Inspect panel wiring for damage', 'Check junction boxes for water', 'Verify wiring polarity'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '8', 'critical', 'PV array overcurrent', 'The solar panel array current has exceeded the MPPT maximum input current.', ARRAY['Panel array oversized', 'Parallel string mismatch', 'Faulty current sensor'], ARRAY['Verify panel array current rating', 'Check parallel string configuration', 'Reduce panel count if necessary'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '17', 'warning', 'Charger temperature too high', 'The charger internal temperature has exceeded safe operating limits.', ARRAY['High ambient temperature', 'Poor ventilation', 'Excessive charging current'], ARRAY['Improve charger ventilation', 'Reduce charging current if possible', 'Move charger to cooler location'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '18', 'warning', 'Charger overcurrent', 'The charger output current has exceeded safe limits.', ARRAY['Battery bank too small for charger', 'Battery internal short', 'Faulty current sensor'], ARRAY['Verify battery bank capacity', 'Check battery condition', 'Reduce charger current limit'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT', 'Victron MultiPlus'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '19', 'critical', 'Charger internal fault', 'An internal hardware fault has been detected in the charger.', ARRAY['Internal component failure', 'Firmware bug', 'Power surge damage'], ARRAY['Update firmware to latest version', 'Contact Victron support', 'Replace unit if under warranty'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT', 'Victron MultiPlus'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '20', 'warning', 'Bulk time limit reached', 'The charger has been in bulk charge mode longer than the configured time limit.', ARRAY['Battery not accepting charge', 'Insufficient solar power', 'Battery sulfation'], ARRAY['Check battery condition', 'Verify solar input is sufficient', 'Consider battery equalization'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '21', 'warning', 'Absorption time limit reached', 'The charger has been in absorption mode longer than the configured time limit.', ARRAY['Battery not reaching full charge', 'Incorrect absorption voltage', 'Battery aging'], ARRAY['Check absorption voltage setting', 'Test battery capacity', 'Adjust absorption time if needed'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '22', 'warning', 'Float voltage mismatch', 'The float voltage is not at the expected level.', ARRAY['Incorrect float voltage setting', 'Battery temperature compensation issue', 'Load drawing from battery'], ARRAY['Verify float voltage setting', 'Check temperature compensation', 'Verify no excessive loads during float'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '23', 'warning', 'Equalization required', 'The battery requires equalization charging.', ARRAY['Battery cell imbalance', 'Sulfation buildup', 'Periodic maintenance due'], ARRAY['Initiate equalization charge', 'Monitor battery during equalization', 'Check electrolyte levels (flooded batteries)'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '24', 'warning', 'Battery not detected', 'The charger cannot detect a connected battery.', ARRAY['Battery disconnected', 'Blown fuse', 'Loose connections', 'Battery completely flat'], ARRAY['Check battery connections', 'Verify fuses are intact', 'Check battery voltage with multimeter'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT', 'Victron MultiPlus'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '25', 'warning', 'Remote control lost', 'Communication with the remote control panel has been lost.', ARRAY['VE.Direct cable disconnected', 'Bluetooth connection lost', 'Remote panel powered off'], ARRAY['Check VE.Direct cable connection', 'Re-pair Bluetooth device', 'Verify remote panel power'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '26', 'critical', 'PV reverse polarity', 'The solar panel array has been connected with reverse polarity.', ARRAY['Panel wiring reversed', 'Incorrect MC4 connector orientation'], ARRAY['IMMEDIATELY disconnect solar panels', 'Check panel wiring polarity', 'Verify MC4 connector orientation', 'Reconnect with correct polarity'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '27', 'warning', 'PV array not configured', 'No solar panel array has been configured or detected.', ARRAY['Panels not connected', 'PV input breaker off', 'Faulty PV wiring'], ARRAY['Connect solar panels', 'Turn on PV input breaker', 'Check PV wiring continuity'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT'], 'https://www.victronenergy.com/live/mppt-error-codes'),
  ('Victron', '28', 'warning', 'Battery type not set', 'The battery type has not been configured in the charger settings.', ARRAY['New installation not configured', 'Settings reset to default', 'Firmware update reset settings'], ARRAY['Configure battery type in VE.Configure or VictronConnect', 'Set correct charge voltages', 'Save settings to non-volatile memory'], ARRAY['Victron SmartSolar MPPT', 'Victron BlueSolar MPPT', 'Victron MultiPlus'], 'https://www.victronenergy.com/live/mppt-error-codes')
ON CONFLICT (brand, code) DO NOTHING;

-- Seed Renogy error codes
INSERT INTO fault_codes (brand, code, severity, title, description, common_causes, fix_steps, affected_products, source_url) VALUES
  ('Renogy', 'E01', 'warning', 'Battery overvoltage', 'Battery voltage exceeds safe charging limit.', ARRAY['Incorrect battery type setting', 'Battery overcharging', 'Faulty voltage sensor'], ARRAY['Verify battery type setting', 'Check battery condition', 'Calibrate voltage sensor'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer', 'Renogy DCC50S'], 'https://www.renogy.com/'),
  ('Renogy', 'E02', 'critical', 'Battery undervoltage', 'Battery voltage has dropped below safe operating level.', ARRAY['Battery deeply discharged', 'Battery failure', 'Loose connections'], ARRAY['Charge battery immediately', 'Check connections', 'Test battery capacity'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer', 'Renogy DCC50S'], 'https://www.renogy.com/'),
  ('Renogy', 'E03', 'warning', 'PV overvoltage', 'Solar panel voltage exceeds MPPT maximum input.', ARRAY['Too many panels in series', 'Cold weather Voc increase'], ARRAY['Reduce series panels', 'Check Voc at low temp'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer'], 'https://www.renogy.com/'),
  ('Renogy', 'E04', 'warning', 'PV overcurrent', 'Solar panel current exceeds MPPT maximum input.', ARRAY['Oversized array', 'Parallel string mismatch'], ARRAY['Verify array current rating', 'Check parallel configuration'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer'], 'https://www.renogy.com/'),
  ('Renogy', 'E05', 'warning', 'Charger overtemperature', 'Internal charger temperature too high.', ARRAY['Poor ventilation', 'High ambient temp', 'Excessive current'], ARRAY['Improve ventilation', 'Reduce current if possible', 'Move to cooler location'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer', 'Renogy DCC50S'], 'https://www.renogy.com/'),
  ('Renogy', 'E06', 'critical', 'Load overcurrent', 'Load output current exceeds safe limit.', ARRAY['Oversized load', 'Short circuit in load wiring'], ARRAY['Reduce load', 'Check load wiring for shorts'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer'], 'https://www.renogy.com/'),
  ('Renogy', 'E07', 'warning', 'Load short circuit', 'Short circuit detected on load output.', ARRAY['Damaged load wiring', 'Faulty load device'], ARRAY['Disconnect loads', 'Inspect wiring', 'Test devices individually'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer'], 'https://www.renogy.com/'),
  ('Renogy', 'E08', 'warning', 'Battery not detected', 'No battery connected or detected.', ARRAY['Battery disconnected', 'Blown fuse', 'Flat battery'], ARRAY['Check battery connections', 'Verify fuses', 'Test battery voltage'], ARRAY['Renogy Rover MPPT', 'Renogy Wanderer', 'Renogy DCC50S'], 'https://www.renogy.com/')
ON CONFLICT (brand, code) DO NOTHING;

-- Seed REDARC fault codes
INSERT INTO fault_codes (brand, code, severity, title, description, common_causes, fix_steps, affected_products, source_url) VALUES
  ('REDARC', 'F-01', 'warning', 'Battery high voltage', 'Battery voltage above safe limit.', ARRAY['Incorrect battery profile', 'Overcharging condition'], ARRAY['Verify battery profile', 'Check charging source'], ARRAY['REDARC BCDC', 'REDARC Manager30'], 'https://www.redarc.com.au/'),
  ('REDARC', 'F-02', 'critical', 'Battery low voltage', 'Battery voltage below safe operating level.', ARRAY['Deep discharge', 'Battery failure'], ARRAY['Charge immediately', 'Test battery'], ARRAY['REDARC BCDC', 'REDARC Manager30'], 'https://www.redarc.com.au/'),
  ('REDARC', 'F-03', 'warning', 'Solar input high', 'Solar input voltage too high.', ARRAY['Excess panels in series', 'Cold weather'], ARRAY['Reduce panel count', 'Check Voc specs'], ARRAY['REDARC BCDC', 'REDARC Manager30'], 'https://www.redarc.com.au/'),
  ('REDARC', 'F-04', 'warning', 'Solar input low', 'Solar input voltage too low to charge.', ARRAY['Shading', 'Insufficient panels', 'Disconnection'], ARRAY['Check for shading', 'Verify connections', 'Add panels if needed'], ARRAY['REDARC BCDC', 'REDARC Manager30'], 'https://www.redarc.com.au/'),
  ('REDARC', 'F-05', 'warning', 'Overtemperature', 'Unit internal temperature too high.', ARRAY['Poor ventilation', 'High ambient temp'], ARRAY['Improve airflow', 'Reduce load'], ARRAY['REDARC BCDC', 'REDARC Manager30'], 'https://www.redarc.com.au/'),
  ('REDARC', 'F-06', 'critical', 'Alternator not detected', 'No alternator input detected.', ARRAY['Alternator failure', 'Wiring fault', 'Ignition off'], ARRAY['Check alternator output', 'Verify wiring', 'Turn ignition on'], ARRAY['REDARC BCDC1225', 'REDARC BCDC1240'], 'https://www.redarc.com.au/')
ON CONFLICT (brand, code) DO NOTHING;