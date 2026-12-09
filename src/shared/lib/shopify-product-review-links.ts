// Only exact brand, fragrance, concentration, factory bottle format and ml matched
// against a published Online Store Shopify variant. Do not infer a match from the title alone.
const matches: Readonly<Record<number, { path: string; variant: string }>> = {
  "591": {
    "path": "/products/parfums-de-marly-layton",
    "variant": "59034689306959"
  },
  "593": {
    "path": "/products/parfums-de-marly-layton",
    "variant": "59034689339727"
  },
  "596": {
    "path": "/products/parfums-de-marly-godolphin",
    "variant": "59034688127311"
  },
  "600": {
    "path": "/products/parfums-de-marly-kalan",
    "variant": "59034688520527"
  },
  "601": {
    "path": "/products/parfums-de-marly-kalan",
    "variant": "59034688553295"
  },
  "607": {
    "path": "/products/xerjoff-erba-pura",
    "variant": "58965531918671"
  },
  "608": {
    "path": "/products/xerjoff-erba-pura",
    "variant": "58965531951439"
  },
  "609": {
    "path": "/products/xerjoff-erba-gold",
    "variant": "58965531984207"
  },
  "610": {
    "path": "/products/xerjoff-erba-gold",
    "variant": "58965532016975"
  },
  "620": {
    "path": "/products/accento",
    "variant": "58677998453071"
  },
  "621": {
    "path": "/products/accento",
    "variant": "58677998485839"
  },
  "629": {
    "path": "/products/xerjoff-more-than-words",
    "variant": "59033545900367"
  },
  "631": {
    "path": "/products/xerjoff-don",
    "variant": "59033544098127"
  },
  "632": {
    "path": "/products/xerjoff-don",
    "variant": "59033544130895"
  },
  "634": {
    "path": "/products/xerjoff-comandante",
    "variant": "59033543704911"
  },
  "635": {
    "path": "/products/xerjoff-400",
    "variant": "59033542590799"
  },
  "638": {
    "path": "/products/xerjoff-torino22",
    "variant": "59033546948943"
  },
  "644": {
    "path": "/products/xerjoff-opera",
    "variant": "59033546260815"
  },
  "648": {
    "path": "/products/xerjoff-soprano",
    "variant": "59033546424655"
  },
  "654": {
    "path": "/products/xerjoff-zefiro",
    "variant": "59033547112783"
  },
  "697": {
    "path": "/products/initio-addictive-vibration",
    "variant": "59033547866447"
  },
  "699": {
    "path": "/products/initio-rehab",
    "variant": "59033551995215"
  },
  "700": {
    "path": "/products/initio-mystic-experience",
    "variant": "59033549504847"
  },
  "701": {
    "path": "/products/initio-absolute-aphrodisiac",
    "variant": "59033547669839"
  }
};

export function shopifyProductReviewHref(id: number, locale: string) {
  const match = matches[id];
  if (!match) return null;
  return `https://europerfume.eu${locale === "ru" ? "/ru" : ""}${match.path}?variant=${match.variant}#judgeme_product_reviews`;
}
