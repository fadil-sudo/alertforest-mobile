import { useEffect, useRef } from 'react';
import { Image, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

export type MapMarker = {
  id: string;
  lat: number;
  lon: number;
  label?: string;
  color?: string;
  kind?: 'fire' | 'home' | 'pin' | 'safe' | 'smoke';
};

export type MapPolygon = {
  id: string;
  coordinates: number[][]; // GeoJSON [lon, lat], tertutup
  color: string;
  opacity?: number;
  dashed?: boolean;
};

type Props = {
  polygons?: MapPolygon[];
  center: { lat: number; lon: number };
  zoom?: number;
  markers?: MapMarker[];
  radiusKm?: number;
  userLocation?: { lat: number; lon: number } | null;
  route?: { lat: number; lon: number }[];
  mode?: '2d' | '3d-nav';
  variant?: 'default' | 'mono3d';
  style?: ViewStyle;
  onMapClick?: (lat: number, lon: number) => void;
  onMarkerPress?: (id: string) => void;
  interactive?: boolean;
};

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const LIME = '#B6F09C';
const LIME_CORE = '#8FE63F';
function monoRecolor(map: any) {
  for (const layer of map.getStyle().layers ?? []) {
    try {
      if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', '#E9E9E6');
      else if (layer.type === 'fill') map.setPaintProperty(layer.id, 'fill-color', /water/i.test(layer.id) ? '#C7CCC8' : '#DBDBD7');
      else if (layer.type === 'line') map.setPaintProperty(layer.id, 'line-color', /water/i.test(layer.id) ? '#C7CCC8' : '#FFFFFF');
      else if (layer.type === 'symbol') {
        map.setPaintProperty(layer.id, 'text-color', '#5A5A57');
        map.setPaintProperty(layer.id, 'text-halo-color', '#F2F2EF');
        map.setPaintProperty(layer.id, 'icon-opacity', 0.25);
      }
    } catch {}
  }
}
const MONO_JS = "for(const l of map.getStyle().layers||[]){try{if(l.type==='background')map.setPaintProperty(l.id,'background-color','#E9E9E6');else if(l.type==='fill')map.setPaintProperty(l.id,'fill-color',/water/i.test(l.id)?'#C7CCC8':'#DBDBD7');else if(l.type==='line')map.setPaintProperty(l.id,'line-color',/water/i.test(l.id)?'#C7CCC8':'#FFFFFF');else if(l.type==='symbol'){map.setPaintProperty(l.id,'text-color','#5A5A57');map.setPaintProperty(l.id,'text-halo-color','#F2F2EF');map.setPaintProperty(l.id,'icon-opacity',0.25);}}catch(e){}}";


// Peta realtime OpenStreetMap via MapLibre GL (gratis, tanpa token).
// mode '2d'     : peta datar untuk choose location / fire detection / hotspot detail.
// mode '3d-nav' : peta miring 3D + terrain, khusus navigasi rute ke safe point.
// Di native (Expo Go) tampil gambar statis; MapLibre Native menyusul via dev build.
export default function InteractiveMap({
  center,
  zoom = 13,
  markers = [],
  polygons = [],
  radiusKm,
  userLocation,
  route,
  mode = '2d',
  variant = 'default',
  style,
  onMapClick,
  onMarkerPress,
  interactive = true,
}: Props) {
  const hostRef = useRef<any>(null);
  const ctxRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const pressRef = useRef(onMarkerPress);
  pressRef.current = onMarkerPress;

  const drawOverlays = () => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const { map, maplibregl } = ctx;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (userLocation) {
      const el = document.createElement('div');
      el.style.cssText =
        variant === 'mono3d' ? 'width:16px;height:16px;border-radius:50%;background:#111;border:4px solid #B6F09C;box-shadow:0 0 0 10px rgba(143,230,63,.35),0 0 18px rgba(143,230,63,.9)' : 'width:18px;height:18px;border-radius:50%;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 8px rgba(37,99,235,.25),0 3px 8px rgba(0,0,0,.3)';
      markersRef.current.push(
        new maplibregl.Marker({ element: el }).setLngLat([userLocation.lon, userLocation.lat]).addTo(map),
      );
    }
    markers.forEach((m) => {
      const color = m.color ?? (m.kind === 'safe' ? '#15803D' : m.kind === 'home' ? '#064E3B' : '#E52421');
      const glyph = m.kind === 'home' ? '⌂' : m.kind === 'safe' ? '🛡' : m.kind === 'pin' ? '●' : '🔥';
      const el = document.createElement('div');
      el.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:pointer';
      el.innerHTML = m.kind === 'smoke'
        ? `<div style="background:#111;color:#8FE63F;font:700 11px 'Plus Jakarta Sans',sans-serif;padding:5px 10px;border-radius:999px;white-space:nowrap;border:1.5px solid #8FE63F;box-shadow:0 3px 10px rgba(0,0,0,.25)">${m.label ?? ''}</div>`
        : variant === 'mono3d'
        ? `${m.label ? `<div style="background:#111;color:#fff;font:700 10px 'Plus Jakarta Sans',sans-serif;padding:3px 8px;border-radius:999px;white-space:nowrap;margin-bottom:4px">${m.label}</div>` : ''}<div style="width:26px;height:26px;border-radius:50%;background:${LIME};display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 0 0 7px rgba(143,230,63,.35),0 0 20px rgba(143,230,63,.95)"><div style="width:9px;height:9px;border-radius:50%;background:${m.kind === 'fire' ? '#C22E24' : '#111'}"></div></div><div style="width:2px;height:12px;background:${LIME_CORE}"></div>`
        : `${m.label ? `<div style="background:#fff;border:1.5px solid ${color};color:${color};font:700 10px 'Plus Jakarta Sans',sans-serif;padding:2px 7px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.18);margin-bottom:3px">${m.label}</div>` : ''}<div style="width:32px;height:32px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-size:15px;border:2.5px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3)">${glyph}</div>`;
      el.onclick = () => pressRef.current?.(m.id);
      markersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([m.lon, m.lat]).addTo(map),
      );
    });

    const setSource = (id: string, data: any) => {
      const src = map.getSource(id);
      if (src) src.setData(data);
      else map.addSource(id, { type: 'geojson', data });
    };
    // Poligon zona bahaya / kerucut asap dari hazard.ts dan smoke.
    polygons.forEach((poly) => {
      setSource(`af-poly-${poly.id}`, {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [poly.coordinates] },
        properties: {},
      });
      if (!map.getLayer(`af-poly-${poly.id}-fill`))
        map.addLayer({ id: `af-poly-${poly.id}-fill`, type: 'fill', source: `af-poly-${poly.id}`,
          paint: { 'fill-color': poly.color, 'fill-opacity': poly.opacity ?? 0.16 } });
      if (!map.getLayer(`af-poly-${poly.id}-line`))
        map.addLayer({ id: `af-poly-${poly.id}-line`, type: 'line', source: `af-poly-${poly.id}`,
          paint: { 'line-color': poly.color, 'line-width': 2,
            ...(poly.dashed ? { 'line-dasharray': [3, 2] } : {}) } });
    });
    if (radiusKm) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * 2 * Math.PI;
        pts.push([
          center.lon + (radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180))) * Math.cos(a),
          center.lat + (radiusKm / 110.57) * Math.sin(a),
        ]);
      }
      setSource('af-radius', {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [pts] },
        properties: {},
      });
      if (!map.getLayer('af-radius-fill'))
        map.addLayer({
          id: 'af-radius-fill',
          type: 'fill',
          source: 'af-radius',
          paint: { 'fill-color': '#E52421', 'fill-opacity': 0.08 },
        });
      if (!map.getLayer('af-radius-line'))
        map.addLayer({
          id: 'af-radius-line',
          type: 'line',
          source: 'af-radius',
          paint: { 'line-color': '#E52421', 'line-width': 2, 'line-dasharray': [3, 2] },
        });
    }
    if (route && route.length > 1) {
      setSource('af-route', {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: route.map((p) => [p.lon, p.lat]) },
        properties: {},
      });
      if (!map.getLayer('af-route-casing'))
        map.addLayer({
          id: 'af-route-casing',
          type: 'line',
          source: 'af-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': variant === 'mono3d' ? 'rgba(17,17,17,.55)' : '#ffffff', 'line-width': variant === 'mono3d' ? 8 : 9, ...(variant === 'mono3d' ? { 'line-dasharray': [0, 2.2] } : {}) },
        });
      if (!map.getLayer('af-route-line'))
        map.addLayer({
          id: 'af-route-line',
          type: 'line',
          source: 'af-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': variant === 'mono3d' ? LIME_CORE : '#064E3B', 'line-width': variant === 'mono3d' ? 6 : 5.5, ...(variant === 'mono3d' ? { 'line-dasharray': [0, 2.2] } : {}) },
        });
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !hostRef.current) return;
    let cancelled = false;
    (async () => {
      const mod: any = await import('maplibre-gl');
      const maplibregl = mod.default ?? mod;
      if (cancelled || !hostRef.current || ctxRef.current) return;
      if (!document.getElementById('maplibre-css')) {
        const link = document.createElement('link');
        link.id = 'maplibre-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css';
        document.head.appendChild(link);
      }
      const is3d = mode === '3d-nav' || variant === 'mono3d';
      const map = new maplibregl.Map({
        container: hostRef.current,
        style: STYLE_URL,
        center: [center.lon, center.lat],
        zoom,
        pitch: is3d ? 55 : 0,
        bearing: variant === 'mono3d' ? 0 : is3d ? -18 : 0,
        maxPitch: is3d ? 70 : 0,
        attributionControl: { compact: true },
        interactive,
      });
      map.on('click', (e: any) => clickRef.current?.(e.lngLat.lat, e.lngLat.lng));
      map.on('load', () => {
        if (variant === 'mono3d') monoRecolor(map);
        if (is3d) {
          map.addSource('af-dem', {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            maxzoom: 15,
          });
          map.setTerrain({ source: 'af-dem', exaggeration: 1.4 });
          // Bangunan 3D timbul (gaya immersive navigation) dari data OSM.
          const srcs = Object.keys(map.getStyle().sources ?? {});
          const vt = srcs.find((k) => (map.getStyle().sources as any)[k]?.type === 'vector');
          if (vt && !map.getLayer('af-buildings-3d')) {
            try {
              map.addLayer({
                id: 'af-buildings-3d',
                type: 'fill-extrusion',
                source: vt,
                'source-layer': 'building',
                minzoom: 13,
                paint: {
                  'fill-extrusion-color': variant === 'mono3d' ? '#BCBCB7' : '#CBD8CE',
                  'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
                  'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                  'fill-extrusion-opacity': 0.92,
                },
              });
            } catch {}
          }
        }
        drawOverlays();
      });
      ctxRef.current = { map, maplibregl };
    })();
    return () => {
      cancelled = true;
      ctxRef.current?.map?.remove();
      ctxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Pusat peta mengikuti GPS begitu posisi asli didapat.
    ctxRef.current?.map?.flyTo({ center: [center.lon, center.lat], zoom, essential: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lon]);

  useEffect(() => {
    if (ctxRef.current?.map?.loaded()) drawOverlays();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(markers), JSON.stringify(polygons), radiusKm, userLocation?.lat, userLocation?.lon, JSON.stringify(route)]);

  if (Platform.OS !== 'web') {
    // Native (Expo Go): peta realtime MapLibre di dalam WebView, bukan gambar statis.
    const { WebView } = require('react-native-webview');
    const is3d = mode === '3d-nav' || variant === 'mono3d';
    const mono = variant === 'mono3d';
    const monoMarker = (m: MapMarker, c: string, g: string) => m.kind === 'smoke'
      ? '<div style="background:#111;color:#8FE63F;font:700 11px sans-serif;padding:5px 10px;border-radius:999px;white-space:nowrap;border:1.5px solid #8FE63F;box-shadow:0 3px 10px rgba(0,0,0,.25)">' + (m.label ?? '') + '</div>'
      : mono
      ? (m.label ? '<div style="background:#111;color:#fff;font:700 10px sans-serif;padding:3px 8px;border-radius:999px;margin-bottom:4px">' + m.label + '</div>' : '') + '<div style="width:26px;height:26px;border-radius:50%;background:#B6F09C;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 0 0 7px rgba(143,230,63,.35),0 0 20px rgba(143,230,63,.95)"><div style="width:9px;height:9px;border-radius:50%;background:' + (m.kind === 'fire' ? '#C22E24' : '#111') + '"></div></div><div style="width:2px;height:12px;background:#8FE63F"></div>'
      : '<div style="background:#fff;border:1.5px solid ' + c + ';color:' + c + ';font:700 10px sans-serif;padding:2px 7px;border-radius:999px;margin-bottom:3px">' + (m.label ?? '') + '</div><div style="width:32px;height:32px;border-radius:50%;background:' + c + ';display:flex;align-items:center;justify-content:center;border:2.5px solid #fff">' + g + '</div>';
    const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
      <link href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" rel="stylesheet">
      <script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
      <style>html,body,#m{margin:0;height:100%}</style></head><body><div id="m"></div><script>
      const map=new maplibregl.Map({container:'m',style:'${STYLE_URL}',center:[${center.lon},${center.lat}],zoom:${zoom},pitch:${is3d ? 55 : 0},bearing:${mono ? 0 : is3d ? -18 : 0},attributionControl:{compact:true}});
      map.on('load',()=>{${mono ? MONO_JS : ''}
        ${is3d ? `map.addSource('dem',{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:15});map.setTerrain({source:'dem',exaggeration:1.4});try{const vt=Object.keys(map.getStyle().sources||{}).find(k=>map.getStyle().sources[k].type==='vector');if(vt)map.addLayer({id:'b3d',type:'fill-extrusion',source:vt,'source-layer':'building',minzoom:13,paint:{'fill-extrusion-color':'#BCBCB7','fill-extrusion-height':['coalesce',['get','render_height'],12],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':0.95}});}catch(e){}` : ''}
        ${radiusKm ? `const pts=[];for(let i=0;i<=64;i++){const a=i/64*2*Math.PI;pts.push([${center.lon}+(${radiusKm}/(111.32*Math.cos(${center.lat}*Math.PI/180)))*Math.cos(a),${center.lat}+(${radiusKm}/110.57)*Math.sin(a)]);}
        map.addSource('r',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[pts]}}});
        map.addLayer({id:'rf',type:'fill',source:'r',paint:{'fill-color':'#E52421','fill-opacity':0.08}});
        map.addLayer({id:'rl',type:'line',source:'r',paint:{'line-color':'#E52421','line-width':2,'line-dasharray':[3,2]}});` : ''}
        ${polygons.map((poly) => `map.addSource('p-${poly.id}',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[${JSON.stringify(poly.coordinates)}]}}});map.addLayer({id:'pf-${poly.id}',type:'fill',source:'p-${poly.id}',paint:{'fill-color':'${poly.color}','fill-opacity':${poly.opacity ?? 0.16}}});map.addLayer({id:'pl-${poly.id}',type:'line',source:'p-${poly.id}',paint:{'line-color':'${poly.color}','line-width':2${poly.dashed ? ",'line-dasharray':[3,2]" : ''}}});`).join(' ')}
        ${route && route.length > 1 ? `map.addSource('rt',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:${JSON.stringify(route.map((p) => [p.lon, p.lat]))}}}});
        map.addLayer({id:'rtc',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'${mono ? 'rgba(17,17,17,.55)' : '#fff'}','line-width':${mono ? 8 : 9}${mono ? ",'line-dasharray':[0,2.2]" : ''}}});
        map.addLayer({id:'rtl',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'${mono ? '#8FE63F' : '#064E3B'}','line-width':${mono ? 6 : 5.5}${mono ? ",'line-dasharray':[0,2.2]" : ''}}});` : ''}
      });
      ${userLocation ? `const u=document.createElement('div');u.style.cssText='${mono ? 'width:16px;height:16px;border-radius:50%;background:#111;border:4px solid #B6F09C;box-shadow:0 0 0 10px rgba(143,230,63,.35),0 0 18px rgba(143,230,63,.9)' : 'width:18px;height:18px;border-radius:50%;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 8px rgba(37,99,235,.25)'}';new maplibregl.Marker({element:u}).setLngLat([${userLocation.lon},${userLocation.lat}]).addTo(map);` : ''}
      ${markers.map((m) => { const c = m.color ?? (m.kind === 'safe' ? '#15803D' : m.kind === 'home' ? '#064E3B' : '#E52421'); const g = m.kind === 'safe' ? '🛡' : m.kind === 'home' ? '⌂' : m.kind === 'pin' ? '●' : '🔥'; return `(()=>{const el=document.createElement('div');el.style.cssText='display:flex;flex-direction:column;align-items:center';el.innerHTML=${JSON.stringify(monoMarker(m, c, g))};el.onclick=()=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage('${m.id}');new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([${m.lon},${m.lat}]).addTo(map);})();`; }).join(' ')}
      map.on('click',e=>{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({lat:e.lngLat.lat,lon:e.lngLat.lng}))});
      </script></body></html>`;
    return (
      <View style={[styles.wrap, style]}>
        <WebView
          source={{ html }}
          style={{ flex: 1, backgroundColor: 'transparent' }}
          scrollEnabled={false}
          onMessage={(e: any) => {
            const data = e.nativeEvent.data;
            try { const j = JSON.parse(data); if (j.lat) return onMapClick?.(j.lat, j.lon); } catch {}
            onMarkerPress?.(data);
          }}
        />
      </View>
    );
  }
  return (
    <View style={[styles.wrap, style]}>
      {/* @ts-ignore - host element web untuk MapLibre */}
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', overflow: 'hidden', backgroundColor: '#E7F3EC' },
});
