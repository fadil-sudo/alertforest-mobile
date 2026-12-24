// Pipeline FIRMS: titik api VIIRS untuk Jabodetabek + Karawang.
// MAP_KEY gratis dari NASA, disimpan di .env server.
const BBOX = '106.3,-6.9,107.6,-5.9'; // barat,selatan,timur,utara
export interface FirmsHotspot { lat: number; lon: number; frpMw: number | null; confidence: string; detectedAt: string; }
export async function fetchFirms(): Promise<FirmsHotspot[]> {
  const key = process.env.FIRMS_MAP_KEY;
  if (!key) throw new Error('FIRMS_MAP_KEY belum diatur');
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_NOAA20_NRT/${BBOX}/2`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FIRMS ${res.status}`);
  const lines = (await res.text()).trim().split('\n');
  const head = lines[0].split(',');
  const idx = (n: string) => head.indexOf(n);
  return lines.slice(1).filter(Boolean).map((line) => {
    const c = line.split(',');
    return {
      lat: Number(c[idx('latitude')]), lon: Number(c[idx('longitude')]),
      frpMw: Number(c[idx('frp')]) || null, confidence: c[idx('confidence')] ?? '',
      detectedAt: `${c[idx('acq_date')]}T${String(c[idx('acq_time')]).padStart(4, '0').replace(/(\d{2})(\d{2})/, '$1:$2')}:00Z`,
    };
  });
}
