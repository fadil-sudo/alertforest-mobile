import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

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

export type TurnKind = 'right' | 'left' | 'sharpRight' | 'sharpLeft' | 'slightRight' | 'slightLeft' | 'straight' | 'uturn' | 'arrive';

type Props = {
  polygons?: MapPolygon[];
  center: { lat: number; lon: number };
  zoom?: number;
  markers?: MapMarker[];
  radiusKm?: number;
  userLocation?: { lat: number; lon: number } | null;
  route?: { lat: number; lon: number }[];
  turnPoint?: { lat: number; lon: number; bearing: number; kind: TurnKind } | null;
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
// Mode navigasi saja: sembunyikan label kecil (POI, nomor rumah, jalan
// kecil/setapak, transit) agar peta ringan dan fokus ke rute. Label kota/
// desa dan jalan utama tetap tampil. Layar lain tidak disentuh.
const NAV_MINOR_LABEL = /(poi|housenumber|house-number|minor|path|track|service|pedestrian|transit|airport|ferry|aerialway|mountain|peak|waterway-label|park-label|landcover-label)/i;
function navLightenLabels(map: any) {
  for (const layer of map.getStyle().layers ?? []) {
    try {
      if (layer.type === 'symbol' && NAV_MINOR_LABEL.test(layer.id)) {
        map.setLayoutProperty(layer.id, 'visibility', 'none');
      }
    } catch {}
  }
}
const NAV_LABEL_JS = "for(const l of map.getStyle().layers||[]){try{if(l.type==='symbol'&&/(poi|housenumber|house-number|minor|path|track|service|pedestrian|transit|airport|ferry|aerialway|mountain|peak|waterway-label|park-label|landcover-label)/i.test(l.id))map.setLayoutProperty(l.id,'visibility','none');}catch(e){}}";

const MONO_JS = "for(const l of map.getStyle().layers||[]){try{if(l.type==='background')map.setPaintProperty(l.id,'background-color','#E9E9E6');else if(l.type==='fill')map.setPaintProperty(l.id,'fill-color',/water/i.test(l.id)?'#C7CCC8':'#DBDBD7');else if(l.type==='line')map.setPaintProperty(l.id,'line-color',/water/i.test(l.id)?'#C7CCC8':'#FFFFFF');else if(l.type==='symbol'){map.setPaintProperty(l.id,'text-color','#5A5A57');map.setPaintProperty(l.id,'text-halo-color','#F2F2EF');map.setPaintProperty(l.id,'icon-opacity',0.25);}}catch(e){}}";


// --- Asap: gradasi lembut tanpa garis + partikel bergerak ---
// Poligon id 'smoke-direction' (wedge dari map.tsx: titik pertama = apex di
// lokasi pengguna, sisanya busur ujung) digambar khusus:
// 1) TANPA layer line sama sekali (tidak ada garis tepi solid/putus-putus).
// 2) Gradasi: belasan salinan wedge yang menyusut ke apex, opacity kecil
//    bertumpuk -> pekat di pangkal, memudar ke ujung. Tepi dilunakkan
//    garis sangat blur (line-blur besar, opacity rendah) sebagai halo,
//    bukan outline yang terbaca sebagai garis.
// 3) Partikel: titik circle-blur yang mengalir dari apex ke ujung wedge,
//    menyebar lateral sebanding jarak, memudar saat mendekati ujung.
const SMOKE_ID = 'smoke-direction';
const SMOKE_STEPS = 14;
const SMOKE_PARTICLES = 42;
// Partikel asap halus abu hangat saja (tanpa bara oranye-merah),
// sangat kecil + blur penuh + opacity rendah agar tidak terbaca gelembung.
const PARTICLE_TONES = ['#A89C8C', '#B8AEA0', '#9C8F80'];

function smokeGeometry(coords: number[][]) {
  const apex = coords[0];
  const arc = coords.slice(1, -1).length ? coords.slice(1, -1) : coords.slice(1);
  const tip = [
    arc.reduce((a, c) => a + c[0], 0) / arc.length,
    arc.reduce((a, c) => a + c[1], 0) / arc.length,
  ];
  const dir = [tip[0] - apex[0], tip[1] - apex[1]];
  const len = Math.hypot(dir[0], dir[1]) || 1e-9;
  const perp = [-dir[1] / len, dir[0] / len];
  const halfWidth = Math.max(
    ...arc.map((c) => Math.abs((c[0] - tip[0]) * perp[0] + (c[1] - tip[1]) * perp[1])),
    len * 0.08,
  );
  return { apex, tip, dir, perp, halfWidth };
}

function smokeScaled(coords: number[][], t: number) {
  const [ax, ay] = coords[0];
  return coords.map(([x, y]) => [ax + (x - ax) * t, ay + (y - ay) * t]);
}

// Seed tetap: pola partikel stabil antar-render, tidak melompat acak.
const SMOKE_SEEDS = Array.from({ length: SMOKE_PARTICLES }, (_, i) => ({
  phase: (i * 0.6180339887) % 1,
  lateral: Math.sin(i * 12.9898) * 0.92,
  speed: 0.75 + ((i * 37) % 10) / 20, // 0.75..1.20
  size: 0.7 + ((i * 53) % 10) / 14, // 0.70..1.34
  tone: PARTICLE_TONES[i % PARTICLE_TONES.length],
}));

function smokeParticlesAt(coords: number[][], nowMs: number) {
  const { apex, dir, perp, halfWidth } = smokeGeometry(coords);
  const cycleMs = 5200; // satu aliran apex->ujung +-5,2 detik
  return {
    type: 'FeatureCollection',
    features: SMOKE_SEEDS.map((seed) => {
      const t = (seed.phase + (nowMs / cycleMs) * seed.speed) % 1;
      const spread = seed.lateral * halfWidth * t * 0.92;
      const fade = Math.sin(Math.PI * Math.min(1, t * 1.08)); // lahir & hilang lembut
      return {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [
            apex[0] + dir[0] * t + perp[0] * spread,
            apex[1] + dir[1] * t + perp[1] * spread,
          ],
        },
        properties: {
          r: (0.55 + 1.15 * t) * seed.size,
          o: 0.2 * fade,
          c: seed.tone,
        },
      };
    }),
  };
}


// --- Hazard bahaya/siaga: core & cone gradasi lembut tanpa garis keras ---
// Poligon id 'core-*' (lingkaran inti di sekitar api) dan 'cone-*'
// (kerucut asap dari titik api) digambar seperti smoke-direction:
// salinan menyusut ke titik api/centroid bertumpuk opacity kecil +
// halo line-blur + partikel bergerak. Tidak ada outline tegas.
const isHazardPoly = (id: string) => id.startsWith('core-') || id.startsWith('cone-');
const HAZARD_STEPS = 40;
const HAZARD_PUFFS = 96;
// Tekstur asap sungguhan: puff abu hangat besar tumpang tindih tidak rata
// (bukan wedge polos), diseimbangkan percikan bara emas hangat sangat
// kecil dan lembut hanya di dekat titik api — bukan titik oranye-merah
// tegas, melainkan kilau emas redup yang melayang naik lalu memudar.
const PUFF_TONES = ['#8A7F72', '#9B8F80', '#7D7268', '#A79A8A', '#94887A'];
const HAZARD_EMBERS = 26;
const EMBER_TONES = ['#E8B34B', '#D99A2B', '#F2C66D', '#C98A2D'];
const hash01 = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// Presentasi saja: kerucut logika hazard (untuk rute) tidak diubah,
// tetapi gambar dipendekkan agar tidak seperti sorotan sampai tepi layar.
const HAZARD_VISUAL_SCALE = { cone: 0.42, core: 0.55 };

