export function wireGallery(root: HTMLElement) {
  const form = root.querySelector<HTMLFormElement>('form')!;
  const listing = root.querySelector<HTMLElement>('#results')!;
  const cards = [...listing.querySelectorAll<HTMLAnchorElement>('[data-result]')];
  const more = root.querySelector<HTMLButtonElement>('#load-more')!;
  const search = form.elements.namedItem('q') as HTMLInputElement;
  let limit = 24;
  const fields = ['q', 'category', 'family', 'theme', 'availability', 'sort'];
  const control = (key: string) =>
    form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | null;
  function render() {
    const query = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const category = root.dataset.lockedCategory || control('category')?.value;
    const family = control('family')?.value;
    const theme = control('theme')?.value;
    const results = cards.filter(
      (card) =>
        (!category || category === card.dataset.category) &&
        (!family || family === card.dataset.family) &&
        (!theme || theme === 'original') &&
        control('availability')?.value !== 'soon' &&
        query.every((word) => card.dataset.search!.toLowerCase().includes(word)),
    );
    const shown =
      control('sort')?.value === 'name'
        ? [...results].sort(
            (a, b) => a.dataset.name!.localeCompare(b.dataset.name!) || a.href.localeCompare(b.href),
          )
        : results;
    const visible = new Set(shown.slice(0, limit));
    for (const card of cards) card.hidden = !visible.has(card);
    listing.append(...shown);
    root.querySelector('#match-count')!.textContent =
      results.length + ' matching ' + (results.length === 1 ? 'layout' : 'layouts');
    root.querySelector<HTMLElement>('#no-results')!.hidden = Boolean(results.length);
    more.hidden = results.length <= limit;
  }
  function restore() {
    const q = new URLSearchParams(location.search);
    limit = Math.max(24, Math.min(cards.length, Number(history.state?.galleryLimit) || 24));
    for (const key of fields) {
      const field = control(key);
      if (field) {
        field.value = (q.get(key) ?? '').slice(0, 80);
        if (!field.value) field.value = '';
      }
    }
    render();
  }
  function commit(push: boolean) {
    limit = 24;
    const url = new URL(location.href);
    url.search = '';
    for (const key of fields) {
      const value = control(key)?.value.trim();
      if (value) url.searchParams.set(key, value);
    }
    history[push ? 'pushState' : 'replaceState']({ galleryLimit: 24 }, '', url);
    render();
  }
  search.addEventListener('input', () => commit(false));
  control('sort')?.addEventListener('change', () => commit(true));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    commit(true);
  });
  form.addEventListener('change', (e) => {
    if (e.target !== search) commit(true);
  });
  form.addEventListener('reset', () => queueMicrotask(() => commit(true)));
  more.addEventListener('click', () => {
    limit += 24;
    history.replaceState({ galleryLimit: limit }, '');
    render();
  });
  addEventListener('popstate', restore);
  addEventListener('pageshow', restore);
  restore();
}
