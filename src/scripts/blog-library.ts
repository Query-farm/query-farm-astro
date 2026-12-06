const PAGE_SIZE = 10;

for (const root of document.querySelectorAll<HTMLElement>('[data-blog-library]')) {
  const form = root.querySelector<HTMLFormElement>('[data-blog-controls]')!;
  const search = form.querySelector<HTMLInputElement>('input')!;
  const topic = form.querySelector<HTMLSelectElement>('select')!;
  const count = root.querySelector<HTMLElement>('[data-blog-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-blog-empty]')!;
  const pagination = root.querySelector<HTMLElement>('[data-blog-pagination]')!;
  const previous = root.querySelector<HTMLButtonElement>('[data-blog-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-blog-next]')!;
  const pageLabel = root.querySelector<HTMLElement>('[data-blog-page]')!;
  const posts = [...root.querySelectorAll<HTMLElement>('[data-blog-post]')].map(element => {
    const data = JSON.parse(element.dataset.search!) as { text: string; topics: string[] };
    return { element, text: data.text.toLocaleLowerCase(), topics: data.topics };
  });
  let page = 1;
  let timer: ReturnType<typeof setTimeout>;

  function render(historyMode?: 'replace' | 'push') {
    const terms = search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const matches = posts.filter(post => terms.every(term => post.text.includes(term)) && (!topic.value || post.topics.includes(topic.value)));
    const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    page = Math.max(1, Math.min(page, pages));
    const offset = (page - 1) * PAGE_SIZE;
    const visible = new Set(matches.slice(offset, offset + PAGE_SIZE));
    for (const post of posts) post.element.hidden = !visible.has(post);
    root.toggleAttribute('data-filtered', terms.length > 0 || Boolean(topic.value));
    count.textContent = matches.length ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, matches.length)} of ${matches.length} articles` : '0 articles';
    empty.hidden = matches.length !== 0;
    pagination.hidden = matches.length <= PAGE_SIZE;
    previous.disabled = page === 1;
    next.disabled = page === pages;
    pageLabel.textContent = `Page ${page} of ${pages}`;

    if (historyMode) {
      const url = new URL(location.href);
      for (const [key, value] of [['q', search.value.trim()], ['topic', topic.value], ['page', page > 1 ? String(page) : '']]) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      const destination = url.pathname + url.search + url.hash;
      if (destination !== location.pathname + location.search + location.hash) {
        if (historyMode === 'push') history.pushState(null, '', destination);
        else history.replaceState(null, '', destination);
      }
    }
  }

  function restore() {
    const params = new URLSearchParams(location.search);
    search.value = (params.get('q') ?? '').slice(0, 200);
    const requestedTopic = params.get('topic') ?? '';
    topic.value = [...topic.options].some(option => option.value === requestedTopic) ? requestedTopic : '';
    const requested = Number(params.get('page'));
    page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
    render();
  }

  function filter() { clearTimeout(timer); page = 1; render('replace'); }
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(filter, 150); });
  topic.addEventListener('change', filter);
  form.addEventListener('submit', event => { event.preventDefault(); filter(); });
  root.querySelector('[data-blog-reset]')!.addEventListener('click', () => { search.value = ''; topic.value = ''; filter(); search.focus(); });
  for (const [button, step] of [[previous, -1], [next, 1]] as const) {
    button.addEventListener('click', () => {
      clearTimeout(timer);
      page += step;
      render('push');
      root.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start' });
    });
  }
  window.addEventListener('popstate', () => { clearTimeout(timer); restore(); });
  restore();
  form.hidden = false;
}
