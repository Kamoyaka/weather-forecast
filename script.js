/**
 * EDITORIAL WEATHER FORECAST + K-MEANS CLUSTERING + DATA COLLECTION HUB
 * Uses Open-Meteo Free Forecast & Geocoding APIs (No API key required)
 */

// --- 1. SOUTH AFRICAN PROVINCES DATA ---
const PROVINCES = [
  { name: 'Gauteng', city: 'Johannesburg', lat: -26.2041, lon: 28.0473 },
  { name: 'Eastern Cape', city: 'Gqeberha', lat: -33.9608, lon: 25.6022 },
  { name: 'Free State', city: 'Bloemfontein', lat: -29.0852, lon: 26.1596 },
  { name: 'KwaZulu-Natal', city: 'Durban', lat: -29.8587, lon: 31.0218 },
  { name: 'Limpopo', city: 'Polokwane', lat: -23.8962, lon: 29.4486 },
  { name: 'Mpumalanga', city: 'Mbombela', lat: -25.4753, lon: 30.9694 },
  { name: 'North West', city: 'Mahikeng', lat: -25.8560, lon: 25.6403 },
  { name: 'Northern Cape', city: 'Kimberley', lat: -28.7282, lon: 24.7499 },
  { name: 'Western Cape', city: 'Cape Town', lat: -33.9249, lon: 18.4241 }
];

const STORAGE_KEY = 'weather_snapshots';

// --- 2. APP STATE & WEATHER MAPPING ---
let currentUnit = 'C'; // 'C' for Celsius, 'F' for Fahrenheit
let activeProvinceName = 'Gauteng';
let cachedWeatherPayload = null; // { displayName, lat, lon, rawData }
let tempChartInstance = null;
let pieChartInstance = null;
let isFetching = false;

const weatherCodeMap = {
  0: { emoji: '☀️', desc: 'Sunny', category: 'Sunny', clusterCat: 0 },
  1: { emoji: '🌤️', desc: 'Mostly Sunny', category: 'Mostly Sunny', clusterCat: 1 },
  2: { emoji: '⛅', desc: 'Partly cloudy', category: 'Partly cloudy', clusterCat: 2 },
  3: { emoji: '☁️', desc: 'Overcast', category: 'Cloudy', clusterCat: 3 },
  45: { emoji: '🌫️', desc: 'Fog', category: 'Fog', clusterCat: 4 },
  48: { emoji: '🌫️', desc: 'Rime fog', category: 'Fog', clusterCat: 4 },
  51: { emoji: '🌧️', desc: 'Light drizzle', category: 'Rain', clusterCat: 5 },
  53: { emoji: '🌧️', desc: 'Moderate drizzle', category: 'Rain', clusterCat: 5 },
  55: { emoji: '🌧️', desc: 'Dense drizzle', category: 'Rain', clusterCat: 5 },
  61: { emoji: '🌧️', desc: 'Light rain', category: 'Rain', clusterCat: 5 },
  63: { emoji: '🌧️', desc: 'Moderate rain', category: 'Rain', clusterCat: 5 },
  65: { emoji: '🌧️', desc: 'Heavy rain', category: 'Rain', clusterCat: 5 },
  71: { emoji: '❄️', desc: 'Light snow', category: 'Snow', clusterCat: 6 },
  73: { emoji: '❄️', desc: 'Moderate snow', category: 'Snow', clusterCat: 6 },
  75: { emoji: '❄️', desc: 'Heavy snow', category: 'Snow', clusterCat: 6 },
  80: { emoji: '🌦️', desc: 'Rain showers', category: 'Rain', clusterCat: 5 },
  95: { emoji: '⛈️', desc: 'Thunderstorm', category: 'Thunderstorm', clusterCat: 7 },
  96: { emoji: '⛈️', desc: 'Thunderstorm + hail', category: 'Thunderstorm', clusterCat: 7 },
  99: { emoji: '⛈️', desc: 'Severe thunderstorm', category: 'Thunderstorm', clusterCat: 7 }
};

function getNumericWeather(code) {
  return weatherCodeMap[code]?.clusterCat ?? 2;
}

function convertTempValue(celsius, targetUnit = currentUnit) {
  if (celsius == null || Number.isNaN(Number(celsius))) return 0;
  return targetUnit === 'F' ? (Number(celsius) * 9) / 5 + 32 : Number(celsius);
}

