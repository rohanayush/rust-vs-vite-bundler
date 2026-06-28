// 21 charts pulled from four free, no-key APIs. Each loader is independent and
// fails soft (returns []), so one dead API never blanks the whole grid.
// A chart = { id, title, unit, color, values:number[], source }.

function sample(arr, target = 48) {
  const clean = arr.filter((v) => v != null && Number.isFinite(v))
  if (clean.length <= target) return clean
  const step = Math.ceil(clean.length / target)
  return clean.filter((_, i) => i % step === 0)
}

async function getJSON(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.json()
}

// Build chart objects from an Open-Meteo "hourly" response + a field spec list.
function fromHourly(hourly, specs, source) {
  return specs
    .map((s) => ({
      id: `${source}:${s.key}`,
      title: s.title,
      unit: s.unit,
      color: s.color,
      source,
      values: sample(hourly?.[s.key] ?? []),
    }))
    .filter((c) => c.values.length > 1)
}

// 1) Weather — Open-Meteo Forecast (6 charts)
async function loadWeather() {
  try {
    const { hourly } = await getJSON(
      'https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41' +
        '&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,' +
        'precipitation,surface_pressure,cloud_cover&forecast_days=7'
    )
    return fromHourly(hourly, [
      { key: 'temperature_2m', title: 'Temperature', unit: '°C', color: 0xff6b6b },
      { key: 'relative_humidity_2m', title: 'Humidity', unit: '%', color: 0x4dabf7 },
      { key: 'wind_speed_10m', title: 'Wind speed', unit: 'km/h', color: 0x69db7c },
      { key: 'precipitation', title: 'Precipitation', unit: 'mm', color: 0x3bc9db },
      { key: 'surface_pressure', title: 'Pressure', unit: 'hPa', color: 0xffd43b },
      { key: 'cloud_cover', title: 'Cloud cover', unit: '%', color: 0xb197fc },
    ], 'Open-Meteo · weather')
  } catch (e) {
    console.warn('weather load failed', e)
    return []
  }
}

// 2) Air quality — Open-Meteo Air-Quality (8 charts)
async function loadAir() {
  try {
    const { hourly } = await getJSON(
      'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=52.52&longitude=13.41' +
        '&hourly=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,' +
        'ozone,dust,uv_index&forecast_days=5'
    )
    return fromHourly(hourly, [
      { key: 'pm10', title: 'PM10', unit: 'µg/m³', color: 0xfa5252 },
      { key: 'pm2_5', title: 'PM2.5', unit: 'µg/m³', color: 0xe64980 },
      { key: 'carbon_monoxide', title: 'Carbon monoxide', unit: 'µg/m³', color: 0xbe4bdb },
      { key: 'nitrogen_dioxide', title: 'Nitrogen dioxide', unit: 'µg/m³', color: 0x7950f2 },
      { key: 'sulphur_dioxide', title: 'Sulphur dioxide', unit: 'µg/m³', color: 0x4263eb },
      { key: 'ozone', title: 'Ozone', unit: 'µg/m³', color: 0x1c7ed6 },
      { key: 'dust', title: 'Dust', unit: 'µg/m³', color: 0xf08c00 },
      { key: 'uv_index', title: 'UV index', unit: '', color: 0xf59f00 },
    ], 'Open-Meteo · air quality')
  } catch (e) {
    console.warn('air load failed', e)
    return []
  }
}

// 3) Marine — Open-Meteo Marine, North Sea coords (3 charts)
async function loadMarine() {
  try {
    const { hourly } = await getJSON(
      'https://marine-api.open-meteo.com/v1/marine?latitude=54.0&longitude=8.0' +
        '&hourly=wave_height,wave_period,swell_wave_height&forecast_days=5'
    )
    return fromHourly(hourly, [
      { key: 'wave_height', title: 'Wave height', unit: 'm', color: 0x15aabf },
      { key: 'wave_period', title: 'Wave period', unit: 's', color: 0x0ca678 },
      { key: 'swell_wave_height', title: 'Swell height', unit: 'm', color: 0x099268 },
    ], 'Open-Meteo · marine')
  } catch (e) {
    console.warn('marine load failed', e)
    return []
  }
}

// 4) Currencies — Frankfurter, ~120 days of daily EUR rates (3 charts)
async function loadCurrencies() {
  try {
    const end = new Date()
    const start = new Date(Date.now() - 120 * 864e5)
    const iso = (d) => d.toISOString().slice(0, 10)
    const data = await getJSON(
      `https://api.frankfurter.dev/v1/${iso(start)}..${iso(end)}` +
        '?base=EUR&symbols=USD,GBP,JPY'
    )
    const dates = Object.keys(data.rates).sort()
    const series = (sym, title, unit, color) => ({
      id: `fx:${sym}`,
      title,
      unit,
      color,
      source: 'Frankfurter · FX',
      values: sample(dates.map((d) => data.rates[d][sym])),
    })
    return [
      series('USD', 'EUR → USD', '$', 0x40c057),
      series('GBP', 'EUR → GBP', '£', 0x82c91e),
      series('JPY', 'EUR → JPY', '¥', 0xfab005),
    ].filter((c) => c.values.length > 1)
  } catch (e) {
    console.warn('fx load failed', e)
    return []
  }
}

// 5) Earthquakes — USGS, magnitudes of every quake in the past day (1 chart)
async function loadQuakes() {
  try {
    const data = await getJSON(
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson'
    )
    const mags = data.features
      .map((f) => f.properties.mag)
      .filter((m) => m != null)
    const values = sample(mags)
    if (values.length < 2) return []
    return [
      {
        id: 'usgs:mag',
        title: 'Earthquake magnitude',
        unit: 'M',
        color: 0xfd7e14,
        source: 'USGS · seismic (past 24h)',
        values,
      },
    ]
  } catch (e) {
    console.warn('quakes load failed', e)
    return []
  }
}

export async function loadAllCharts() {
  const groups = await Promise.all([
    loadWeather(),
    loadAir(),
    loadMarine(),
    loadCurrencies(),
    loadQuakes(),
  ])
  return groups.flat()
}
