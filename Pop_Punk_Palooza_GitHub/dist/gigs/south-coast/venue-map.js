const venueMapElement = document.querySelector('#venue-map');
if (window.L && venueMapElement) {
  const venues = JSON.parse(document.querySelector('#venue-map-data').textContent);
  venueMapElement.hidden = false;
  document.querySelector('#venue-map-help').hidden = false;
  const map = L.map(venueMapElement, { scrollWheelZoom: false });
  const markers = L.featureGroup().addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
  }).addTo(map);
  const markerById = new Map();
  const icon = L.divIcon({ className: 'venue-pin', iconSize: [14, 14] });
  function addLink(container, url, label) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = label;
    container.append(' ', link);
  }
  for (const venue of venues) {
    const popup = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = venue.name;
    popup.append(name, document.createElement('br'), venue.area, document.createElement('br'));
    if (venue.approximate) popup.append('Approximate postcode location', document.createElement('br'));
    if (venue.url) addLink(popup, venue.url, 'What’s on');
    addLink(popup, venue.directions, 'Directions');
    const marker = L.marker([venue.lat, venue.lng], { icon, title: venue.name, alt: venue.name });
    marker.bindPopup(popup).addTo(markers);
    markerById.set(venue.id, marker);
  }
  map.fitBounds(markers.getBounds(), { padding: [20, 20] });
  for (const button of document.querySelectorAll('[data-map-venue]')) {
    const marker = markerById.get(button.dataset.mapVenue);
    if (!marker) continue;
    button.hidden = false;
    button.addEventListener('click', () => {
      map.setView(marker.getLatLng(), 17, { animate: false });
      marker.openPopup();
      venueMapElement.scrollIntoView({ block: 'center' });
      marker.getElement()?.focus({ preventScroll: true });
    });
  }
}
