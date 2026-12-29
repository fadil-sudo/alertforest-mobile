-- Daftar hotspot FIRMS dalam radius, untuk pin asli di Peta.
-- Jalankan sekali di SQL Editor Supabase. Aman dijalankan ulang.
CREATE OR REPLACE FUNCTION hotspots_near(p_lat float, p_lon float, p_radius_km float DEFAULT 50)
RETURNS TABLE (id bigint, frp_mw real, confidence text, detected_at timestamptz,
               lat float, lon float, distance_km float)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id, frp_mw, confidence, detected_at,
         ST_Y(location::geometry), ST_X(location::geometry),
         ST_Distance(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography) / 1000
  FROM hotspots
  WHERE detected_at > now() - interval '24 hours'
    AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography,
                   p_radius_km * 1000)
  ORDER BY distance_km
  LIMIT 100;
$$;
