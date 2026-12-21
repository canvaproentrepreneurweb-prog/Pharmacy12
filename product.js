async function loadProduct() {
  const response = await fetch('/api/catalog');
  if (!response.ok) throw Error();
  const products = await response.json();
const params = new URLSearchParams(window.location.search);
const pathSlug = window.location.pathname.split('/').filter(Boolean).pop();
const slug = params.get('slug') || pathSlug;


const product = Object.hasOwn(products, slug) ? window.biopepLocalizedProduct(products[slug]) : null;
if (!product) {
  document.getElementById('product-detail').innerHTML = `<div class="not-found"><p class="eyebrow"><span></span>Biopep Technologies</p><h1>Product not found</h1><p>This product page is not available.</p><a class="button button-dark" href="/#catalog">Return to catalog</a></div>`;
} else {
  document.title = `${product.name} | Biopep Technologies`;
  document.getElementById('meta-description').content = `${product.name}: ${product.description}`;
  document.getElementById('breadcrumb-name').textContent = product.name;
  document.getElementById('product-category').textContent = product.label;
  document.getElementById('product-name').textContent = product.name;
  document.getElementById('product-format').textContent = product.format;
  document.getElementById('product-price').textContent = product.price ? `$${product.price}` : 'Contact for price';
  document.querySelector('.detail-price span').textContent = product.price ? 'USD' : '';
  document.getElementById('overview-text').textContent = product.overview || product.description;
  const image = document.getElementById('product-image');
  image.src = product.image.startsWith('/catalog-image/') ? product.image : '/' + encodeURIComponent(product.image);
  image.alt = `${product.name} product image`;
  const context = new URLSearchParams({product:product.name, ref:slug});
  const supportUrl = '/support.html?' + context;
  const availability = {available:window.biopepText('Available'),unavailable:window.biopepText('Out of stock')};
  if (Object.hasOwn(availability,product.availability)) {
    document.getElementById('availability-text').textContent = availability[product.availability];
    document.querySelector('.availability').dataset.status = product.availability;
  }
  document.getElementById('product-facts').hidden = false;
  document.getElementById('product-support').href = supportUrl;
  document.querySelectorAll('.direct-support').forEach((link) => { link.href = supportUrl; });
  window.biopepProductSupport = supportUrl;
}



window.biopepTranslatePage();
}
window.biopepTranslatePage();
loadProduct().catch(() => {
  document.getElementById('product-detail').textContent = window.biopepFrench ? 'Fiche indisponible.' : 'Product unavailable.';
});
