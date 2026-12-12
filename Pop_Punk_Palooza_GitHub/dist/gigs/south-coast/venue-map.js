(() => {
  const venueMapElement = document.querySelector('#venue-map');
  const panel = document.querySelector('#venue-map-panel');
  const data = document.querySelector('#venue-map-data');
  if (!window.L || !venueMapElement || !data) return;

  const venues = JSON.parse(data.textContent);
  const venueIds = new Set(venues.map(venue => venue.id));
  const mapHelp = document.querySelector('#venue-map-help');
  let map = null;
  const markerById = new Map();

  function ensureMap() {
    if (map) return;
    venueMapElement.hidden = false;
    if (mapHelp) mapHelp.hidden = false;
    map = L.map(venueMapElement, { scrollWheelZoom: false });
    const markers = L.featureGroup().addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    }).addTo(map);
    function capacityColor(n) {return !n ? '#a1a1aa' : n<=100?'#a3e635':n<=200?'#ff4fa3':n<=300?'#38bdf8':n<=500?'#facc15':n<=1000?'#fb923c':n<=2000?'#c084fc':'#f87171';}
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
      popup.append(venue.capacity ? 'Capacity: '+venue.capacity.toLocaleString('en-GB')+' (published figure)' : 'Capacity unknown', document.createElement('br'));
      if (venue.capacity && venue.capacityNote) popup.append(venue.capacityNote, document.createElement('br'));
      if (venue.profile) {
        const profile = document.createElement('a');
        profile.href = venue.profile;
        profile.textContent = 'View venue profile';
        popup.append(profile, document.createElement('br'));
      }
      if (venue.capacitySource) addLink(popup, venue.capacitySource, 'Capacity source');
      if (venue.approximate) popup.append('Approximate postcode location', document.createElement('br'));
      if (venue.url) addLink(popup, venue.url, 'What’s on');
      addLink(popup, venue.directions, 'Directions');
      const icon = L.divIcon({className:'venue-pin',iconSize:[14,14],html:'<span style="display:block;width:100%;height:100%;border-radius:50%;background:'+capacityColor(venue.capacity)+'"></span>'});
      const marker = L.marker([venue.lat, venue.lng], { icon, title: venue.name, alt: venue.name });
      marker.bindPopup(popup).addTo(markers);
      markerById.set(venue.id, marker);
    }
    if (markers.getLayers().length) map.fitBounds(markers.getBounds(), { padding: [20, 20] });
    else map.setView([54.5, -3], 6);
  }

  function showMap() {
    ensureMap();
    map.invalidateSize({ pan: false });
  }
  if (panel) {
    panel.hidden = false;
    panel.addEventListener('toggle', () => {
      if (panel.open) requestAnimationFrame(() => { if (panel.open) showMap(); });
    });
  } else {
    showMap();
  }

  for (const button of document.querySelectorAll('[data-map-venue]')) {
    if (!venueIds.has(button.dataset.mapVenue)) continue;
    button.hidden = false;
    button.addEventListener('click', () => {
      if (panel) panel.open = true;
      requestAnimationFrame(() => {
        showMap();
        const marker = markerById.get(button.dataset.mapVenue);
        if (!marker) return;
        map.setView(marker.getLatLng(), 17, { animate: false });
        marker.openPopup();
        venueMapElement.scrollIntoView({ block: 'center' });
        marker.getElement()?.focus({ preventScroll: true });
      });
    });
  }
})();
