(() => {
  const field = document.querySelector('#venue-query');
  const status = document.querySelector('#venue-search-status');
  const clear = document.querySelector('#venue-clear');
  const root = field?.closest('section');
  const hint = document.querySelector('#venue-map-data');
  if (!root || !status || !clear) return;
  const pins = new Map(JSON.parse(hint?.textContent || '[]').map(pin => [pin.id,pin]));
  const norm = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const mobile = window.matchMedia('(max-width: 600px)').matches;
  const regions = [...root.querySelectorAll('details.venue-region')];
  const groups = [...root.querySelectorAll('.venue-directory > div')].map(wrapper => {
    const name = wrapper.querySelector(':scope > h4');
    const list = wrapper.querySelector(':scope > ul');
    if (!name || !list) return null;
    const region = wrapper.closest('.venue-region');
    const town = name.textContent.trim();
    const place = [town, region?.querySelector(':scope > summary')?.textContent || ''].join(' ');
    const details = document.createElement('details');
    details.className = 'venue-town';
    details.open = !mobile;
    const summary = document.createElement('summary');
    summary.textContent = town;
    details.append(summary, list);
    wrapper.replaceChildren(details);
    const items = [...list.querySelectorAll(':scope > li')].map(el => {
      const venueName = el.querySelector(':scope > a')?.textContent || el.textContent;
      const button = el.querySelector('[data-map-venue]');
      const pin = button && pins.get(button.dataset.mapVenue);
      if (button && pin) button.textContent = 'Show on map';
      if (!el.querySelector('small a') && !el.querySelector('a[href*="#capacity"]')) {
        const cap = document.createElement('small');
        cap.className = 'venue-inline-capacity';
        if (pin?.capacity) {
          cap.textContent = pin.capacityNote || 'Published capacity: ' + pin.capacity.toLocaleString('en-GB') + '. Layout may vary.';
          if (/^https?:\/\//i.test(pin.capacitySource || '')) {
            const source = document.createElement('a');
            source.href = pin.capacitySource;
            source.target = '_blank';
            source.rel = 'noopener noreferrer';
            source.textContent = 'Capacity source';
            cap.append(' ', source);
          }
        } else if (button && pin) {
          cap.classList.add('venue-capacity-unknown');
          cap.textContent = 'Capacity not verified.';
        }
        if (cap.textContent) el.append(cap);
      }
      return { el, key: norm(place + ' ' + venueName) };
    });
    return {wrapper, details, items};
  }).filter(Boolean);
  const accordions = [...regions, ...groups.map(group => group.details)];
  let initial = null;
  function applyVenueSearch() {
    const terms = norm(field.value).split(/\s+/).filter(Boolean);
    const filtering = terms.length > 0;
    if (filtering && !initial) initial = accordions.map(node => node.open);
    root.classList.toggle('venue-is-filtering', filtering);
    for (const region of regions) region.hidden = filtering;
    let matches = 0;
    for (const group of groups) {
      let total = 0;
      for (const item of group.items) {
        const match = terms.every(term => item.key.includes(term));
        item.el.hidden = !match;
        if (match) total++;
      }
      group.wrapper.hidden = !total;
      if (filtering && total) {
        group.details.open = true;
        const region = group.wrapper.closest('.venue-region');
        if (region) { region.hidden = false; region.open = true; }
      }
      matches += total;
    }
    if (!filtering && initial) {
      accordions.forEach((node,i) => { node.open = initial[i]; });
      initial = null;
    }
    clear.hidden = !field.value;
    status.textContent = filtering
      ? matches ? matches + (matches === 1 ? ' venue found' : ' venues found') : 'No matching venues. Try a shorter name or a nearby town.'
      : '';
  }
  field.addEventListener('input', applyVenueSearch);
  clear.addEventListener('click', () => { field.value = ''; applyVenueSearch(); field.focus(); });
  document.querySelector('#venue-search').hidden = false;
  applyVenueSearch();
})();