function hazardAnchor(poly: MapPolygon): number[] {
  if (poly.id.startsWith('cone-')) return poly.coordinates[0]; // titik api
  const pts = poly.coordinates.slice(0, -1);
  return [
    pts.reduce((a, c) => a + c[0], 0) / pts.length,
    pts.reduce((a, c) => a + c[1], 0) / pts.length,
  ];
}
function hazardVisual(poly: MapPolygon): MapPolygon {
  const scale = poly.id.startsWith('cone-') ? HAZARD_VISUAL_SCALE.cone : HAZARD_VISUAL_SCALE.core;
  const [ax, ay] = hazardAnchor(poly);
  return { ...poly, coordinates: poly.coordinates.map(([x, y]) => [ax + (x - ax) * scale, ay + (y - ay) * scale]) };
}
function hazardScaled(poly: MapPolygon, t: number) {
  const visual = hazardVisual(poly);
  const [ax, ay] = hazardAnchor(visual);
  return visual.coordinates.map(([x, y]) => [ax + (x - ax) * t, ay + (y - ay) * t]);
}
const HAZARD_SEEDS = Array.from({ length: HAZARD_PUFFS }, (_, i) => ({
  phase: hash01(i + 1),
  lateral: (hash01(i + 101) - 0.5) * 2,
  speed: 0.55 + hash01(i + 201) * 0.5,
  size: 0.55 + hash01(i + 301) * 1.05,
  alpha: 0.55 + hash01(i + 401) * 0.75,
  wobble: hash01(i + 501) * Math.PI * 2,
  tone: PUFF_TONES[i % PUFF_TONES.length],
}));
const EMBER_SEEDS = Array.from({ length: HAZARD_EMBERS }, (_, i) => ({
  phase: hash01(i + 701),
  lateral: (hash01(i + 801) - 0.5) * 2,
  speed: 0.6 + hash01(i + 901) * 0.55,
  size: 0.65 + hash01(i + 1001) * 0.7,
  alpha: 0.5 + hash01(i + 1101) * 0.6,
  wobble: hash01(i + 1201) * Math.PI * 2,
  tone: EMBER_TONES[i % EMBER_TONES.length],
}));
function hazardParticlesAt(poly: MapPolygon, nowMs: number) {
  const visual = hazardVisual(poly);
  if (poly.id.startsWith('cone-')) {
    const { apex, dir, perp, halfWidth } = smokeGeometry(visual.coordinates);
    const puffs = HAZARD_SEEDS.map((seed) => {
      const t = (seed.phase + (nowMs / 9000) * seed.speed) % 1;
      // Tepi irregular: sebagian puff melewati batas wedge, menyebar
      // makin lebar ke ujung, bergoyang pelan tegak lurus arah angin.
      const spread = seed.lateral * halfWidth * (0.18 + 0.95 * t) * 1.12
        + Math.sin(nowMs / 2600 + seed.wobble) * halfWidth * 0.05;
      const fade = Math.sin(Math.PI * Math.min(1, t * 1.06));
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [
          apex[0] + dir[0] * t + perp[0] * spread,
          apex[1] + dir[1] * t + perp[1] * spread,
        ] },
        properties: {
          k: 'puff',
          r: (11 + 36 * t) * seed.size,
          o: 0.17 * seed.alpha * fade * (1 - t * 0.72),
          c: t < 0.16 ? '#B98A68' : seed.tone,
        },
      };
    });
    // Bara emas: hanya 28% awal kerucut dekat titik api, melayang naik
    // (drift ke utara layar) sambil bergoyang pelan, memudar sebelum jauh.
    const embers = EMBER_SEEDS.map((seed) => {
      const raw = (seed.phase + (nowMs / 7000) * seed.speed) % 1;
      const t = raw * raw * 0.28;
      const spread = seed.lateral * halfWidth * (0.1 + 0.5 * t)
        + Math.sin(nowMs / 1900 + seed.wobble) * halfWidth * 0.035;
      const rise = halfWidth * 0.22 * raw;
      const fade = Math.sin(Math.PI * Math.min(1, raw * 1.05));
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [
          apex[0] + dir[0] * t + perp[0] * spread,
          apex[1] + dir[1] * t + perp[1] * spread + rise,
        ] },
        properties: { k: 'ember', r: (0.7 + 0.9 * raw) * seed.size, o: 0.42 * seed.alpha * fade, c: seed.tone },
      };
    });
    return { type: 'FeatureCollection', features: [...puffs, ...embers] };
  }
  // Core: puff abu mengelilingi titik api tidak rata,
  // menggantikan kesan cincin konsentris dari gradasi saja.
  const [cx, cy] = hazardAnchor(visual);
  const pts = visual.coordinates.slice(0, -1);
  const radius = Math.max(...pts.map((c) => Math.hypot(c[0] - cx, c[1] - cy)), 1e-9);
  const puffs = HAZARD_SEEDS.map((seed, i) => {
    const t = (seed.phase + (nowMs / 11000) * seed.speed) % 1;
    const a = seed.wobble + t * 0.7 + i * 0.618;
    const rr = radius * (0.12 + 0.82 * t) * (0.75 + seed.alpha * 0.35);
    const fade = Math.sin(Math.PI * Math.min(1, t * 1.08));
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] },
      properties: { k: 'puff', r: (10 + 26 * t) * seed.size, o: 0.13 * seed.alpha * fade * (1 - t * 0.6), c: seed.tone },
    };
  });
  const embers = EMBER_SEEDS.map((seed, i) => {
    const raw = (seed.phase + (nowMs / 8000) * seed.speed) % 1;
    const a = seed.wobble + raw * 0.9 + i * 0.618;
    const rr = radius * (0.04 + 0.34 * raw) * (0.7 + seed.alpha * 0.4);
    const fade = Math.sin(Math.PI * Math.min(1, raw * 1.05));
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + radius * 0.16 * raw] },
      properties: { k: 'ember', r: (0.7 + 0.9 * raw) * seed.size, o: 0.42 * seed.alpha * fade, c: seed.tone },
    };
  });
  return { type: 'FeatureCollection', features: [...puffs, ...embers] };
}

// Pin api elegan: ikon api SVG putih di lingkaran gradasi merah-oranye,
// cincin putih + shadow lembut + label pill putih teks merah.
const FIRE_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="#fff"><path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.05 4.8-4.8 4.8z"/></svg>';
function fireMarkerHtml(label?: string) {
  return (label ? `<div style="background:rgba(255,255,255,.96);color:#B42318;font:800 10.5px 'Plus Jakarta Sans',sans-serif;letter-spacing:.02em;padding:4px 10px;border-radius:999px;white-space:nowrap;border:1px solid rgba(220,38,38,.28);box-shadow:0 6px 18px rgba(127,29,29,.28);margin-bottom:5px">${label}</div>` : '')
    + `<div style="position:relative;width:36px;height:36px"><div style="position:absolute;inset:-7px;border-radius:50%;background:radial-gradient(circle,rgba(249,115,22,.38) 0%,rgba(220,38,38,.14) 55%,rgba(220,38,38,0) 72%)"></div><div style="position:relative;width:36px;height:36px;border-radius:50%;background:linear-gradient(145deg,#FB923C 0%,#F97316 38%,#DC2626 100%);display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 8px 20px rgba(185,28,28,.45),inset 0 1px 2px rgba(255,255,255,.55)">${FIRE_SVG}</div></div><div style="width:2px;height:9px;background:linear-gradient(rgba(220,38,38,.75),rgba(220,38,38,0))"></div>`;
}


// Pin titik aman elegan: perisai SVG putih di lingkaran gradasi hijau
// hutan, cincin putih + label pill putih teks hijau (bukan emoji).
const SHIELD_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>';
function safeMarkerHtml(label?: string) {
  return (label ? `<div style="background:rgba(255,255,255,.96);color:#064E3B;font:800 10.5px 'Plus Jakarta Sans',sans-serif;letter-spacing:.02em;padding:4px 10px;border-radius:999px;white-space:nowrap;border:1px solid rgba(21,128,61,.35);box-shadow:0 6px 18px rgba(6,78,59,.28);margin-bottom:5px">${label}</div>` : '')
    + `<div style="position:relative;width:34px;height:34px"><div style="position:absolute;inset:-7px;border-radius:50%;background:radial-gradient(circle,rgba(34,197,94,.36) 0%,rgba(21,128,61,.14) 55%,rgba(21,128,61,0) 72%)"></div><div style="position:relative;width:34px;height:34px;border-radius:50%;background:linear-gradient(145deg,#22C55E 0%,#15803D 45%,#064E3B 100%);display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 8px 20px rgba(6,78,59,.45),inset 0 1px 2px rgba(255,255,255,.55)">${SHIELD_SVG}</div></div><div style="width:2px;height:9px;background:linear-gradient(rgba(21,128,61,.75),rgba(21,128,61,0))"></div>`;
}

