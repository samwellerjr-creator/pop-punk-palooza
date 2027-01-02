"""Run after editing venue profiles or the venue database. Requires Python 3.10+."""
import json
import math
import re
from datetime import date
from html import escape as esc, unescape
from pathlib import Path
from urllib.parse import quote, urlencode

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
SITE = 'https://www.poppunkpalooza.co.uk'
profiles = json.loads((ROOT / 'data/venue-profiles.json').read_text())
database = json.loads((ROOT / 'data/gig-venues.json').read_text())
venues = {v['id']: v for v in database['venues']}
artwork_file = ROOT / 'data/venue-artwork.json'
artworks = json.loads(artwork_file.read_text()) if artwork_file.exists() else {}
import unicodedata

def slug(name):
    simple = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode()
    return re.sub('[^a-z0-9]+', '-', simple.lower()).strip('-')

def identity(v):
    return (v['area'], tuple(sorted(set(slug(v['name']).split('-')) - {'the', *slug(v['area']).split('-')})))

def website(v):
    return next((s['url'] for s in v['sources'] if s['kind']=='venue' and s['url'].startswith(('https://','http://'))), '')

def evidence(v):
    status = v.get('verificationStatus','')
    if status in ('original-band-event-evidence','original-music-policy-evidence'):
        return 'Yes'
    if status == 'historical-original-music-evidence':
        return 'Past shows only'
    return 'Unknown'

def national(v):
    city = v['area']
    name = v['name']
    addr = v.get('address', name)
    for part in (city, v.get('postcode')):
        if part and part.lower() not in addr.lower():
            addr += ', ' + part
    tags = v.get('discoveryGenres', [])
    genres = sorted({{'r&b':'R&B','dj':'DJ','hip-hop':'Hip-hop'}.get(g,g.capitalize()) for g in tags if g not in ('comedy','theatre','comedy / spoken word','covers','tribute','tribute act')})
    capacity = v.get('capacity')
    estimate = v.get('capacityStatus') == 'unconfirmed-standing-estimate'
    layout = ('About {n} standing (estimate)' if estimate else '{n} · varies by layout') if capacity else 'Unknown'
    acts = list(dict.fromkeys(e['artist'] for e in v.get('tourEvidence', []) + v.get('promoterEvidence', []) if e.get('artist')))
    booking = v.get('bookingResearch',{})
    status = evidence(v)
    if acts:
        intro = f'Listings for {name} in {city} include ' + ' and '.join(acts[:2]) + '.'
    elif status == 'Yes':
        intro = f'{name} in {city} hosts original music. See the programme source below for the type of shows booked here.'
    elif status == 'Past shows only':
        intro = f'{name} in {city} has listed original acts in the past. Its current programme is unconfirmed.'
    elif genres:
        intro = f'{name} in {city} is listed for ' + ' and '.join(g.lower() for g in genres[:2]) + '. We’re still checking its current programme.'
    elif v.get('festivalEvidence'):
        intro = f'{name} in {city} appears in listings for {v["festivalEvidence"][0]["name"]}. Regular shows outside the festival are unconfirmed.'
    else:
        intro = f'We’re checking whether {name} in {city} currently puts on live bands. If you’ve played here, send us the details below.'
    details = dict(city=city,slug=slug(name),address=addr,overview=intro,genres=genres,layout=layout,
                   uncertain=not capacity or estimate,website=website(v),contact=booking.get('url',''),
                   enquiry='Check the venue’s booking information before sending a live clip.' if booking else '',
                   originals=status,lead=status!='Yes',national=True,reference=booking.get('productionUrl') or v.get('stageResearch',{}).get('url'))
    if 'covers' in tags:
        details['covers']='Listed · unverified'
    elif {'tribute','tribute act'} & set(tags):
        details['covers']='Tributes listed · unverified'
    if v.get('stageResearch'):
        s=v['stageResearch']
        details['stage']=f'{s["widthM"]} × {s["depthM"]} m'
    details.update({
        'bristol-the-fleece':dict(stage='7.9 × 4.1 m to backdrop',layout='{n} standing',enquiry='Local bands can join the Scouting Session waiting list through the FAQ or email gig@thefleece.co.uk.',overview='The Fleece is a 450-capacity Bristol room. The January 2027 punk bill lists Subhumans, GBH and Discharge. Local bands can also apply for a Scouting Session.'),
        'bristol-exchange':dict(pa='Yes · main room',layout='{n} main room · 100 basement',enquiry='Deadpunk is a resident promoter. The venue hire address is for hiring the room.',contactLabel='Deadpunk at Exchange ↗',promoters=[('Deadpunk','Resident promoter at Exchange.',booking.get('url'))],overview='Exchange has two spaces in Bristol. The main room holds 250 and has a house PA and backline. The smaller basement holds 100. Check which room a bill is in before pitching for support.'),
        'london-the-lexington':dict(stage='5 × 3–3.6 m',enquiry='The published contact is for room hire. For a support slot, approach the promoter of the specific show.'),
        'bristol-mr-wolfs':dict(contact='mailto:musicbookings@mrwolfs.com',enquiry='The venue accepts direct live band submissions.'),
        'bristol-the-croft':dict(contact='mailto:live@thecroftbristol.co.uk',enquiry='Use the live music address for band enquiries.'),
        'bournemouth-and-poole-the-underground':dict(contact='mailto:hayley@the-underground.co.uk',enquiry='The venue welcomes direct band enquiries. Send technical sheets to tech@the-underground.co.uk.',contactLabel='Email Hayley about a gig ↗'),
        'torquay-the-apple-parrot':dict(contactLabel='Submit your band ↗'),
        'eastbourne-pur-pulse':dict(enquiry='Eastbourne Music Collective asks bands to introduce themselves at a show.'),
    }.get(v['id'],{}))
    return details

