CREATE OR REPLACE FUNCTION insert_hotspot(p_lat float, p_lon float, p_frp real, p_confidence text, p_detected timestamptz)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO hotspots (source, location, frp_mw, confidence, detected_at)
  VALUES ('firms-viirs', ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography, p_frp, p_confidence, p_detected);
$$;
CREATE OR REPLACE FUNCTION nearest_hotspot(p_lat float, p_lon float)
RETURNS TABLE (id bigint, frp_mw real, confidence text, detected_at timestamptz, lat float, lon float, distance_km float)
LANGUAGE sql AS $$
  SELECT id, frp_mw, confidence, detected_at,
         ST_Y(location::geometry), ST_X(location::geometry),
         ST_Distance(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography) / 1000
  FROM hotspots
  WHERE detected_at > now() - interval '24 hours'
  ORDER BY distance_km LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION insert_report(p_kind text, p_lat float, p_lon float, p_description text, p_tags text[])
RETURNS bigint LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO reports (kind, location, description, tags)
  VALUES (p_kind, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography, p_description, p_tags)
  RETURNING id;
$$;
CREATE OR REPLACE FUNCTION insert_safe_point(p_name text, p_lat float, p_lon float, p_facilities text[])
RETURNS bigint LANGUAGE sql SECURITY DEFINER AS $$
  INSERT INTO safe_points (name, location, facilities, verified)
  VALUES (p_name, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography, p_facilities, false)
  RETURNING id;
$$;
CREATE OR REPLACE FUNCTION fusion_evidence(p_lat float, p_lon float)
RETURNS TABLE (hotspots_10km bigint, nearest_hotspot_km float, reports_5km bigint, reports_24h bigint)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT
    (SELECT count(*) FROM hotspots
      WHERE detected_at > now() - interval '24 hours'
        AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography, 10000)),
    (SELECT ST_Distance(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography) / 1000
      FROM hotspots WHERE detected_at > now() - interval '24 hours'
      ORDER BY ST_Distance(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography) LIMIT 1),
    (SELECT count(*) FROM reports
      WHERE created_at > now() - interval '24 hours'
        AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography, 5000)),
    (SELECT count(*) FROM reports WHERE created_at > now() - interval '24 hours');
$$;
