(() => {
  const form = document.querySelector('.filters'), list = document.querySelector('#venue-results');
  if (!form || !list) return;
  const rows = [...list.querySelectorAll('.result')], count = document.querySelector('#count');
  const distanceForm = document.querySelector('#venue-distance-form'), postcode = document.querySelector('#venue-postcode');
  const distanceStatus = document.querySelector('#venue-distance-status'), clear = document.querySelector('#clear-venue-distance');
  const mapEl = document.querySelector('#directory-venue-map'), mapStatus = document.querySelector('#directory-map-status');
  const milesInput = document.querySelector('#venue-road-miles'), estimate = document.querySelector('#venue-fuel-result');
  const norm = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const genreMatch = {
    'pop-punk': /\bpop punk\b/,
    punk: /\b(punk|punk rock|skate punk|melodic punk|oi)\b/,
    emo: /\b(emo|midwest emo|emocore|post hardcore|screamo)\b/,
    hardcore: /\b(hardcore|metalcore|beatdown|hardcore punk)\b/,
    ska: /\b(ska|ska punk|two tone|2 tone|brass punk)\b/,
    alternative: /\b(alt rock|alternative|indie|grunge|shoegaze|post punk|garage rock)\b/,
    'rock-metal': /\b(rock|metal|metalcore|heavy metal|hard rock)\b/
  };
  const searchable = new Map(rows.map(row=>[row,norm(row.textContent+' '+row.dataset.search)]));
  const rowByPath = new Map(rows.map(row=>[new URL(row.href).pathname,row]));
  const rowPosition = new Map(rows.map((row,i)=>[row,i]));
  const pinsByPath = new Map(), distances = new Map(), markers = new Map();
  const distanceText = new Map();
  const formatMiles = new Intl.NumberFormat('en-GB',{maximumFractionDigits:1,minimumFractionDigits:1});
  const currency = new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
  let origin = null, controller = null, map = null, markerLayer = null, lastVisible = new Set();
  const rad = x => x*Math.PI/180;
  function milesTo(a,b) {
    const dLat=rad(b.lat-a.lat), dLng=rad(b.lng-a.lng);
    const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
    return 3958.76*2*Math.asin(Math.sqrt(Math.min(1,h)));
  }
  function distanceLabel(n) {
    return n < .05 ? '<0.1 miles straight-line' : formatMiles.format(n)+' miles straight-line';
  }
  function refreshDistances() {
    distances.clear();
    rows.forEach(row=>{
      const pin=pinsByPath.get(new URL(row.href).pathname);
      const n=origin && pin ? milesTo(origin,pin) : null;
      if (n!==null) distances.set(row,n);
      let label=distanceText.get(row);
      if (!label && origin) {
        label=document.createElement('span'); label.className='directory-mileage';
        row.querySelector('div')?.append(label); distanceText.set(row,label);
      }
      if (label) {label.hidden=!origin; label.textContent=n===null?'Distance unavailable (no mapped location)':distanceLabel(n);}
    });
    list.append(...[...rows].sort((a,b)=>(distances.get(a)??Infinity)-(distances.get(b)??Infinity)||rowPosition.get(a)-rowPosition.get(b)));
  }
  function matches(row,fields,words) {
    const g=fields.get('genre');
    const tags=(row.dataset.genre||'').split('|').map(norm);
    return (!g||tags.some(tag=>genreMatch[g]?.test(tag) && !(g==='punk'&&/^(pop|post|ska) punk$/.test(tag)))) &&
      ['nation','size','policy'].every(k=>!fields.get(k)||(row.dataset[k]||'').split('|').includes(fields.get(k))) &&
      words.every(word=>searchable.get(row).includes(word));
  }
  function updateMarkers(visible) {
    if (!markerLayer) return;
    const desired=new Set();
    for(const [path,marker] of markers) {
      const row=rowByPath.get(path); if(!row||!visible.has(row))continue;
      desired.add(marker); if(!lastVisible.has(marker)) markerLayer.addLayer(marker);
    }
    for (const marker of lastVisible) if(!desired.has(marker))markerLayer.removeLayer(marker);
    lastVisible=desired;
    mapStatus.textContent=desired.size
      ? desired.size+' mapped '+(desired.size===1?'venue':'venues')+' in the current results.'
      : 'No mapped venues match these filters. Check the venue list for results without pins.';
  }
  function filterProfiles() {
    const fields=new FormData(form), words=norm(fields.get('search')).split(' ').filter(Boolean), visible=new Set();
    for (const row of rows) {
      const ok=matches(row,fields,words);
      row.hidden=!ok; if(ok)visible.add(row);
    }
    count.textContent=visible.size?visible.size+(visible.size===1?' venue':' venues')+(origin?' · nearest first':''):'No matches. Try fewer filters.';
    updateMarkers(visible);
  }
  function sameSitePath(v) {
    if(typeof v!=='string'||!v.startsWith('/venues/')||v.startsWith('//'))return '';
    const u=new URL(v,location.origin);return u.origin===location.origin?u.pathname:'';
  }
  function external(container,url,label) {
    try {
      const u=new URL(url);if(!['http:','https:'].includes(u.protocol))return;
      const a=document.createElement('a');a.href=u.href;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';
      container.append(' ',a);
    } catch {}
  }
  function colour(cap) {
    return !cap?'#a1a1aa':cap<=100?'#a3e635':cap<=200?'#ff4fa3':cap<=300?'#38bdf8':cap<=500?'#facc15':'#bb8af3';
  }
  function renderMap() {
    if (!window.L||!mapEl) {mapStatus.textContent='Map unavailable. The venue list and distance tool still work.';return;}
    const L=window.L, coarse=matchMedia('(pointer: coarse)').matches;
    map=L.map(mapEl,{scrollWheelZoom:false,dragging:!coarse});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    }).addTo(map);
    markerLayer=L.featureGroup().addTo(map);
    const bounds=L.latLngBounds([]);
    for(const [path,pin] of pinsByPath) {
      const popup=document.createElement('div'), heading=document.createElement('strong');
      heading.textContent=pin.name;
      const isEstimated=pin.capacityStatus==='unconfirmed-standing-estimate'||/unconfirmed standing estimate/i.test(pin.capacityNote||'');
      const cap=typeof pin.capacity==='number'&&pin.capacity>0 ? 'Capacity: '+pin.capacity.toLocaleString('en-GB')+(isEstimated?' (unconfirmed estimate)':' (see room notes)') : 'Capacity unknown';
      popup.append(heading,document.createElement('br'),String(pin.area||''),document.createElement('br'),cap,document.createElement('br'));
      if(pin.capacityNote)popup.append(String(pin.capacityNote),document.createElement('br'));
      if(pin.approximate)popup.append('Approximate postcode location',document.createElement('br'));
      const a=document.createElement('a');a.href=path;a.textContent='Venue profile';popup.append(a);
      if(pin.capacitySource) external(popup,pin.capacitySource,'Capacity source');
      if(pin.directions) external(popup,pin.directions,'Directions');
      const marker=L.marker([pin.lat,pin.lng],{title:pin.name,alt:pin.name,icon:L.divIcon({
        className:'directory-marker',iconSize:[13,13],html:'<span style="display:block;width:13px;height:13px;border:1px solid #222;border-radius:50%;background:'+colour(pin.capacity)+'"></span>'
      })}).bindPopup(popup);
      markers.set(path,marker);bounds.extend([pin.lat,pin.lng]);
    }
    if(bounds.isValid())map.fitBounds(bounds,{padding:[16,16],maxZoom:9});
    else map.setView([54.5,-3],5);
    if(coarse) {
      const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Enable map dragging';toggle.setAttribute('aria-pressed','false');
      toggle.addEventListener('click',()=>{
        const enabled=map.dragging.enabled();
        if(enabled)map.dragging.disable();else map.dragging.enable();
        toggle.setAttribute('aria-pressed',String(!enabled));toggle.textContent=enabled?'Enable map dragging':'Disable map dragging';
      });
      mapEl.after(toggle);
    }
    filterProfiles();
  }
  function clearDistance() {
    controller?.abort(); controller=null; origin=null; postcode.value=''; clear.hidden=true;
    distanceStatus.textContent='Distance sorting cleared.';refreshDistances();filterProfiles();
  }
  const coordinates=fetch('/gigs/',{credentials:'same-origin'}).then(async response=>{
    if(!response.ok)throw Error('Venue locations unavailable');
    const doc=new DOMParser().parseFromString(await response.text(),'text/html');
    const data=JSON.parse(doc.querySelector('#venue-map-data')?.textContent||'[]');
    for(const x of data) {
      const path=sameSitePath(x.profile);
      if(path&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Math.abs(x.lat)<=90&&Math.abs(x.lng)<=180) pinsByPath.set(path,x);
    }
    return pinsByPath.size>0;
  }).catch(()=>false);
  coordinates.then(ok=>{
    if(ok) {try{renderMap();}catch{mapStatus.textContent='Map unavailable. The venue list and distance tool still work.';}}
    else mapStatus.textContent='Venue pins are temporarily unavailable. You can still browse and filter the list.';
  });
  distanceForm.addEventListener('submit',async e=>{
    e.preventDefault();
    const value=postcode.value.toUpperCase().replace(/\s+/g,'');
    if(!/^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(value)) {distanceStatus.textContent='Enter a full UK postcode, for example SO14 7LP.';return;}
    controller?.abort(); const active=new AbortController();controller=active;
    const timeout=setTimeout(()=>active.abort('timeout'),8000);
    distanceStatus.textContent='Looking up postcode…'; clear.hidden=false;
    try {
      if(!await coordinates) {distanceStatus.textContent='Venue locations are temporarily unavailable. Try again later.';return;}
      const response=await fetch('https://api.postcodes.io/postcodes/'+encodeURIComponent(value),{
        signal:active.signal, credentials:'omit', referrerPolicy:'no-referrer',cache:'no-store'
      });
      if(controller!==active)return;
      if(response.status===404||response.status===400){distanceStatus.textContent='That postcode wasn’t found. Check it and try again.';return;}
      if(!response.ok) throw Error('Postcode lookup unavailable');
      const result=(await response.json()).result;
      if(controller!==active)return;
      if(!Number.isFinite(result?.latitude)||!Number.isFinite(result?.longitude)){
        distanceStatus.textContent='That postcode doesn’t have a usable location. Try a nearby postcode.';return;
      }
      origin={lat:result.latitude,lng:result.longitude};
      refreshDistances();filterProfiles();
      distanceStatus.textContent='Sorted nearest first by straight-line miles. Venues without a mapped location are at the end.';
    } catch {
      if(controller===active)distanceStatus.textContent='Postcode lookup is temporarily unavailable. You can still use the venue filters and mileage calculator.';
    } finally {clearTimeout(timeout);if(controller===active)controller=null;}
  });
  clear.addEventListener('click',clearDistance);
  function tripCost() {
    const miles=milesInput.valueAsNumber;
    estimate.textContent=Number.isFinite(miles)&&miles>=0&&miles<=10000
      ? currency.format(miles*.4)+' one way · '+currency.format(miles*.8)+' return, at 40p per mile.'
      : 'Enter road miles to see one-way and return costs.';
  }
  milesInput.addEventListener('input',tripCost);
  form.addEventListener('input',filterProfiles);
  form.addEventListener('submit',event=>event.preventDefault());
  form.addEventListener('reset',()=>requestAnimationFrame(filterProfiles));
  form.hidden=false;distanceForm.hidden=false;filterProfiles();tripCost();
})();