aliases = {}
seen = {}
for key,v in sorted(venues.items(),key=lambda item:(item[0] not in profiles, not item[1].get('originalMusicEvidence'),not item[1].get('capacity'))):
    if v.get('tradingStatus','').startswith('closed') or v.get('sourceVerification')=='closed':
        continue
    code = identity(v)
    if code in seen and key not in profiles:
        master = seen[code]
        aliases[key]=master
        main=venues[master]
        for field in ('postcode','capacity','capacitySource','capacityStatus','bookingResearch','discoveryGenres','location'):
            if field in v:
                main.setdefault(field,v[field])
        for field in ('sources','tourEvidence','promoterEvidence'):
            main.setdefault(field,[]).extend(v.get(field,[]))
    else:
        seen[code]=key

for key in seen.values():
    if key not in profiles:
        profiles[key]=national(venues[key])
updates = json.loads((ROOT / 'data/venue-research-updates.json').read_text())
# Preserve closed profile URLs after records move out of the active venue list.
for archived in database.get('archivedVenues', []):
    key = archived['id']
    if key not in venues and updates.get(key, {}).get('closed'):
        venues[key] = archived
        profiles.setdefault(key, national(archived))
for key, update in updates.items():
    profiles[key].update(update)
paths = {key: '/venues/' + slug(info['city']) + '/' + info['slug'] + '/'
         for key, info in profiles.items()}
if len(set(paths.values())) != len(paths):
    raise ValueError('Duplicate profile path')


def link(url, label, css=''):
    if not url.startswith(('/', 'https://', 'http://', 'mailto:', '#')):
        raise ValueError(url)
    attrs = ' target="_blank" rel="noopener noreferrer"' if url.startswith(('https://','http://')) else ''
    if css:
        attrs += f' class="{css}"'
    return f'<a href="{esc(url)}"{attrs}>{esc(label)}</a>'


