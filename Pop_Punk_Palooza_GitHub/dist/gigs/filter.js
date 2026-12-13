(() => {
  const searchPanel = document.querySelector('#gig-search');
  const search = document.querySelector('#gig-query');
  const weekend = document.querySelector('#gig-weekend');
  const status = document.querySelector('#gig-status');
  if (!searchPanel || !search || !status) return;

  const regionPanel = document.querySelector('#gig-region-controls');
  const regionButtons = [...document.querySelectorAll('#gig-region-controls button[data-gig-region]')];
  const southCoastLink = document.querySelector('#gig-south-coast-link');
  const regionCodes = new Set(regionButtons.map(button => button.dataset.gigRegion));
  const cityGroups = {
    'south-coast': 'southampton|portsmouth|southsea|fareham|gosport|eastleigh|winchester|bournemouth|poole|christchurch|brighton|brighton and hove|hove|worthing|chichester|littlehampton|bognor regis|hastings|eastbourne|bexhill|bexhill on sea|newhaven|seaford|isle of wight|ryde|ventnor|newport isle of wight|weymouth|bridport|lyme regis|dorchester',
    london: 'london|greater london|camden|camden town|kentish town|brixton|islington|haggerston|hackney|croydon|wembley|kingston upon thames|new cross|tottenham|shoreditch|deptford',
    'south-east': 'milton keynes|reading|oxford|high wycombe|aylesbury|slough|windsor|guildford|woking|farnham|aldershot|basingstoke|crawley|horsham|tunbridge wells|tonbridge|canterbury|dover|margate|maidstone|ashford|folkestone',
    'south-west': 'bath|bristol|cheltenham|gloucester|bridgwater|frome|exeter|plymouth|torquay|paignton|swindon|salisbury|taunton|weston super mare|yeovil|falmouth|penzance|truro|newquay|st austell|barnstaple|chippenham|stroud',
    east: 'norwich|hatfield|cambridge|ely|peterborough|ipswich|bury st edmunds|colchester|chelmsford|southend on sea|luton|bedford|hertford|st albans|watford|stevenage|hemel hempstead|lowestoft|great yarmouth',
    midlands: 'nottingham|birmingham|leicester|derby|coventry|wolverhampton|stoke on trent|northampton|lincoln|worcester|hereford|shrewsbury|telford|mansfield|chesterfield|burton upon trent|dudley|walsall|redditch',
    north: 'manchester|leeds|sheffield|newcastle upon tyne|liverpool|carlisle|birkenhead|stockton on tees|stockport|york|hull|kingston upon hull|middlesbrough|sunderland|gateshead|durham|darlington|hartlepool|harrogate|halifax|huddersfield|bradford|wakefield|doncaster|barnsley|rotherham|chester|warrington|bolton|bury|salford|preston|blackpool|lancaster|burnley|blackburn|wigan|southport|scarborough|grimsby|scunthorpe',
    wales: 'cardiff|swansea|newport wales|wrexham|bangor wales|aberystwyth|carmarthen|llanelli|pontypridd|caerphilly|merthyr tydfil|bridgend|port talbot|neath|llandudno|rhyl|monmouth|brecon|haverfordwest',
    scotland: 'glasgow|edinburgh|bathgate|dundee|aberdeen|inverness|perth|stirling|dunfermline|kirkcaldy|ayr|paisley|kilmarnock|falkirk|dumbarton|greenock|dumfries|livingston|east kilbride|motherwell|hamilton',
    'northern-ireland': 'belfast|derry|londonderry|lisburn|newry|bangor northern ireland|enniskillen|armagh|omagh|coleraine|ballymena|portrush'
  };
  const cities = new Map(Object.entries(cityGroups).flatMap(([region, names]) => names.split('|').map(name => [name, region])));
  const normalise = value => value.toLowerCase().replaceAll('&', 'and').trim();
  const cityKey = city => city.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const cards = [...document.querySelectorAll('#gig-list .gig-card')].map(card => {
    const venueLine = card.querySelector('p')?.textContent || '';
    const city = venueLine.includes(',') ? venueLine.split(',').at(-1) : '';
    const explicit = card.dataset.region;
    const region = explicit !== 'all-uk' && regionCodes.has(explicit) ? explicit : cities.get(cityKey(city));
    const date = card.querySelector('time')?.dateTime?.match(/^\d{4}-\d{2}-\d{2}(?=$|T)/)?.[0];
    const text = normalise(card.querySelector('div')?.textContent || card.textContent);
    return {card, region, text, date};
  });
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  function getDateKey(date) {
    const parts = Object.fromEntries(dateFormat.formatToParts(date).map(({type,value}) => [type,value]));
    return [parts.year, parts.month, parts.day].join('-');
  }
  function weekendRange(today) {
    const day = new Date(today + 'T00:00:00Z');
    const dayOfWeek = day.getUTCDay();
    day.setUTCDate(day.getUTCDate() + (dayOfWeek === 0 ? -2 : dayOfWeek === 6 ? -1 : 5 - dayOfWeek));
    const friday = day.toISOString().slice(0, 10);
    day.setUTCDate(day.getUTCDate() + 2);
    return [friday, day.toISOString().slice(0, 10)];
  }
  let active = 'all-uk';
  const route = new URL(location.href);
  if (regionCodes.has(route.searchParams.get('region'))) active = route.searchParams.get('region');

  function filterGigs() {
    const today = getDateKey(new Date());
    const [friday, sunday] = weekendRange(today);
    const terms = normalise(search.value).split(/\s+/).filter(Boolean);
    const selected = regionButtons.find(button => button.dataset.gigRegion === active);
    const regionLabel = active === 'all-uk' ? '' : ' · ' + selected.textContent.trim();
    let count = 0;
    for (const {card, region, text, date} of cards) {
      const matches = terms.every(term => text.includes(term));
      const inRange = !weekend?.checked || (date >= friday && date <= sunday);
      card.hidden = !date || date < today || !matches || !inRange || (active !== 'all-uk' && active !== region);
      if (!card.hidden) count++;
    }
    if (count) {
      status.textContent = count + (count === 1 ? ' upcoming gig' : ' upcoming gigs') + (weekend?.checked ? ' this weekend' : '') + regionLabel;
    } else {
      const where = active === 'all-uk' ? '' : ' for ' + selected.textContent.trim();
      const clear = weekend?.checked ? ' Untick “This weekend” to see more dates.' : terms.length ? ' Try another search.' : active === 'all-uk' ? '' : ' Choose All UK to widen your search.';
      status.textContent = 'No upcoming gigs' + where + (weekend?.checked ? ' this weekend' : '') + (terms.length ? ' match your search' : ' are listed') + '.' + clear;
    }
    for (const button of regionButtons) button.setAttribute('aria-pressed', String(button.dataset.gigRegion === active));
    if (southCoastLink) southCoastLink.hidden = active !== 'south-coast';
  }

  searchPanel.hidden = false;
  if (regionPanel && regionButtons.length) {
    regionPanel.hidden = false;
    const fallback = document.querySelector('#gig-region-fallback');
    if (fallback) fallback.hidden = true;
    for (const button of regionButtons) {
      button.addEventListener('click', () => {
        active = button.dataset.gigRegion;
        const url = new URL(location.href);
        if (active === 'all-uk') url.searchParams.delete('region');
        else url.searchParams.set('region', active);
        history.replaceState(null, '', url);
        filterGigs();
      });
    }
  }
  search.addEventListener('input', filterGigs);
  weekend?.addEventListener('change', filterGigs);
  filterGigs();
})();