function formatTemp(celsius, targetUnit = currentUnit) {
  return `${Math.round(convertTempValue(celsius, targetUnit))}°${targetUnit}`;
}

function formatWind(kmh) {
  if (kmh == null) return '--';
  return `${Math.round(kmh)} km/h`;
}

function setLoadingState(loading) {
  isFetching = loading;
  const badge = document.getElementById('loading-badge');
  const shell = document.getElementById('app-shell');
  if (badge) badge.classList.toggle('hidden', !loading);
  if (shell) shell.classList.toggle('is-loading', loading);
}

// --- 3. K-MEANS CLUSTERING ---
function euclideanDist(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

function normalizeFeatures(data) {
  const dims = data[0].length;
  const means = new Array(dims).fill(0);
  const stds = new Array(dims).fill(0);

  for (let i = 0; i < data.length; i++) {
    for (let f = 0; f < dims; f++) means[f] += data[i][f];
  }
  for (let f = 0; f < dims; f++) means[f] /= data.length;

  for (let i = 0; i < data.length; i++) {
    for (let f = 0; f < dims; f++) stds[f] += (data[i][f] - means[f]) ** 2;
  }
  for (let f = 0; f < dims; f++) stds[f] = Math.sqrt(stds[f] / data.length) || 1;

  return data.map((row) => row.map((val, idx) => (val - means[idx]) / stds[idx]));
}

function kMeans(data, k, maxIters = 20) {
  let centroids = data.slice(0, k).map((p) => [...p]);
  let labels = new Array(data.length);

  for (let iter = 0; iter < maxIters; iter++) {
    for (let i = 0; i < data.length; i++) {
      let best = 0;
      let bestDist = Infinity;
      for (let j = 0; j < k; j++) {
        const dist = euclideanDist(data[i], centroids[j]);
        if (dist < bestDist) {
          bestDist = dist;
          best = j;
        }
      }
      labels[i] = best;
    }

    const sums = Array.from({ length: k }, () => new Array(data[0].length).fill(0));
    const counts = new Array(k).fill(0);

    for (let i = 0; i < data.length; i++) {
      const cl = labels[i];
      counts[cl]++;
      for (let f = 0; f < data[i].length; f++) sums[cl][f] += data[i][f];
    }

    let changed = false;
    for (let j = 0; j < k; j++) {
      if (counts[j] === 0) continue;
      const newCent = sums[j].map((v) => v / counts[j]);
      if (euclideanDist(newCent, centroids[j]) > 1e-6) changed = true;
      centroids[j] = newCent;
    }
    if (!changed) break;
  }

  return { labels, centroids };
}

function computeWeatherClusters(dailyData) {
  const days = Math.min(dailyData.time.length, 7);
  const features = [];
  for (let i = 0; i < days; i++) {
    features.push([
      dailyData.temperature_2m_max[i],
      dailyData.temperature_2m_min[i],
      dailyData.precipitation_sum[i] || 0,
      getNumericWeather(dailyData.weather_code[i])
    ]);
  }

  const norm = normalizeFeatures(features);
  const { labels, centroids } = kMeans(norm, Math.min(3, days));

  const clusterNames = centroids.map((c) => {
    if (c[0] > 0.5 && c[2] < -0.3) return 'Warm & Dry';
    if (c[2] > 0.5) return 'Rainy';
    if (c[0] < -0.5 && c[1] < -0.3) return 'Cool';
    if (c[3] > 0.5) return 'Stormy';
    return 'Mild';
  });

  return labels.map((l) => clusterNames[l]);
}

// --- 4. PROVINCES BAR ---
function matchProvinceName(admin1) {
  if (!admin1) return '';
  const cleaned = admin1.replace(/^City of\s+/i, '').trim().toLowerCase();
  const found = PROVINCES.find((p) => p.name.toLowerCase() === cleaned);
  return found ? found.name : '';
}

function renderProvincesBar() {
  const bar = document.getElementById('provinces-bar');
  bar.innerHTML = '';

  PROVINCES.forEach((prov) => {
    const isActive = prov.name.toLowerCase() === activeProvinceName.toLowerCase();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = prov.name;
    btn.className = isActive
      ? 'font-bold text-amber-400 scale-105 transition cursor-pointer text-left leading-tight'
      : 'font-normal text-white/65 hover:text-white transition cursor-pointer text-left leading-tight';

    btn.addEventListener('click', () => {
      activeProvinceName = prov.name;
      renderProvincesBar();
      fetchWeather(prov.lat, prov.lon, `${prov.name} (${prov.city})`);
    });

    bar.appendChild(btn);
  });
}

// --- 5. FETCH WEATHER & SEARCH ---
async function fetchWeather(lat, lon, displayName = 'Live Location') {
  if (isFetching) return;
  setLoadingState(true);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code&hourly=temperature_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Unable to load forecast data.');
    const rawData = await res.json();
    cachedWeatherPayload = { displayName, lat, lon, rawData };
    renderDashboard();
  } catch (err) {
    showToast(err.message || 'Weather fetch error.', 'error');
  } finally {
    setLoadingState(false);
  }
}

