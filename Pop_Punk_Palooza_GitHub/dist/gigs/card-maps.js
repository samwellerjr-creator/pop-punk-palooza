/* Gig-card maps. Venue and labelled postcode previews; unverified future venues can use a labelled town view with no marker. */
(() => {
  'use strict';
  const venues = {"the hobbit|southampton":[50.918786,-1.39514,0],"heartbreakers|southampton":[50.902661,-1.401563,0],"the joiners|southampton":[50.904538,-1.396354,0],"southampton joiners|southampton":[50.904538,-1.396354,0],"enginerooms|southampton":[50.90129,-1.41166,1],"the 1865|southampton":[50.898569,-1.400488,0],"the brook|southampton":[50.932847,-1.383409,0],"papillon|southampton":[50.909077,-1.410727,0],"o2 guildhall southampton|southampton":[50.90799,-1.406006,0],"suburbia|southampton":[50.913504,-1.39925,0],"the wedgewood rooms|portsmouth and southsea":[50.78681,-1.075918,0],"edge of the wedge|portsmouth and southsea":[50.786711,-1.07605,0],"portsmouth guildhall|portsmouth and southsea":[50.797594,-1.09299,0],"staggeringly good brewery|portsmouth and southsea":[50.797728,-1.063091,0],"the deco|portsmouth and southsea":[50.789294,-1.084146,0],"the old fire station|bournemouth and poole":[50.723056,-1.86486,0],"o2 academy bournemouth|bournemouth and poole":[50.726835,-1.840177,0],"bournemouth international centre|bournemouth and poole":[50.716369,-1.878532,0],"lighthouse poole|bournemouth and poole":[50.718566,-1.977568,0],"lighthouse poole s centre for the arts|bournemouth and poole":[50.718566,-1.977568,0],"the hope ruin|brighton and hove":[50.824782,-0.143139,0],"the hope ruin|brighton":[50.824782,-0.143139,0],"green door store|brighton and hove":[50.829379,-0.1402,0],"concorde 2|brighton and hove":[50.817291,-0.122588,0],"patterns|brighton and hove":[50.820075,-0.135114,0],"chalk|brighton and hove":[50.819876,-0.138438,0],"komedia brighton|brighton and hove":[50.824908,-0.139335,0],"brighton dome|brighton and hove":[50.823515,-0.138423,0],"the piper|hastings":[50.852508,0.561555,0],"the brass|hastings":[50.856136,0.578572,0],"ventnor exchange|isle of wight":[50.594685,-1.206218,0],"lewes con club|lewes":[50.872321,0.005085,0],"the railway inn|winchester":[51.066791,-1.322141,0],"exchange|bristol":[51.455622,-2.582797,1],"exchange basement|bristol":[51.455622,-2.582797,1],"thekla|bristol":[51.448989,-2.594119,1],"the louisiana|bristol":[51.446713,-2.596388,1],"electric bristol|bristol":[51.456719,-2.59221,1],"o2 academy bristol|bristol":[51.454304,-2.600265,1],"komedia bath|bath":[51.381589,-2.362216,0],"cheese grain|frome":[51.233445,-2.320234,1],"o2 academy oxford|oxford":[51.746902,-1.234509,0],"jericho tavern|oxford":[51.760135,-1.266532,0],"the jericho|oxford":[51.760135,-1.266532,0],"west end centre|aldershot":[51.247937,-0.769584,0],"the boileroom|guildford":[51.239923,-0.572997,0],"the underworld|london":[51.539224,-0.142145,1],"new cross inn|london":[51.475786,-0.037173,1],"signature brew haggerston|london":[51.536706,-0.075849,1],"electric ballroom|london":[51.539687,-0.143043,0],"roundhouse|london":[51.54325,-0.151976,0],"o2 forum kentish town|london":[51.552144,-0.142204,0],"o2 academy brixton|london":[51.465702,-0.114873,0],"alexandra palace|london":[51.594349,-0.13064,0],"ovo arena wembley|london":[51.558,-0.282792,0],"the garage|london":[51.546795,-0.103739,1],"the fighting cocks|london":[51.410689,-0.298186,0],"chichester inn|chichester":[50.83685,-0.784053,0],"the winchester gate|salisbury":[51.069646,-1.789359,0],"the point|eastleigh":[50.970012,-1.355797,0],"the berry theatre|hedge end":[50.918654,-1.302198,0],"fareham live|fareham":[50.854557,-1.176997,0],"the cobblestones|bridgwater":[51.129243,-2.997418,1],"the lights|andover":[51.21046,-1.48265,0],"the lounge bar|alton":[51.14972,-0.977186,0],"the four horsemen|bournemouth and poole":[50.720014,-1.884139,0],"electric palace|bridport":[50.732058,-2.757621,0],"bridport arts centre|bridport":[50.733035,-2.757723,0],"the corn exchange|dorchester":[50.715571,-2.436468,0],"marine theatre|lyme regis":[50.725088,-2.931428,0],"frog fiddle|cheltenham":[51.903285,-2.07933,1],"the junction|plymouth":[50.380255,-4.133719,1],"cafe momus|plymouth":[50.370107,-4.153865,1],"o2 institute birmingham|birmingham":[52.475558,-1.887445,1],"rock city|nottingham":[52.956078,-1.154078,1],"rescue rooms|nottingham":[52.956168,-1.153516,1],"the bodega|nottingham":[52.95367,-1.145959,1],"the grove|nottingham":[52.954001,-1.137685,1],"corporation|sheffield":[53.377282,-1.475949,1],"sidney matilda basement|sheffield":[53.375551,-1.468733,1],"brudenell social club|leeds":[53.809854,-1.57074,1],"the key club|leeds":[53.800995,-1.543555,1],"oporto|leeds":[53.795596,-1.540893,1],"rebellion|manchester":[53.474241,-2.250502,1],"the deaf institute|manchester":[53.470203,-2.236514,1],"holy diver|stockport":[53.412523,-2.159046,1],"future yard|birkenhead":[53.391329,-3.01871,1],"the brickyard|carlisle":[54.896242,-2.939031,1],"clwb ifor bach|cardiff":[51.480534,-3.181416,1],"sin city|swansea":[51.618894,-3.949968,1],"audio|glasgow":[55.85757,-4.257961,1],"stereo|glasgow":[55.861095,-4.257891,1],"the mash house|edinburgh":[55.948401,-3.187703,1],"mandela hall|belfast":[54.584816,-5.937762,1],"the flapper|birmingham":[52.480506,-1.912189,1],"the prospect building|bristol":[51.448639,-2.573592,1],"queen margaret union|glasgow":[55.873596,-4.291396,1],"swg3 tv studio|glasgow":[55.86456,-4.299706,1],"hatfield park|hatfield":[51.7605,-0.214871,1],"project house|leeds":[53.795631,-1.566279,1],"leeds stylus|leeds":[53.806687,-1.555922,1],"temple newsam|leeds":[53.784362,-1.459699,1],"downstairs at the dome|london":[51.55731,-0.138402,1],"co op live|manchester":[53.486224,-2.199929,1],"manchester academy 2|manchester":[53.464334,-2.23222,1],"the nick rayns lcr uea|norwich":[52.621497,1.241831,1],"the palais|nottingham":[52.95545,-1.144207,1],"acapela studio|pentyrch":[51.53086,-3.29754,0]};
  const profiles = {"/venues/southampton/the-hobbit/":[50.9187863,-1.3951397],"/venues/southampton/heartbreakers/":[50.9026608,-1.4015626],"/venues/southampton/the-joiners/":[50.9045378,-1.3963543],"/venues/southampton/the-1865/":[50.8985685,-1.4004876],"/venues/southampton/the-brook/":[50.9328469,-1.3834093],"/venues/southampton/papillon/":[50.9090774,-1.4107275],"/venues/southampton/o2-guildhall-southampton/":[50.9079901,-1.4060061],"/venues/southampton/suburbia/":[50.9135039,-1.3992496],"/venues/southsea/the-wedgewood-rooms/":[50.7868097,-1.075918],"/venues/southsea/edge-of-the-wedge/":[50.7867114,-1.0760495],"/venues/portsmouth/portsmouth-guildhall/":[50.7975937,-1.0929897],"/venues/portsmouth-and-southsea/staggeringly-good-brewery/":[50.7977278,-1.0630914],"/venues/portsmouth-and-southsea/the-deco/":[50.7892942,-1.0841465],"/venues/bournemouth/the-old-fire-station/":[50.7230558,-1.86486],"/venues/bournemouth-and-poole/o2-academy-bournemouth/":[50.7268355,-1.8401767],"/venues/bournemouth-and-poole/bournemouth-international-centre/":[50.7163695,-1.8785318],"/venues/bournemouth-and-poole/lighthouse-poole/":[50.7185658,-1.9775681],"/venues/brighton-and-hove/the-hope-ruin/":[50.8247825,-0.1431387],"/venues/brighton-and-hove/green-door-store/":[50.8293794,-0.1402004],"/venues/brighton-and-hove/concorde-2/":[50.8172912,-0.1225875],"/venues/brighton-and-hove/patterns/":[50.8200752,-0.1351139],"/venues/brighton-and-hove/chalk/":[50.8198765,-0.1384385],"/venues/brighton-and-hove/komedia-brighton/":[50.8249085,-0.139335],"/venues/brighton-and-hove/brighton-dome/":[50.8235155,-0.1384225],"/venues/hastings/the-piper/":[50.8525082,0.5615547],"/venues/isle-of-wight/ventnor-exchange/":[50.5946855,-1.2062181],"/venues/lewes/lewes-con-club/":[50.8723212,0.0050854],"/venues/winchester/the-railway-inn/":[51.066791,-1.3221406],"/venues/chichester/chichester-inn/":[50.8368504,-0.7840527],"/venues/salisbury/the-winchester-gate/":[51.0696465,-1.7893589],"/venues/eastleigh/the-point/":[50.9700122,-1.3557967],"/venues/hedge-end/the-berry-theatre/":[50.9186538,-1.3021979],"/venues/fareham/fareham-live/":[50.8545575,-1.1769968],"/venues/bath/komedia-bath/":[51.3815893,-2.3622158],"/venues/oxford/o2-academy-oxford/":[51.7469019,-1.2345086],"/venues/oxford/jericho-tavern/":[51.7601355,-1.2665316],"/venues/aldershot/west-end-centre/":[51.2479368,-0.7695838],"/venues/guildford/the-boileroom/":[51.2399226,-0.5729974],"/venues/london/electric-ballroom/":[51.5396865,-0.143043],"/venues/london/roundhouse/":[51.5432505,-0.1519761],"/venues/london/o2-forum-kentish-town/":[51.5521441,-0.1422038],"/venues/london/o2-academy-brixton/":[51.4657019,-0.1148726],"/venues/london/alexandra-palace/":[51.5943495,-0.1306402],"/venues/london/ovo-arena-wembley/":[51.5579996,-0.2827922],"/venues/london/the-fighting-cocks/":[51.4106889,-0.2981856],"/venues/andover/the-lights/":[51.21046,-1.4826501],"/venues/alton/the-lounge-bar/":[51.1497204,-0.9771865],"/venues/bournemouth-and-poole/the-four-horsemen/":[50.7200137,-1.8841387],"/venues/bridport/electric-palace/":[50.732058,-2.7576207],"/venues/bridport/bridport-arts-centre/":[50.733035,-2.7577235],"/venues/dorchester/the-corn-exchange/":[50.7155714,-2.4364677],"/venues/lyme-regis/marine-theatre/":[50.7250884,-2.9314281]};
  // Publisher-reviewed OpenStreetMap features, GigXchange venue records and official venue postcodes.
  const additions = {"the garage|glasgow":[55.86617,-4.2688,0],"slay|glasgow":[55.85813,-4.249,0],"o2 academy birmingham|birmingham":[52.47311,-1.90027,0],"o2 academy2 birmingham|birmingham":[52.47311,-1.90027,0],"the grace|london":[51.54679,-0.10401,0],"tottenham hotspur stadium|london":[51.60415,-0.06627,0],"ku stockton|stockton on tees":[54.563272,-1.31504,1],"exeter cavern|exeter":[50.724653,-3.531699,1],"o2 ritz manchester|manchester":[53.47435,-2.24291,0],"nx|newcastle upon tyne":[54.97041,-1.61844,0],"zerox|newcastle upon tyne":[54.96843,-1.6088,0],"manchester academy|manchester":[53.46361,-2.23151,0],"ovo hydro|glasgow":[55.86015,-4.28521,0],"digital|newcastle upon tyne":[54.9675,-1.62049,0],"the anvil|bournemouth":[50.7229,-1.865754,2],"bear cave|bournemouth":[50.722738,-1.865216,2],"the underground|bournemouth":[50.726692,-1.839881,2],"kola basement|portsmouth":[50.781106,-1.077915,2],"dust|brighton":[50.819659,-0.138855,2],"anarchy brew co|newcastle upon tyne":[54.985764,-1.562466,2],"anarchy live|newcastle upon tyne":[54.985764,-1.562466,2],"boom|leeds":[53.795317,-1.565036,2],"mk11|milton keynes":[52.042595,-0.822542,2],"the canopi at the sustainable studio|cardiff":[51.47648,-3.186738,2],"purple orange|bathgate":[55.900531,-3.640342,2],"good times live|bristol":[51.543069,-2.395138,2],"o2 academy leeds|leeds":[53.802298,-1.547275,2],"district|liverpool":[53.395191,-2.980741,2],"the great hall|cardiff":[51.488407,-3.177469,2],"the depo|plymouth":[50.369524,-4.150879,2],"dingwalls|london":[51.5415,-0.145854,2]};
  const destinations = {"good times live|bristol":"Good Times Live, The Ridings, Chipping Sodbury BS37 6GA","boom|leeds":"Boom Canalside, 5 Canal Place, Armley, Leeds LS12 2DU","anarchy brew co|newcastle upon tyne":"Anarchy Brew Co, Unit A1 Benfield Business Park, Newcastle upon Tyne NE6 4NQ","anarchy live|newcastle upon tyne":"Anarchy Brew Co, Unit A1 Benfield Business Park, Newcastle upon Tyne NE6 4NQ","o2 academy leeds|leeds":"O2 Academy Leeds LS2 3AW","district|liverpool":"District 61 Jordan Street Liverpool L1 0BW","the great hall|cardiff":"The Great Hall Cardiff University Students' Union CF10 3QN","the depo|plymouth":"The Depo 33 Union Street Plymouth PL1 3LU","dingwalls|london":"Dingwalls Camden London NW1 8AL","dust|brighton":"DUST 77 East Street Brighton BN1 1NF","mk11|milton keynes":"MK11 Milton Keynes MK11 3LH","the canopi at the sustainable studio|cardiff":"The Canopi at The Sustainable Studio Cardiff CF11 6AD","purple orange|bathgate":"Purple Orange Bathgate EH48 1NS","the anvil|bournemouth":"The Anvil Bournemouth BH8 8EH","bear cave|bournemouth":"Bear Cave Bournemouth BH8 8AD","the underground|bournemouth":"The Underground Bournemouth BH1 4BH","kola basement|portsmouth":"KOLA Basement Portsmouth PO4 0RD"};
  const towns = {"bournemouth":[50.72,-1.879],"brighton":[50.822,-0.14],"portsmouth":[50.799,-1.093],"newcastle upon tyne":[54.978,-1.613],"leeds":[53.797,-1.544],"manchester":[53.479,-2.244],"liverpool":[53.405,-2.985],"glasgow":[55.862,-4.252],"cardiff":[51.48,-3.177],"plymouth":[50.371,-4.143],"london":[51.508,-0.128],"birmingham":[52.479,-1.902],"bathgate":[55.901,-3.644],"milton keynes":[52.041,-0.759],"bristol":[51.454,-2.594],"stockton on tees":[54.565,-1.313],"exeter":[50.724,-3.531]};
  const normal = value => value.toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  function find(card) {
    const location = card.querySelector('div')?.querySelector('p');
    const label = location?.textContent.trim();
    if (!label) return null;
    const split = label.lastIndexOf(',');
    const venue = split < 0 ? label : label.slice(0, split).trim();
    const town = split < 0 ? '' : label.slice(split + 1).trim();
    const key = normal(venue) + '|' + normal(town);
    const path = location.querySelector('a[href^="/venues/"]')?.getAttribute('href');
    const pin = (path && profiles[path]) || venues[key] || additions[key] || (towns[normal(town)] && [...towns[normal(town)], 3]);
    const [lat, lon, credit] = pin || [];
    return {label, venue, town, lat, lon, credit, approximate: credit === 2 || credit === 3, townOnly: credit === 3, zoom: credit === 3 ? 13 : credit === 2 ? 16 : 17, destination: destinations[key] || label};
  }
  window.PPPGigLocations = {find};

  function addMap(card) {
    const location = find(card);
    if (!location || card.querySelector('.ppp-card-map')) return;
    const {label, approximate, townOnly, lat, lon, zoom, destination} = location;
    const pin = Number.isFinite(lat) && Number.isFinite(lon);
    const box = document.createElement('aside');
    box.className = 'ppp-card-map';
    const previewHost = document.createElement('div');
    previewHost.className = 'ppp-card-map__canvas';
    const link = document.createElement('a');
    link.className = 'ppp-card-map__link';
    link.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destination + ', UK');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'Directions to ' + label + ' (opens Google Maps in a new tab)');
    const caption = document.createElement('span');
    caption.className = 'ppp-card-map__caption';
    caption.textContent = (approximate ? (townOnly ? 'Town map · ' : 'Approx. map · ') : '') + 'Directions ↗';
    let preview;
    if (pin) {
      preview = document.createElement('div');
      preview.className = 'ppp-card-map__preview';
      preview.setAttribute('aria-hidden', 'true');
      preview.textContent = 'Map preview';
      const load = () => {
        if (preview.dataset.loaded) return;
        preview.dataset.loaded = 'true';
        const tileSize = 256;
        const world = (2 ** zoom) * tileSize;
        const rad = lat * Math.PI / 180;
        const x = (lon + 180) / 360 * world;
        const y = (1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2 * world;
        const colMin = Math.floor((x - 76) / tileSize);
        const colMax = Math.floor((x + 76) / tileSize);
        const rowMin = Math.floor((y - 44) / tileSize);
        const rowMax = Math.floor((y + 44) / tileSize);
        const tiles = [];
        const unavailable = () => {
          preview.replaceChildren(document.createTextNode('Map preview unavailable'));
          preview.dataset.loaded = 'failed';
        };
        for (let col = colMin; col <= colMax; col++) {
          for (let row = rowMin; row <= rowMax; row++) {
            const tile = document.createElement('img');
            tile.className = 'ppp-card-map__tile';
            tile.alt = '';
            tile.loading = 'lazy';
            tile.decoding = 'async';
            tile.draggable = false;
            tile.style.transform = 'translate(' + (col * tileSize - x).toFixed(2) + 'px,' +
              (row * tileSize - y).toFixed(2) + 'px)';
            tile.addEventListener('error', unavailable, {once: true});
            tile.src = 'https://tile.openstreetmap.org/' + zoom + '/' + col + '/' + row + '.png';
            tiles.push(tile);
          }
        }
        const pinDot = document.createElement('span');
        pinDot.className = 'ppp-card-map__pin';
        preview.replaceChildren(...tiles, ...(townOnly ? [] : [pinDot]));
      };
      link.append(preview);
      const license = document.createElement('a');
      license.className = 'ppp-card-map__credit ppp-card-map__license';
      license.href = 'https://www.openstreetmap.org/copyright';
      license.target = '_blank';
      license.rel = 'noopener noreferrer';
      license.textContent = '© OpenStreetMap contributors';
      previewHost.append(license);
      if ('IntersectionObserver' in window) {
        window.pppGigMapObserver ??= new IntersectionObserver(entries => {
          for (const entry of entries) if (entry.isIntersecting) {
            entry.target.pppLoadMap();
            window.pppGigMapObserver.unobserve(entry.target);
          }
        });
        preview.pppLoadMap = load;
        window.pppGigMapObserver.observe(preview);
      } else {
        preview.textContent = 'Preview unavailable';
      }
    }
    link.append(caption);
    previewHost.prepend(link);
    box.append(previewHost);
    const tickets = card.querySelector(':scope > .button');
    if (tickets) tickets.before(box);
    else card.append(box);
    card.classList.add('has-gig-map');
  }
  document.querySelectorAll('.gig-card').forEach(addMap);
})();
