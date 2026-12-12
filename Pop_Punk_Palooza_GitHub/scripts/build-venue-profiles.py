"""Run after editing venue profiles or the venue database. Requires Python 3.10+."""
import json
import re
from datetime import date
from html import escape as esc, unescape
from pathlib import Path
from urllib.parse import quote, urlencode

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
SITE = 'https://www.poppunkpalooza.co.uk'
profiles = json.loads((ROOT / 'data/venue-profiles.json').read_text())
venues = {v['id']: v for v in json.loads((ROOT / 'data/gig-venues.json').read_text())['venues']}
paths = {key: '/venues/' + info['city'].lower() + '/' + info['slug'] + '/'
         for key, info in profiles.items()}
if len(set(paths.values())) != len(paths):
    raise ValueError('Duplicate profile path')


def link(url, label, css=''):
    if not url.startswith(('/', 'https://', 'mailto:', '#')):
        raise ValueError(url)
    attrs = ' target="_blank" rel="noopener noreferrer"' if url.startswith('https://') else ''
    if css:
        attrs += f' class="{css}"'
    return f'<a href="{esc(url)}"{attrs}>{esc(label)}</a>'


def save(path, title, description, content, script):
    target = DIST / path.strip('/') / 'index.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    back = ('/gigs/south-coast/#south-coast-venues', '← South Coast venues') if path == '/venues/' else ('/venues/', '← Venue profiles')
    target.write_text(f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} | Pop Punk Palooza</title>
<meta name="description" content="{esc(description)}">
<link rel="canonical" href="{SITE}{path}">
<link rel="icon" href="/palooza-ppp-icon.png">
<link rel="stylesheet" href="/venues/venues.css">
<script defer src="/venues/{script}.js"></script>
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
    if photo:
        src = f'/venues/images/{photo_id}.webp'
        if not (DIST / src[1:]).exists():
            raise ValueError(src)
        image = f'<img src="{src}" alt="{esc(venues[photo_id]["name"])} exterior">'
        credit = 'Photo by ' + link(photo['source'], photo['credit']) + ' · ' + link(photo['license'], 'Licence') + '. Cropped and displayed in black and white under the same licence.'
    elif info.get('archive'):
        image = '<img src="/palooza-2026-crowd.jpg" alt="The crowd at Pop Punk Palooza 2026 at Heartbreakers">'
        credit = 'Photo from Pop Punk Palooza 2026 at Heartbreakers.'
    style = 'long' if len(title) > 14 else ''
    if not image:
        style += ' poster'
    location = info['city'] + ' ◆ ' + venues[key]['county']
    return f'<figure class="{style}">{image}<figcaption><span class="tag">{esc(location)}</span><h1>{esc(title)}</h1></figcaption></figure>', credit


