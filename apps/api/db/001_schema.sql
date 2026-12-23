-- AlertForest fondasi: Jabodetabek + Karawang, desa terpencil terdeteksi.
-- Prinsip data: asli sebisa mungkin, kekosongan ditandai jujur.
CREATE EXTENSION IF NOT EXISTS postgis;

-- Warga tanpa akun: identitas = perangkat + token push.
CREATE TABLE IF NOT EXISTS devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  push_token TEXT UNIQUE,
  platform TEXT,
  last_location GEOGRAPHY(POINT, 4326),
  last_seen_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Titik api satelit (FIRMS VIIRS/MODIS, Himawari).
CREATE TABLE IF NOT EXISTS hotspots (
  id BIGSERIAL PRIMARY KEY,
  source TEXT NOT NULL,               -- firms-viirs | firms-modis | himawari
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  frp_mw REAL,                        -- fire radiative power
  confidence TEXT,
  detected_at TIMESTAMPTZ NOT NULL,
  ingested_at TIMESTAMPTZ DEFAULT now(),
  raw JSONB
);
CREATE INDEX IF NOT EXISTS hotspots_loc_idx ON hotspots USING GIST (location);
CREATE INDEX IF NOT EXISTS hotspots_time_idx ON hotspots (detected_at DESC);

-- Laporan warga (anonim, triage AI, verifikasi manusia).
CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  device_id UUID REFERENCES devices(id),
  kind TEXT NOT NULL,                 -- asap | titik-api
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  description TEXT,
  tags TEXT[] DEFAULT '{}',
  photo_url TEXT,
  ai_smoke_score REAL,                -- triage foto, NULL = belum dinilai
  status TEXT DEFAULT 'terkirim',     -- terkirim | terverifikasi | ditolak
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reports_loc_idx ON reports USING GIST (location);

-- Titik aman terdaftar.
CREATE TABLE IF NOT EXISTS safe_points (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  facilities TEXT[] DEFAULT '{}',
  capacity INT,
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS safe_points_loc_idx ON safe_points USING GIST (location);

-- Alert terkirim (tangga jarak 10/5/3 km).
CREATE TABLE IF NOT EXISTS alerts (
  id BIGSERIAL PRIMARY KEY,
  device_id UUID REFERENCES devices(id),
  level TEXT NOT NULL,                -- siaga | peringatan | critical
  fire_distance_km REAL NOT NULL,
  hotspot_id BIGINT REFERENCES hotspots(id),
  sent_at TIMESTAMPTZ DEFAULT now()
);

-- Skor risiko per grid desa (output model 2).
CREATE TABLE IF NOT EXISTS risk_scores (
  id BIGSERIAL PRIMARY KEY,
  cell_id TEXT NOT NULL,              -- H3 / grid desa
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  score REAL NOT NULL,                -- 0..100
  level TEXT NOT NULL,                -- low | moderate | critical
  reasons JSONB DEFAULT '[]',
  computed_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS risk_scores_cell_idx ON risk_scores (cell_id, computed_at DESC);
