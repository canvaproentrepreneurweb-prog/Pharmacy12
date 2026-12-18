const params = new URLSearchParams(window.location.search);
const pathSlug = window.location.pathname.split('/').filter(Boolean).pop();
const slug = params.get('slug') || pathSlug;
const productAliases = {
  'adamantium-stack': 'adamantium-stack-advanced-peptide-stack-for-research',
  'bacteriostatic-water': 'buy-bacteriostatic-water',
  'glow-blend-70mg': 'glow-blend-bpc157-ghk-cu-tb500-vial-70mg',
  'kpv-10mg': 'kpv-10mg-peptide',
  'the-hulk-stack': 'the-hulk-stack-cjc-1295-no-dac-5mg-ghrp-6-5mg-peptide-vial-bundle',
  'thymosin-alpha-1-10mg': 'thymosin-alpha-1-ta1-10mg',
};
const productKey = Object.hasOwn(productAliases, slug) ? productAliases[slug] : slug;
const products = window.BIOPEP_PRODUCTS;
const product = Object.hasOwn(products, productKey) ? products[productKey] : undefined;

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
  document.getElementById('product-description').textContent = product.description;
  document.getElementById('overview-text').textContent = product.overview;
  const image = document.getElementById('product-image');
  image.src = product.image;
  image.alt = `${product.name} product image`;
  const supportUrl = `support.html?product=${encodeURIComponent(product.name)}`;
  document.getElementById('product-support').href = supportUrl;
  document.querySelectorAll('.direct-support').forEach((link) => { link.href = supportUrl; });
}

document.getElementById('year').textContent = new Date().getFullYear();
