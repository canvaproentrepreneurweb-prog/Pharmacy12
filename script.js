const menuButton = document.querySelector('.menu-toggle');
const navLinks = document.querySelectorAll('.main-nav a');

const productGrid = document.querySelector('.product-grid');
const search = document.querySelector('#catalog-query');
const results = document.querySelector('#catalog-results');
const fr = window.biopepFrench;
const filters = [...document.querySelectorAll('.filter')];
let catalog = null;
const railObservers = [];
const normalize = text => String(text || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
document.querySelector('[for="catalog-query"]').textContent = fr ? 'Rechercher un produit' : 'Find a product';
search.placeholder = fr ? 'Nom ou référence' : 'Product name or reference';
const searchForm = search.form;
searchForm.querySelector('button').textContent = fr ? 'Rechercher' : 'Search';
searchForm.addEventListener('submit',event => {
  event.preventDefault();
  if (catalog) renderProducts(catalog,true);
});
search.addEventListener('input', () => { if (catalog) renderProducts(catalog); });
function setFilter(category) {
  for (const filter of filters) {
    const selected = filter.dataset.filter === category;
    filter.classList.toggle('active',selected);
    filter.setAttribute('aria-pressed',String(selected));
  }
  if (catalog) renderProducts(catalog,true);
}
for (const filter of filters) {
  filter.setAttribute('aria-pressed',String(filter.classList.contains('active')));
  filter.addEventListener('click', () => setFilter(filter.dataset.filter));
}

function renderProducts(products, animate = false) {
  railObservers.splice(0).forEach(observer => observer.disconnect());
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const groups = new Map();
  const selected = document.querySelector('.filter.active')?.dataset.filter || 'all';
  for (const filter of document.querySelectorAll('.filter[data-filter]:not([data-filter="all"])')) {
    const key = filter.dataset.filter;
    const group = make('section',undefined,'catalog-category');
    group.dataset.category = key;
    if (selected !== 'all' && selected !== key) continue;
    const title = make('h3', filter.textContent.trim(),'catalog-category-title');
    title.id = 'catalog-title-' + key;
    const row = make('div',undefined,'catalog-shelf');
    row.tabIndex = 0;
    row.setAttribute('role','group');
    row.setAttribute('aria-labelledby',title.id);
    const rail = make('div',undefined,'catalog-rail');
    const next = make('button','›','catalog-next');
    next.type = 'button';
    next.setAttribute('aria-label', window.biopepFrench ?
      'Voir les produits suivants : ' + title.textContent : 'See more products: ' + title.textContent);
    next.onclick = () => {
      const card = row.firstElementChild;
      if (!card) return;
      const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap);
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      const end = row.scrollWidth - row.clientWidth;
      if (row.scrollLeft >= end - 2) row.scrollTo({left:0,behavior});
      else row.scrollBy({left:step,behavior});
    };
    const updateArrow = () => { next.hidden = row.scrollWidth <= row.clientWidth + 2; };
    const observer = new ResizeObserver(updateArrow);
    observer.observe(row);
    railObservers.push(observer);
    next.hidden = true;
    rail.append(row,next);
    const heading = make('div',undefined,'catalog-category-heading');
    heading.append(title);
    if (selected === 'all' && !search.value.trim()) {
      const viewAll = make('button',fr ? 'Voir tout' : 'View all','catalog-view-all');
      viewAll.type = 'button';
      viewAll.onclick = () => {
        setFilter(key);
        filters.find(filter => filter.dataset.filter === key)?.focus();
      };
      heading.append(viewAll);
    } else {
      row.classList.add('catalog-expanded');
      next.remove();
    }
    group.append(heading,rail);
    groups.set(key,{group,row});
  }
  const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const source of Object.values(products)) {
    if (!groups.has(source.category)) continue;
    const matchText = normalize([source.slug,source.name,source.nameFr,source.format,source.formatFr].join(' '));
    if (!terms.every(term => matchText.includes(term))) continue;
    count++;
    const product = window.biopepLocalizedProduct(source);
    const href = '/product.html?slug=' + encodeURIComponent(product.slug);
    const article = make('article',undefined,'product-card');
    article.dataset.category = product.category;
    const thumb = make('a',undefined,'product-image');
    thumb.href = href;
    const image = make('img');
    image.src = product.image.startsWith('/catalog-image/') ? product.image : '/' + encodeURIComponent(product.image);
    image.alt = product.name;
    image.loading = 'lazy';
    thumb.append(image);
    const info = make('div',undefined,'product-info');
    const title = make('h4');
    const name = make('a',product.name);
    name.href = href;
    title.append(name);
    const price = make('a',undefined,'product-action product-price-link');
    price.href = href;
    price.append(make('strong',product.price ? product.price : window.biopepText('Contact for price')));
    if (product.price) price.append(make('small','USD'));
    info.append(title,make('p',product.format),price);
    article.append(thumb,info);
    groups.get(product.category)?.row.append(article);
  }
  results.textContent = !count ? (fr ? 'Aucun produit trouvé.' : 'No products found.') : terms.length ? (fr ? count + ' résultat(s)' : count + (count === 1 ? ' result' : ' results')) : '';
  productGrid.replaceChildren(...[...groups.values()].filter(({row}) => row.childElementCount).map(({group}) => group));
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    productGrid.getAnimations().forEach(animation => animation.cancel());
    productGrid.animate([{opacity:.65},{opacity:1}],{duration:160,easing:'ease-out'});
  }
}
window.biopepTranslatePage();
fetch('/api/catalog').then(response => {
  if (!response.ok) throw Error();
  return response.json();
}).then(products => { catalog = products; renderProducts(catalog); }).catch(() => {
  productGrid.textContent = window.biopepFrench ? 'Catalogue indisponible.' : 'Catalog unavailable.';
});

menuButton?.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuButton.setAttribute('aria-expanded', String(open));
});

navLinks.forEach((link) => link.addEventListener('click', () => {
  document.body.classList.remove('menu-open');
  menuButton?.setAttribute('aria-expanded', 'false');
}));

document.getElementById('year').textContent = new Date().getFullYear();