function userMarkerHtml() {
  return '<div style="display:flex;flex-direction:column;align-items:center;pointer-events:none">'
    + '<div style="position:relative;width:24px;height:24px"><div style="position:absolute;inset:-8px;border-radius:50%;background:radial-gradient(circle,rgba(34,197,94,.34) 0%,rgba(21,128,61,.14) 55%,rgba(21,128,61,0) 72%)"></div>'
    + '<div style="position:relative;width:24px;height:24px;border-radius:50%;background:#064E3B;border:3.5px solid #fff;box-shadow:0 6px 16px rgba(6,78,59,.45)"></div></div></div>';
}


// --- SATU panah belokan DI DALAM peta (referensi Google Maps user) ---
// Koreksi Fadil 29 Des 2026: chevron sepanjang rute dibuang seluruhnya
// (terlalu banyak panah tidak jelas). Hanya satu panah melengkung di titik
// belokan berikutnya, simple dan ramping seperti panah biru Google Maps
// pada referensi Fadil (bukan tebal/chunky), tetapi palette AlertForest:
// batang hijau daun #15803D dengan casing putih tipis agar terbaca di
// atas peta. Lengkung panah dirancang tepat di tengah ikon (50,50 pada
// kotak 100x100) sehingga jangkar tengah ikon duduk persis di
// persimpangan: pangkal sejajar garis rute masuk, kepala menunjuk garis
// keluar. Rotasinya bearing masuk dari geometri rute sendiri, BUKAN
// bearing_before OSRM yang berlawanan arah perjalanan masuk sehingga panah
// terbalik di screenshot Fadil 29 Des 2026.
// Ikon digambar ke canvas 128px lalu addImage sinkron dari ImageData.
// map.loadImage dengan SVG data-URI gagal di MapLibre WebView native
// (callback error, layer tidak pernah ditambah); canvas menghindari itu.
const TURN_ARROW_PATHS: Record<TurnKind, { road: string; head: string }> = {
  // Lengkung tepat di (50,50): pangkal dari bawah tengah, kepala keluar
  // menyamping setinggi tengah, jadi ikon terjangkar di persimpangan.
  right: { road: 'M50 92 V63 Q50 50 63 50 H76', head: '73,39 94,50 73,61' },
  left: { road: 'M50 92 V63 Q50 50 37 50 H24', head: '27,39 6,50 27,61' },
  sharpRight: { road: 'M50 92 V60 Q50 47 59 53 L75 68', head: '66,67 88,77 78,54' },
  sharpLeft: { road: 'M50 92 V60 Q50 47 41 53 L25 68', head: '34,67 12,77 22,54' },
  slightRight: { road: 'M50 92 C50 72 57 54 74 37', head: '64,34 85,25 78,47' },
  slightLeft: { road: 'M50 92 C50 72 43 54 26 37', head: '36,34 15,25 22,47' },
  straight: { road: 'M50 92 V32', head: '39,37 50,13 61,37' },
  uturn: { road: 'M41 92 V45 Q41 29 55 29 Q69 29 69 45 V60', head: '58,57 69,80 80,57' },
  arrive: { road: 'M50 92 V36', head: '40,41 50,18 60,41' },
};
const TURN_KINDS = Object.keys(TURN_ARROW_PATHS) as TurnKind[];
function drawTurnArrowIcon(kind: TurnKind) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d')!;
  x.scale(1.28, 1.28); // path dirancang di kotak 100x100
  x.lineJoin = 'round'; x.lineCap = 'round';
  const { road, head } = TURN_ARROW_PATHS[kind];
  const path = new Path2D(road);
  // Casing putih tipis dulu, lalu batang hijau daun ramping di atasnya:
  // simple seperti referensi, tidak tebal/chunky.
  x.strokeStyle = '#FFFFFF'; x.lineWidth = 11; x.stroke(path);
  x.strokeStyle = '#15803D'; x.lineWidth = 6.5; x.stroke(path);
  const pts = head.split(' ').map((pt) => pt.split(',').map(Number));
  x.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? x.moveTo(px, py) : x.lineTo(px, py)));
  x.closePath();
  x.fillStyle = '#15803D'; x.fill();
  x.strokeStyle = '#FFFFFF'; x.lineWidth = 2.5; x.stroke();
  if (kind === 'arrive') {
    x.beginPath(); x.arc(50, 88, 6, 0, Math.PI * 2);
    x.fillStyle = '#8FE63F'; x.fill();
    x.strokeStyle = '#FFFFFF'; x.lineWidth = 3; x.stroke();
  }
  return x.getImageData(0, 0, 128, 128);
}
function ensureTurnArrowImages(map: any) {
  for (const kind of TURN_KINDS) {
    const id = `af-turn-${kind}`;
    if (!map.hasImage(id)) map.addImage(id, drawTurnArrowIcon(kind), { pixelRatio: 2 });
  }
}
// Versi JS yang sama untuk inject WebView native.
const TURN_ARROW_ICONS_JS = `
  const TURN_PATHS=${JSON.stringify(TURN_ARROW_PATHS)};
  const drawTurnArrowIcon=(kind)=>{const c=document.createElement('canvas');c.width=128;c.height=128;
    const x=c.getContext('2d');x.scale(1.28,1.28);x.lineJoin='round';x.lineCap='round';
    const road=TURN_PATHS[kind].road,head=TURN_PATHS[kind].head,path=new Path2D(road);
    x.strokeStyle='#FFFFFF';x.lineWidth=11;x.stroke(path);
    x.strokeStyle='#15803D';x.lineWidth=6.5;x.stroke(path);
    const pts=head.split(' ').map(pt=>pt.split(',').map(Number));
    x.beginPath();pts.forEach((pt,i)=>i===0?x.moveTo(pt[0],pt[1]):x.lineTo(pt[0],pt[1]));x.closePath();
    x.fillStyle='#15803D';x.fill();x.strokeStyle='#FFFFFF';x.lineWidth=2.5;x.stroke();
    if(kind==='arrive'){x.beginPath();x.arc(50,88,6,0,Math.PI*2);x.fillStyle='#8FE63F';x.fill();
      x.strokeStyle='#FFFFFF';x.lineWidth=3;x.stroke();}
    return x.getImageData(0,0,128,128);};
  Object.keys(TURN_PATHS).forEach(kind=>{const id='af-turn-'+kind;
    if(!map.hasImage(id))map.addImage(id,drawTurnArrowIcon(kind),{pixelRatio:2});});`;
type LatLon = { lat: number; lon: number };
function distM(a: LatLon, b: LatLon) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearingDeg(a: LatLon, b: LatLon) {
  const rad = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad)
    - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
