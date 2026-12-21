(() => {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
  const language = languages.find(value => /^(fr|en)(-|$)/i.test(value)) || 'en';
  window.biopepFrench = /^fr(-|$)/i.test(language);
  document.documentElement.lang = window.biopepFrench ? 'fr' : 'en';
  const dictionary = new Map([
    ['Follow the product documentation and your institution’s handling procedures.','Suivez la documentation du produit et les procédures de manipulation de votre établissement.'],
    ['Research use only','Réservé à la recherche'], ['Product details','Détails du produit'],
    ['Ask for product documentation','Demander la documentation du produit'],
    ['Research supplies','Fournitures de recherche'], ['Science,','La science,'],
    ['with','avec'], ['precision.','précision.'], ['Explore the catalog','Explorer le catalogue'],
    ['Specialty compounds and laboratory essentials for your research.','Composés spécialisés et essentiels de laboratoire pour vos recherches.'],
    ['Ask our team for product specifications and available documentation.','Contactez notre équipe pour obtenir les caractéristiques et la documentation disponible.'],
    ['Biopep Technologies offers laboratory supplies and specialty research products.','Biopep Technologies propose des fournitures de laboratoire et des produits spécialisés pour la recherche.'],
    ['Specialized research supply','Fournitures spécialisées pour la recherche'],
    ['Direct support, Monday–Saturday','Assistance directe du lundi au samedi'],
    ['Responsive support, Monday–Saturday','Assistance du lundi au samedi'],
    ['Open navigation','Ouvrir le menu'], ['Search products','Chercher des produits'], ['View products','Voir les produits'],
    ['My messages','Mes messages'], ['Catalog','Catalogue'], ['Research','Recherche'], ['Quality','Qualité'],
    ['About','À propos'], ['About us','À propos de nous'], ['Explore','Découvrir'],
    ['Precision-built for research','Conçu pour la recherche'],
    ['Science, delivered','La science au service'], ['with precision.','de la précision.'],
    ['A focused catalog of specialty compounds and laboratory essentials, supported by clear documentation and responsive human support.','Un catalogue de composés spécialisés et de fournitures de laboratoire, avec une documentation claire et une équipe à ton écoute.'],
    ['Explore products','Découvrir les produits'], ['View quality standards','Voir nos critères de qualité'],
    ['Available by product','Disponible selon le produit'], ['Clear documentation','Documentation claire'],
    ['Discreet delivery','Livraison discrète'], ['Considered packaging','Emballage soigné'],
    ['Responsive support','Assistance réactive'], ['Private messaging on this site','Messagerie privée sur ce site'],
    ['Explore our range','Découvrir notre gamme'], ['Shop by category.','Parcourir par catégorie'],
    ['Browse a selection from our catalog. For availability, specifications or ordering assistance, contact our team directly.','Parcours notre catalogue. Pour connaître la disponibilité, les caractéristiques ou les modalités de commande, contacte notre équipe.'],
    ['All products','Tous les produits'], ['Research stacks','Mélanges de recherche'], ['Lab supplies','Fournitures de laboratoire'],
    ['Research stack','Mélange de recherche'], ['Research blend','Mélange de recherche'], ['Research peptide','Peptide de recherche'],
    ['Research compound','Composé de recherche'], ['Research supplement','Supplément de recherche'], ['Laboratory supply','Fourniture de laboratoire'], ['Contact for price','Demander le prix'],
    ['Looking for another compound?','Tu cherches un autre composé ?'], ['Ask about our full catalog','Nous contacter au sujet du catalogue'],
    ['BIOPEP / STANDARD 01','BIOPEP / NORME 01'], ['Precision begins with a disciplined selection process.','La précision commence par une sélection rigoureuse.'],
    ['The Biopep standard','Les critères Biopep'], ['Clarity at every','Des informations claires'], ['stage of your order.','à chaque étape.'],
    ['Focused selection','Sélection ciblée'], ['A catalog designed around relevant research formats and laboratory essentials.','Un catalogue de formats et de fournitures adaptés au travail en laboratoire.'],
    ['Considered handling','Préparation soignée'], ['Products prepared and packaged with attention to condition and discretion.','Nous préparons et emballons les produits avec soin et discrétion.'],
    ['Direct communication','Communication directe'], ['A private conversation on this site for availability, product and request questions.','Une messagerie privée sur ce site pour tes questions et demandes.'],
    ['About Biopep','À propos de Biopep'], ['A modern partner for focused research.','Un partenaire pour tes travaux de recherche.'],
    ['Biopep Technologies brings together a specialized catalog and a straightforward service experience. Our aim is simple: make product discovery clearer and support easier to reach.','Biopep Technologies propose un catalogue spécialisé et une assistance facile à joindre.'],
    ['Every inquiry is handled directly through our support channel, so you can confirm availability and receive relevant information before placing an order.','Notre équipe répond à tes questions et confirme la disponibilité avant toute commande.'],
    ['Talk to our team','Contacter notre équipe'], ['Common questions','Questions fréquentes'], ['What you may want to know.','Les réponses à tes questions'],
    ['Need something else? Sign in to your support space to contact our team.','Une autre question ? Connecte-toi à la messagerie pour joindre notre équipe.'],
    ['How can I request a product?','Comment demander un produit ?'],
    ['Select a product and choose Ask about this product. Sign in or create an account, then send your request directly on this site.','Choisis un produit et clique sur « Vérifier la disponibilité ». Choisis ensuite ton canal de contact.'],
    ['How do I confirm availability?','Comment vérifier la disponibilité ?'],
    ['Send a message through your support space before ordering. Our team will confirm current availability and the relevant product information.','Envoie un message avant de commander. Notre équipe confirmera la disponibilité et te renseignera sur le produit.'],
    ['Will I receive order updates?','Comment suivre ma demande ?'],
    ['Read replies and request status updates in your support space. Conversations stay available in your account.','Retrouve les réponses et demande des nouvelles dans la messagerie. Tes conversations restent accessibles dans ton compte.'],
    ['Are these products intended for human use?','Ces produits sont-ils destinés à un usage humain ?'],
    ['Products identified as research compounds are offered strictly for lawful laboratory research and are not intended for human or veterinary use.','Les composés de recherche sont réservés aux activités légales de recherche en laboratoire. Ils ne sont destinés ni à un usage humain ni à un usage vétérinaire.'],
    ['Direct support','Assistance directe'], ['Questions? Start a conversation.','Une question ? Écris-nous.'],
    ['Availability, product details or order support—our team is one message away.','Notre équipe répond à tes questions sur les produits, leur disponibilité et les commandes.'],
    ['Message our team','Écrire à notre équipe'], ['Precision for modern research.','La précision au service de la recherche.'],
    ['Our standards','Nos critères de qualité'], ['Customer support','Assistance client'], ['My conversations','Mes conversations'],
    ['Research compounds are for laboratory research only. Not for human or veterinary use.','Les composés de recherche sont réservés à la recherche en laboratoire, hors usage humain ou vétérinaire.'],
    ['All rights reserved.','Tous droits réservés.'], ['Shop','Boutique'], ['Categories','Catégories'], ['Get support','Contacter l’assistance'],
    ['Home','Accueil'], ['Products','Produits'], ['Research product','Produit de recherche'], ['Available — confirm with support','Disponibilité à confirmer avec notre équipe'],
    ['Check availability','Vérifier la disponibilité'], ['Available','Disponible'], ['Out of stock','Rupture de stock'], ['Availability to be confirmed','Disponibilité à confirmer'],
    ['Filter products','Filtrer les produits'],
    ['Ask about this product','Se renseigner sur ce produit'], ['Our team will confirm current availability and provide relevant ordering information.','Notre équipe confirmera la disponibilité et te renseignera sur les commandes.'],
    ['Quality focused','Sélection soignée'], ['Specialized catalog','Catalogue spécialisé'], ['On-site messaging','Messagerie sur le site'],
    ['Product information','Informations sur le produit'], ['Clear details for confident research sourcing.','Des informations claires pour tes achats de recherche.'],
    ['Overview','Présentation'], ['Storage and handling','Conservation et manipulation'],
    ['Keep sealed in a cool, dry environment. Follow the product documentation and your institution’s handling procedures. Contact our team for product-specific information.','Conserver fermé dans un endroit frais et sec. Suivre la documentation du produit et les procédures de ton établissement. Contacte notre équipe pour toute question.'],
    ['Important notice','Avis important'], ['This research product is not intended for human or veterinary use. The purchaser is responsible for lawful handling, storage and application.','Ce produit de recherche ne convient à aucun usage humain ou vétérinaire. L’acheteur est responsable du respect de la réglementation applicable.'],
    ['Need more information?','Besoin de plus d’informations ?'], ['Speak directly with our team.','Échange directement avec notre équipe.'],
    ['Ask about specifications, documentation, availability or delivery.','Pose tes questions sur les caractéristiques, la documentation, la disponibilité ou la livraison.'],
    ['Product not found','Produit introuvable'], ['This product page is not available.','Cette fiche produit est indisponible.'], ['Return to catalog','Retour au catalogue'],
    ['Contact Biopep Technologies on this site','Contacter Biopep Technologies sur ce site']
  ]);
  window.biopepText = text => window.biopepFrench ? dictionary.get(text) || text : text;
  window.biopepLocalizedProduct = product => {
    if (!window.biopepFrench) return product;
    const localized = {...product};
    for (const key of ['name','label','format','description','overview']) {
      const raw = product[key] || '';
      const fallback = key === 'format' ? raw.replace(/research format/g,'pour la recherche').replace(/laboratory preparation essential/i,'Pour la préparation en laboratoire').replace(/\bvials?\b/g,'flacons') : window.biopepText(raw);
      localized[key] = product[key + 'Fr'] || fallback;
    }
    return localized;
  };
  window.biopepTranslatePage = () => {
    if (!window.biopepFrench) return;
    const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('script,style,#product-name,#breadcrumb-name')) continue;
      const value = node.data.trim();
      if (dictionary.has(value)) node.data = node.data.replace(value,dictionary.get(value));
    }
    document.querySelectorAll('[aria-label]').forEach(node => {
      node.setAttribute('aria-label',window.biopepText(node.getAttribute('aria-label')));
    });
  };
})();
