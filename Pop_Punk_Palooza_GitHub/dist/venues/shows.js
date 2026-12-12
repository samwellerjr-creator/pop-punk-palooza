// The gig guides are maintained independently. Keep local promoter listings too.
const section = document.querySelector('#gigs');
const list = section.querySelector('.dates');
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());
const normalise = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
const names = section.dataset.rooms.split('|').map(normalise);
const events = new Map();

function collect(card) {
  const date = card.querySelector('time')?.dateTime;
  const title = card.querySelector('h2, h3')?.textContent;
  const link = card.querySelector('a.button, a.cta');
  if (!title || !link || !date || date < today) return;
  const url = new URL(link.getAttribute('href'), location.origin);
  if (!['https:', 'http:'].includes(url.protocol)) return;
  const debut = card.matches('.gig-card');
  if (debut && !names.includes(normalise(card.querySelector('p')?.textContent || ''))) return;
  const detail = card.querySelector(debut ? 'p + p' : 'p')?.textContent || '';
  events.set(date + normalise(title), {date, title, url, detail, label: link.textContent});
}

function render() {
  list.replaceChildren();
  for (const key of [...events.keys()].sort()) {
    const show = events.get(key);
    const row = document.querySelector('#show').content.cloneNode(true);
    const date = new Date(show.date + 'T12:00:00Z');
    const time = row.querySelector('time');
    time.dateTime = show.date;
    time.textContent = date.toLocaleDateString('en-GB', {day:'numeric', month:'short',timeZone:'UTC'});
    const year = document.createElement('small');
    year.textContent = date.toLocaleDateString('en-GB', {weekday:'short',year:'numeric',timeZone:'UTC'});
    time.append(year);
    row.querySelector('h3').textContent = show.title;
    row.querySelector('p').textContent = show.detail;
    const link = row.querySelector('a');
    link.href = show.url.href;
    link.textContent = show.label;
    list.append(row);
  }
  section.querySelector('.empty').hidden = events.size > 0;
}
list.querySelectorAll('.gig').forEach(collect);
render();
async function loadGuide(path) {
  const response = await fetch(path);
  if (!response.ok) return;
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  page.querySelectorAll('.gig-card').forEach(collect);
}
Promise.allSettled(['/gigs/', '/gigs/south-coast/'].map(loadGuide)).then(render);