// Titik pada garis rute sejauh `meters` dari indeks `from` ke arah `dir`
// (-1 mundur sebelum belokan, +1 maju sesudahnya), interpolasi segmen.
function pointAlong(route: LatLon[], from: number, dir: 1 | -1, meters: number): LatLon {
  let remain = meters, i = from;
  while (i + dir >= 0 && i + dir < route.length) {
    const seg = distM(route[i], route[i + dir]);
    if (seg >= remain) {
      const t = seg === 0 ? 0 : remain / seg;
      return { lat: route[i].lat + (route[i + dir].lat - route[i].lat) * t,
               lon: route[i].lon + (route[i + dir].lon - route[i].lon) * t };
    }
    remain -= seg; i += dir;
  }
  return route[i];
}
function kindFromDelta(delta: number): TurnKind {
  const a = Math.abs(delta);
  if (a >= 150) return 'uturn';
  if (a < 25) return 'straight';
  if (a < 60) return delta > 0 ? 'slightRight' : 'slightLeft';
  if (a < 120) return delta > 0 ? 'right' : 'left';
  return delta > 0 ? 'sharpRight' : 'sharpLeft';
}
// Rotasi dan lengkung panah dihitung dari geometri rute sendiri supaya
// selalu sesuai garis yang digambar: bearing masuk = titik ~40 m sebelum
// belokan menuju titik belokan; bearing keluar = titik belokan menuju
// titik ~40 m sesudahnya; selisihnya menentukan lengkung. Fallback ke
// bearing/kind prop bila rute tidak cukup.
function turnPointGeoJson(
  turnPoint?: { lat: number; lon: number; bearing: number; kind: TurnKind } | null,
  route?: LatLon[],
) {
  if (!turnPoint) return { type: 'FeatureCollection', features: [] };
  let bearing = turnPoint.bearing, kind = turnPoint.kind;
  if (route && route.length > 1) {
    let idx = 0, best = Infinity;
    route.forEach((pt, i) => { const d = distM(pt, turnPoint); if (d < best) { best = d; idx = i; } });
    const before = pointAlong(route, idx, -1, 40);
    const after = pointAlong(route, idx, 1, 40);
    if (distM(before, turnPoint) > 5 && distM(turnPoint, after) > 5) {
      const bearingIn = bearingDeg(before, turnPoint);
      const bearingOut = bearingDeg(turnPoint, after);
      const delta = ((bearingOut - bearingIn + 540) % 360) - 180;
      bearing = bearingIn;
      if (kind !== 'arrive') kind = kindFromDelta(delta);
    }
  }
  return { type: 'FeatureCollection', features: [{ type: 'Feature',
    geometry: { type: 'Point', coordinates: [turnPoint.lon, turnPoint.lat] },
    properties: { bearing, kind } }] };
}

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
  turnPoint,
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
  const smokeTimerRef = useRef<any>(null);
  const particleJobsRef = useRef<{ sourceId: string; make: (now: number) => any }[]>([]);
  const mapMovingRef = useRef(false);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const pressRef = useRef(onMarkerPress);
  pressRef.current = onMarkerPress;
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const webViewRef = useRef<any>(null);
  const nativeReadyRef = useRef(false);
  const pendingOverlayRef = useRef<string | null>(null);
  const lastCenterRef = useRef<string>('');
  useEffect(() => { if (Platform.OS === 'web' || mapReady) return; const t = setTimeout(() => setMapError((e) => e ?? 'Peta belum termuat. Periksa koneksi lalu coba lagi.'), 9000); return () => clearTimeout(t); }, [mapReady, reloadKey]);

  const drawOverlays = () => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const { map, maplibregl } = ctx;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (userLocation) {
      const el = document.createElement('div');
      el.innerHTML = userMarkerHtml();
      markersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([userLocation.lon, userLocation.lat]).addTo(map),
      );
    }
    markers.forEach((m) => {
      const color = m.color ?? (m.kind === 'safe' ? '#15803D' : m.kind === 'home' ? '#064E3B' : '#E52421');
      const glyph = m.kind === 'home' ? '⌂' : '●';
      const el = document.createElement('div');
      el.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:pointer';
      el.innerHTML = m.kind === 'fire'
        ? fireMarkerHtml(m.label)
        : m.kind === 'safe'
        ? safeMarkerHtml(m.label)
        : m.kind === 'smoke'
        ? `<div style="background:rgba(255,255,255,.92);color:#064E3B;font:700 11px 'Plus Jakarta Sans',sans-serif;padding:7px 14px;border-radius:999px;white-space:nowrap;border:1px solid rgba(21,128,61,.35);box-shadow:0 8px 24px rgba(6,78,59,.22);backdrop-filter:blur(8px)">${m.label ?? ''}</div>`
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
    // Poligon zona bahaya dari hazard.ts: fill + garis seperti semula.
    // Khusus smoke-direction: gradasi lembut TANPA garis + partikel.
    if (smokeTimerRef.current) { clearInterval(smokeTimerRef.current); smokeTimerRef.current = null; }
    particleJobsRef.current = [];
    const reducedMotion = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    polygons.forEach((poly) => {
      if (isHazardPoly(poly.id)) {
        const base = poly.opacity ?? 0.16;
        const key = poly.id.replace(/[^a-zA-Z0-9-]/g, '-');
        for (let i = 0; i < HAZARD_STEPS; i++) {
          if (map.getLayer(`af-hz-${key}-grad-${i}`)) map.removeLayer(`af-hz-${key}-grad-${i}`);
          if (map.getSource(`af-hz-${key}-grad-${i}`)) map.removeSource(`af-hz-${key}-grad-${i}`);
        }
        [`af-hz-${key}-halo`, `af-hz-${key}-p-puff`, `af-hz-${key}-e-glow`, `af-hz-${key}-e-core`, `af-poly-${poly.id}-line`, `af-poly-${poly.id}-fill`].forEach((id) => {
          if (map.getLayer(id)) map.removeLayer(id);
        });
        if (map.getSource(`af-hz-${key}-particles`)) map.removeSource(`af-hz-${key}-particles`);
        setSource(`af-poly-${poly.id}`, {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [hazardVisual(poly).coordinates] },
          properties: {},
        });
        map.addLayer({ id: `af-hz-${key}-halo`, type: 'line', source: `af-poly-${poly.id}`,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': poly.color, 'line-width': 34, 'line-blur': 32, 'line-opacity': 0.07 } });
        for (let i = 0; i < HAZARD_STEPS; i++) {
          const t = 1 - (i / HAZARD_STEPS) * 0.9;
          setSource(`af-hz-${key}-grad-${i}`, {
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [hazardScaled(poly, t)] },
            properties: {},
          });
          map.addLayer({ id: `af-hz-${key}-grad-${i}`, type: 'fill', source: `af-hz-${key}-grad-${i}`,
            paint: { 'fill-color': poly.color, 'fill-opacity': ((base * (poly.id.startsWith('core-') ? 1.35 : 0.7)) / HAZARD_STEPS) * (0.35 + Math.pow(i / HAZARD_STEPS, 1.6) * 1.15) } });
        }
        setSource(`af-hz-${key}-particles`, hazardParticlesAt(poly, performance.now()));
        map.addLayer({ id: `af-hz-${key}-p-puff`, type: 'circle', source: `af-hz-${key}-particles`,
          filter: ['==', ['get', 'k'], 'puff'],
          paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'c'], 'circle-opacity': ['get', 'o'], 'circle-blur': 1 } });
        // Bara emas lembut: glow sangat tipis + inti mungil blur, tanpa
        // tepi tegas — kilau hangat, bukan titik oranye-merah.
        map.addLayer({ id: `af-hz-${key}-e-glow`, type: 'circle', source: `af-hz-${key}-particles`,
          filter: ['==', ['get', 'k'], 'ember'],
          paint: { 'circle-radius': ['*', ['get', 'r'], 3], 'circle-color': ['get', 'c'], 'circle-opacity': ['*', ['get', 'o'], 0.16], 'circle-blur': 1.2 } });
        map.addLayer({ id: `af-hz-${key}-e-core`, type: 'circle', source: `af-hz-${key}-particles`,
          filter: ['==', ['get', 'k'], 'ember'],
          paint: { 'circle-radius': ['*', ['get', 'r'], 0.6], 'circle-color': ['get', 'c'], 'circle-opacity': ['*', ['get', 'o'], 0.75], 'circle-blur': 0.9 } });
        particleJobsRef.current.push({ sourceId: `af-hz-${key}-particles`, make: (now) => hazardParticlesAt(poly, now) });
        return;
      }
      if (poly.id === SMOKE_ID) {
        const base = poly.opacity ?? 0.28;
        // Bersihkan layer asap lama (arah angin berubah / redraw).
        for (let i = 0; i < SMOKE_STEPS; i++) {
          if (map.getLayer(`af-smoke-grad-${i}`)) map.removeLayer(`af-smoke-grad-${i}`);
          if (map.getSource(`af-smoke-grad-${i}`)) map.removeSource(`af-smoke-grad-${i}`);
        }
        ['af-smoke-halo', 'af-smoke-particles-glow', 'af-smoke-particles-core'].forEach((id) => {
          if (map.getLayer(id)) map.removeLayer(id);
        });
        if (map.getSource('af-smoke-particles')) map.removeSource('af-smoke-particles');
        if (map.getLayer(`af-poly-${SMOKE_ID}-line`)) map.removeLayer(`af-poly-${SMOKE_ID}-line`);
        if (map.getLayer(`af-poly-${SMOKE_ID}-fill`)) map.removeLayer(`af-poly-${SMOKE_ID}-fill`);

        // Halo tepi sangat blur: melunakkan batas wedge, bukan garis.
        setSource(`af-poly-${SMOKE_ID}`, {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [poly.coordinates] },
          properties: {},
        });
        map.addLayer({ id: 'af-smoke-halo', type: 'line', source: `af-poly-${SMOKE_ID}`,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': poly.color, 'line-width': 26, 'line-blur': 24, 'line-opacity': 0.16 } });

        // Gradasi bertumpuk menyusut ke apex: pekat di pangkal -> pudar.
        for (let i = 0; i < SMOKE_STEPS; i++) {
          const t = 1 - (i / SMOKE_STEPS) * 0.88; // 1.00 .. 0.18
          setSource(`af-smoke-grad-${i}`, {
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [smokeScaled(poly.coordinates, t)] },
            properties: {},
          });
          map.addLayer({ id: `af-smoke-grad-${i}`, type: 'fill', source: `af-smoke-grad-${i}`,
            paint: { 'fill-color': poly.color, 'fill-opacity': (base * 1.5) / SMOKE_STEPS } });
        }

        // Partikel asap abu mengalir apex -> ujung, dua lapis glow + inti.
        setSource('af-smoke-particles', smokeParticlesAt(poly.coordinates, performance.now()));
        map.addLayer({ id: 'af-smoke-particles-glow', type: 'circle', source: 'af-smoke-particles',
          paint: {
            'circle-radius': ['*', ['get', 'r'], 2.6],
            'circle-color': ['get', 'c'],
            'circle-opacity': ['*', ['get', 'o'], 0.16],
            'circle-blur': 1.2,
          } });
        map.addLayer({ id: 'af-smoke-particles-core', type: 'circle', source: 'af-smoke-particles',
          paint: {
            'circle-radius': ['*', ['get', 'r'], 0.55],
            'circle-color': ['get', 'c'],
            'circle-opacity': ['*', ['get', 'o'], 0.55],
            'circle-blur': 1.1,
          } });
        particleJobsRef.current.push({ sourceId: 'af-smoke-particles', make: (now) => smokeParticlesAt(poly.coordinates, now) });
        return;
      }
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
    if (!reducedMotion && particleJobsRef.current.length) {
      // Navigasi: partikel 4x/detik (250ms) dan jeda saat peta digeser/
      // zoom, supaya geseran mulus dan baterai hemat. Layar lain tetap
      // 50ms seperti semula.
      const nav = mode === '3d-nav';
      smokeTimerRef.current = setInterval(() => {
        if (nav && mapMovingRef.current) return;
        particleJobsRef.current.forEach((job) => {
          const src = map.getSource(job.sourceId);
          if (src) src.setData(job.make(performance.now()));
        });
      }, nav ? 250 : 50);
    }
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
          paint: { 'fill-color': '#15803D', 'fill-opacity': 0.10 },
        });
      if (!map.getLayer('af-radius-line'))
        map.addLayer({
          id: 'af-radius-line',
          type: 'line',
          source: 'af-radius',
          paint: { 'line-color': '#15803D', 'line-width': 9, 'line-blur': 7, 'line-opacity': 0.38 },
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
          paint: { 'line-color': '#ffffff', 'line-width': 10, 'line-opacity': 0.95 },
        });
      if (!map.getLayer('af-route-line'))
        map.addLayer({
          id: 'af-route-line',
          type: 'line',
          source: 'af-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#15803D', 'line-width': 5.5 },
        });
      // Titik arah lime halus di atas garis: menunjukkan arah gerak
      // menuju titik aman tanpa panah besar yang ramai.
      if (!map.getLayer('af-route-dots'))
        map.addLayer({
          id: 'af-route-dots',
          type: 'line',
          source: 'af-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#B6F09C', 'line-width': 2.2, 'line-dasharray': [0, 2.4] },
        });
    }
    // Navigasi: bangunan 3D hanya koridor +-300 m dari garis rute
    // (ekspresi distance MapLibre). Di luar koridor bangunan tetap
    // datar dari gaya Liberty. Gagal filter -> minzoom tetap membatasi.
    if (mode === '3d-nav' && route && route.length > 1 && map.getLayer('af-buildings-3d')) {
      try {
        map.setFilter('af-buildings-3d', ['<', ['distance', {
          type: 'LineString', coordinates: route.map((pt) => [pt.lon, pt.lat]),
        }], 300]);
      } catch {}
    }
    // Satu panah belokan melengkung di titik belokan berikutnya, di
    // atas garis rute dan bangunan: ikon canvas sinkron per kind,
    // layer ditambah terakhir lalu moveLayer ke paling atas.
    setSource('af-route-arrows', turnPointGeoJson(turnPoint, route));
    ensureTurnArrowImages(map);
    if (!map.getLayer('af-route-turn'))
      map.addLayer({ id: 'af-route-turn', type: 'symbol', source: 'af-route-arrows',
        layout: { 'icon-image': ['concat', 'af-turn-', ['get', 'kind']], 'icon-size': 0.95, 'icon-anchor': 'center',
          'icon-rotate': ['get', 'bearing'], 'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true, 'icon-ignore-placement': true } });
    map.moveLayer('af-route-turn');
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
      if (mode === '3d-nav') {
        const moving = () => { mapMovingRef.current = true; };
        const still = () => { mapMovingRef.current = false; };
        map.on('movestart', moving); map.on('moveend', still);
        map.on('zoomstart', moving); map.on('zoomend', still);
      }
      map.on('load', () => {
        if (variant === 'mono3d') monoRecolor(map);
        if (mode === '3d-nav') navLightenLabels(map);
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
                // Navigasi: 3D hanya zoom dekat (koridor rute di
                // drawOverlays), tinggi sedikit direndahkan.
                minzoom: mode === '3d-nav' ? 14 : 13,
                paint: {
                  'fill-extrusion-color': variant === 'mono3d' ? '#BCBCB7' : '#CBD8CE',
                  'fill-extrusion-height': mode === '3d-nav'
                    ? ['*', 0.75, ['coalesce', ['get', 'render_height'], 12]]
                    : ['coalesce', ['get', 'render_height'], 12],
                  'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                  'fill-extrusion-opacity': mode === '3d-nav' ? 0.9 : 0.92,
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
      if (smokeTimerRef.current) clearInterval(smokeTimerRef.current);
      smokeTimerRef.current = null;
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
  }, [JSON.stringify(markers), JSON.stringify(polygons), radiusKm, userLocation?.lat, userLocation?.lon, JSON.stringify(route), JSON.stringify(turnPoint)]);


  // Native: html WebView STABIL (shell saja). Overlay (route/markers/
  // polygons/radius/user) TIDAK masuk html; dikirim lewat injectJavaScript
  // tiap props berubah. Sebelumnya html inline berubah tiap render
  // (route OSRM setState, array polygons baru) -> WebView reload terus,
  // map_ready tidak pernah tercapai, peta Critical blank + fallback.
  const buildNativeOverlayJs = (fly: boolean) => {
    const mono = variant === 'mono3d';
  const monoMarker = (m: MapMarker, c: string, g: string) => m.kind === 'fire'
    ? fireMarkerHtml(m.label)
    : m.kind === 'safe'
    ? safeMarkerHtml(m.label)
    : m.kind === 'smoke'
    ? '<div style="background:rgba(255,255,255,.92);color:#064E3B;font:700 11px sans-serif;padding:7px 14px;border-radius:999px;white-space:nowrap;border:1px solid rgba(21,128,61,.35);box-shadow:0 8px 24px rgba(6,78,59,.22)">' + (m.label ?? '') + '</div>'
    : mono
    ? (m.label ? '<div style="background:#111;color:#fff;font:700 10px sans-serif;padding:3px 8px;border-radius:999px;margin-bottom:4px">' + m.label + '</div>' : '') + '<div style="width:26px;height:26px;border-radius:50%;background:#B6F09C;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 0 0 7px rgba(143,230,63,.35),0 0 20px rgba(143,230,63,.95)"><div style="width:9px;height:9px;border-radius:50%;background:' + (m.kind === 'fire' ? '#C22E24' : '#111') + '"></div></div><div style="width:2px;height:12px;background:#8FE63F"></div>'
    : '<div style="background:#fff;border:1.5px solid ' + c + ';color:' + c + ';font:700 10px sans-serif;padding:2px 7px;border-radius:999px;margin-bottom:3px">' + (m.label ?? '') + '</div><div style="width:32px;height:32px;border-radius:50%;background:' + c + ';display:flex;align-items:center;justify-content:center;border:2.5px solid #fff">' + g + '</div>';

  // Native WebView: asap sama seperti web — gradasi tanpa garis + partikel.
  const smokeNativeJs = (poly: MapPolygon) => `
      (()=>{const coords=${JSON.stringify(poly.coordinates)};const color='${poly.color}';const base=${poly.opacity ?? 0.28};
      const apex=coords[0];const arc=coords.slice(1,-1).length?coords.slice(1,-1):coords.slice(1);
      const tip=[arc.reduce((a,c)=>a+c[0],0)/arc.length,arc.reduce((a,c)=>a+c[1],0)/arc.length];
      const dir=[tip[0]-apex[0],tip[1]-apex[1]];const len=Math.hypot(dir[0],dir[1])||1e-9;
      const perp=[-dir[1]/len,dir[0]/len];
      const halfW=Math.max(...arc.map(c=>Math.abs((c[0]-tip[0])*perp[0]+(c[1]-tip[1])*perp[1])),len*0.08);
      map.addSource('p-${SMOKE_ID}',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[coords]}}});
      map.addLayer({id:'smoke-halo',type:'line',source:'p-${SMOKE_ID}',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':color,'line-width':26,'line-blur':24,'line-opacity':0.16}});
      for(let i=0;i<${SMOKE_STEPS};i++){const t=1-(i/${SMOKE_STEPS})*0.88;
        const scaled=coords.map(c=>[apex[0]+(c[0]-apex[0])*t,apex[1]+(c[1]-apex[1])*t]);
        map.addSource('sg'+i,{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[scaled]}}});
        map.addLayer({id:'sgf'+i,type:'fill',source:'sg'+i,paint:{'fill-color':color,'fill-opacity':(base*1.5)/${SMOKE_STEPS}}});}
      const tones=${JSON.stringify(PARTICLE_TONES)};const seeds=Array.from({length:${SMOKE_PARTICLES}},(_,i)=>({phase:(i*0.6180339887)%1,lateral:Math.sin(i*12.9898)*0.92,speed:0.75+((i*37)%10)/20,size:0.7+((i*53)%10)/14,tone:tones[i%tones.length]}));
      const particlesAt=(now)=>({type:'FeatureCollection',features:seeds.map(seed=>{
        const t=(seed.phase+(now/5200)*seed.speed)%1;const spread=seed.lateral*halfW*t*0.92;
        const fade=Math.sin(Math.PI*Math.min(1,t*1.08));
        return{type:'Feature',geometry:{type:'Point',coordinates:[apex[0]+dir[0]*t+perp[0]*spread,apex[1]+dir[1]*t+perp[1]*spread]},properties:{r:(0.55+1.15*t)*seed.size,o:0.2*fade,c:seed.tone}};})});
      map.addSource('smoke-particles',{type:'geojson',data:particlesAt(performance.now())});
      map.addLayer({id:'smoke-particles-glow',type:'circle',source:'smoke-particles',paint:{'circle-radius':['*',['get','r'],2.6],'circle-color':['get','c'],'circle-opacity':['*',['get','o'],0.16],'circle-blur':1.2}});
      map.addLayer({id:'smoke-particles-core',type:'circle',source:'smoke-particles',paint:{'circle-radius':['*',['get','r'],0.55],'circle-color':['get','c'],'circle-opacity':['*',['get','o'],0.55],'circle-blur':1.1}});
      if(!window.matchMedia||!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        window.__afIntervals.push(setInterval(()=>{if(window.__afMoving)return;const src=map.getSource('smoke-particles');if(src)src.setData(particlesAt(performance.now()));},${mode === '3d-nav' ? 250 : 50}));}
      })();`;

  // Native WebView: core/cone hazard sama seperti web — gradasi menyusut
  // ke titik api/centroid tanpa garis keras + halo blur + partikel.
  const hazardNativeJs = (poly: MapPolygon) => `
      (()=>{const coords=${JSON.stringify(poly.coordinates)};const color='${poly.color}';const base=${poly.opacity ?? 0.16};
      const isCone=${JSON.stringify(poly.id.startsWith('cone-'))};const key='${poly.id.replace(/[^a-zA-Z0-9-]/g, '-')}';
      const pts=coords.slice(0,-1);
      const anchor=isCone?coords[0]:[pts.reduce((a,c)=>a+c[0],0)/pts.length,pts.reduce((a,c)=>a+c[1],0)/pts.length];
      const vScale=isCone?${HAZARD_VISUAL_SCALE.cone}:${HAZARD_VISUAL_SCALE.core};
      const vCoords=coords.map(c=>[anchor[0]+(c[0]-anchor[0])*vScale,anchor[1]+(c[1]-anchor[1])*vScale]);
      map.addSource('p-'+key,{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[vCoords]}}});
      map.addLayer({id:'hz-halo-'+key,type:'line',source:'p-'+key,layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':color,'line-width':34,'line-blur':32,'line-opacity':0.07}});
      for(let i=0;i<${HAZARD_STEPS};i++){const t=1-(i/${HAZARD_STEPS})*0.9;
        const scaled=vCoords.map(c=>[anchor[0]+(c[0]-anchor[0])*t,anchor[1]+(c[1]-anchor[1])*t]);
        map.addSource('hzg-'+key+'-'+i,{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[scaled]}}});
        map.addLayer({id:'hzgf-'+key+'-'+i,type:'fill',source:'hzg-'+key+'-'+i,paint:{'fill-color':color,'fill-opacity':((base*(isCone?0.7:1.35))/${HAZARD_STEPS})*(0.35+Math.pow(i/${HAZARD_STEPS},1.6)*1.15)}});}
      const arc=vCoords.slice(1,-1).length?vCoords.slice(1,-1):vCoords.slice(1);
      const tip=[arc.reduce((a,c)=>a+c[0],0)/arc.length,arc.reduce((a,c)=>a+c[1],0)/arc.length];
      const dir=[tip[0]-anchor[0],tip[1]-anchor[1]];const len=Math.hypot(dir[0],dir[1])||1e-9;
      const perp=[-dir[1]/len,dir[0]/len];
      const halfW=Math.max(...arc.map(c=>Math.abs((c[0]-tip[0])*perp[0]+(c[1]-tip[1])*perp[1])),len*0.08);
      const radius=Math.max(...vCoords.slice(0,-1).map(c=>Math.hypot(c[0]-anchor[0],c[1]-anchor[1])),1e-9);
      const puffTones=${JSON.stringify(PUFF_TONES)};const emberTones=${JSON.stringify(EMBER_TONES)};
      const hash01=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
      const emberSeeds=Array.from({length:${HAZARD_EMBERS}},(_,i)=>({phase:hash01(i+701),lateral:(hash01(i+801)-0.5)*2,speed:0.6+hash01(i+901)*0.55,size:0.65+hash01(i+1001)*0.7,alpha:0.5+hash01(i+1101)*0.6,wobble:hash01(i+1201)*Math.PI*2,tone:emberTones[i%emberTones.length]}));
      const puffSeeds=Array.from({length:${HAZARD_PUFFS}},(_,i)=>({phase:hash01(i+1),lateral:(hash01(i+101)-0.5)*2,speed:0.55+hash01(i+201)*0.5,size:0.55+hash01(i+301)*1.05,alpha:0.55+hash01(i+401)*0.75,wobble:hash01(i+501)*Math.PI*2,tone:puffTones[i%puffTones.length]}));
      const particlesAt=(now)=>{
        if(isCone){
          const puffs=puffSeeds.map(seed=>{const t=(seed.phase+(now/9000)*seed.speed)%1;
            const spread=seed.lateral*halfW*(0.18+0.95*t)*1.12+Math.sin(now/2600+seed.wobble)*halfW*0.05;
            const fade=Math.sin(Math.PI*Math.min(1,t*1.06));
            return{type:'Feature',geometry:{type:'Point',coordinates:[anchor[0]+dir[0]*t+perp[0]*spread,anchor[1]+dir[1]*t+perp[1]*spread]},properties:{k:'puff',r:(11+36*t)*seed.size,o:0.17*seed.alpha*fade*(1-t*0.72),c:t<0.16?'#B98A68':seed.tone}};});
          const embers=emberSeeds.map(seed=>{const raw=(seed.phase+(now/7000)*seed.speed)%1;const t=raw*raw*0.28;
            const spread=seed.lateral*halfW*(0.1+0.5*t)+Math.sin(now/1900+seed.wobble)*halfW*0.035;
            const fade=Math.sin(Math.PI*Math.min(1,raw*1.05));
            return{type:'Feature',geometry:{type:'Point',coordinates:[anchor[0]+dir[0]*t+perp[0]*spread,anchor[1]+dir[1]*t+perp[1]*spread+halfW*0.22*raw]},properties:{k:'ember',r:(0.7+0.9*raw)*seed.size,o:0.42*seed.alpha*fade,c:seed.tone}};});
          return{type:'FeatureCollection',features:[...puffs,...embers]};}
        const puffs=puffSeeds.map((seed,i)=>{const t=(seed.phase+(now/11000)*seed.speed)%1;
          const a=seed.wobble+t*0.7+i*0.618;const rr=radius*(0.12+0.82*t)*(0.75+seed.alpha*0.35);
          const fade=Math.sin(Math.PI*Math.min(1,t*1.08));
          return{type:'Feature',geometry:{type:'Point',coordinates:[anchor[0]+Math.cos(a)*rr,anchor[1]+Math.sin(a)*rr]},properties:{k:'puff',r:(10+26*t)*seed.size,o:0.13*seed.alpha*fade*(1-t*0.6),c:seed.tone}};});
        const embers=emberSeeds.map((seed,i)=>{const raw=(seed.phase+(now/8000)*seed.speed)%1;
          const a=seed.wobble+raw*0.9+i*0.618;const rr=radius*(0.04+0.34*raw)*(0.7+seed.alpha*0.4);
          const fade=Math.sin(Math.PI*Math.min(1,raw*1.05));
          return{type:'Feature',geometry:{type:'Point',coordinates:[anchor[0]+Math.cos(a)*rr,anchor[1]+Math.sin(a)*rr+radius*0.16*raw]},properties:{k:'ember',r:(0.7+0.9*raw)*seed.size,o:0.42*seed.alpha*fade,c:seed.tone}};});
        return{type:'FeatureCollection',features:[...puffs,...embers]};};
      map.addSource('hz-p-'+key,{type:'geojson',data:particlesAt(performance.now())});
      map.addLayer({id:'hz-pp-'+key,type:'circle',source:'hz-p-'+key,filter:['==',['get','k'],'puff'],paint:{'circle-radius':['get','r'],'circle-color':['get','c'],'circle-opacity':['get','o'],'circle-blur':1}});
      map.addLayer({id:'hz-eg-'+key,type:'circle',source:'hz-p-'+key,filter:['==',['get','k'],'ember'],paint:{'circle-radius':['*',['get','r'],3],'circle-color':['get','c'],'circle-opacity':['*',['get','o'],0.16],'circle-blur':1.2}});
      map.addLayer({id:'hz-ec-'+key,type:'circle',source:'hz-p-'+key,filter:['==',['get','k'],'ember'],paint:{'circle-radius':['*',['get','r'],0.6],'circle-color':['get','c'],'circle-opacity':['*',['get','o'],0.75],'circle-blur':0.9}});
      if(!window.matchMedia||!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        window.__afIntervals.push(setInterval(()=>{if(window.__afMoving)return;const src=map.getSource('hz-p-'+key);if(src)src.setData(particlesAt(performance.now()));},${mode === '3d-nav' ? 250 : 50}));}
      })();`;

    const clearJs = `(()=>{(window.__afMarkers||[]).forEach(m=>m.remove());window.__afMarkers=[];
      (window.__afIntervals||[]).forEach(id=>clearInterval(id));window.__afIntervals=[];
      try{const st=map.getStyle();(st.layers||[]).slice().reverse().forEach(l=>{if(/^(smoke-|sgf|hz-|hzgf-|pf-|pl-|rf$|rl$|rtc$|rtl$|rtd$|rtturn$)/.test(l.id))map.removeLayer(l.id);});
      Object.keys(st.sources||{}).forEach(id=>{if(/^(p-|sg\d|smoke-particles$|hz-p-|hzg-|rt$|r$|rtarr$)/.test(id))map.removeSource(id);});}catch(e){}})();`;
    return clearJs + `
      ${fly ? `map.flyTo({center:[${center.lon},${center.lat}],zoom:${zoom},essential:true});` : ''}
      ${radiusKm ? `const pts=[];for(let i=0;i<=64;i++){const a=i/64*2*Math.PI;pts.push([${center.lon}+(${radiusKm}/(111.32*Math.cos(${center.lat}*Math.PI/180)))*Math.cos(a),${center.lat}+(${radiusKm}/110.57)*Math.sin(a)]);}
        map.addSource('r',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[pts]}}});
        map.addLayer({id:'rf',type:'fill',source:'r',paint:{'fill-color':'#15803D','fill-opacity':0.10}});
        map.addLayer({id:'rl',type:'line',source:'r',paint:{'line-color':'#15803D','line-width':9,'line-blur':7,'line-opacity':0.38}});` : ''}
      ${polygons.map((poly) => poly.id === SMOKE_ID ? smokeNativeJs(poly) : isHazardPoly(poly.id) ? hazardNativeJs(poly) : `map.addSource('p-${poly.id}',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[${JSON.stringify(poly.coordinates)}]}}});map.addLayer({id:'pf-${poly.id}',type:'fill',source:'p-${poly.id}',paint:{'fill-color':'${poly.color}','fill-opacity':${poly.opacity ?? 0.16}}});map.addLayer({id:'pl-${poly.id}',type:'line',source:'p-${poly.id}',paint:{'line-color':'${poly.color}','line-width':2${poly.dashed ? ",'line-dasharray':[3,2]" : ''}}});`).join(' ')}
      ${route && route.length > 1 ? `map.addSource('rt',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:${JSON.stringify(route.map((pt) => [pt.lon, pt.lat]))}}}});
        map.addLayer({id:'rtc',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':10,'line-opacity':0.95}});
        map.addLayer({id:'rtl',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#15803D','line-width':5.5}});
        map.addLayer({id:'rtd',type:'line',source:'rt',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#B6F09C','line-width':2.2,'line-dasharray':[0,2.4]}});` : ''}
      ${mode === '3d-nav' && route && route.length > 1 ? `try{if(map.getLayer('b3d'))map.setFilter('b3d',['<',['distance',{type:'LineString',coordinates:${JSON.stringify(route.map((pt) => [pt.lon, pt.lat]))}}],300]);}catch(e){}` : ''}
      ${turnPoint ? `(()=>{const data=${JSON.stringify(turnPointGeoJson(turnPoint, route))};
        map.addSource('rtarr',{type:'geojson',data});
        ${TURN_ARROW_ICONS_JS}
        if(!map.getLayer('rtturn'))map.addLayer({id:'rtturn',type:'symbol',source:'rtarr',layout:{'icon-image':['concat','af-turn-',['get','kind']],'icon-size':0.95,'icon-anchor':'center','icon-rotate':['get','bearing'],'icon-rotation-alignment':'map','icon-allow-overlap':true,'icon-ignore-placement':true}});
        map.moveLayer('rtturn');
        })();` : ''}
      ${userLocation ? `const u=document.createElement('div');u.innerHTML=${JSON.stringify(userMarkerHtml())};window.__afMarkers.push(new maplibregl.Marker({element:u,anchor:'bottom'}).setLngLat([${userLocation.lon},${userLocation.lat}]).addTo(map));` : ''}
      ${markers.map((m) => { const c = m.color ?? (m.kind === 'safe' ? '#15803D' : m.kind === 'home' ? '#064E3B' : '#E52421'); const g = m.kind === 'home' ? '⌂' : '●'; return `(()=>{const el=document.createElement('div');el.style.cssText='display:flex;flex-direction:column;align-items:center';el.innerHTML=${JSON.stringify(monoMarker(m, c, g))};el.onclick=()=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage('${m.id}');window.__afMarkers.push(new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([${m.lon},${m.lat}]).addTo(map));})();`; }).join(' ')}
      true;`;
  };

  useEffect(() => {
    if (Platform.OS === 'web') return;
    nativeReadyRef.current = false;
    pendingOverlayRef.current = buildNativeOverlayJs(false);
    lastCenterRef.current = `${center.lat},${center.lon},${zoom}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, variant, reloadKey]);

  const nativePayloadKey = JSON.stringify({ markers, polygons, route, turnPoint, radiusKm, userLocation, center, zoom });
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const centerKey = `${center.lat},${center.lon},${zoom}`;
    const fly = lastCenterRef.current !== '' && lastCenterRef.current !== centerKey;
    lastCenterRef.current = centerKey;
    const code = buildNativeOverlayJs(fly);
    if (nativeReadyRef.current && webViewRef.current) webViewRef.current.injectJavaScript(code);
    else pendingOverlayRef.current = code;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativePayloadKey]);

  // Shell html stabil: hanya mode/variant + center/zoom awal. Perubahan
  // center/zoom berikutnya lewat flyTo inject, bukan reload WebView.
  const nativeHtml = useMemo(() => {
    const is3d = mode === '3d-nav' || variant === 'mono3d';
    const mono = variant === 'mono3d';
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
      <link href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" rel="stylesheet">
      <script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
      <style>html,body{margin:0;height:100%;background:#E9E9E6}#m{position:absolute;inset:0}.maplibregl-canvas{outline:none}</style></head><body><div id="m"></div><script>window.__afMarkers=[];window.__afIntervals=[];window.__afMoving=false;window.onerror=function(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({__map_error:String(m)}))};
      const map=new maplibregl.Map({container:'m',style:'${STYLE_URL}',center:[${center.lon},${center.lat}],zoom:${zoom},pitch:${is3d ? 55 : 0},bearing:${mono ? 0 : is3d ? -18 : 0},attributionControl:{compact:true}});
      map.on('error',e=>{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({__map_error:String((e&&e.error&&e.error.message)||'Tile peta gagal dimuat')}))});
      map.on('click',e=>{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({lat:e.lngLat.lat,lon:e.lngLat.lng}))});
      ${mode === '3d-nav' ? "map.on('movestart',()=>{window.__afMoving=true});map.on('moveend',()=>{window.__afMoving=false});map.on('zoomstart',()=>{window.__afMoving=true});map.on('zoomend',()=>{window.__afMoving=false});" : ''}
      map.on('load',()=>{[0,120,400,900,1800].forEach(ms=>setTimeout(()=>map.resize(),ms));${mono ? MONO_JS : ''}${mode === '3d-nav' ? NAV_LABEL_JS : ''}
        ${is3d ? `map.addSource('dem',{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:15});map.setTerrain({source:'dem',exaggeration:1.4});try{const vt=Object.keys(map.getStyle().sources||{}).find(k=>map.getStyle().sources[k].type==='vector');if(vt)map.addLayer({id:'b3d',type:'fill-extrusion',source:vt,'source-layer':'building',minzoom:${mode === '3d-nav' ? 14 : 13},paint:{'fill-extrusion-color':'#BCBCB7','fill-extrusion-height':${mode === '3d-nav' ? "['*',0.75,['coalesce',['get','render_height'],12]]" : "['coalesce',['get','render_height'],12]"},'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':${mode === '3d-nav' ? 0.9 : 0.95}}});}catch(e){}` : ''}
        window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({__map_ready:true}));});
      </script></body></html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, variant]);
  const nativeSource = useMemo(() => ({ html: nativeHtml, baseUrl: 'https://tiles.openfreemap.org' }), [nativeHtml]);

  if (Platform.OS !== 'web') {
    const { WebView } = require('react-native-webview');
    return (
      <View style={[styles.wrap, style]}>
        <WebView
          ref={webViewRef}
          key={`${mode}-${variant}-${reloadKey}`}
          source={nativeSource}
          style={{ flex: 1, backgroundColor: '#E9E9E6' }}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['*']}
          mixedContentMode="always"
          allowsInlineMediaPlayback
          scrollEnabled={false}
          onError={() => setMapError('Peta gagal dimuat. Periksa koneksi lalu coba lagi.')}
          onHttpError={() => setMapError('Tile peta gagal dimuat. Periksa koneksi lalu coba lagi.')}
          onMessage={(e: any) => {
            const data = e.nativeEvent.data;
            try { const j = JSON.parse(data);
              if (j.__map_ready) { nativeReadyRef.current = true; setMapReady(true); setMapError(null);
                if (pendingOverlayRef.current) { webViewRef.current?.injectJavaScript(pendingOverlayRef.current); pendingOverlayRef.current = null; }
                return; }
              if (j.__map_error) { if (!nativeReadyRef.current) setMapError(j.__map_error); return; }
              if (j.lat) return onMapClick?.(j.lat, j.lon); } catch {}
            onMarkerPress?.(data);
          }}
        />
        {mapError && !mapReady ? (
          <View style={styles.mapFallback}>
            <Text style={styles.mapFallbackTitle}>Peta belum muncul</Text>
            <Text style={styles.mapFallbackText}>{mapError}</Text>
            <Pressable style={styles.mapRetry} onPress={() => { setMapError(null); setMapReady(false); nativeReadyRef.current = false; pendingOverlayRef.current = buildNativeOverlayJs(false); setReloadKey((k) => k + 1); }} accessibilityRole="button" accessibilityLabel="Muat ulang peta">
              <Text style={styles.mapRetryText}>Muat ulang peta</Text>
            </Pressable>
          </View>
        ) : null}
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
  wrap: { position: 'relative', overflow: 'hidden', backgroundColor: '#E9E9E6' },
  mapFallback: { position: 'absolute', left: 16, right: 16, top: '38%', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 16, shadowColor: '#052E22', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  mapFallbackTitle: { fontSize: 16, fontWeight: '800', color: '#17211D' },
  mapFallbackText: { fontSize: 12.5, lineHeight: 18, color: '#5A6B62', textAlign: 'center' },
  mapRetry: { marginTop: 4, backgroundColor: '#064E3B', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  mapRetryText: { fontSize: 13, fontWeight: '800', color: '#fff' },
});