async function searchCity(query) {
  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const geoRes = await fetch(geoUrl);
    const geoData = await geoRes.json();

    if (!geoData.results || geoData.results.length === 0) {
      throw new Error(`City "${query}" not found.`);
    }

    const loc = geoData.results[0];
    activeProvinceName = matchProvinceName(loc.admin1);
    renderProvincesBar();
    const label = loc.country ? `${loc.name}, ${loc.country}` : loc.name;
    await fetchWeather(loc.latitude, loc.longitude, label);
  } catch (err) {
    showToast(err.message || 'City not found.', 'error');
  }
}

// --- 6. RENDER DASHBOARD, CHARTS & TABLE ---
function renderDashboard() {
  if (!cachedWeatherPayload) return;
  const { displayName, rawData } = cachedWeatherPayload;
  const { current, daily, hourly } = rawData;

  const currentInfo = weatherCodeMap[current.weather_code] || { emoji: '🌤️', desc: 'Fair' };
  document.getElementById('active-location-label').textContent = displayName;
  document.getElementById('live-temp-pill').textContent = `Now: ${formatTemp(current.temperature_2m)} • ${currentInfo.emoji} ${currentInfo.desc}`;
  document.getElementById('weather-summary-text').textContent =
    `Currently ${currentInfo.desc.toLowerCase()} in ${displayName} at ${formatTemp(current.temperature_2m)}. Humidity is ${current.relative_humidity_2m}% with ${formatWind(current.wind_speed_10m)} winds and ${current.precipitation ?? 0} mm precipitation.`;

  document.getElementById('humidity').textContent = `${current.relative_humidity_2m}%`;
  document.getElementById('windSpeed').textContent = formatWind(current.wind_speed_10m);
  document.getElementById('precip').textContent = `${current.precipitation ?? 0} mm`;

  // 7-Day Clustered Forecast Cards
  const dailyClusters = computeWeatherClusters(daily);
  const cardsContainer = document.getElementById('forecast-cards');
  cardsContainer.innerHTML = '';
  const clusterCount = {};
  const daysCount = Math.min(7, daily.time.length);

  for (let i = 0; i < daysCount; i++) {
    const dCode = daily.weather_code[i];
    const dInfo = weatherCodeMap[dCode] || { emoji: '🌥️', desc: 'Mild' };
    const maxStr = formatTemp(daily.temperature_2m_max[i]);
    const minStr = formatTemp(daily.temperature_2m_min[i]);
    const precipVal = (daily.precipitation_sum[i] ?? 0).toFixed(1);
    const weekday = new Date(daily.time[i] + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' });
    const clusterLabel = dailyClusters[i];

    clusterCount[clusterLabel] = (clusterCount[clusterLabel] || 0) + 1;

    let badgeClasses = 'bg-amber-400/15 text-amber-300 border-amber-400/30';
    if (clusterLabel.includes('Rainy')) badgeClasses = 'bg-sky-400/15 text-sky-300 border-sky-400/30';
    else if (clusterLabel.includes('Cool')) badgeClasses = 'bg-cyan-400/15 text-cyan-300 border-cyan-400/30';
    else if (clusterLabel.includes('Stormy')) badgeClasses = 'bg-purple-400/15 text-purple-300 border-purple-400/30';
    else if (clusterLabel.includes('Mild')) badgeClasses = 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30';

    const card = document.createElement('div');
    card.className = 'frosted-panel rounded-2xl p-4 shadow-lg hover:bg-white/10 transition flex items-center justify-between gap-3';
    card.innerHTML = `
      <div class="flex items-center gap-3.5 min-w-0">
        <span class="text-3xl shrink-0">${dInfo.emoji}</span>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-extrabold text-sm text-white">${weekday}</span>
            <span class="text-[11px] px-2 py-0.5 rounded-full border font-semibold ${badgeClasses}">${clusterLabel}</span>
          </div>
          <p class="text-xs text-white/70 truncate mt-0.5">${dInfo.desc} • 💧 ${precipVal} mm</p>
        </div>
      </div>
      <div class="text-right shrink-0 bg-black/25 px-2.5 py-1 rounded-xl border border-white/10">
        <div class="text-xs font-bold text-white">${maxStr}</div>
        <div class="text-[11px] text-white/60">${minStr}</div>
      </div>
    `;
    cardsContainer.appendChild(card);
  }

  document.getElementById('clusterSummary').textContent =
    Object.entries(clusterCount).map(([name, count]) => `${count} ${name}`).join(' • ');

  updateHourlyChart(hourly);
  buildWeeklyTable(daily);
  updatePieChart(daily);
  renderSavedSnapshots();
}

function updateHourlyChart(hourlyData) {
  if (!hourlyData || !hourlyData.time || !hourlyData.temperature_2m) return;
  const hourlyTimes = hourlyData.time.slice(0, 24);
  const hourlyTemps = hourlyData.temperature_2m.slice(0, 24).map((t) => Math.round(convertTempValue(t)));

  const ctx = document.getElementById('tempChart').getContext('2d');
  if (tempChartInstance) tempChartInstance.destroy();

  tempChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: hourlyTimes.map((t) => `${new Date(t).getHours()}:00`),
      datasets: [{
        label: `Temperature (°${currentUnit})`,
        data: hourlyTemps,
        borderColor: '#fbbf24',
        backgroundColor: 'rgba(251, 191, 36, 0.14)',
        tension: 0.35,
        borderWidth: 3,
        fill: true,
        pointBackgroundColor: '#fbbf24',
        pointBorderColor: '#17191c',
        pointBorderWidth: 2,
        pointRadius: 3.5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          grid: { color: 'rgba(255,255,255,0.1)' },
          ticks: { color: 'rgba(255,255,255,0.75)' }
        },
        x: {
          grid: { display: false },
          ticks: { color: 'rgba(255,255,255,0.75)', maxRotation: 45 }
        }
      }
    }
  });
}

