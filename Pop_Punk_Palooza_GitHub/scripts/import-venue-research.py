#!/usr/bin/env python3
"""Import licensed venue discovery data; never treat genre tags as proof of original-band bills."""
import collections, datetime, json, re, unicodedata, urllib.request, pathlib, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
DATA=ROOT/'data'
SOURCE='https://huggingface.co/datasets/gigxchange/uk-grassroots-venue-directory'
DOWNLOAD=SOURCE+'/resolve/main/venues/train.jsonl'
def norm(s):
    return re.sub(r'[^a-z0-9]','',re.sub(r'^the\s+','',unicodedata.normalize('NFKD',str(s or '')).lower()))
def slug(s):
    return re.sub(r'[^a-z0-9]+','-',str(s).lower()).strip('-')
def urlok(s):
    return isinstance(s,str) and s.startswith(('https://','http://'))
def main():
    dbpath=DATA/'gig-venues.json'
    db=json.loads(dbpath.read_text())
    if len(sys.argv)>1:
        content=pathlib.Path(sys.argv[1]).read_text()
    else:
        req=urllib.request.Request(DOWNLOAD,headers={'User-Agent':'PopPunkPalooza-venue-research/1.0'})
        with urllib.request.urlopen(req,timeout=90) as response:
            content=response.read(20_000_000).decode('utf-8')
    rows=[json.loads(x) for x in content.splitlines() if x.strip()]
    if len(rows)<2000 or not all('venue_name' in x and 'city' in x for x in rows):
        raise ValueError('Unexpected source structure or incomplete snapshot')
    coverage={norm(t['name']):(c,t) for c in db['coverage'] for t in c['towns']}
    existing={(norm(v['area']),norm(v['name'])):v for v in db['venues']}
    for venue in db['venues']:
        for alias in venue.get('aliases', []):
            existing.setdefault((norm(alias['area']), norm(alias['name'])), venue)
    ids={v['id'] for v in db['venues']}
    imported=[]; other=[]; matched=0; added=0; reviewed=collections.Counter()
    for r in rows:
        name=r.get('venue_name'); city=r.get('city'); postcode=r.get('postcode') or ''
        if not name or not city: continue
        if norm(city)=='bangor':
            city='Bangor (Northern Ireland)' if postcode.startswith('BT') else 'Bangor (Wales)' if postcode.startswith('LL') else city
        if norm(city)=='newport' and postcode.startswith('PO'): city='Newport (Isle of Wight)'
        if norm(city)=='newport' and not postcode.startswith(('NP','PO')): city='Newport (unresolved)'
        cov=coverage.get(norm(city)); canonical=cov[1]['name'] if cov else city
        reviewed[canonical]+=1
        key=(norm(canonical),norm(name))
        candidate=existing.get(key)
        source=r.get('url')
        genres=[str(g).lower() for g in (r.get('genres_booked') or [])]
        note=str(r.get('tagline') or '')
        tags=' '.join(genres)
        strong=bool(re.search(r'\b(punk|hardcore|metal|emo|alternative|indie|rock)\b',tags+' '+note.lower()) or re.search(r'\boriginal (music|bands|artists)\b',note.lower()))
        excluded=bool(re.search(r'open mic|open-mic|covers|tribute|karaoke',note.lower()+' '+tags))
        # Only promote stronger, non-cover/non-open-mic leads into the main directory.
        # All other rows remain available as a separate discovery backlog.
        if not candidate and (not strong or excluded or r.get('verification_confidence')!='verified'):
            other.append({'name':name,'area':canonical,'postcode':postcode,'genres':genres,'source':source,'sourceVerification':r.get('verification_confidence'),'status':'requires-original-band-evidence'})
            continue
        if candidate:
            matched+=1
        else:
            if not cov:
                other.append({'name':name,'area':canonical,'postcode':postcode,'genres':genres,'source':source,'status':'requires-county-assignment'})
                continue
            c,t=cov
            id=slug(canonical+' '+name)
            if id in ids: continue
            candidate={'id':id,'name':name,'area':canonical,'county':c['county'],'nation':c['nation'],'guide':'south-coast' if c['county'] in ('Hampshire','Dorset','East Sussex','West Sussex','Isle of Wight') else 'national','type':'unclassified','sources':[],'ticketSearch':name+' '+canonical+' UK','verificationStatus':'research-lead','notes':'Genre-based discovery lead; verify recent original-band bills independently.'}
            db['venues'].append(candidate); existing[key]=candidate; ids.add(id); added+=1
        candidate.setdefault('sources',[])
        if urlok(source) and not any(s.get('url')==source for s in candidate['sources']):
            candidate['sources'].append({'kind':'directory','url':source,'initialAccess':'pending','licence':'CC BY 4.0','credit':'GigXchange'})
        website=r.get('website_url')
        if urlok(website) and not any(s.get('url')==website for s in candidate['sources']):
            candidate['sources'].append({'kind':'venue','url':website,'initialAccess':'pending'})
        candidate.setdefault('postcode',postcode)
        candidate['discoveryGenres']=genres
        candidate['sourceVerification']=r.get('verification_confidence')
        lat,lng=r.get('lat'),r.get('lng')
        if not candidate.get('location') and isinstance(lat,(int,float)) and isinstance(lng,(int,float)) and 49<=lat<=61 and -9<=lng<=2 and r.get('verification_confidence')=='verified':
            candidate['location']={'lat':lat,'lng':lng,'source':'GigXchange UK Grassroots Venue Directory (CC BY 4.0)','sourceUrl':SOURCE}
    counts=collections.Counter(v['area'] for v in db['venues'])
    for c in db['coverage']:
        for t in c['towns']:
            t['venueCount']=counts[t['name']]
            t['sourceRecordsReviewed']=reviewed[t['name']]
            t['researchStatus']='source-reviewed; independent verification pending' if reviewed[t['name']] else 'requires-local-source-research'
    gaps=[{'nation':c['nation'],'county':c['county'],'town':t['name']} for c in db['coverage'] for t in c['towns'] if not reviewed[t['name']]]
    now=datetime.date.today().isoformat()
    db['updatedOn']=now; db['version']=db.get('version',1)+1
    report={'updatedOn':now,'priority1':{'title':'Complete nationwide venue research','status':'in-progress','targetRelevantVenues':1500,'totalVenueLeads':len(db['venues']),'populationCentres':len(coverage),'populationCentresWithLeads':sum(bool(counts[t['name']]) for c in db['coverage'] for t in c['towns']),'unreviewedByBulkSource':gaps,'completionRule':'Review remaining towns using independent sources; verify original-band relevance separately; do not treat a bulk import as an exhaustive census.'},'import':{'source':SOURCE,'licence':'CC BY 4.0','rowsReviewed':len(rows),'newCandidates':added,'matchedExisting':matched,'backlogRows':len(other)}}
    for path,obj in [(dbpath,db),(DATA/'venue-research-progress.json',report),(DATA/'venue-discovery-backlog.json',{'source':SOURCE,'licence':'CC BY 4.0','credit':'GigXchange','venues':other})]:
        path.write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps(report['import']))
if __name__=='__main__': main()
