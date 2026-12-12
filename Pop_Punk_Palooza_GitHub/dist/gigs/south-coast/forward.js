(() => {
  const old = new URL(location.href);
  if (old.hash === '#south-coast-venues') {location.replace('/venues/?area=south-coast');return;}
  const next = new URL('/gigs/',old.origin);
  for (const k of ['date','q']) if(old.searchParams.has(k)) next.searchParams.set(k,old.searchParams.get(k));
  next.searchParams.set('region','south-coast'); next.hash = old.hash;
  location.replace(next);
})();