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
  const collator=new Intl.Collator('en-GB',{numeric:true,sensitivity:'base'});
  const sortControl=document.querySelector('#venue-sort'), toolsEl=document.querySelector('.directory-results-tools');
  const pageSummary=document.querySelector('#venue-page-summary'), pager=document.querySelector('.directory-pagination');
  const prev=document.querySelector('#venue-prev'), next=document.querySelector('#venue-next'), pageNumber=document.querySelector('#venue-page-number');
  const quickOriginals=document.querySelector('#quick-originals'),quickPopPunk=document.querySelector('#quick-pop-punk');
  const meta=new Map(rows.map(row=>{const name=row.querySelector('strong')?.textContent.trim()||'';
    const town=row.querySelector('div > span')?.textContent.split(' · ')[0].trim()||'';
    return [row,{name,town,key:name.replace(/^the\s+/i,''),size:({'Up to 100':1,'101–200':2,'201–500':3,'501+':4})[row.dataset.size]||0}];}));
  const pinsByPath = new Map(), distances = new Map();
  let page=1; const pageSize=30;
  const nameOrder=(a,b)=>collator.compare(meta.get(a).key,meta.get(b).key)||collator.compare(meta.get(a).town,meta.get(b).town)||collator.compare(meta.get(a).name,meta.get(b).name);
  const townOrder=(a,b)=>collator.compare(meta.get(a).town,meta.get(b).town)||nameOrder(a,b);
  const more=document.querySelector('#venue-more-routes'), routeCount=document.querySelector('#venue-route-count');
  const resultsTitle=document.querySelector('#venue-results-title'), sortedJump=document.querySelector('#venue-sorted-jump');
  let visibleRows=new Set(), lastRequest=0, routing=false;
  const pathFor=row=>new URL(row.href).pathname;
  const batchSize=20;
  const distanceText = new Map();
  const formatMiles = new Intl.NumberFormat('en-GB',{maximumFractionDigits:1,minimumFractionDigits:1});
  const currency = new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
  let origin = null, controller = null, map = null, markerLayer = null, mapTimer=null;
  const fitMapButton=document.querySelector('#venue-fit-map');
  const rad = x => x*Math.PI/180;
  function milesTo(a,b) {
    const dLat=rad(b.lat-a.lat), dLng=rad(b.lng-a.lng);
    const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
    return 3958.76*2*Math.asin(Math.sqrt(Math.min(1,h)));
  }
  const milesLabel=n=>n>0&&n<.05?'<0.1':formatMiles.format(n);
  const tripLabel=(label,mi)=>label+': '+milesLabel(mi)+' road mi · '+currency.format(mi*.4);
  const byRoad=row=>distances.get(row)?.out ?? Infinity;
  const byAir=row=>{const pin=pinsByPath.get(pathFor(row));return origin&&pin?milesTo(origin,pin):Infinity;};
  function compareRows(a,b){
    const mode=sortControl.value;
    if(mode==='town')return townOrder(a,b);
    if(mode==='small'||mode==='large'){
      const aa=meta.get(a).size,bb=meta.get(b).size;
      if(!aa||!bb) return (!aa)-(!bb)||nameOrder(a,b);
      return (mode==='small'?aa-bb:bb-aa)||nameOrder(a,b);
    }
    if(mode==='near'&&origin){const da=byRoad(a),db=byRoad(b);
      if(da!==db)return da-db;
      const airA=byAir(a),airB=byAir(b);if(airA!==airB)return airA-airB;
    }
    return nameOrder(a,b);
  }
  function renderList(){
    const ordered=[...visibleRows].sort(compareRows), total=ordered.length,pages=Math.max(1,Math.ceil(total/pageSize));
    page=Math.min(Math.max(1,page),pages);
    const start=(page-1)*pageSize, shown=ordered.slice(start,start+pageSize), showing=new Set(shown);
    for(const row of rows)row.hidden=!showing.has(row);
    // Keep all source-linked rows in the DOM, but only expose one results page.
    list.prepend(...shown);count.textContent=total.toLocaleString('en-GB')+(total===1?' venue':' venues');
    pageSummary.hidden=false;pageSummary.textContent=total?`Showing ${start+1}–${start+shown.length} of ${total.toLocaleString('en-GB')} venues`:'No matches. Try a different town, genre or room size.';
    pager.hidden=pages<=1;prev.disabled=page<=1;next.disabled=page>=pages;pageNumber.textContent=`Page ${page} of ${pages}`;
  }
  function refreshDistances() {
    rows.forEach(row=>{
      const pin=pinsByPath.get(pathFor(row)), trip=distances.get(row);
      let label=distanceText.get(row);
      if(!label&&!origin)return;
      if(!label){label=document.createElement('span');label.className='directory-mileage';
        row.querySelector('div')?.append(label);distanceText.set(row,label);}
      label.hidden=!origin;
      label.replaceChildren();
      if(!origin)return;
      if(!trip){label.textContent=!pin?'No mapped location':`${milesLabel(byAir(row))} mi straight-line only · ${distances.has(row)?'road route unavailable':'road mileage not checked'}`;return;}
      for(const [name,mi] of [['One way',trip.out],['Return trip',trip.out+trip.back]]){
        const part=document.createElement('span');part.textContent=tripLabel(name,mi);label.append(part);
      }
      if(pin.approximate)label.append('Approximate venue location');
    });
    renderList();
  }
  const mapped=()=>[...visibleRows].filter(row=>pinsByPath.has(pathFor(row)));
  function updateRouteCount() {
    const candidates=mapped(), left=candidates.filter(row=>!distances.has(row)).length;
    const ready=candidates.filter(row=>distances.get(row)).length;
    more.hidden=!origin||!left;more.disabled=routing;
    more.textContent=routing?'Calculating…':'Calculate '+Math.min(batchSize,left)+' more';
    if(resultsTitle)resultsTitle.textContent=sortControl.value==='near'&&origin?'Nearest venues':'Venue results';
    if(sortedJump)sortedJump.hidden=!ready;
    routeCount.textContent=!origin?'':!candidates.length?'No mapped venues in these results.':
      ready+' of '+candidates.length+' mapped matches have road distances. '+(sortControl.value==='near'?'Calculated routes come first; others use straight-line proximity only.':'Sort by nearest to rank the calculated road routes.');
  }
  async function matrix(points,from,to,signal){
    const delay=Math.max(0,1100-(Date.now()-lastRequest));
    if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
    if(signal.aborted)throw signal.reason;
    lastRequest=Date.now();
    const coords=points.map(p=>p.lng.toFixed(5)+','+p.lat.toFixed(5)).join(';');
    const response=await fetch('https://routing.openstreetmap.de/routed-car/table/v1/driving/'+coords+
      '?annotations=distance&skip_waypoints=true&sources='+from+'&destinations='+to,{
        signal,credentials:'omit',referrerPolicy:'strict-origin',cache:'no-store'
      });
    if(!response.ok)throw Error('Routing service unavailable');
    const data=await response.json();
    if(data.code!=='Ok'||!Array.isArray(data.distances))throw Error('Missing road distances');
    return data.distances;
  }
  async function calculateRoutes(reveal=false){
    if(!origin||routing)return;
    // Geographic proximity queues candidates; straight-line estimates are explicitly labelled, not driving mileage.
    const batch=mapped().filter(row=>!distances.has(row))
      .map(row=>({row,pin:pinsByPath.get(pathFor(row))}))
      .map(item=>({...item,near:milesTo(origin,item.pin)})).sort((a,b)=>a.near-b.near).slice(0,batchSize);
    if(!batch.length){distanceStatus.textContent='No mapped venues to route with these filters.';return;}
    const active=new AbortController();controller=active;routing=true;updateRouteCount();
    distanceStatus.textContent='Calculating both legs for '+batch.length+(batch.length===1?' venue…':' venues…');
    const timeout=setTimeout(()=>active.abort('timeout'),25000);
    try {
      const coords=[origin,...batch.map(x=>x.pin)], others=batch.map((_,i)=>i+1).join(';');
      const out=await matrix(coords,'0',others,active.signal), back=await matrix(coords,others,'0',active.signal);
      if(controller!==active)return;
      if(out[0]?.length!==batch.length||back.length!==batch.length)throw Error('Incomplete response');
      batch.forEach(({row},i)=>{
        const a=out[0][i],b=back[i]?.[0];
        distances.set(row,Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>=0?{out:a/1609.344,back:b/1609.344}:null);
      });
      refreshDistances();
      const ready=mapped().filter(row=>distances.get(row)).length;
      distanceStatus.textContent=ready
        ? ready+' road routes ready. '+(sortControl.value==='near'?'Calculated drives are first.':'Choose Nearest to me to sort by distance.')
        :'No driving route found for this batch. Try a nearby postcode or different filters.';
      updateRouteCount();
      if(reveal&&ready&&resultsTitle&&sortControl.value==='near') {
        resultsTitle.focus({preventScroll:true});
        resultsTitle.scrollIntoView({block:'start'});
      }
    } catch {
      if(controller===active)distanceStatus.textContent='The road routing service didn’t respond. Try Find nearest venues again.';
    } finally {
      clearTimeout(timeout);
      if(controller===active){controller=null;routing=false;updateRouteCount();}
    }
  }
  function matches(row,fields,words) {
    const g=fields.get('genre');
    const tags=(row.dataset.genre||'').split('|').map(norm);
    return (!g||tags.some(tag=>genreMatch[g]?.test(tag) && !(g==='punk'&&/^(pop|post|ska) punk$/.test(tag)))) &&
      ['nation','size','policy'].every(k=>!fields.get(k)||(row.dataset[k]||'').split('|').includes(fields.get(k))) &&
      words.every(word=>searchable.get(row).includes(word));
  }
  function updateMarkers(fit=false) {
    const pins=mapped().map(row=>[pathFor(row),pinsByPath.get(pathFor(row))]);
    const missing=visibleRows.size-pins.length;
    if(mapStatus)mapStatus.textContent=`${pins.length.toLocaleString('en-GB')} mapped of ${visibleRows.size.toLocaleString('en-GB')} matches${missing?` · ${missing.toLocaleString('en-GB')} without a mapped location`:''}.`;
    if(!markerLayer||!map)return;
    clearTimeout(mapTimer);
    mapTimer=setTimeout(()=>{if(fit&&pins.length)fitVisible();renderPins();},fit?140:0);
  }
  function filterProfiles(reset=true,fit=true) {
    const fields=new FormData(form), words=norm(fields.get('search')).split(' ').filter(Boolean), visible=new Set();
    for(const row of rows)if(matches(row,fields,words))visible.add(row);
    visibleRows=visible;if(reset)page=1;
    quickOriginals.setAttribute('aria-pressed',String(fields.get('policy')==='Originals'));
    quickPopPunk.setAttribute('aria-pressed',String(fields.get('genre')==='pop-punk'));
    renderList();updateMarkers(fit);updateRouteCount();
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
    return !cap?'#a1a1aa':cap<=100?'#a3e635':cap<=200?'#ff4fa3':cap<=500?'#38bdf8':'#bb8af3';
  }
  function fitVisible(){
    if(!map)return;
    const pins=mapped().map(row=>pinsByPath.get(pathFor(row)));
    if(!pins.length)return;
    if(pins.length===1){map.setView([pins[0].lat,pins[0].lng],15,{animate:false});return;}
    const bounds=window.L.latLngBounds(pins.map(p=>[p.lat,p.lng]));
    if(bounds.isValid())map.fitBounds(bounds,{padding:[24,24],maxZoom:15,animate:false});
  }
  function pinPopup(path,pin){
    const popup=document.createElement('div'), heading=document.createElement('strong');
    heading.textContent=pin.name;
    const confirmed=pin.capacityStatus==='confirmed-standing';
    const isEstimated=pin.capacityStatus==='unconfirmed-standing-estimate'||/unconfirmed standing estimate/i.test(pin.capacityNote||'');
    const cap=typeof pin.capacity==='number'&&pin.capacity>0?'Capacity: '+pin.capacity.toLocaleString('en-GB')+(confirmed?' standing':isEstimated?' (unconfirmed standing estimate)':' (see room notes)'):'Capacity unknown';
    popup.append(heading,document.createElement('br'),String(pin.area||''),document.createElement('br'),cap,document.createElement('br'));
    if(pin.capacityNote)popup.append(String(pin.capacityNote),document.createElement('br'));
    if(pin.approximate)popup.append('Approximate postcode location',document.createElement('br'));
    const a=document.createElement('a');a.href=path;a.textContent='Venue profile';popup.append(a);
    if(pin.capacitySource)external(popup,pin.capacitySource,'Capacity source');
    if(pin.directions)external(popup,pin.directions,'Directions');
    return popup;
  }
  function renderPins(){
    if(!map||!markerLayer)return;
    const L=window.L, groups=[];
    // Group overlapping markers in projected screen space. Recompute at each zoom;
    // a grouped pin has an explicit list of every venue, including exact co-locations.
    for(const row of mapped()){
      const path=pathFor(row),pin=pinsByPath.get(path),point=map.latLngToLayerPoint([pin.lat,pin.lng]);
      const group=groups.find(g=>Math.hypot(g.x-point.x,g.y-point.y)<30);
      if(group){group.items.push({path,pin});const n=group.items.length;group.x+=(point.x-group.x)/n;group.y+=(point.y-group.y)/n;}
      else groups.push({x:point.x,y:point.y,items:[{path,pin}]});
    }
    markerLayer.clearLayers();
    for(const group of groups){
      const at=map.layerPointToLatLng(L.point(group.x,group.y));
      if(group.items.length===1){
        const {path,pin}=group.items[0];const verified=pin.capacityStatus==='confirmed-standing';
        const icon=L.divIcon({className:'directory-marker',iconSize:[18,18],html:'<span style="--pin:'+colour(pin.capacity)+'" class="directory-dot'+(verified?'':' directory-dot-uncertain')+'"></span>'});
        L.marker([pin.lat,pin.lng],{title:pin.name,alt:pin.name,icon}).bindPopup(pinPopup(path,pin)).addTo(markerLayer);
      }else{
        const n=group.items.length,popup=document.createElement('div');const title=document.createElement('strong');title.textContent=n+' venues in this area';popup.append(title);
        if(map.getZoom()<18){const zoom=document.createElement('button');zoom.type='button';zoom.className='directory-cluster-zoom';zoom.textContent='Zoom in';zoom.addEventListener('click',()=>{map.setView(at,Math.min(18,map.getZoom()+2));});popup.append(document.createElement('br'),zoom);}
        const links=document.createElement('ul');links.className='directory-cluster-links';
        for(const {path,pin} of group.items.sort((a,b)=>collator.compare(a.pin.name,b.pin.name))){const item=document.createElement('li'),a=document.createElement('a');a.href=path;a.textContent=pin.name+' · '+pin.area;item.append(a);links.append(item);}
        popup.append(links);
        const icon=L.divIcon({className:'directory-cluster',iconSize:[30,30],html:'<span>'+n+'</span>'});
        L.marker(at,{title:n+' nearby venues',alt:n+' nearby venues',icon}).bindPopup(popup).addTo(markerLayer);
      }
    }
  }
  function renderMap() {
    if(!window.L||!mapEl){mapStatus.textContent='Map unavailable. The venue list and distance tool still work.';return;}
    const L=window.L,coarse=matchMedia('(pointer: coarse)').matches;
    map=L.map(mapEl,{scrollWheelZoom:false,dragging:!coarse}).setView([54.5,-3],5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(map);
    markerLayer=L.featureGroup().addTo(map);
    map.on('zoomend',renderPins);fitMapButton.hidden=false;fitMapButton.addEventListener('click',()=>{fitVisible();renderPins();});
    if(coarse){
      const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Enable map dragging';toggle.setAttribute('aria-pressed','false');
      toggle.addEventListener('click',()=>{const enabled=map.dragging.enabled();if(enabled)map.dragging.disable();else map.dragging.enable();toggle.setAttribute('aria-pressed',String(!enabled));toggle.textContent=enabled?'Enable map dragging':'Disable map dragging';});mapEl.after(toggle);
    }
    updateMarkers(true);
  }
  function clearDistance() {
    controller?.abort(); controller=null; routing=false; origin=null; distances.clear(); postcode.value=''; clear.hidden=true;
    sortControl.options[4].disabled=true;sortControl.options[4].textContent='Nearest to me (enter postcode)';sortControl.value='name';page=1;distanceStatus.textContent='Distance sorting cleared.';refreshDistances();filterProfiles();
  }
  const coordinates=fetch('/venues/locations.json',{credentials:'same-origin'}).then(async response=>{
    if(!response.ok)throw Error('Venue locations unavailable');
    const data=await response.json();
    if(!Array.isArray(data))throw Error('Invalid venue locations');
    for(const x of data) {
      const path=sameSitePath(x.profile);
      if(rowByPath.has(path)&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Math.abs(x.lat)<=90&&Math.abs(x.lng)<=180) pinsByPath.set(path,x);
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
    routing=false;origin=null;distances.clear();sortControl.value='name';sortControl.options[4].disabled=true;sortControl.options[4].textContent='Nearest to me (enter postcode)';refreshDistances();filterProfiles();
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
      sortControl.options[4].disabled=false;sortControl.options[4].textContent='Nearest to me';sortControl.value='near';page=1;
      refreshDistances();filterProfiles();
      clearTimeout(timeout);controller=null;
      await calculateRoutes(true);
    } catch {
      if(controller===active)distanceStatus.textContent='Postcode lookup is temporarily unavailable. You can still use the venue filters and mileage calculator.';
    } finally {clearTimeout(timeout);if(controller===active)controller=null;}
  });
  more.addEventListener('click',()=>calculateRoutes(false));
  clear.addEventListener('click',clearDistance);
  function tripCost() {
    const miles=milesInput.valueAsNumber;
    estimate.textContent=Number.isFinite(miles)&&miles>=0&&miles<=10000
      ? currency.format(miles*.4)+' one way · '+currency.format(miles*.8)+' return, at 40p per mile.'
      : 'Enter road miles to see one-way and return costs.';
  }
  milesInput.addEventListener('input',tripCost);
  let filterTimer;
  function changeFilters() {
    filterProfiles();
    clearTimeout(filterTimer);
    if(origin)filterTimer=setTimeout(()=>{
      if(!origin)return;
      if(routing){ controller?.abort();controller=null;routing=false; }
      if(mapped().some(row=>!distances.has(row)))calculateRoutes();
      else {
        updateRouteCount();
        if(!mapped().length)distanceStatus.textContent='No mapped venues match these filters.';
        else if(mapped().some(row=>distances.get(row)))distanceStatus.textContent='Showing driving distances for the current filters.';
        else distanceStatus.textContent='No driving route found for the mapped matches.';
      }
    },550);
  }
  sortControl.addEventListener('change',()=>{page=1;renderList();updateRouteCount();});
  const goPage=delta=>{page+=delta;renderList();resultsTitle.focus({preventScroll:true});resultsTitle.scrollIntoView({block:'start'});};
  prev.addEventListener('click',()=>goPage(-1));next.addEventListener('click',()=>goPage(1));
  quickOriginals.addEventListener('click',()=>{const select=form.elements.policy;select.value=select.value==='Originals'?'':'Originals';changeFilters();});
  quickPopPunk.addEventListener('click',()=>{const select=form.elements.genre;select.value=select.value==='pop-punk'?'':'pop-punk';changeFilters();});
  form.addEventListener('input',changeFilters);
  form.addEventListener('submit',event=>event.preventDefault());
  form.addEventListener('reset',()=>requestAnimationFrame(changeFilters));
  form.hidden=false;distanceForm.hidden=false;toolsEl.hidden=false;filterProfiles();tripCost();
})();