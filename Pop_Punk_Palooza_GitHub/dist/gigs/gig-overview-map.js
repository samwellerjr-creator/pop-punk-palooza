/* Static gig overview. Coordinates come from the card map resolver; no external tiles. */
(() => {
  'use strict';
  const root = document.getElementById('gig-overview-map');
  const geography = window.PPPGigGeography;
  if (!root || !geography) return;

  const views = {
    'all-uk': [-8.5, 49.8, 2.1, 59.0],
    'south-coast': [-2.95, 50.42, .72, 51.15],
    london: [-.37, 51.38, .015, 51.637],
    'south-east': [-1.85, 50.73, 1.62, 52.16],
    'south-west': [-5.73, 49.90, -1.54, 52.10],
    east: [-.82, 51.44, 1.84, 53.04],
    midlands: [-3.23, 51.86, .34, 53.41],
    north: [-3.75, 53.0, .5, 55.76],
    wales: [-5.42, 51.30, -2.64, 53.53],
    scotland: [-7.72, 54.60, -.9, 59.56],
    'northern-ireland': [-8.25, 53.94, -5.38, 55.43]
  };
  const names = {
    'all-uk': 'All UK', 'south-coast': 'South Coast', london: 'London',
    'south-east': 'South East', 'south-west': 'South West', east: 'East of England',
    midlands: 'Midlands', north: 'North of England', wales: 'Wales',
    scotland: 'Scotland', 'northern-ireland': 'Northern Ireland'
  };
  const features = {
    'all-uk': [['Scotland', -5.05, 57.48], ['England', -1.5, 53.0], ['Wales', -4.2, 52.28], ['Ireland', -7.75, 53.22]],
    'south-coast': [['English Channel', -.85, 50.53], ['Isle of Wight', -1.31, 50.65]],
    london: [['Wembley', -.276, 51.55], ['Camden', -.152, 51.56], ['Tottenham', -.076, 51.618], ['Central London', -.129, 51.506], ['Brixton', -.125, 51.448]],
    'south-east': [['English Channel', .85, 50.82]],
    'south-west': [['Bristol Channel', -4.0, 51.35]],
    east: [['North Sea', 1.78, 52.68]],
    north: [['Irish Sea', -3.86, 54.12]],
    wales: [['Cardigan Bay', -4.58, 52.47]],
    scotland: [['North Sea', -.97, 57.8]],
    'northern-ireland': [['Northern Ireland', -6.79, 54.65]]
  };
  const radians = Math.PI / 180;
  const mercator = lat => Math.log(Math.tan(Math.PI / 4 + lat * radians / 2)) / radians;
  const svgNS = 'http://www.w3.org/2000/svg';
  const node = (tag, className, text) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  };
  const svgNode = (tag, attrs = {}) => {
    const e = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attrs)) e.setAttribute(key, value);
    return e;
  };
  const read = (card, selector) => card.querySelector(selector)?.textContent.trim() || '';
  const numeric = value => typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  const identity = (card, index) => {
    const title = read(card, 'h2, h3') || 'Gig';
    const place = read(card, 'p') || 'Venue to be confirmed';
    const date = read(card, 'time');
    const item = card.querySelector('a.button, a[data-gig-tickets]');
    let href = null;
    if (item?.getAttribute('href')) {
      try {
        const candidate = new URL(item.getAttribute('href'), location.href);
        if (['http:', 'https:'].includes(candidate.protocol)) href = candidate.href;
      } catch { /* Gig card remains available below. */ }
    }
    const metadata = window.PPPGigLocations?.find?.(card);
    const lat = numeric(metadata?.lat ?? card.dataset.gigLat ?? card.dataset.lat);
    const lon = numeric(metadata?.lon ?? metadata?.lng ?? card.dataset.gigLng ?? card.dataset.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 49.35 || lat > 61.05 || lon < -9.5 || lon > 2.5) return null;
    const approximate = Boolean(metadata?.approximate ?? (card.dataset.gigApprox === 'true'));
    const town = metadata?.town || card.dataset.gigPlace || place.split(',').at(-1)?.trim() || place;
    return {key: [title, date, place, href, index].join('|'), title, place, date, href, lat, lon, town, approximate};
  };

  root.classList.add('gig-overview');
  const topline = node('div', 'gig-overview__top');
  const heading = node('h3', 'gig-overview__title', 'Gig map');
  const note = node('p', 'gig-overview__note');
  topline.append(heading, note);
  const plot = node('div', 'gig-overview__plot');
  const svg = svgNode('svg', {'aria-hidden':'true', focusable:'false', class:'gig-overview__basemap'});
  const empty = node('p', 'gig-overview__empty');
  empty.hidden = true;
  const pins = node('div', 'gig-overview__pins');
  pins.setAttribute('role','group');
  pins.setAttribute('aria-label','Select a gig location');
  const credit = node('a', 'gig-overview__credit', 'Map: Natural Earth');
  credit.href = 'https://www.naturalearthdata.com/about/terms-of-use/';
  credit.target = '_blank';
  credit.rel = 'noopener noreferrer';
  plot.append(svg, empty, pins, credit);
  const details = node('section', 'gig-overview__details');
  details.hidden = true;
  details.id = 'gig-overview-details';
  details.setAttribute('aria-labelledby', 'gig-overview-selected');
  root.replaceChildren(topline, plot, details);

  let state = {events:[], count:0, region:'all-uk', label:'All UK'};
  let selected = null;
  let activeButton = null;
  let widthDrawn = -1;
  let heightDrawn = -1;
  const clearSelection = restore => {
    const button = activeButton;
    if (button) button.setAttribute('aria-expanded','false');
    activeButton = null;
    selected = null;
    details.hidden = true;
    details.replaceChildren();
    if (restore && button?.isConnected) button.focus({preventScroll:true});
  };

  function showCluster(cluster, button, focus) {
    if (activeButton && activeButton !== button) activeButton.setAttribute('aria-expanded','false');
    activeButton = button;
    selected = cluster.events[0].key;
    button.setAttribute('aria-expanded','true');
    const header = node('div', 'gig-overview__detail-head');
    const multiTown = new Set(cluster.events.map(gig => gig.town.toLowerCase())).size > 1;
    const label = cluster.events.length === 1 ? cluster.events[0].title
      : multiTown ? cluster.events.length + ' gigs in this area'
      : cluster.events.length + ' gigs around ' + cluster.events[0].town;
    const title = node('h4','gig-overview__selected', label);
    title.id = 'gig-overview-selected';
    title.tabIndex = -1;
    const close = node('button','gig-overview__close', 'Close');
    close.type = 'button';
    close.setAttribute('aria-label','Close selected gig details');
    close.addEventListener('click', () => clearSelection(true));
    header.append(title, close);
    const list = node('ul', 'gig-overview__events');
    for (const gig of cluster.events) {
      const li = node('li','gig-overview__event');
      const info = node('div','gig-overview__event-info');
      if (cluster.events.length > 1) info.append(node('strong', '', gig.title));
      const where = node('p', '', [gig.date, gig.place].filter(Boolean).join(' · '));
      info.append(where);
      if (gig.approximate) info.append(node('small','gig-overview__approx','Approximate pin; check the venue address.'));
      li.append(info);
      if (gig.href) {
        const link = node('a','gig-overview__tickets','Tickets & details');
        link.href = gig.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label','Tickets and details for ' + gig.title + (gig.date ? ', ' + gig.date : ''));
        li.append(link);
      }
      list.append(li);
    }
    details.replaceChildren(header, list);
    details.hidden = false;
    if (focus) title.focus({preventScroll:true});
  }

  function draw(force = false) {
    const w = plot.clientWidth;
    const h = plot.clientHeight;
    if (!w || !h || (!force && w === widthDrawn && h === heightDrawn)) return;
    widthDrawn = w;
    heightDrawn = h;
    const inset = 27;
    const region = Object.hasOwn(views, state.region) ? state.region : 'all-uk';
    const frame = [...views[region]];
    for (const gig of state.events) {
      frame[0] = Math.min(frame[0], gig.lon - .10);
      frame[1] = Math.min(frame[1], gig.lat - .09);
      frame[2] = Math.max(frame[2], gig.lon + .10);
      frame[3] = Math.max(frame[3], gig.lat + .09);
    }
    const minY = mercator(frame[1]), maxY = mercator(frame[3]);
    const scale = Math.min((w - 2 * inset) / (frame[2] - frame[0]), (h - 2 * inset) / (maxY - minY));
    const cx = (frame[0] + frame[2]) / 2, cy = (minY + maxY) / 2;
    const project = (lon, lat) => [w / 2 + (lon - cx) * scale, h / 2 - (mercator(lat) - cy) * scale];
    svg.setAttribute('viewBox', [0, 0, w, h].join(' '));
    svg.replaceChildren();
    for (const [key, rings] of Object.entries(geography)) {
      const d = rings.map(ring => 'M' + ring.map(([lon, lat]) => project(lon, lat).map(v => v.toFixed(1)).join(',')).join('L') + 'Z').join(' ');
      svg.append(svgNode('path', {d, class:'gig-overview__land gig-overview__land--' + key}));
    }

    const threshold = region === 'london' ? 29 : w < 530 ? 34 : 39;
    const clusters = [];
    for (const gig of state.events) {
      const [x,y] = project(gig.lon,gig.lat);
      let nearest = null, distance = threshold;
      for (const candidate of clusters) {
        const d = Math.hypot(x - candidate.x, y - candidate.y);
        if (d < distance) { distance = d; nearest = candidate; }
      }
      if (nearest) nearest.events.push(gig);
      else clusters.push({x,y,events:[gig]});
    }
    for (const [name, lon, lat] of features[region] || []) {
      const [x,y] = project(lon,lat);
      if (x < 50 || x > w - 50 || y < 17 || y > h - 17 || clusters.some(c => Math.abs(c.y - y) < 24 && Math.abs(c.x - x) < 63)) continue;
      const label = svgNode('text', {x,y,class:'gig-overview__place','text-anchor':'middle'});
      label.textContent = name;
      svg.append(label);
    }
    if (w >= 375) {
      const distanceKm = region === 'all-uk' || region === 'scotland' ? 100 : region === 'london' ? 10 : 25;
      const line = distanceKm / (111.32 * Math.cos(((frame[1] + frame[3]) / 2) * radians)) * scale;
      if (line >= 12 && line < w / 3) {
        const y = h - 14;
        svg.append(svgNode('path',{d:'M12,' + (y-4) + 'V' + y + 'H' + (12+line) + 'v-4', class:'gig-overview__scale'}));
        const label = svgNode('text',{x:12,y:y-7,class:'gig-overview__scale-label'});
        label.textContent = distanceKm + ' km';
        svg.append(label);
      }
    }

    const keep = selected;
    const focusedPinWas = pins.contains(document.activeElement);
    pins.replaceChildren();
    activeButton = null;
    for (const cluster of clusters) {
      const first = cluster.events[0];
      const size = cluster.events.length;
      const multiTown = new Set(cluster.events.map(gig => gig.town.toLowerCase())).size > 1;
      const label = size === 1 ? first.title + ' at ' + first.place
        : size + ' nearby gigs' + (multiTown ? '' : ' around ' + first.town);
      const button = node('button','gig-overview__pin',size > 1 ? String(size) : '');
      button.type = 'button';
      button.classList.toggle('gig-overview__pin--cluster',size > 1);
      if (cluster.events.every(gig => gig.approximate)) button.classList.add('gig-overview__pin--approx');
      button.style.left = cluster.x + 'px';
      button.style.top = cluster.y + 'px';
      button.setAttribute('aria-label', label + (size === 1 && first.approximate ? ', approximate location' : ''));
      button.setAttribute('aria-controls',details.id);
      button.setAttribute('aria-expanded','false');
      button.addEventListener('click', e => {
        if (activeButton === button) clearSelection(false);
        else showCluster(cluster, button, e.detail === 0);
      });
      pins.append(button);
      if (keep && cluster.events.some(gig => gig.key === keep)) showCluster(cluster,button,false);
    }
    if (!activeButton && keep) clearSelection(false);
    if (focusedPinWas && activeButton) activeButton.focus({preventScroll:true});
    const unpinned = state.count - state.events.length;
    note.textContent = state.events.length
      ? state.label + ' · ' + state.events.length + (state.events.length === 1 ? ' gig' : ' gigs') + ' mapped' + (unpinned ? ' · ' + unpinned + ' only in the list' : '')
      : state.label;
    empty.textContent = state.count ? 'No verified map positions for these gigs. See the list below.' : 'No gigs match these filters.';
    empty.hidden = Boolean(state.events.length);
  }

  function render({cards, region = 'all-uk', label} = {}) {
    const items = [...(cards || document.querySelectorAll('#gig-list .gig-card:not([hidden])'))]
      .map(item => item?.card || item)
      .filter(item => item && !item.hidden && typeof item.querySelector === 'function');
    const key = Object.hasOwn(views,region) ? region : 'all-uk';
    const events = items.map(identity).filter(Boolean);
    clearSelection(false);
    state = {region:key,label:label?.trim() || names[key],events,count:items.length};
    draw(true);
  }

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !details.hidden) {
      event.preventDefault();
      clearSelection(true);
    }
  });
  window.PPPGigOverview = {render};
  let filtered = false;
  const onFiltered = event => {
    filtered = true;
    render(event.detail);
  };
  document.addEventListener('ppp:gigs-filtered', onFiltered);
  let pending = 0;
  const sizeChanged = () => {
    if (pending) return;
    pending = requestAnimationFrame(() => {pending = 0; draw();});
  };
  if ('ResizeObserver' in window) new ResizeObserver(sizeChanged).observe(plot);
  else window.addEventListener('resize', sizeChanged);
  function initial() {
    if (filtered) return;
    const selected = document.querySelector('[data-gig-region][aria-pressed="true"]');
    render({region:selected?.dataset.gigRegion,label:selected?.textContent});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',initial,{once:true});
  else initial();
})();
