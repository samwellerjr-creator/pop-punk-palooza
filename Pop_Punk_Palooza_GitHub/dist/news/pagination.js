const feed = document.querySelector('.news-grid');
const articles = [...feed.querySelectorAll('article')];
const pageSize = 12;
const pageCount = Math.ceil(articles.length / pageSize);
const requestedPage = new URLSearchParams(location.search).get('page');
const page = /^\d+$/.test(requestedPage || '') ? Math.min(pageCount, Math.max(1, Number(requestedPage))) : 1;
if (pageCount > 1) {
  articles.forEach((article, index) => {
    article.hidden = Math.floor(index / pageSize) + 1 !== page;
  });
  const status = document.querySelector('#news-page-status');
  status.textContent = 'Page ' + page + ' of ' + pageCount;
  const controls = document.querySelector('#news-pagination');
  function link(number, text, label, current = false) {
    const item = document.createElement('a');
    item.href = number === 1 ? '/news/#news-stories' : '/news/?page=' + number + '#news-stories';
    item.textContent = text;
    item.setAttribute('aria-label', label);
    if (current) item.setAttribute('aria-current', 'page');
    controls.append(item);
  }
  if (page > 1) link(page - 1, '← Newer News', 'Newer news');
  for (let number = 1; number <= pageCount; number++) {
    if (number === 1 || number === pageCount || Math.abs(page - number) <= 2) {
      link(number, String(number), 'Page ' + number, number === page);
    }
  }
  if (page < pageCount) link(page + 1, 'Older News →', 'Older news');
  controls.hidden = false;
}
