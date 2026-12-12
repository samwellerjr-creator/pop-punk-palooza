const form = document.querySelector('.filters');
const profiles = [...document.querySelectorAll('.result')];
const count = document.querySelector('#count');
const normalise = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const searchIndex = new Map(profiles.map(row => [row, normalise(row.textContent + ' ' + row.dataset.search)]));
function filterProfiles() {
  const fields = new FormData(form);
  const words = normalise(fields.get('search')).split(' ');
  let matches = 0;
  for (const row of profiles) {
    const searchable = searchIndex.get(row);
    const filtersMatch = ['nation', 'genre', 'size', 'policy'].every(key =>
      !fields.get(key) || row.dataset[key].split('|').includes(fields.get(key))
    );
    row.hidden = !(filtersMatch && words.every(word => searchable.includes(word)));
    if (!row.hidden) matches++;
  }
  count.textContent = matches ? matches + (matches === 1 ? ' venue' : ' venues') : 'No matches. Try fewer filters.';
}
form.addEventListener('input', filterProfiles);
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => requestAnimationFrame(filterProfiles));
if (new URLSearchParams(location.search).get('area') === 'south-coast') form.elements.policy.value = 'South Coast';
form.hidden = false;
filterProfiles();
