// Map of the restaurants, numbered as in the book. Tiles: swisstopo, free to use with attribution.
import * as L from './leaflet/leaflet.js';

const maps = new WeakMap();
// `popup(restaurant)` returns escaped HTML.
export function drawMap(el, restaurants, popup) {
  const placed = restaurants.filter((r) => r.at);
  let m = maps.get(el);
  if (!m) {
    const map = L.map(el, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, /* one finger scrolls the page, two move the map */ zoomSnap: 0.5, maxZoom: 18 });
    map.attributionControl.setPrefix(false);
    L.control.zoom({ zoomInTitle: 'Vergrössern', zoomOutTitle: 'Verkleinern' }).addTo(map);
    map.on('popupopen', (e) => e.popup.getElement().querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Schliessen'));
    L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/3857/{z}/{x}/{y}.jpeg', { maxZoom: 18, opacity: 0.55, attribution: '&copy; <a href="https://www.swisstopo.admin.ch" target="_blank" rel="noopener">swisstopo</a>' }).addTo(map);
    m = { map, pins: L.layerGroup().addTo(map) };
    maps.set(el, m);
    map.fitBounds(placed.filter((r) => !r.far).map((r) => r.at), { padding: [28, 28] });
  }
  m.pins.clearLayers();
  for (const r of placed) {
    L.marker(r.at, { title: r.name, alt: r.name, icon: L.divIcon({ className: `pin${r.taken || r.used ? ' pin-taken' : ''}`, html: String(Number(r.number)), iconSize: [26, 26] }) })
      .bindPopup(popup(r)).addTo(m.pins);
  }
}