function buildWeeklyTable(dailyData) {
  const tbody = document.getElementById('weeklyTableBody');
  if (!dailyData || !dailyData.time) {
    tbody.innerHTML = '<tr><td colspan="4" class="py-4 text-center text-white/60">No data</td></tr>';
    return;
  }

  const rows = [];
  const days = Math.min(7, dailyData.time.length);
  for (let i = 0; i < days; i++) {
    const date = new Date(dailyData.time[i] + 'T00:00:00');
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const wInfo = weatherCodeMap[dailyData.weather_code[i]] || { emoji: '🌡️', desc: 'Mixed' };
    const maxT = formatTemp(dailyData.temperature_2m_max[i]);
    const minT = formatTemp(dailyData.temperature_2m_min[i]);
    const precip = (dailyData.precipitation_sum[i] ?? 0).toFixed(1);

    rows.push(`
      <tr class="hover:bg-white/5 transition">
        <td class="py-3 px-4 font-semibold text-white whitespace-nowrap">${weekday}</td>
        <td class="py-3 px-4 whitespace-nowrap"><span class="mr-1.5">${wInfo.emoji}</span>${wInfo.desc}</td>
        <td class="py-3 px-4 whitespace-nowrap font-medium">${maxT} / ${minT}</td>
        <td class="py-3 px-4 text-right whitespace-nowrap text-amber-300 font-semibold">${precip} mm</td>
      </tr>
    `);
  }
  tbody.innerHTML = rows.join('');
}

