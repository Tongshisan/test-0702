-- R012: Campsite Legal Intelligence Schema
-- Run this in your Supabase SQL Editor

ALTER TABLE campsites 
  ADD COLUMN IF NOT EXISTS legal_status TEXT DEFAULT 'unknown' CHECK (legal_status IN ('legal', 'restricted', 'prohibited', 'unknown')),
  ADD COLUMN IF NOT EXISTS max_nights_limit INTEGER,
  ADD COLUMN IF NOT EXISTS permit_required BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS permit_url TEXT,
  ADD COLUMN IF NOT EXISTS bylaw_source TEXT,
  ADD COLUMN IF NOT EXISTS night_rules TEXT,
  ADD COLUMN IF NOT EXISTS seasonal_restrictions TEXT,
  ADD COLUMN IF NOT EXISTS council_zone TEXT,
  ADD COLUMN IF NOT EXISTS legal_last_verified TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS legal_notes TEXT;

CREATE TABLE IF NOT EXISTS camping_bylaws (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_name TEXT NOT NULL,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('council', 'national_park', 'state_park', 'private', 'crown_land', 'other')),
  country TEXT NOT NULL,
  state_province TEXT,
  lga_name TEXT,
  legal_status TEXT DEFAULT 'unknown' CHECK (legal_status IN ('legal', 'restricted', 'prohibited', 'unknown')),
  max_nights INTEGER,
  permit_required BOOLEAN DEFAULT false,
  permit_url TEXT,
  rules_summary TEXT,
  source_url TEXT,
  source_name TEXT,
  last_verified TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS camping_legal_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  source_url TEXT,
  country TEXT NOT NULL,
  coverage_area TEXT,
  last_scraped TIMESTAMPTZ,
  record_count INTEGER DEFAULT 0,
  confidence_score NUMERIC(3,2) DEFAULT 0.5,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campsites_legal_status ON campsites(legal_status);
CREATE INDEX IF NOT EXISTS idx_campsites_permit ON campsites(permit_required);
CREATE INDEX IF NOT EXISTS idx_camping_bylaws_zone ON camping_bylaws(zone_name, country);
CREATE INDEX IF NOT EXISTS idx_camping_bylaws_country ON camping_bylaws(country, state_province);

ALTER TABLE camping_bylaws ENABLE ROW LEVEL SECURITY;
ALTER TABLE camping_legal_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read camping_bylaws" ON camping_bylaws FOR SELECT USING (true);
CREATE POLICY "Admin write camping_bylaws" ON camping_bylaws FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "Public read camping_legal_sources" ON camping_legal_sources FOR SELECT USING (true);
CREATE POLICY "Admin write camping_legal_sources" ON camping_legal_sources FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));