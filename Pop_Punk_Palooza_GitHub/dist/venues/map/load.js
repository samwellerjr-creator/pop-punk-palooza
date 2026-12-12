(() => {
 const host=document.querySelector('#venue-map-host'), status=document.querySelector('#venue-map-load');
 const script=src=>new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=fail;document.head.append(s);});
 fetch('/gigs/').then(r=>{if(!r.ok)throw Error('Source');return r.text();}).then(async html=>{
   const doc=new DOMParser().parseFromString(html,'text/html'), source=doc.querySelector('#national-venue-source'), data=doc.querySelector('#venue-map-data');
   if(!source||!data)throw Error('Missing map data');
   host.append(document.importNode(source.content,true));
   const holder=document.createElement('script');holder.type='application/json';holder.id='venue-map-data';holder.textContent=data.textContent;host.append(holder);
   host.querySelectorAll('.venue-other-area').forEach(p=>p.remove());
   await script('/gigs/venue-search.js');
   await script('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
   await script('/gigs/south-coast/venue-map.js?v=profiles-1');
   const panel=host.querySelector('#venue-map-panel'); if(panel) panel.open=true;
   status.hidden=true;
 }).catch(()=>{status.textContent='The map couldn’t load. You can still browse individual venue profiles.';});
})();