(() => {
  const search = document.querySelector('#gig-query');
  const weekend = document.querySelector('#gig-weekend');
  const status = document.querySelector('#gig-status');
  if (!search || !status) return;
  const cards = [...document.querySelectorAll('.gig-card')];
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const getDateKey = date => {
    const parts = Object.fromEntries(dateFormat.formatToParts(date).map(({type,value}) => [type,value]));
    return [parts.year, parts.month, parts.day].join('-');
  };
  const dateKeyUTC = date => date.toISOString().slice(0, 10);
  function weekendRange(today) {
    const day = new Date(today + 'T00:00:00Z');
    const dayOfWeek = day.getUTCDay();
    const daysToFriday = dayOfWeek === 0 ? -2 : dayOfWeek === 6 ? -1 : 5 - dayOfWeek;
    day.setUTCDate(day.getUTCDate() + daysToFriday);
    const friday = dateKeyUTC(day);
    day.setUTCDate(day.getUTCDate() + 2);
    return [friday, dateKeyUTC(day)];
  }
  const normalise = value => value.toLowerCase().replaceAll('&', 'and').trim();
  function filterGigs() {
    const today = getDateKey(new Date());
    const [friday, sunday] = weekendRange(today);
    const terms = normalise(search.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const card of cards) {
      const matches = terms.every(term => normalise(card.textContent).includes(term));
      const date = card.querySelector('time')?.dateTime;
      const inRange = !weekend?.checked || (date >= friday && date <= sunday);
      card.hidden = !date || date < today || !matches || !inRange;
      if (!card.hidden) count++;
    }
    status.textContent = count
      ? count + (count === 1 ? ' upcoming gig' : ' upcoming gigs') + (weekend?.checked ? ' this weekend' : '')
      : (weekend?.checked ? 'No gigs listed for this search this weekend. Untick “This weekend” to see more dates.' : 'No upcoming gigs match this search.');
  }
  document.querySelector('#gig-search').hidden = false;
  search.addEventListener('input', filterGigs);
  weekend?.addEventListener('change', filterGigs);
  filterGigs();
})();