function updatePieChart(dailyData) {
  if (!dailyData || !dailyData.weather_code) return;
  const catCount = new Map();
  const days = Math.min(7, dailyData.weather_code.length);

  for (let i = 0; i < days; i++) {
    const cat = weatherCodeMap[dailyData.weather_code[i]]?.category || 'Unknown';
    catCount.set(cat, (catCount.get(cat) || 0) + 1);
  }
  if (catCount.size === 0) catCount.set('Sunny', 1);

  const ctx = document.getElementById('weatherPieChart').getContext('2d');
  if (pieChartInstance) pieChartInstance.destroy();

  pieChartInstance = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: Array.from(catCount.keys()),
      datasets: [{
        data: Array.from(catCount.values()),
        backgroundColor: ['#f59e0b', '#fbbf24', '#38bdf8', '#94a3b8', '#60a5fa', '#10b981', '#f87171', '#a78bfa'],
        borderColor: 'rgba(20, 22, 25, 0.7)',
        borderWidth: 2,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: 'rgba(255,255,255,0.85)', font: { size: 11 } }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.label}: ${ctx.raw} day(s)`
          }
        }
      }
    }
  });
}

// --- 7. DATA STORAGE (localStorage), LOAD & CSV EXPORT ---
function getSavedSnapshots() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function saveSnapshot(snapshot) {
  const snapshots = getSavedSnapshots();
  snapshots.unshift(snapshot);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshots));
  renderSavedSnapshots();
}

function deleteSnapshot(index) {
  const snapshots = getSavedSnapshots();
  snapshots.splice(index, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshots));
  renderSavedSnapshots();
  showToast('Snapshot removed.', 'info');
}

function clearAllSnapshots() {
  const snapshots = getSavedSnapshots();
  if (snapshots.length === 0) {
    showToast('No snapshots to clear.', 'info');
    return;
  }
  if (!window.confirm('Delete all saved forecast snapshots?')) return;
  localStorage.removeItem(STORAGE_KEY);
  renderSavedSnapshots();
  showToast('All saved snapshots cleared.', 'info');
}

function loadSnapshot(index) {
  const snapshots = getSavedSnapshots();
  const snap = snapshots[index];
  if (!snap) return;

  if (typeof snap.lat === 'number' && typeof snap.lon === 'number') {
    activeProvinceName = '';
    renderProvincesBar();
    fetchWeather(snap.lat, snap.lon, snap.city);
    showToast(`Loading forecast for ${snap.city}...`, 'info');
  } else {
    document.getElementById('active-location-label').textContent = `${snap.city} (Saved Snapshot)`;
    showToast(`Viewing saved summary for ${snap.city}.`, 'info');
  }
}

function getSnapshotAvgCelsius(snap) {
  if (typeof snap.avgTemp === 'number') return snap.avgTemp;
  if (Array.isArray(snap.dailyData) && snap.dailyData.length > 0) {
    const sum = snap.dailyData.reduce((acc, d) => acc + (Number(d.maxTemp) + Number(d.minTemp)) / 2, 0);
    return sum / snap.dailyData.length;
  }
  return 0;
}

function renderSavedSnapshots() {
  const container = document.getElementById('savedSnapshotsContainer');
  const snapshots = getSavedSnapshots();

  if (snapshots.length === 0) {
    container.innerHTML = '<div class="text-center text-white/55 py-6 text-sm">No saved snapshots yet. Click "Save Forecast" to start collecting.</div>';
    return;
  }

  container.innerHTML = snapshots.map((snap, idx) => {
    const avgDisplay = convertTempValue(getSnapshotAvgCelsius(snap)).toFixed(1);
    return `
      <div class="rounded-2xl bg-black/25 border border-white/10 px-4 py-3 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="font-bold text-sm text-white truncate">${snap.city} · <span class="font-normal text-white/65">${new Date(snap.timestamp).toLocaleString()}</span></div>
          <div class="text-xs text-amber-300/90 mt-0.5">${snap.dailyData.length} days forecast · Avg temp: ${avgDisplay}°${currentUnit} · Total rain: ${snap.totalRain} mm</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="loadSnapshot(${idx})" title="Load forecast" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-300 hover:text-amber-200 hover:bg-white/10 transition cursor-pointer">
            Load
          </button>
          <button type="button" onclick="deleteSnapshot(${idx})" title="Delete snapshot" class="text-red-400 hover:text-red-300 px-2.5 py-1 rounded-lg hover:bg-white/5 transition cursor-pointer">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function saveCurrentForecast() {
  if (!cachedWeatherPayload || !cachedWeatherPayload.rawData?.daily) {
    showToast('No forecast data loaded. Please search for a city first.', 'error');
    return;
  }

  const { displayName, lat, lon, rawData } = cachedWeatherPayload;
  const snapshots = getSavedSnapshots();
  const latest = snapshots[0];
  if (latest && latest.city === displayName && Date.now() - latest.timestamp < 15000) {
    showToast('Snapshot already saved moments ago.', 'info');
    return;
  }

  const daily = rawData.daily;
  const days = Math.min(7, daily.time.length);
  const dailyArray = [];
  let totalRain = 0;
  let sumTemp = 0;

  for (let i = 0; i < days; i++) {
    const date = new Date(daily.time[i] + 'T00:00:00').toLocaleDateString();
    const maxT = daily.temperature_2m_max[i];
    const minT = daily.temperature_2m_min[i];
    const precip = daily.precipitation_sum[i] || 0;
    const wCode = daily.weather_code[i];
    const condition = weatherCodeMap[wCode]?.desc || 'Unknown';

    dailyArray.push({ date, maxTemp: maxT, minTemp: minT, precip, condition });
    totalRain += precip;
    sumTemp += (maxT + minT) / 2;
  }

  const avgTemp = parseFloat((sumTemp / days).toFixed(1));
  const snapshot = {
    timestamp: Date.now(),
    city: displayName,
    lat,
    lon,
    avgTemp,
    totalRain: totalRain.toFixed(1),
    dailyData: dailyArray
  };
  saveSnapshot(snapshot);
  showToast(`Saved 7-day forecast for ${displayName}.`, 'success');
}

function exportToCSV() {
  const snapshots = getSavedSnapshots();
  if (snapshots.length === 0) {
    showToast('No saved data to export.', 'error');
    return;
  }

  const unitTag = `°${currentUnit}`;
  const csvRows = [['Timestamp', 'City', 'Day', `Max Temp (${unitTag})`, `Min Temp (${unitTag})`, 'Precipitation (mm)', 'Weather Condition']];
  for (const snap of snapshots) {
    for (const day of snap.dailyData) {
      const maxVal = Math.round(convertTempValue(day.maxTemp));
      const minVal = Math.round(convertTempValue(day.minTemp));
      csvRows.push([snap.timestamp, snap.city, day.date, maxVal, minVal, day.precip, day.condition]);
    }
  }

  const csvContent = csvRows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `weather_export_${currentUnit.toLowerCase()}_${new Date().toISOString().slice(0, 19)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast(`Exported snapshots in ${unitTag}.`, 'success');
}

// --- 8. TOAST & EVENT LISTENERS ---
function showToast(msg, type = 'info') {
  const box = document.getElementById('message-box');
  const icon = document.getElementById('message-icon');
  document.getElementById('message-text').textContent = msg;

  box.classList.remove('bg-neutral-900/90', 'bg-red-600/90', 'bg-emerald-700/90', 'border-amber-400/40', 'border-white/20');
  if (type === 'error') {
    box.classList.add('bg-red-600/90', 'border-white/20');
    icon.className = 'ph-fill ph-warning-circle text-lg text-white';
  } else if (type === 'success') {
    box.classList.add('bg-emerald-700/90', 'border-white/20');
    icon.className = 'ph-fill ph-check-circle text-lg text-amber-300';
  } else {
    box.classList.add('bg-neutral-900/90', 'border-amber-400/40');
    icon.className = 'ph-fill ph-info text-lg text-amber-400';
  }

  box.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => box.classList.add('hidden'), 3500);
}

document.getElementById('close-message').addEventListener('click', () => {
  document.getElementById('message-box').classList.add('hidden');
});

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('city-input');
  const val = input.value.trim();
  if (val) {
    searchCity(val);
    input.value = '';
  }
});

document.getElementById('unit-toggle').addEventListener('click', () => {
  currentUnit = currentUnit === 'C' ? 'F' : 'C';
  document.getElementById('unit-label').textContent = `°${currentUnit}`;
  renderDashboard();
});

document.getElementById('geo-btn').addEventListener('click', () => {
  if (!navigator.geolocation) {
    showToast('Geolocation is not supported by your browser.', 'error');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      activeProvinceName = '';
      renderProvincesBar();
      fetchWeather(pos.coords.latitude, pos.coords.longitude, 'Your Current Location');
    },
    () => showToast('Location access denied. Try searching a city.', 'error')
  );
});

document.getElementById('saveForecastBtn').addEventListener('click', saveCurrentForecast);
document.getElementById('exportCsvBtn').addEventListener('click', exportToCSV);
document.getElementById('clearSnapshotsBtn').addEventListener('click', clearAllSnapshots);

// --- 9. INITIALIZE ON PAGE LOAD ---
window.addEventListener('DOMContentLoaded', () => {
  renderProvincesBar();
  renderSavedSnapshots();
  fetchWeather(-26.2041, 28.0473, 'Johannesburg, South Africa');
});
