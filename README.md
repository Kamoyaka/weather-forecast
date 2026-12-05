Weather Forecast — Editorial Data & Clustering Dashboard

Weather Forecast — Editorial Data & Clustering Dashboard
A front-end weather dashboard built with HTML, CSS, and vanilla JavaScript that combines an editorial frosted-glass interface with live telemetry, client-side K-Means pattern clustering, interactive charts, and a browser-based Data Collection Hub. It uses the free Open-Meteo Forecast and Geocoding APIs with no API key required.
Features
 * Editorial Interface & Navigation
   * Centered Weather Forecast header using Plus Jakarta Sans over a dark rain-and-amber frosted-glass backdrop styled with Tailwind CSS and style.css.
   * Top pill navigation bar with geolocation detection (My Location), section jump links (Home, 7-Day, Analytics, Data Hub), a mobile jump bar, a °C / °F unit toggle, and a city search form.
   * Quick-select bar for all nine South African provinces (Gauteng, Eastern Cape, Free State, KwaZulu-Natal, Limpopo, Mpumalanga, North West, Northern Cape, and Western Cape), automatically synced when searching a matching region.
 * Live Weather & 7-Day K-Means Clustering
   * Displays current temperature, weather condition and icon, humidity, wind speed, and precipitation alongside a live summary.
   * Runs a client-side K-Means clustering algorithm (with feature normalization and Euclidean distance) across 7-day max/min temperatures, precipitation totals, and weather codes to classify days into labels such as Warm & Dry, Rainy, Cool, Stormy, or Mild.
 * Charts & Detailed Table
   * 24-Hour Temperature Trend line chart rendered with Chart.js.
   * Detailed Week Table listing each day's condition, high/low temperatures, and precipitation (mm).
   * Weather Composition (7-Day) pie chart rendered with Chart.js showing the distribution of weather categories across the week.
 * Data Collection Hub (localStorage & CSV Export)
   * Save 7-day forecast snapshots to localStorage with toast notifications and a 15-second duplicate guard per city.
   * Reload a saved forecast, delete individual entries, clear all saved snapshots, or export collected records to .csv using the currently selected temperature unit (°C or °F).
Project Structure
.
├── index.html   # Layout, navigation, analytics canvases, table, and Data Collection Hub
├── style.css    # Backdrop layers, frosted-glass panels, loading state, and scrollbars
└── script.js    # Open-Meteo API calls, K-Means clustering, charts, localStorage, and CSV export

Getting Started
 * Clone or download the repository containing index.html, style.css, and script.js.
 * Open index.html directly in any modern web browser (or serve the folder with a local static server).
> Note: An active internet connection is required to load external CDN assets (Tailwind CSS, Google Fonts, Phosphor Icons, Font Awesome, Chart.js, and the background image) and to query the Open-Meteo APIs.
> 
Tech Stack
 * Markup & Styling: HTML5, Tailwind CSS, custom CSS (style.css), Google Fonts (Plus Jakarta Sans), Phosphor Icons, Font Awesome
 * Scripting & Visualization: Vanilla JavaScript (ES6+), Chart.js
 * Weather & Geocoding Data: Open-Meteo API
Attribution
 * Designed and developed by kamo-yaka.com
