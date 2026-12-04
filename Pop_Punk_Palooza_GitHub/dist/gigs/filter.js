const search = document.querySelector('#gig-query');
const cards = [...document.querySelectorAll('.gig-card')];
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());
const normalise = value => value.toLowerCase().replaceAll('&', 'and').trim();
function filterGigs() {
  const terms = normalise(search.value).split(/\s+/);
  let count = 0;
  for (const card of cards) {
    const matches = terms.every(term => normalise(card.textContent).includes(term));
    card.hidden = card.querySelector('time').dateTime < today || !matches;
    if (!card.hidden) count++;
  }
  document.querySelector('#gig-status').textContent = count
    ? count + (count === 1 ? ' upcoming gig' : ' upcoming gigs')
    : 'No upcoming gigs match this search.';
}
document.querySelector('#gig-search').hidden = false;
search.addEventListener('input', filterGigs);
filterGigs();
