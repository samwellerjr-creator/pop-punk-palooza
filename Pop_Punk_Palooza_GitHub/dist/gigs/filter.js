(() => {
  const list = document.querySelector('#gig-list'), form = document.querySelector('#gig-search');
  if (!list || !form) return;
  const region = form.querySelector('#gig-region'), when = form.querySelector('#gig-date'), search = form.querySelector('#gig-query');
  const status = document.querySelector('#gig-status'), buttons = [...form.querySelectorAll('[data-region-shortcut]')];
  const norm = s => String(s || '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,' and ').replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const cityRegions = {
    'South Coast': 'southampton|portsmouth|southsea|bournemouth|poole|brighton|hove|worthing|eastbourne|hastings|chichester|fareham|gosport|winchester|ringwood|wimborne|newport isle of wight|newport iow|ryde|ventnor|isle of wight|totton|weymouth|dorchester|salisbury|shanklin|havant|lewes|bexhill|waterlooville|shoreham by sea|new milton|lymington|ferndown|christchurch',
    'London': 'london|camden|kingston upon thames|kingston|new cross|croydon|kentish town|hackney|haggerston',
    'South East': 'milton keynes|reading|oxford|guildford|aldershot|canterbury|ramsgate|margate|folkestone|dover|tunbridge wells|maidstone|st albans|woking|high wycombe|abingdon',
    'South West': 'bristol|bath|frome|cheltenham|gloucester|swindon|exeter|plymouth|torquay|totnes|barnstaple|stroud|trowbridge|chippenham|falmouth|truro|peterborough road bristol',
    'Midlands': 'birmingham|nottingham|leicester|derby|coventry|wolverhampton|worcester|northampton|stoke on trent|lincoln|shrewsbury|west bromwich|market harborough|leamington spa',
    'East of England': 'norwich|ipswich|cambridge|hatfield|colchester|peterborough|luton|bedford|southend on sea|chelmsford',
    'North West': 'manchester|birkenhead|carlisle|stockport|liverpool|preston|blackpool|lancaster|bolton|warrington|kendal|chester|salford',
    'Yorkshire & North East': 'leeds|sheffield|newcastle upon tyne|newcastle|york|bradford|hull|sunderland|middlesbrough|durham|harrogate|gateshead|wakefield|halifax|huddersfield|doncaster|scarborough',
    'Wales': 'cardiff|swansea|newport|wrexham|bridgend|aberystwyth|pontypridd|neath',
    'Scotland': 'glasgow|edinburgh|bathgate|dundee|aberdeen|inverness|paisley|stirling|perth|dunfermline',
    'Northern Ireland': 'belfast|derry|londonderry|bangor northern ireland|portadown|lisburn'
  };
  const lookup = new Map(Object.entries(cityRegions).flatMap(([r,c]) => c.split('|').map(t => [t,r])));
  const venue = c => c.querySelector('div p')?.textContent.trim() || '';
  const date = c => c.querySelector('time')?.dateTime || '';
  const town = c => norm(c.dataset.town || venue(c).split(',').at(-1));
  // Prefer the exact venue and bill; do not merge distinct matinees/rooms just because a town and date match.
  const key = c => [date(c), norm(c.querySelector('h2,h3')?.textContent), norm(venue(c))].join('|');
  let cards = [...list.querySelectorAll('.gig-card')];
  const fmt = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
  const todayKey = () => { const x = Object.fromEntries(fmt.formatToParts(new Date()).map(y=>[y.type,y.value])); return [x.year,x.month,x.day].join('-'); };
  const shift = (s,n) => {const d = new Date(s+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10);};
  const url = () => new URL(location.href);
  function loadFromURL() {
    const u = url(), wanted = u.searchParams.get('region') || '';
    region.value = [...region.options].some(o=>o.value===wanted) ? wanted : '';
    when.value = ['weekend','month'].includes(u.searchParams.get('date')) ? u.searchParams.get('date') : '';
    search.value = u.searchParams.get('q') || '';
  }
  function render(updateURL=false) {
    const today = todayKey(), weekday = new Date(today+'T00:00:00Z').getUTCDay();
    const friday = shift(today,weekday===0 ? -2 : 5-weekday), sunday=shift(friday,2);
    let shown = 0; const terms=norm(search.value).split(' ').filter(Boolean);
    for (const c of cards) {
      const eventDate = date(c), regionName = lookup.get(town(c)) || '';
      const area = c.dataset.guideRegion === 'south-coast' || regionName === 'South Coast'
        ? (regionName && regionName !== 'South Coast' ? [regionName,'South Coast'] : ['South Coast']) : [regionName];
      const matchRegion = !region.value || (region.value==='south-coast' ? area.includes('South Coast') : area.includes(region.value));
      const matchDate = !when.value || (when.value==='weekend' ? eventDate >= friday && eventDate <= sunday : eventDate <= shift(today,30));
      const matchText = terms.every(term=>norm(c.textContent).includes(term));
      c.hidden = !eventDate || eventDate < today || !matchRegion || !matchDate || !matchText;
      if (!c.hidden) shown++;
    }
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.regionShortcut===region.value)));
    status.textContent = shown ? shown + (shown===1?' upcoming gig':' upcoming gigs') : 'No upcoming gigs match. Try a wider area, date or search.';
    if (updateURL) {
      const u=url(); for(const [k,val] of [['region',region.value],['date',when.value],['q',search.value.trim()]]) {
        if(val) u.searchParams.set(k,val); else u.searchParams.delete(k);
      } history.replaceState(null,'',u);
    }
  }
  if (location.hash==='#national-venues') { location.replace('/venues/'); return; }
  loadFromURL(); form.hidden=false; render();
  form.addEventListener('submit',e=>e.preventDefault());
  form.addEventListener('input',()=>render(true));
  form.addEventListener('reset',()=>requestAnimationFrame(()=>{region.value='';when.value='';search.value='';render(true);}));
  buttons.forEach(b=>b.addEventListener('click',()=>{region.value=b.dataset.regionShortcut;render(true);}));
  addEventListener('popstate',()=>{loadFromURL();render();});
  fetch('/gigs/south-coast/',{credentials:'same-origin'}).then(r=>{if(!r.ok) throw Error('South Coast feed'); return r.text();}).then(html=>{
    const doc=new DOMParser().parseFromString(html,'text/html'), index=new Map(cards.map(c=>[key(c),c]));
    for(const row of doc.querySelectorAll('#gig-list .gig-card')){
      const k=key(row); if (!date(row)||!venue(row)) continue;
      const match=index.get(k);
      if (match) match.dataset.guideRegion='south-coast';
      else {const c=document.importNode(row,true); c.dataset.guideRegion='south-coast'; index.set(k,c); cards.push(c);}
    }
    cards.sort((a,b)=>date(a).localeCompare(date(b)));
    list.append(...cards);render();
  }).catch(()=>{ const message=document.querySelector('#gig-feed-warning'); if(message)message.hidden=false; });
})();