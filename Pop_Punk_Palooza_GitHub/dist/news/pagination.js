(() => {
  const feed=document.querySelector('#news-stories'), nav=document.querySelector('#news-pagination'), status=document.querySelector('#news-page-status'), filters=document.querySelector('#news-filters');
  if(!feed||!nav||!status||!filters) return;
  const articles=[...feed.querySelectorAll('article')], size=12;
  const valid=['music','gigs','scene'];
  function type(a) {
    if(valid.includes(a.dataset.newsType)) return a.dataset.newsType;
    const meta=(a.querySelector('time')?.textContent.split('·').slice(1).join(' ')||'').toLowerCase();
    const title=(a.querySelector('h2')?.textContent||'').toLowerCase();
    if(/release|single|album|video|\bep\b/.test(meta)) return 'music';
    if(/gig|tour|live|festival/.test(meta)) return 'gigs';
    if(/scene|spotlight|roundup|community/.test(meta)) return 'scene';
    if(/\brelease[sd]?\b|\bnew (single|album|ep|video)\b|\bvisualiser\b/.test(title)) return 'music';
    if(/\b(tour|gig|shows?|tickets?|dates?|headline|head to|cancelled)\b/.test(title)) return 'gigs';
    return 'scene';
  }
  const u=new URL(location.href), raw=u.searchParams.get('type'), filter=valid.includes(raw)?raw:'';
  const eligible=articles.filter(a=>!filter||type(a)===filter), pages=Math.max(1,Math.ceil(eligible.length/size));
  const requested=u.searchParams.get('page')||'', anchor=articles.find(a=>'#'+a.id===location.hash);
  const anchorIndex=eligible.indexOf(anchor);
  const page=anchorIndex>=0 ? Math.floor(anchorIndex/size)+1 : /^\d+$/.test(requested)?Math.min(pages,Math.max(1,Number(requested))):1;
  const shown=new Set(eligible.slice((page-1)*size,page*size));
  articles.forEach(a=>a.hidden=!shown.has(a));
  status.textContent = eligible.length ? eligible.length + (eligible.length===1?' story':' stories') + (pages>1?' · Page '+page+' of '+pages:'') : 'No stories in this category yet.';
  filters.querySelectorAll('[data-news-filter]').forEach(a=>{if(a.dataset.newsFilter===filter) a.setAttribute('aria-current','page');});
  function add(number,label,current=false) {
    const a=document.createElement('a'), params=new URLSearchParams();
    if(filter)params.set('type',filter); if(number>1)params.set('page',number);
    a.href='/news/'+(params.size?'?'+params:'')+'#news-stories'; a.textContent=label;
    if(current) a.setAttribute('aria-current','page'); nav.append(a);
  }
  if(pages>1) {
    if(page>1)add(page-1,'← Newer');
    for(let i=1;i<=pages;i++) if(i===1||i===pages||Math.abs(i-page)<=2) add(i,String(i),i===page);
    if(page<pages)add(page+1,'Older →');
    nav.hidden=false;
  }
})();