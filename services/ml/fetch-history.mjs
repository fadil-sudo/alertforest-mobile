import fs from 'node:fs';
const key = process.env.FIRMS_MAP_KEY;
const windows = ['2024-08-01','2024-09-01','2024-10-01','2025-08-01','2025-09-01','2025-10-01','2026-08-01','2026-09-01','2026-10-01'];
let all = [];
for (const start of windows) {
  for (const src of ['VIIRS_NOAA20_SP','MODIS_SP']) {
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${src}/105,-9,114,-5/5/${start}`;
    const text = await fetch(url).then(r => r.text());
    const lines = text.trim().split('\n');
    const rows = lines.length > 1 && !lines[0].startsWith('Invalid') ? lines.slice(1) : [];
    console.log(start, src, rows.length);
    all.push(...rows.map(l => src + ',' + l));
  }
}
fs.writeFileSync('hotspots-history.csv', 'source,lat,lon,bright,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_t31,frp,daynight\n' + all.join('\n'));
console.log('total', all.length);
