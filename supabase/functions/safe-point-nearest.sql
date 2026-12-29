-- Titik aman terverifikasi terdekat untuk navigasi evakuasi.
-- Hanya verified = true yang boleh jadi tujuan rute warga.
CREATE OR REPLACE FUNCTION nearest_safe_point(p_lat float, p_lon float, p_radius_km float DEFAULT 25)
RETURNS TABLE (id bigint, name text, lat float, lon float, facilities text[], distance_km float)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id, name,
         ST_Y(location::geometry), ST_X(location::geometry), facilities,
         ST_Distance(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography) / 1000
  FROM safe_points
  WHERE verified = true
    AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography, p_radius_km * 1000)
  ORDER BY distance_km LIMIT 1;
$$;
