// Map of the restaurants, numbered as in the book. Tiles: swisstopo, free to use with attribution.
import * as L from './leaflet/leaflet.js';

const SIZE = 26;
const maps = new WeakMap();

// Some restaurants are neighbours. Nudges overlapping dots apart so that every number can be read.
function spreadOut(m) {
  const spots = m.pins.map(({ at }) => m.map.latLngToLayerPoint(at));
  for (let round = 0; round < 40; round++) {
    for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) {
      const gap = spots[i].subtract(spots[j]), d = Math.hypot(gap.x, gap.y) || 1;
      if (d >= SIZE) continue;
      const push = gap.multiplyBy((SIZE - d) / 2 / d);
      spots[i] = spots[i].add(push); spots[j] = spots[j].subtract(push);
    }
  }
  m.pins.forEach(({ marker }, i) => marker.setLatLng(m.map.layerPointToLatLng(spots[i])));
}

// `popup(restaurant)` returns escaped HTML.
export function drawMap(el, restaurants, popup) {
  const placed = restaurants.filter((r) => r.at);
  let m = maps.get(el);
  if (!m) {
    // One finger scrolls the page on phones; two fingers move the map.
    const map = L.map(el, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.25, maxZoom: 18 });
    map.attributionControl.setPrefix(false);
    L.control.zoom({ zoomInTitle: 'Vergrössern', zoomOutTitle: 'Verkleinern' }).addTo(map);
    map.on('popupopen', (e) => e.popup.getElement().querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Schliessen'));
    L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/3857/{z}/{x}/{y}.jpeg', { maxZoom: 18, opacity: 0.35, attribution: '&copy; <a href="https://www.swisstopo.admin.ch" target="_blank" rel="noopener">swisstopo</a>' }).addTo(map);
    m = { map, layer: L.layerGroup().addTo(map), pins: [] };
    maps.set(el, m);
    map.fitBounds(placed.filter((r) => !r.far).map((r) => r.at), { padding: [24, 24] });
    map.on('zoomend', () => spreadOut(m));
  }
  m.layer.clearLayers();
  m.pins = placed.map((r) => ({
    at: r.at,
    marker: L.marker(r.at, { title: r.name, alt: r.name, icon: L.divIcon({ className: `pin${r.taken || r.used ? ' pin-taken' : ''}`, html: String(Number(r.number)), iconSize: [SIZE, SIZE] }) })
      .bindPopup(popup(r)).addTo(m.layer),
  }));
  spreadOut(m);
}