def promoters_for(v, info):
    entries = list(info.get('promoters', []))
    for evidence in v.get('promoterEvidence', []):
        name = evidence['promoter']
        if not evidence.get('artist') or any(row[0] == name for row in entries):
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
<p>{link(info['website'],'Check venue listings ↗','link')}</p>
<template id="show"><div class="gig"><time class="date"></time><div><h3></h3><p></p></div><a class="cta" target="_blank" rel="noopener noreferrer"></a></div></template>
</section>'''


def build_page(key, info):
    venue = venues[key]
    name = venue['name']
    hero, credit = banner(key, info, name)
    capacity = info['layout'].format(n=f"{venue['capacity']:,}")
    originals = 'Yes' if venue.get('originalMusicEvidence') or key in ('southampton-the-hobbit', 'basingstoke-the-forge') else 'Unknown'
    facts = [('Original bands', originals), ('Covers bands', info.get('covers', 'Unknown')),
             ('Genres', ', '.join(info['genres']) or 'Unknown'), ('Capacity', capacity),
             ('Stage size', info.get('stage', 'Unknown')), ('House PA', info.get('pa', 'Unknown'))]
    details = ''.join(f'<div><dt>{label}</dt><dd class="{"unknown" if val=="Unknown" else ""}">{esc(val)}</dd></div>' for label, val in facts)
    history = info.get('history')
    previous = ''
    if history:
        previous = f'<p>{esc(history[0])} {link(history[1],"Read the story ↗","link")}</p>'
    elif venue.get('tourEvidence'):
        artists = list(dict.fromkeys(t['artist'] for t in venue['tourEvidence'] if t.get('artist')))
        if artists:
            previous = '<p><strong>On the bill</strong> · ' + esc(', '.join(artists[:4])) + '</p>'
    contact = info['contact']
    action = link(contact, info.get('contactLabel', contact[7:] if contact.startswith('mailto:') else 'Venue enquiries ↗')) if contact else 'Booking contact unknown'
    articles = f'<article><h3>Getting a gig</h3><p>{esc(info["enquiry"])}</p>{action}</article>'
    promoters = promoters_for(venue, info)
    for title, note, url in promoters:
        articles += f'<article><h3>{esc(title)}</h3><p>{esc(note)}</p>{link(url,"See the bill ↗" if title=="Groundbreaker Promotions" else "More about this promoter ↗")}</article>'
    if not promoters:
        articles += '<article><h3>Independent promoter</h3><p>Unknown</p></article>'
    sources = [info.get('source') or venue.get('capacitySource'), info.get('reference'), venue.get('originalMusicEvidence', {}).get('url')]
    references = ' · '.join(link(url, label) for url, label in zip(sources, ['Room information','Contact details','Original music']) if url and url.startswith(('/', 'https://')))
    query = urlencode({'api':1,'destination':info['address']})
    rooms = [name + ', ' + info['city'], name + ', ' + venue['area']]
    if info['city'] == 'Southsea':
        rooms.append(name + ', Portsmouth')
    more = [other for other in profiles if other != key and profiles[other]['city'] == info['city']]
    nearby = ''.join(link(paths[k], venues[k]['name']) for k in more[:4])
    correction = 'mailto:info@poppunkpalooza.co.uk?subject=' + quote('Venue correction – ' + name + ', ' + info['city'])
    content = f'''{hero}
<div class="row address"><address>{esc(info['address'])}</address>{link('https://www.google.com/maps/dir/?'+query,'Directions ↗')}</div>
<nav aria-label="On this page"><a href="#music">The music</a><a href="#play">Play here</a><a href="#gigs">Gigs</a></nav>
<p class="intro">{esc(info['overview'])}</p>
<div class="columns">
<section id="music"><h2>What’s on here?</h2><dl>{details}</dl>{previous}</section>
<section id="play"><h2>Want to play here?</h2>{articles}</section>
</div>
{show_list(info, rooms)}
<section><h2>More venues</h2><div class="related">{nearby}{link('/gigs/south-coast/#south-coast-venues','South Coast directory →')}</div></section>
<details><summary>Sources{' and photo credit' if credit else ''}</summary><p>{references}</p>{f'<p>{credit}</p>' if credit else ''}</details>
<footer><span>Profile checked {date.fromisoformat(info['checked']):%d %B %Y}</span>{link(correction,'Suggest a correction ↗')}</footer>'''
    save(paths[key], name + ', ' + info['city'], info['overview'], content, 'shows')
    return originals, promoters


def build_index():
    rows = []
    genres = sorted({g for info in profiles.values() for g in info['genres']})
    for key, info in sorted(profiles.items(), key=lambda item: (item[1]['city'], venues[item[0]]['name'])):
        originals, promoters = build_page(key, info)
        v = venues[key]
        n = v['capacity']
        size = 'Unknown' if info.get('uncertain') else next(label for maximum, label in [(100,'Up to 100'),(200,'101–200'),(500,'201–500'),(100000,'501+')] if n <= maximum)
        policy = ['Originals'] if originals == 'Yes' else []
        if info.get('covers') == 'Tribute acts confirmed':
            policy.append('Tributes')
        if info.get('pa','').startswith('Yes'):
            policy.append('House PA')
        search = ' '.join([info['address'],v['county'],*[p[0] for p in promoters]])
        subtitle = info['city'] + ' · ' + (', '.join(info['genres']) or 'Original music')
        rows.append(f'''<a class="result" href="{paths[key]}" data-search="{esc(search)}" data-genre="{esc('|'.join(info['genres']))}" data-size="{size}" data-policy="{'|'.join(policy)}">
