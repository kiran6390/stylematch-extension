// Runs on every page — detects the main product image

(function() {
  function getProductImage() {
    const hostname = window.location.hostname;

    // Site-specific selectors
    const siteSelectors = {
      'myntra.com':  ['img.image-grid-image', 'img.pdp-image', '.image-grid-imageContainer img', 'img[class*="pdp"]'],
      'nykaa.com':   ['img.product-image', '.css-1hiyia1 img', 'img[class*="productImage"]', '.product-img img'],
      'amazon.in':   ['#landingImage', '#imgBlkFront', 'img#main-image', '.a-dynamic-image'],
      'meesho.com':  ['img[class*="ProductImage"]', 'img[class*="product"]', '.sc-eDvSVe img'],
      'ajio.com':    ['img.rilrtl-lazy-img', 'img[class*="prod-image"]', '.prod-image img'],
    };

    // Find matching site
    const matchedSite = Object.keys(siteSelectors).find(site => hostname.includes(site));
    if (matchedSite) {
      for (const selector of siteSelectors[matchedSite]) {
        const el = document.querySelector(selector);
        if (el && el.src && el.src.startsWith('http')) return el.src;
      }
    }

    // Generic fallback — find largest image on page
    const imgs = Array.from(document.querySelectorAll('img'))
      .filter(img => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        return w > 200 && h > 200 && img.src && img.src.startsWith('http');
      })
      .sort((a, b) => {
        const aSize = (a.naturalWidth || a.width) * (a.naturalHeight || a.height);
        const bSize = (b.naturalWidth || b.width) * (b.naturalHeight || b.height);
        return bSize - aSize;
      });

    return imgs.length > 0 ? imgs[0].src : null;
  }

  // Listen for message from popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getProductImage') {
      const imgUrl = getProductImage();
      sendResponse({ imageUrl: imgUrl });
    }
  });
})();