def save(path, title, description, content, script, lead=False):
    robots = '<meta name="robots" content="noindex,follow">' if lead else ""
    target = DIST / path.strip('/') / 'index.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    back = ('/gigs/#national-venues', '← UK gig guide') if path == '/venues/' else ('/venues/', '← Venue profiles')
    directory_assets = '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">\n<link rel="stylesheet" href="/venues/directory-tools.css?v=3">\n<script defer src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>' if script == 'directory' else ''
    directory_version = '?v=ux-1' if script == 'directory' else ''
    script_tag = f'<script defer src="/venues/{script}.js{directory_version}"></script>' if script else ''
    target.write_text(f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{robots}<title>{esc(title)} | Pop Punk Palooza</title>
<meta name="description" content="{esc(description)}">
<link rel="canonical" href="{SITE}{path}">
<link rel="icon" href="/palooza-ppp-icon.png">
<link rel="stylesheet" href="/venues/venues.css">
{directory_assets}
{script_tag}
</head>
<body>
<header><a class="brand" href="/">Pop Punk<span>Palooza</span></a>{link(*back,'back')}</header>
<main>
{content}
</main>
</body></html>
''')


def banner(key, info, title):
    photo_id = info.get('photoId', key)
    photo = info.get('photo') or venues[photo_id].get('exteriorPhoto')
    image = credit = ''
    if info.get('approvedVenuePhoto'):
        approved = info['approvedVenuePhoto']
        src = approved['path']
        if not (DIST / src[1:]).is_file():
            raise ValueError(src)
        image = f'<img src="{esc(src)}" alt="{esc(approved["alt"])}">'
        credit = 'Photo by ' + link(approved['creditUrl'], approved['credit']) + ' · Supplied by the venue; used with permission.'
    elif key in artworks:
        art = artworks[key]
        src = art['image']
        if not (DIST / src[1:]).is_file():
            raise ValueError(src)
        image = f'<img src="{esc(src)}" alt="Illustrated exterior of {esc(title)} in the Pop Punk Palooza print style" width="1100" height="619">'
        credit = ('AI-assisted scratchboard illustration, adapted from: ' if art.get('style') == 'ppp-scratchboard' else 'AI-assisted photo collage, adapted from: ') + ' · '.join(link(ref['source'],ref['credit']) + ' (' + link(ref['license'], 'source licence') + ')' for ref in art['sources']) + '. Cropped and stylised; artwork licensed under ' + link(art['license'],'CC BY-SA 4.0') + '. Not a current entrance photograph.' + (' ' + esc(art['note']) if art.get('note') else '')
    elif photo:
        src = f'/venues/images/{photo_id}.webp'
        if not (DIST / src[1:]).exists():
            raise ValueError(src)
        image = f'<img src="{src}" alt="{esc(venues[photo_id]["name"])} exterior">'
        credit = 'Photo by ' + link(photo['source'], photo['credit']) + ' · ' + link(photo['license'], 'Licence') + '. Cropped and displayed in black and white under the same licence.'
    elif info.get('archive'):
        image = '<img src="/palooza-2026-crowd.jpg" alt="The crowd at Pop Punk Palooza 2026 at Heartbreakers">'
        credit = 'Photo from Pop Punk Palooza 2026 at Heartbreakers.'
    style = 'long' if len(title) > 14 else ''
    if info.get('approvedVenuePhoto'):
        style += ' venue-approved-photo'
    elif key in artworks:
        style += ' venue-artwork'
    elif not image:
        style += ' poster'
    location = info['city'] + ' ◆ ' + venues[key]['county']
    if info['city']==venues[key]['county']:
        location = info['city'] + ' ◆ ' + venues[key]['nation']
    label = '<small class="artwork-label">Illustrated exterior · see credits below</small>' if key in artworks else ''
    if info.get('approvedVenuePhoto'):
        label = '<small class="approved-photo-credit">' + credit + '</small>'
    return f'<figure class="{style}">{image}<figcaption>{label}<span class="tag">{esc(location)}</span><h1>{esc(title)}</h1></figcaption></figure>', credit


def promoters_for(v, info):
    entries = list(info.get('promoters', []))
    for evidence in v.get('promoterEvidence', []):
        name = evidence['promoter']
        if not name or not evidence.get('artist') or any(row[0] == name for row in entries):
            continue
        entries.append((name, f'Listed here with {evidence["artist"]}. Check their current bills for similar acts and support opportunities.', evidence['url']))
    return entries


def show_list(info, room_names):
    dates = []
    for day, title, note, url in info.get('otherShows', []):
        parsed = date.fromisoformat(day)
        dates.append(f'<div class="gig"><time class="date" datetime="{day}">{parsed:%d %b}<small>{parsed:%a %Y}</small></time><div><h3>{esc(title)}</h3><p>{esc(note)}</p></div>{link(url,"Tickets ↗","cta")}</div>')
    return f'''<section id="gigs" data-rooms="{esc('|'.join(room_names))}">
<h2>Upcoming gigs</h2><div class="dates">{''.join(dates)}</div>
<p class="empty" {'hidden' if dates else ''}>No upcoming shows listed in our guide.</p>
<p>{link(info['website'],'Venue website ↗','link') if info['website'] else link('/gigs/','UK gig guide →','link')}</p>
<template id="show"><div class="gig"><time class="date"></time><div><h3></h3><p></p></div><a class="cta" target="_blank" rel="noopener noreferrer"></a></div></template>
</section>'''


def booking_facts(venue, info=None):
    suitability = venue.get('bookingSuitability')
    if not suitability:
        return ''
    labels = {
        'preferredArtistOrigin': {
            'local': 'Local artists', 'touring': 'Touring artists',
            'both': 'Local and touring', 'no-preference': 'No preference'
        },
        'preferredActType': {
            'originals': 'Originals', 'covers-tributes': 'Covers and tributes',
            'both': 'Originals and covers', 'no-preference': 'No preference'
        },
        'bookingModel': {
            'self-promoted-hire': 'Self-promoted hire', 'in-house': 'In-house booking',
            'independent-promoters': 'Independent promoters', 'mixed': 'Mixed'
        },
        'unsolicitedApplications': {
            'yes': 'Yes', 'no': 'No', 'conditional': 'Conditional'
        }
    }
    def value(key):
        raw = suitability.get(key, 'unknown')
        return labels.get(key, {}).get(raw, raw.replace('-', ' ').capitalize())
    genres = suitability.get('preferredGenresOrTypes') or ['unknown']
    genres_text = 'Unknown' if genres == ['unknown'] else ', '.join(genres)
    rows = [
        ('Artist origin', (info or {}).get('artistOriginLabel') or value('preferredArtistOrigin')),
        ('Act type', value('preferredActType')),
        ('Preferred music', genres_text),
        ('Booking model', value('bookingModel')),
        ('Unsolicited applications', value('unsolicitedApplications')),
    ]
    details = ''.join(f'<div><dt>{esc(label)}</dt><dd class="{"unknown" if val.lower()=="unknown" else ""}">{esc(val)}</dd></div>' for label, val in rows)
    route = suitability.get('submissionRoute') or {}
    conditions = route if isinstance(route, str) else route.get('conditions')
    guidance = f'<p>{esc(conditions)}</p>' if conditions else ''
    policy = suitability.get('statedPolicy', {})
    direct = any(isinstance(source, dict) and source.get('sourceType') == 'venue-email-reply' for source in policy.get('sources', []))
    observed = suitability.get('observedProgramming')
    evidence_note = '<p class="meta">Direct enquiries confirmed by the venue</p>' if direct else ''
    return f'<h3>Booking suitability</h3>{evidence_note}<dl class="booking-facts">{details}</dl>{guidance}'


def build_page(key, info):
    venue = venues[key]
    name = venue['name']
    hero, credit = banner(key, info, name)
    if info.get('closed'):
        sources = ' · '.join(link(url,label) for label,url in info['extraSources'])
        notice = info.get('archiveNotice', 'Closed · archived listing')
        canonical = info.get('canonicalUrl')
        next_link = link(canonical, 'View the current venue profile →') if canonical else link('/venues/', 'Find other venues →')
        content = (hero + f'<p class="meta">{esc(notice)}</p>'
                   + f'<p class="intro">{esc(info["overview"])}</p>'
                   + f'<p>{sources}</p><p>{next_link}</p>')
        save(paths[key], name + (' (archived)' if info.get('archiveNotice') else ' (closed)'), info['overview'], content, '', True)
        return 'Unknown', []
    capacity = info['layout'].format(n=f"{venue.get('capacity') or 0:,}")
    originals = 'Yes' if evidence(venue)=='Yes' or key in ('southampton-the-hobbit', 'basingstoke-the-forge') else 'Unknown'
    originals = info.get('originals',originals)
    facts = [('Original bands', originals), ('Covers bands', info.get('covers', 'Unknown')),
             ('Genres', ', '.join(info['genres']) or 'Unknown'), ('Capacity', capacity),
             ('Stage size', info.get('stage', 'Unknown')), ('House PA', info.get('pa', 'Unknown'))]
    facts.extend(info.get('additionalFacts', []))
    if info.get('songwriters'):
        facts.insert(0, ('Original music', 'Yes · songwriter shows'))
    details = ''.join(f'<div><dt>{label}</dt><dd class="{"unknown" if val=="Unknown" else ""}">{esc(val)}</dd></div>' for label, val in facts)
    if info.get('stageLink'):
        label, url = info['stageLink']
        stage_text = esc(info.get('stage', 'Unknown'))
        details = details.replace(stage_text + '</dd>', stage_text + ' · ' + link(url, label) + '</dd>', 1)
    history = info.get('history')
    previous = ''
    if history:
        previous = f'<p>{esc(history[0])} {link(history[1],"Read the story ↗","link")}</p>'
    elif info.get('previousActs'):
        previous = '<p><strong>Previously on the bill</strong> · ' + esc(info['previousActs']) + '</p>'
    elif venue.get('tourEvidence'):
        artists = list(dict.fromkeys(t['artist'] for t in venue['tourEvidence'] if t.get('artist')))
        if artists:
            previous = '<p><strong>On the bill</strong> · ' + esc(', '.join(artists[:4])) + '</p>'
    contact = info['contact']
    action = link(contact, info.get('contactLabel', contact[7:] if contact.startswith('mailto:') else 'Venue enquiries ↗')) if contact else 'Booking contact unknown'
    booking_links = ''.join('<p>' + link(url, label) + '</p>' for label, url in info.get('bookingLinks', []))
    articles = f'<article><h3>Getting a gig</h3><p>{esc(info["enquiry"])}</p>{action}{booking_links}</article>'
    suitability = booking_facts(venue, info)
    if suitability:
        articles += f'<article>{suitability}</article>'
    promoters = promoters_for(venue, info)
    for title, note, url in promoters:
        articles += f'<article><h3>{esc(title)}</h3><p>{esc(note)}</p>{link(url,"See the bill ↗" if title=="Groundbreaker Promotions" else "More about this promoter ↗")}</article>'
    if not promoters:
        articles += '<article><h3>Independent promoter</h3><p>Unknown</p></article>'
    sources = [info.get('source') or venue.get('capacitySource'), info.get('reference'), info.get('programme') or venue.get('originalMusicEvidence', {}).get('url')]
    references = ' · '.join(link(url, label) for url, label in zip(sources, ['Room information','Contact details','Original music']) if url and url.startswith(('/', 'https://')))
    for label, url in info.get('extraSources', []):
        references += ' · ' + link(url, label)
    if info.get('national'):
        references = references.replace('Contact details','Technical information').replace('Original music','Programme source')
        for field, label in [('programmingUrl','Show listing'), ('url','Booking information')]:
            ref = venue.get('bookingResearch',{}).get(field)
            if ref and ref != info.get('contact'):
                references += ' ' + link(ref,label)
        if not references and info['website']:
            references = link(info['website'],'Venue website')
        if not references:
            references = 'No public source confirmed yet.'
    directory = next((s for s in venue['sources'] if s.get('credit')=='GigXchange'),None)
    if directory:
        references += (' · ' if references else '') + link(directory['url'],'GigXchange') + ' · ' + link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0') + ' · adapted directory data.'
    query = urlencode({'api':1,'destination':info['address']})
    rooms = [name + ', ' + info['city'], name + ', ' + venue['area']]
    if key == 'bristol-electric-bristol':
        rooms.append('SWX, Bristol')
    if info['city'] == 'Southsea':
        rooms.append(name + ', Portsmouth')
    rooms.extend(venues[a]['name'] + ', ' + venue['area'] for a,b in aliases.items() if b==key)
    rooms = list(dict.fromkeys(rooms))
    more = [other for other in profiles if other != key and not profiles[other].get('closed') and profiles[other]['city'] == info['city']]
    nearby = ''.join(link(paths[k], venues[k]['name']) for k in more[:4])
    correction = 'mailto:info@poppunkpalooza.co.uk?subject=' + quote('Venue correction – ' + name + ', ' + info['city'])
    checked = f"Profile checked {date.fromisoformat(info['checked']):%d %B %Y}" if info.get('checked') else 'Research in progress' if info.get('lead') else 'Original music documented'
    caveat = '<p class="meta">Research in progress · current bookings unconfirmed</p>' if info.get('lead') else ''
    if info.get('review') and info.get('lead'):
        caveat = f'<p class="meta">{esc(info["review"])} · originals unconfirmed</p>'
    if info.get('national') and info['genres'] and not info.get('genresConfirmed'):
        details = details.replace('Genres</dt>', 'Genres<br><small>Directory tags · unverified</small></dt>')
    if info.get('logo') == 'logo.png':
        hero += '<img src="logo.png" alt="The Underground" width="1013" height="474" style="display:block;width:min(68%,320px);height:auto;margin:1rem auto">'
    profile_links = ' · '.join(link(url, label) for label, url in info.get('profileLinks', []))
    content = f'''{hero}
<div class="row address"><address>{esc(info['address'])}</address>{link(info.get('directionsUrl') or 'https://www.google.com/maps/dir/?'+query,'Directions ↗')}</div>
<nav aria-label="On this page"><a href="#music">The music</a><a href="#play">Play here</a><a href="#gigs">Gigs</a></nav>
{caveat}<p class="intro">{esc(info['overview'])}</p>
{f'<p>{profile_links}</p>' if profile_links else ''}
<div class="columns">
<section id="music"><h2>What’s on here?</h2><dl>{details}</dl>{previous}</section>
<section id="play"><h2>Want to play here?</h2>{articles}</section>
</div>
{show_list(info, rooms)}
<section><h2>More venues</h2><div class="related">{nearby}{link('/venues/','UK venue directory →')}</div></section>
<details><summary>Sources{' and photo credit' if credit else ''}</summary><p>{references}</p>{f'<p>{credit}</p>' if credit else ''}</details>
<footer><span>{checked}</span>{link(correction,'Suggest a correction ↗')}</footer>'''
    save(paths[key], name + ', ' + info['city'], info['overview'], content, 'shows', info.get('lead',False))
    return originals, promoters


def build_index():
    rows = []
    pins = []
    genres = sorted({g for info in profiles.values() for g in info['genres']})
    for key, info in sorted(profiles.items(), key=lambda item: (re.sub(r'^the\s+', '', venues[item[0]]['name'], flags=re.I).casefold(), item[1]['city'].casefold(), item[0])):
        originals, promoters = build_page(key, info)
        if info.get('closed'):
            continue
        v = venues[key]
        n = v.get('capacity') or 0
        loc = v.get('location') or {}
        lat, lng = loc.get('lat'), loc.get('lng')
        if (type(lat) in (int, float) and type(lng) in (int, float)
                and math.isfinite(lat) and math.isfinite(lng)
                and 49 <= lat <= 61.5 and -9 <= lng <= 2.5):
            pins.append(dict(profile=paths[key], name=v['name'], area=info['city'],
                             lat=round(lat, 6), lng=round(lng, 6), capacity=n,
                             capacityStatus=v.get('capacityStatus', ''),
                             capacityNote=v.get('capacityNote', ''),
                             capacitySource=v.get('capacitySource', ''),
                             approximate=bool(loc.get('approximate') or
                                              'postcode' in str(loc.get('source', '')).lower()),
                             directions='https://www.google.com/maps/dir/?' + urlencode({
                                 'api': 1, 'destination': f'{lat:.6f},{lng:.6f}', 'travelmode': 'driving'})))
        size = 'Unknown' if info.get('uncertain') else next(label for maximum, label in [(100,'Up to 100'),(200,'101–200'),(500,'201–500'),(100000,'501+')] if n <= maximum)
        policy = ['Originals'] if originals == 'Yes' or info.get('songwriters') else []
        if info.get('covers') == 'Tribute acts confirmed':
            policy.append('Tributes')
        if info.get('pa','').startswith('Yes'):
            policy.append('House PA')
        if v['guide']=='south-coast':
            policy.append('South Coast')
        if info.get('lead'):
            policy.append('Research leads')
        if promoters:
            policy.append('Named promoter')
        search = ' '.join([info['address'],v['county'],v['nation'],*[p[0] for p in promoters]])
        subtitle = info['city'] + ' · ' + (', '.join(info['genres']) or ('Original music' if originals=='Yes' else 'Genres unknown'))
        if key == 'bristol-electric-bristol':
            search += ' SWX'
        search += ' ' + ' '.join(venues[a]['name'] for a,b in aliases.items() if b == key)
        if info.get('lead'):
            subtitle += ' · ' + info.get('review', 'Research in progress')
        elif info.get('songwriters'):
            subtitle += ' · Songwriters'
        elif info.get('national') and info['genres']:
            subtitle += ' · Directory tags'
        art = artworks.get(key)
        thumb = ''
        if art:
            if not (DIST / art['thumbnail'][1:]).is_file():
                raise ValueError(art['thumbnail'])
            thumb = f'<img class="venue-thumb" src="{esc(art["thumbnail"])}" alt="" loading="lazy" decoding="async" width="360" height="203">'
        artwork_class = ' has-venue-art' if art else ''
        rows.append(f'''<a class="result{artwork_class}" href="{paths[key]}" data-nation="{esc(v['nation'])}" data-search="{esc(search)}" data-genre="{esc('|'.join(info['genres']))}" data-size="{size}" data-policy="{'|'.join(policy)}">
{thumb}<div><strong>{esc(v['name'])}</strong><span>{esc(subtitle)}</span><span>{esc(info['layout'].format(n=f'{n:,}'))}</span></div><b aria-hidden="true">↗</b></a>''')
    # The venue directory owns its pins; the gig calendar can change independently.
    (DIST / 'venues').mkdir(parents=True, exist_ok=True)
    (DIST / 'venues/locations.json').write_text(
        json.dumps(pins, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    def select(name, label, values):
        options = ''.join(f'<option>{esc(value)}</option>' for value in values)
        return f'<label>{label}<select name="{name}"><option value="">All</option>{options}</select></label>'
    content = f'''<span class="tag">United Kingdom · For bands</span><h1 class="directory-title">Venue finder</h1>
<p class="intro directory-intro">Find the right room for your next gig. Search independent venues, check who books them and plan the journey.</p>
<div class="directory-search-panel" aria-labelledby="venue-results-heading">
  <h2 id="venue-results-heading">Find a venue</h2>
  <form class="filters" hidden>
<label>Venue, town or promoter<input type="search" name="search" placeholder="Try The Joiners, Bristol or a promoter"></label>
{select('nation','Nation',['England','Scotland','Wales','Northern Ireland'])}
<label>Genre<select name="genre"><option value="">All genres</option><option value="pop-punk">Pop punk</option><option value="punk">Punk & skate punk</option><option value="emo">Emo & post-hardcore</option><option value="hardcore">Hardcore & metalcore</option><option value="ska">Ska & ska punk</option><option value="alternative">Alternative & indie</option><option value="rock-metal">Rock & metal</option></select></label>
{select('size','Room capacity',['Up to 100','101–200','201–500','501+','Unknown'])}
{select('policy','Venue features',['South Coast','Originals','Named promoter','Tributes','House PA','Research leads'])}
<div class="directory-filter-actions"><button type="button" id="quick-originals" aria-pressed="false">Original bands</button><button type="button" id="quick-pop-punk" aria-pressed="false">Pop punk</button><button type="reset">Clear filters</button></div>
</form>
<section class="directory-distance" aria-labelledby="directory-distance-title">
  <h2 id="directory-distance-title">Find venues near you</h2>
  <form id="venue-distance-form" class="directory-inline" hidden>
    <label for="venue-postcode">UK postcode<input id="venue-postcode" type="text" maxlength="10" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="e.g. SO14 7LP" aria-describedby="venue-postcode-help"></label>
    <button class="directory-primary" type="submit">Find nearest</button>
    <button id="clear-venue-distance" type="button" hidden>Clear postcode</button>
  </form>
  <p id="venue-postcode-help">Optional: enter a postcode to see nearby venues and estimated travel costs. We calculate road routes for up to 20 matches at a time; other mapped venues show an explicitly labelled straight-line estimate.</p>
  <details class="directory-privacy"><summary>How distance and travel costs work</summary><p>On submit, <a href="https://postcodes.io/" target="_blank" rel="noopener noreferrer">Postcodes.io</a> looks up the postcode. Your browser sends the resulting coordinates to the <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener noreferrer">FOSSGIS driving service (OSRM)</a>, which logs route requests. PPP doesn’t save your postcode. Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a>.</p><p>Return-trip costs use 40p per road mile, excluding parking, tolls and ferry fares. Road routes are calculated in batches; straight-line estimates are not road mileage.</p></details>
  <p id="venue-distance-status" role="status"></p>
  <p id="venue-sorted-jump" hidden><a href="#venue-results-title">See nearest venues ↓</a></p>
  <details id="venue-fuel" class="directory-fuel">
    <summary>Fuel cost calculator · 40p a mile</summary>
    <p>Enter one-way <strong>road miles</strong> from your route planner. This manual calculator assumes the same mileage both ways. This is a mileage estimate at 40p per mile, not a fuel receipt or a tax claim. Parking and tolls aren’t included.</p>
    <div class="directory-inline">
      <label for="venue-road-miles">One-way road miles<input id="venue-road-miles" type="number" inputmode="decimal" min="0" max="10000" step="any" placeholder="e.g. 50"></label>
      <p id="venue-fuel-result" aria-live="polite">Enter road miles to see one-way and return costs.</p>
    </div>
  </details>
</section>
</div>
<div class="directory-workspace">
  <div class="directory-results-panel">
    <div class="directory-results-header">
      <h2 id="venue-results-title" tabindex="-1">Venue results</h2>
      <div class="directory-results-tools" hidden>
        <output id="count" aria-live="polite"></output>
        <label>Sort by<select id="venue-sort"><option value="name">Venue name A–Z</option><option value="town">Town A–Z</option><option value="small">Capacity: small rooms first</option><option value="large">Capacity: large rooms first</option><option value="near" disabled>Nearest to me (enter postcode)</option></select></label>
        <a class="directory-jump-map" href="#directory-map-title">View map ↓</a>
      </div>
    </div>
    <p class="directory-explain">Genre and capacity tags are a starting point. Filter for original bands and check the venue profile for confirmed information.</p>
    <div class="directory-route-controls">
      <p id="venue-route-count" aria-live="polite"></p>
      <button id="venue-more-routes" type="button" hidden>Calculate more driving routes</button>
    </div>
    <p id="venue-page-summary" class="directory-page-summary" aria-live="polite" hidden></p>
    <div id="venue-results">
{chr(10).join(rows)}
</div>
    <div class="directory-pagination" hidden aria-label="Result pages"><button type="button" id="venue-prev">← Previous</button><span id="venue-page-number"></span><button type="button" id="venue-next">Next →</button></div>
  </div>
  <aside class="directory-map-panel"><section class="directory-map" aria-labelledby="directory-map-title">
  <div class="directory-panel-heading"><h2 id="directory-map-title">Venue map</h2><button id="venue-fit-map" type="button" hidden>Fit results</button></div>
  <div id="directory-venue-map" role="region" aria-label="Map of venue locations"></div>
  <p id="directory-map-status" role="status">Loading venue pins…</p>
  <details class="directory-pin-key"><summary>Pin key and capacity notes</summary><p><span style="--pin:#a3e635">Up to 100</span> <span style="--pin:#ff4fa3">101–200</span> <span style="--pin:#38bdf8">201–500</span> <span style="--pin:#bb8af3">501+</span> <span style="--pin:#a1a1aa">Unknown</span></p><p>Pin colours show reported capacity bands, not guaranteed standing limits. Dashed pins indicate an unconfirmed or layout-dependent figure. A numbered pin groups nearby venues: select it to see the individual venues. Missing locations remain in the list.</p></details>
<p class="directory-map-back"><a href="#venue-results-title">Back to results ↑</a></p></section></aside>
</div>
<footer>{link('/gigs/#national-venues','Browse all UK venues')}{link('/gigs/south-coast/','Find South Coast gigs')}</footer>'''
    save('/venues/', 'UK venue profiles', 'Search UK venues by music, capacity and promoter. Find booking contacts and upcoming gigs.', content, 'directory')


def filter_guide(html):
    # Keep archived URLs available while omitting closed rooms from lists and pins.
    for key, info in updates.items():
        path = re.escape(paths[key])
        if info.get('closed'):
            html = re.sub(r'<li><a href="' + path + r'">.*?</li>', '', html, flags=re.S)
        elif not info.get('lead'):
            html = re.sub(r'(<li><a href="' + path + r'">[^<]*</a>) <small>\(research lead\)</small>', r'\1', html)
    return html


def update_guides():
    for guide in ('gigs/index.html', 'gigs/south-coast/index.html'):
        path = DIST / guide
        html = path.read_text()
        if 'href="/venues/"' not in html:
            html = html.replace('<p class="venue-other-area">', '<p class="venue-other-area"><a href="/venues/">Search venue profiles by genre, capacity or promoter</a></p>\n  <p class="venue-other-area">', 1)
        lookup = {(v['area'],v['name']):k for k,v in venues.items()}
        lookup[('Bristol','SWX')] = 'bristol-electric-bristol'
        def update_group(group):
            area = unescape(group[1])
            def update_item(m):
                key = lookup.get((area,unescape(m[1])))
                key = aliases.get(key,key)
                if key not in paths:
                    return m[0]
                return f'<li><a href="{paths[key]}">{m[1]}</a>'
            return re.sub(r'<li><a [^>]+>([^<]+)</a>',update_item,group[0])
        html = re.sub(r'<h4>([^<]+)</h4><ul>.*?</ul>',update_group,html,flags=re.S)
        labels = {v['name'] + ', ' + city:paths[aliases.get(k,k)] for k,v in venues.items()
                  if aliases.get(k,k) in paths for city in (v['area'],profiles[aliases.get(k,k)]['city'])}
        def event_link(m):
            path = labels.get(unescape(m[1]))
            return f'<p><a href="{path}">{m[1]}</a></p>' if path else m[0]
        html = re.sub(r'<p>([^<]+)</p>',event_link,html)
        def update_map(match):
            pins = json.loads(match[2])
            pins = [pin for pin in pins if not updates.get(pin['id'], {}).get('closed')]
            for pin in pins:
                key = aliases.get(pin['id'],pin['id'])
                if key in paths:
                    pin['profile'] = paths[key]
            return match[1] + json.dumps(pins,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c') + match[3]
        html = re.sub(r'(<script type="application/json" id="venue-map-data">)(.*?)(</script>)',update_map,html)
        path.write_text(filter_guide(html))
    sitemap = DIST / 'sitemap.xml'
    xml = sitemap.read_text()
    for path in ['/venues/', *(paths[k] for k in paths if not profiles[k].get('lead'))]:
        if f'<loc>{SITE}{path}</loc>' not in xml:
            xml = xml.replace('</urlset>',f'  <url><loc>{SITE}{path}</loc></url>\n</urlset>')
    sitemap.write_text(xml)


if __name__ == '__main__':
    build_index()
    update_guides()