<div><strong>{esc(v['name'])}</strong><span>{esc(subtitle)}</span><span>{esc(info['layout'].format(n=f'{n:,}'))}</span></div><b aria-hidden="true">↗</b></a>''')
    def select(name, label, values):
        options = ''.join(f'<option>{esc(value)}</option>' for value in values)
        return f'<label>{label}<select name="{name}"><option value="">All</option>{options}</select></label>'
    content = f'''<span class="tag">South Coast</span><h1>Venue profiles</h1>
<p class="intro">Find a room for your next show. Check who’s played there, who puts gigs on and how to get in touch.</p>
<form class="filters" hidden>
<label>Search by venue, town or promoter<input type="search" name="search" placeholder="Try Southsea or Allotment Live"></label>
{select('genre','Genre',genres)}
{select('size','Room capacity',['Up to 100','101–200','201–500','501+','Unknown'])}
{select('policy','Show me',['Originals','Tributes','House PA'])}
<div class="row"><output id="count" aria-live="polite"></output><button type="reset">Clear filters</button></div>
</form>
{chr(10).join(rows)}
<footer>{link('/gigs/#national-venues','Browse all UK venues')}{link('/gigs/south-coast/','Find South Coast gigs')}</footer>'''
    save('/venues/', 'South Coast venue profiles', 'Search South Coast venues by music, capacity and promoter. Find booking contacts and upcoming gigs.', content, 'directory')


def update_guides():
    for guide in ('gigs/index.html', 'gigs/south-coast/index.html'):
        path = DIST / guide
        html = path.read_text()
        if 'href="/venues/"' not in html:
            html = html.replace('<p class="venue-other-area">', '<p class="venue-other-area"><a href="/venues/">Search venue profiles by genre, capacity or promoter</a></p>\n  <p class="venue-other-area">', 1)
        for key, info in profiles.items():
            venue = venues[key]
            area = '<h4>' + esc(venue['area']) + '</h4><ul>'
            start = html.index(area)
            end = html.index('</ul>',start)
            def update_item(match):
                if unescape(match[1]) != venue['name']:
                    return match[0]
                return f'<li><a href="{paths[key]}">{match[1]}</a>'
            group = re.sub(r'<li><a [^>]+>([^<]+)</a>',update_item,html[start:end])
            if paths[key] not in group:
                raise ValueError((guide,key))
            html = html[:start] + group + html[end:]
            for place in {venue['area'], info['city']}:
                label = esc(venue['name']) + ', ' + place
                html = html.replace(f'<p>{label}</p>',f'<p><a href="{paths[key]}">{label}</a></p>')
        def update_map(match):
            pins = json.loads(match[2])
            for pin in pins:
                if pin['id'] in paths:
                    pin['profile'] = paths[pin['id']]
            return match[1] + json.dumps(pins,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c') + match[3]
        html = re.sub(r'(<script type="application/json" id="venue-map-data">)(.*?)(</script>)',update_map,html)
        path.write_text(html)
    sitemap = DIST / 'sitemap.xml'
    xml = sitemap.read_text()
    for path in ['/venues/', *paths.values()]:
        if f'<loc>{SITE}{path}</loc>' not in xml:
            xml = xml.replace('</urlset>',f'  <url><loc>{SITE}{path}</loc></url>\n</urlset>')
    sitemap.write_text(xml)


if __name__ == '__main__':
    build_index()
    update_guides()
