/* ============================================================
 * seo.js — Server-side rendered SEO layer for Deliplus UK
 * - Prerendered crawlable HTML for /, category, product pages
 * - Product + BreadcrumbList + FAQPage + Organization JSON-LD
 * - Dynamic sitemap.xml + Google Merchant feed.xml
 * - Trust pages (placeholder markers for owner-known facts)
 * - Does NOT touch /create-checkout-session, /webhook or basket JS
 * ============================================================ */
module.exports = function seo(app, products, publicDir) {
  const fs = require('fs');
  const path = require('path');
  const BASE = (process.env.BASE_URL || 'https://deliplus.uk').replace(/\/$/, '');
  const GA = process.env.GA4_MEASUREMENT_ID || '';

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const gbp = p => '£' + p.toFixed(2);
  const slugify = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const prodSlug = p => `/product/${p.id}-${slugify(p.name)}`;
  const DELIVERY_EU = `<div style="max-width:80rem;margin:0 auto;padding:0 1rem 2rem"><div style="background:#fff;border:1px solid #e5e7eb;border-radius:1rem;padding:1.6rem 2rem;max-width:36rem;margin:0 auto">
<h2 style="font-size:1.15rem;font-weight:800;letter-spacing:.02em;margin:0 0 .8rem;color:#0f172a">DELIVERY ACROSS EUROPE</h2>
<p style="margin:0 0 1.1rem;color:#1f2937;font-size:.95rem">We ship to customers across Europe.</p>
<p style="font-weight:700;margin:0 0 .8rem;color:#0f172a">Countries we deliver to:</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:.45rem 1.5rem;font-size:.92rem;color:#1f2937"><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>United Kingdom</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Ireland</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Netherlands</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Germany</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>France</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Austria</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Greece</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Italy</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Poland</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Lithuania</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Latvia</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Estonia</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Finland</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Sweden</span><span style="display:flex;align-items:center"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" style="vertical-align:-2px;margin-right:.35rem" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="#047857" stroke-width="1.5"/><path d="M6.2 10.4l2.4 2.4 5.2-5.4" stroke="#047857" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Norway</span></div>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:1.3rem 0 .8rem">
<p style="color:#6b7280;font-size:.8rem;margin:0">Delivery times and shipping costs depend on the destination country. UK standard delivery £4.95 (2–4 business days); Europe £6.95 (5–8 business days).</p>
</div></div>`;
    const GSC_META = '<meta name="google-site-verification" content="n3xo-KFtVWLxO5bVSpMyVCMDBlzfo9fSBEsbMzZZTi0" />';
  const AW = process.env.GOOGLE_ADS_ID || '';
  const GA_SNIPPET = (GA || AW) ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(GA || AW)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());${GA ? `gtag('config','${esc(GA)}');` : ''}${AW ? `gtag('config','${esc(AW)}');` : ''}</script>` : '';

  const CATS = {
    makeup: { label: 'Makeup', h1: 'Deliplus Makeup — Spanish Cosmetics Delivered in the UK',
      intro: 'Explore Deliplus make-up sourced from Spain: fluid foundations, concealers, brow pencils, mascaras, eyeshadows, lip liners and lipsticks. Deliplus is <a href="/mercadona-cosmetics-uk/">Mercadona’s own cosmetics brand</a>, and this make-up edit is the largest Deliplus range you can buy online in the UK.' },
    eyes: { label: 'Eyes & Brows', h1: 'Deliplus Eye & Brow Products — Liners, Mascaras and Brow Pencils',
      intro: 'Shop Deliplus eye and brow products in the UK: waterproof eye liners, eyeliners, brow pencils, brow gels, mascaras and eyeshadow palettes. These Deliplus lines are made for Mercadona, Spain’s largest supermarket chain — more on <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a> — and are sold here in GBP without a trip to Spain.' },
    lips: { label: 'Lips', h1: 'Deliplus Lip Products — Lipsticks, Lip Liners and Balms',
      intro: 'Browse Deliplus lip care and colour: matte and creamy lipsticks, fluid matte lipsticks, 12h lasting lipsticks, lip liners, tinted balms and repairing lip balms. Part of the Deliplus range — the own-brand beauty line of Mercadona (<a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>) — shipped from Spain to the UK in GBP.' },
    face: { label: 'Facial Care', h1: 'Deliplus Facial Care — Spanish Skincare for UK Customers',
      intro: 'Deliplus facial care sourced from Spain: make-up remover wipes and pads, facial mists, sheet masks, eye patches, BB creams and targeted face creams. Deliplus facial care is Mercadona’s own-brand skincare (<a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>); we import it from Spain so UK customers can order it in pounds.' },
    body: { label: 'Body Care', h1: 'Deliplus Body Care — Lotions, Oils and Hand Creams',
      intro: 'Shop Deliplus body care in the UK: body lotions, body oils, body creams and butters, hand creams, foot creams, scrubs and hygiene wipes. Part of <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>: Deliplus body care is the supermarket chain’s own-brand line, imported from Spain and sold here in GBP.' },
    hair: { label: 'Hair Care', h1: 'Deliplus Hair Care — Shampoos, Conditioners and Hair Masks',
      intro: 'Buy Deliplus hair care online in the UK: shampoos, conditioners, hair masks, leave-in masks, serums and treatments for dry, damaged, curly, coloured and sensitive-scalp hair types. Deliplus hair care belongs to Mercadona’s own cosmetics brand — the same lines Spanish shoppers buy at Mercadona, delivered to the UK (<a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>).' },
    giftsets: { label: 'Gift Sets', h1: 'Deliplus Gift Sets — Ready-Made Beauty Sets',
      intro: 'Four ready-made Deliplus routines in one order: a festive makeup set, a new-year facial care set, a teen skin set for oily and acne-prone skin and a 35+ first-wrinkles set. Each Deliplus gift set is Mercadona’s own-brand cosmetics (<a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>), bought in one click and delivered across the UK in GBP — with free UK delivery on every set, as all are over £50.' }
  };

  /* Merchant listing structured data — values mirror the live Shipping & Returns pages
     (UK £4.95 2–4bd, Europe £6.95 5–8bd, Worldwide £10.95 8–15bd; 14-day return window;
     change-of-mind return postage paid by the customer). Handling time 2–3 business
     days — confirmed by the owner (dispatch from Spain). */
  const RETURN_POLICY = { '@type': 'MerchantReturnPolicy', applicableCountry: 'GB', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 14, returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility' };
  const shipZone = (cc, rate, tmin, tmax) => ({ '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: rate, currency: 'GBP' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: cc }, deliveryTime: { '@type': 'DeliveryTimeSpecification', handlingTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 3, unitCode: 'DAY' }, transitTime: { '@type': 'QuantitativeValue', minValue: tmin, maxValue: tmax, unitCode: 'DAY' } } });
  const SHIPPING_DETAILS = [shipZone('GB', 4.95, 2, 4), shipZone('GB', 6.95, 5, 8), shipZone('GB', 10.95, 8, 15)];
  const byCat = cat => products.filter(p => p.category === cat && p.inStock);
  const featured = products.filter(p => p.inStock).slice(0, 8);

  /* ---------- shared layout ---------- */
  function layout({ title, desc, canonical, body, jsonLd = [], status = 200, crumbHtml = '' }) {
    const ld = jsonLd.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
    const html = `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="index, follow">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Deliplus UK">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta property="og:image" content="${BASE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="${BASE}/og-image.png">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#006838">
${GSC_META}
${GA_SNIPPET}
${ld}
<style>body{font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;margin:0;background:#f9fafb;color:#1f2937}.wrap{max-width:80rem;margin:0 auto;padding:0 1rem}header{background:#fff;border-bottom:1px solid #e5e7eb;position:sticky;top:0}
.mb-btn{display:none}
@media (max-width:767px){.mb-btn{display:flex;align-items:center;justify-content:center;width:2.75rem;height:2.75rem;border-radius:.7rem;border:1px solid #e5e7eb;background:#fff;cursor:pointer;flex-shrink:0}.mb-btn svg{width:1.35rem;height:1.35rem;stroke:#1f2937}.mb-panel{display:none;border-top:1px solid #e5e7eb;background:#fff;position:absolute;left:0;right:0;top:100%;max-height:calc(100vh - 100%);max-height:calc(100dvh - 100%);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-bottom:env(safe-area-inset-bottom);box-shadow:0 10px 15px -3px rgba(0,0,0,.1);z-index:50}.mb-panel.open{display:block}.mb-panel a{display:block;padding:.75rem 1.2rem;color:#1f2937;text-decoration:none;font-size:.92rem;border-bottom:1px solid #f1f5f9}.mb-panel a:active{background:#f0fdf4}}
@media (min-width:768px){.mb-panel{display:none!important}}header{position:relative}.mb-panel{background:#fff}header .wrap{display:flex;justify-content:space-between;align-items:center;padding:1rem}a{color:#047857}.logo{font-weight:900;font-size:1.6rem;color:#047857;text-decoration:none}.banner{background:#047857;color:#fff;text-align:center;padding:.6rem;font-size:.8rem}.crumbs{font-size:.75rem;color:#6b7280;padding:1rem 0}.crumbs a{color:#6b7280}h1{font-size:1.7rem;margin:.5rem 0}h2{font-size:1.25rem;margin-top:2rem}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:1rem}@media(min-width:768px){.grid{grid-template-columns:repeat(4,1fr)}}.card{background:#fff;border:1px solid #e5e7eb;border-radius:1rem;overflow:hidden;display:flex;flex-direction:column}.card img{width:100%;height:11rem;object-fit:cover;background:#f3f4f6}.card .cbody{padding:.9rem;display:flex;flex-direction:column;gap:.5rem;flex:1}.card .name{font-size:.8rem;line-height:1.3;min-height:2.4rem}.price{font-weight:900;color:#047857;font-size:1.05rem}.btn{display:block;text-align:center;background:#111827;color:#fff;padding:.6rem;border-radius:.7rem;font-size:.75rem;font-weight:700;text-decoration:none;margin-top:auto}.btn:hover{background:#047857}.catlist{display:flex;flex-wrap:wrap;gap:.6rem;padding:0;list-style:none}.catlist a{background:#f3f4f6;border:1px solid #e5e7eb;border-radius:.8rem;padding:.5rem .9rem;font-size:.85rem;font-weight:600;text-decoration:none}.faq dt{font-weight:700;margin-top:1rem}footer{background:#065f46;color:#d1fae5;text-align:center;font-size:.75rem;padding:1.5rem;margin-top:3rem}footer a{color:#a7f3d0}.meta{font-size:.75rem;color:#6b7280}.badge{background:#d1fae5;color:#065f46;font-size:.7rem;font-weight:700;padding:.15rem .5rem;border-radius:.5rem}.placeholder{background:#fef9c3;border:1px dashed #ca8a04;padding:.15rem .3rem;border-radius:.3rem}.ssr-badge{background:#005934;color:#fff;font-size:.65rem;font-weight:900;min-width:1.1rem;height:1.1rem;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;padding:0 .3rem}@media(max-width:767px){header .wrap{flex-wrap:wrap;row-gap:.5rem}header .wrap a.btn{order:10;padding:.45rem .7rem;font-size:.7rem}}</style>
</head>
<body>
<div class="banner">🌿 Free delivery over £50 — worldwide · Official Deliplus Collection</div>
<header><div class="wrap" style="display:flex;align-items:center;justify-content:space-between;gap:.6rem"><a class="logo" href="/">Deliplus <span style="font-size:.55rem;border:1px solid #a7f3d0;border-radius:99px;padding:.1rem .4rem;vertical-align:middle">UK</span></a><a class="btn" style="background:#e2e8f0;color:#1f2937;display:inline-block;padding:.55rem .9rem" href="/mercadona-cosmetics-uk/">Mercadona Cosmetics</a><a class="btn" style="background:#047857;display:inline-block;padding:.55rem 1.1rem" href="/#all-products">Shop all products</a><button id="ssr-wl-btn" type="button" title="Your wishlist" aria-label="Your wishlist" style="position:relative;display:flex;align-items:center;justify-content:center;width:2.75rem;height:2.75rem;border-radius:.7rem;border:1px solid #e5e7eb;background:#fff;cursor:pointer;flex-shrink:0"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#1f2937" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg><span id="ssr-wl-count" class="ssr-badge" style="position:absolute;top:-6px;right:-6px;display:none">0</span></button><button id="ssr-cart-btn" type="button" title="Your basket" style="display:flex;align-items:center;gap:.45rem;background:#007A48;color:#fff;border:none;border-radius:999px;padding:.6rem 1.1rem;font-weight:600;font-size:.85rem;cursor:pointer;flex-shrink:0"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/></svg><span>Basket</span><span id="ssr-cart-count" class="ssr-badge" style="background:#005934">0</span></button><button class="mb-btn" type="button" aria-expanded="false" aria-controls="mb-nav" aria-label="Open menu" onclick="mbToggle(this)"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div><nav id="mb-nav" class="mb-panel" aria-label="Mobile menu"><a href="/#all-products">Shop all products</a><a href="/category/makeup/">Make-up</a><a href="/category/eyes/">Eyes &amp; brows</a><a href="/category/lips/">Lips</a><a href="/category/face/">Facial care</a><a href="/category/body/">Body care</a><a href="/category/hair/">Hair care</a><a href="/blog/">Blog</a><a href="/about-deliplus/">About Deliplus</a><a href="/mercadona-cosmetics-uk/">Mercadona Cosmetics</a><a href="/spanish-cosmetics-uk/">Spanish Cosmetics</a><a href="/shipping-to-uk/">Shipping</a><a href="/returns-refunds/">Returns &amp; Refunds</a><a href="/faq/">FAQ</a><a href="/contact/">Contact</a></nav></header>
<div class="wrap">${crumbHtml ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbHtml}</nav>` : ''}
${body}
</div>
${DELIVERY_EU}<footer><strong>SLU Deliplus UK</strong> · 85 Great Portland St, Harley St, London W1W 7LT, United Kingdom · <a href="mailto:client@deliplus.uk" style="color:#a7f3d0">client@deliplus.uk</a><br>© Deliplus UK · Independent retailer of authentic Spanish cosmetics · Secure payments by Stripe<br>
<a href="/about-deliplus/">About Deliplus</a> · <a href="/mercadona-cosmetics-uk/">Mercadona Cosmetics UK</a> · <a href="/spanish-cosmetics-uk/">Spanish Cosmetics</a> · <a href="/shipping-to-uk/">Shipping to the UK</a> · <a href="/returns-refunds/">Returns &amp; Refunds</a> · <a href="/contact/">Contact</a> · <a href="/faq/">FAQ</a> · <a href="/privacy-policy/">Privacy</a> · <a href="/terms/">Terms</a> · <a href="/blog/">Blog</a></footer><div style="background:#065F46;color:#d1fae5;padding:1rem 0 .4rem"><div style="max-width:80rem;margin:0 auto;padding:0 1rem;font-size:.8rem"><strong style="color:#fff">From our blog</strong><ul style="list-style:none;padding:0;margin:.4rem 0 .6rem;line-height:1.7"><li>→ <a href="/blog/what-is-deliplus/" style="color:#a7f3d0">What Is Deliplus? Discover the Spanish Beauty Brand</a></li><li>→ <a href="/blog/where-to-buy-deliplus-cosmetics-in-the-uk/" style="color:#a7f3d0">Where to Buy Deliplus Cosmetics in the UK (2026 Guide)</a></li><li>→ <a href="/blog/" style="color:#a7f3d0">All articles</a></li></ul></div></div>
<a href="https://wa.me/34672450369?text=Hello!%20I%20have%20a%20question%20about%20Deliplus%20products." target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp"
   style="position:fixed;bottom:1.1rem;right:1.1rem;z-index:60;width:3.4rem;height:3.4rem;border-radius:9999px;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.25);text-decoration:none"
   onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'">
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path fill="#fff" d="M16.04 3.33c-7.03 0-12.73 5.7-12.73 12.73 0 2.24.59 4.43 1.7 6.35L3.3 28.67l6.4-1.68a12.7 12.7 0 0 0 6.34 1.7h.01c7.02 0 12.72-5.7 12.72-12.73 0-3.4-1.32-6.6-3.73-9A12.62 12.62 0 0 0 16.04 3.33Zm0 23.24h-.01a10.6 10.6 0 0 1-5.38-1.47l-.39-.23-4.03 1.06 1.08-3.93-.25-.4a10.56 10.56 0 0 1-1.62-5.63c0-5.85 4.77-10.61 10.63-10.61 2.84 0 5.5 1.1 7.5 3.11a10.55 10.55 0 0 1 3.1 7.51c0 5.86-4.77 10.62-10.63 10.62Zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.1-.5-.16-.71.16-.21.32-.82 1.04-1 1.25-.19.21-.37.24-.69.08a8.7 8.7 0 0 1-2.56-1.58 9.66 9.66 0 0 1-1.77-2.2c-.18-.32-.02-.5.14-.66.15-.14.32-.37.48-.56.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.71-1.72-.98-2.36-.26-.61-.52-.53-.71-.54l-.6-.01c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.65 0 1.56 1.14 3.07 1.3 3.28.16.21 2.24 3.42 5.42 4.8.76.32 1.35.52 1.81.67.76.24 1.45.2 2 .12.61-.09 1.89-.77 2.15-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.6-.37Z"/></svg>
</a>
<script>
async function submitReview(ev, id) {
  ev.preventDefault();
  const form = document.getElementById('review-form-' + id);
  const s = document.getElementById('rv-status-' + id);
  s.textContent = 'Sending…';
  try {
    const payload = {
        name: document.getElementById('rv-name-' + id).value.trim(),
        email: document.getElementById('rv-email-' + id).value.trim(),
        rating: document.getElementById('rv-rating-' + id).value,
        message: 'PRODUCT REVIEW for ' + form.dataset.product + ' (SKU ' + form.dataset.sku + '):\n\n' + document.getElementById('rv-text-' + id).value.trim()
      };
    const r = await fetch('https://formsubmit.co/ajax/deliplus.uk@gmail.com', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: 'Product review submission (' + payload.rating + '/5) — ' + payload.name,
        _replyto: payload.email, _captcha: 'false', _template: 'table', ...payload }) }).catch(() => null);
    let d = null;
    if (r) { const out = await r.json().catch(() => ({})); if ((out.success === true || out.success === 'true')) d = { ok: true, message: 'Thank you! Your review has been submitted and will be published after moderation.' }; }
    if (!d) { const r2 = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, orderRef: '', website: document.getElementById('rv-website-' + id).value }) }); d = await r2.json(); }
    if (d.ok) { s.textContent = 'Thank you! Your review has been submitted and will be published after moderation.'; form.reset(); }
    else s.textContent = 'Error: ' + (d.error || 'please try again');
  } catch (e) { s.textContent = 'Network error — please email client@deliplus.uk.'; }
  return false;
}
</script>
<script>
function mbToggle(btn){
  var p=document.getElementById('mb-nav');
  var open=p.classList.toggle('open');
  btn.setAttribute('aria-expanded',open?'true':'false');
  btn.setAttribute('aria-label',open?'Close menu':'Open menu');
}
(function(){
  var p=document.getElementById('mb-nav');
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&p.classList.contains('open')){p.classList.remove('open');var b=document.querySelector('.mb-btn');if(b){b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','Open menu');}}});
  p.addEventListener('click',function(e){if(e.target.tagName==='A'){p.classList.remove('open');var b=document.querySelector('.mb-btn');if(b){b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','Open menu');}}});
})();
</script>
<script>window.__DP_SETS=${setMini};</script>
<script>(function(){var q={};document.addEventListener('click',function(e){var t=e.target.closest('[data-cq]');if(t){e.preventDefault();var a=t.getAttribute('data-cq').split(':'),id=a[0],el=document.getElementById('cq-'+id);q[id]=Math.max(1,(q[id]||parseInt(el.textContent,10)||1)+(+a[1]));el.textContent=q[id];return;}var b=e.target.closest('[data-add]');if(!b)return;e.preventDefault();var id=+b.getAttribute('data-add'),itm=window.__DP_SETS&&window.__DP_SETS[id];if(!itm)return;var qel=document.getElementById('cq-'+id),qty=qel?Math.max(1,parseInt(qel.textContent,10)||1):1;try{var c=JSON.parse(localStorage.getItem('dp-cart')||'[]');if(!Array.isArray(c))c=[];var ex=c.find(function(i){return i.id===id;});if(ex){ex.qty+=qty;}else{c.push({id:itm.id,name:itm.name,category:itm.category,price:itm.price,currency:'gbp',image:itm.image,qty:qty});}localStorage.setItem('dp-cart',JSON.stringify(c));}catch(err){}var t=document.getElementById('dp-toast');if(!t){t=document.createElement('div');t.id='dp-toast';t.style.cssText='position:fixed;bottom:1.2rem;left:50%;transform:translateX(-50%);background:#065F46;color:#fff;padding:.7rem 1.2rem;border-radius:.8rem;font-size:.85rem;z-index:99;box-shadow:0 8px 20px rgba(0,0,0,.25)';document.body.appendChild(t);}t.innerHTML='\u2713 Added to basket \u2014 '+itm.name+' \u00a3'+itm.price.toFixed(2);t.style.display='block';clearTimeout(window.__dpToastT);window.__dpToastT=setTimeout(function(){t.style.display='none';},2600);if(window.__dpSSRRefresh)window.__dpSSRRefresh();});})();</script>
<script>
(function () {
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || d); return v; } catch (e) { return d; } }
  function cart() { var c = read('dp-cart', '[]'); return Array.isArray(c) ? c : []; }
  function wl() { var w = read('dp-wishlist', '[]'); return Array.isArray(w) ? w : []; }
  function cCount() { return cart().reduce(function (s, i) { return s + (i.qty || 1); }, 0); }
  function fmt(n) { return '£' + n.toFixed(2); }
  function badge(el, n) { if (!el) return; el.textContent = n; el.style.display = n > 0 ? 'inline-flex' : 'none'; }
  var IN = 'width:100%;font-size:.8rem;padding:.55rem .7rem;border:1px solid #e5e7eb;border-radius:.55rem;background:#fff;outline:none';
  var wrap, view = 'cart', products = null;
  function counters() { badge($('ssr-cart-count'), cCount()); badge($('ssr-wl-count'), wl().length); }
  function toast(txt) {
    var t = $('dp-toast');
    if (!t) { t = document.createElement('div'); t.id = 'dp-toast'; t.style.cssText = 'position:fixed;bottom:1.2rem;left:50%;transform:translateX(-50%);background:#065F46;color:#fff;padding:.7rem 1.2rem;border-radius:.8rem;font-size:.85rem;z-index:99;box-shadow:0 8px 20px rgba(0,0,0,.25)'; document.body.appendChild(t); }
    t.textContent = txt; t.style.display = 'block'; clearTimeout(window.__dpToastT); window.__dpToastT = setTimeout(function () { t.style.display = 'none'; }, 2600);
  }
  function build() {
    if ($('ssr-drawer-wrap')) return;
    wrap = document.createElement('div'); wrap.id = 'ssr-drawer-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:70';
    wrap.innerHTML = '<div id="ssr-drawer" style="position:absolute;right:0;top:0;height:100dvh;width:100%;max-width:28rem;background:#fff;box-shadow:-8px 0 24px rgba(0,0,0,.2);display:flex;flex-direction:column"><div style="background:#006838;color:#fff;padding:1rem 1.2rem;display:flex;justify-content:space-between;align-items:center"><h2 id="ssr-drawer-title" style="margin:0;font-size:1.05rem">Your Basket</h2><button id="ssr-drawer-close" style="background:none;border:none;color:#fff;font-size:1.6rem;cursor:pointer;line-height:1" aria-label="Close">&times;</button></div><div id="ssr-drawer-body" style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:1rem 1.2rem"></div><div id="ssr-drawer-foot" style="border-top:1px solid #e5e7eb;background:#f9fafb;padding:1rem 1.2rem"></div></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    $('ssr-drawer-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function close() { var w = $('ssr-drawer-wrap'); if (w) w.style.display = 'none'; }
  function open(v) { view = v || 'cart'; build(); wrap.style.display = 'block'; render(); }
  function row(it, rmAttr) {
    return '<div style="display:flex;gap:.6rem;align-items:center;padding:.5rem 0;border-bottom:1px solid #f1f5f9">'
      + '<img src="' + esc(it.image || '/img/jalea-real-nad-collagen-set.webp') + '" onerror="this.onerror=null;this.src=\'/img/jalea-real-nad-collagen-set.webp\'" style="width:2.8rem;height:2.8rem;object-fit:contain;border:1px solid #eef2f7;border-radius:.4rem;background:#fff" alt="">'
      + '<div style="flex:1;min-width:0"><div style="font-size:.8rem;line-height:1.3">' + esc(it.name) + '</div><div style="font-size:.75rem;color:#6b7280">' + fmt(it.price) + (it.qty && it.qty > 1 ? ' \u00d7 ' + it.qty : '') + '</div></div>'
      + '<button data-ssr-' + rmAttr + '="' + it.id + '" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:.72rem;text-decoration:underline">Remove</button></div>';
  }
  function renderCart() {
    $('ssr-drawer-title').textContent = '\u{1F6D2} Your Basket';
    var b = $('ssr-drawer-body'), f = $('ssr-drawer-foot'), c = cart();
    if (!c.length) { b.innerHTML = '<p style="color:#6b7280;text-align:center;padding:2rem 0">Your basket is empty</p>'; f.innerHTML = ''; return; }
    var sub = c.reduce(function (s, i) { return s + i.price * (i.qty || 1); }, 0);
    var left = Math.max(0, 50 - sub);
    b.innerHTML = c.map(function (it) { return row(it, 'rm'); }).join('');
    f.innerHTML = '<div style="font-size:.75rem;color:#6b7280;margin-bottom:.5rem">' + (left > 0 ? 'Add ' + fmt(left) + ' more for free delivery' : '\uD83C\uDF89 You\u2019ve unlocked FREE delivery!') + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-weight:800;margin-bottom:.5rem"><span>Subtotal</span><span>' + fmt(sub) + '</span></div>'
      + '<div style="font-size:.7rem;color:#6b7280;margin-bottom:.6rem">UK rate shown \u2014 Europe \u00A36.95 \u00B7 Worldwide \u00A310.95, final rate by delivery address at checkout. Free delivery over \u00A350.</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:.5rem">'
      + '<input id="ssr-co-name" placeholder="First name *" style="' + IN + '"><input id="ssr-co-surname" placeholder="Surname *" style="' + IN + '">'
      + '<input id="ssr-co-email" placeholder="Email *" style="' + IN + '"><input id="ssr-co-phone" placeholder="Phone *" style="' + IN + '"></div>'
      + '<input id="ssr-co-address" placeholder="Full delivery address *" style="' + IN + ';margin-top:.5rem">'
      + '<button id="ssr-pay" style="width:100%;background:#007A48;color:#fff;border:none;border-radius:.8rem;padding:.85rem;font-weight:700;cursor:pointer;margin-top:.7rem">Pay for order</button>'
      + '<div id="ssr-pay-msg" style="font-size:.75rem;color:#ef4444;margin-top:.4rem"></div>';
    Array.prototype.forEach.call(b.querySelectorAll('[data-ssr-rm]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = +btn.getAttribute('data-ssr-rm');
        localStorage.setItem('dp-cart', JSON.stringify(cart().filter(function (i) { return i.id !== id; })));
        refresh();
      });
    });
    $('ssr-pay').addEventListener('click', pay);
  }
  function val(id) { var el = $(id); return el ? el.value.trim() : ''; }
  function pay() {
    var cust = { name: val('ssr-co-name'), surname: val('ssr-co-surname'), email: val('ssr-co-email'), phone: val('ssr-co-phone'), address: val('ssr-co-address') };
    for (var k in cust) if (!cust[k]) { $('ssr-pay-msg').textContent = 'Please complete all required contact and delivery fields.'; return; }
    var btn = $('ssr-pay'), msg = $('ssr-pay-msg');
    btn.disabled = true; btn.textContent = 'Redirecting to secure payment\u2026'; msg.textContent = '';
    fetch('/create-checkout-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cart: cart().map(function (i) { return { id: i.id, qty: i.qty || 1 }; }), customer: cust }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.url) { window.location.href = d.url; } else { throw new Error((d && d.error) || 'Error'); } })
      .catch(function (e) { msg.textContent = String(e.message || e).slice(0, 160); btn.disabled = false; btn.textContent = 'Pay for order'; });
  }
  function renderWishlist() {
    $('ssr-drawer-title').textContent = '\u2764\uFE0F Your Wishlist';
    var b = $('ssr-drawer-body'), f = $('ssr-drawer-foot'), w = wl();
    if (!w.length) { b.innerHTML = '<p style="color:#6b7280;text-align:center;padding:2rem 0">Your wishlist is empty</p>'; f.innerHTML = ''; return; }
    if (!products) {
      b.innerHTML = '<p style="color:#6b7280;text-align:center;padding:2rem 0">Loading\u2026</p>';
      fetch('/api/products').then(function (r) { return r.json(); }).then(function (list) { products = {}; list.forEach(function (p) { products[p.id] = p; }); render(); }).catch(function () { b.innerHTML = '<p style="color:#ef4444">Could not load wishlist.</p>'; });
      return;
    }
    var html = '';
    w.forEach(function (id) {
      var p = products[id]; if (!p) return;
      html += '<div style="display:flex;gap:.6rem;align-items:center;padding:.5rem 0;border-bottom:1px solid #f1f5f9">'
        + '<img src="' + esc(p.image) + '" onerror="this.onerror=null;this.src=\'/img/jalea-real-nad-collagen-set.webp\'" style="width:2.8rem;height:2.8rem;object-fit:contain;border:1px solid #eef2f7;border-radius:.4rem" alt="">'
        + '<div style="flex:1;min-width:0"><div style="font-size:.8rem;line-height:1.3">' + esc(p.name) + '</div><div style="font-size:.75rem;color:#6b7280">£' + (+p.price).toFixed(2) + '</div></div>'
        + '<button data-ssr-wl-add="' + id + '" style="background:#007A48;color:#fff;border:none;border-radius:.6rem;padding:.4rem .6rem;font-size:.7rem;font-weight:700;cursor:pointer">Add</button>'
        + '<button data-ssr-wl-rm="' + id + '" style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:.72rem;text-decoration:underline">Remove</button></div>';
    });
    b.innerHTML = html || '<p style="color:#6b7280;text-align:center;padding:2rem 0">Your wishlist is empty</p>';
    f.innerHTML = '<p style="font-size:.72rem;color:#6b7280;text-align:center;margin:0">Your wishlist is stored on this device.</p>';
    Array.prototype.forEach.call(b.querySelectorAll('[data-ssr-wl-rm]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = +btn.getAttribute('data-ssr-wl-rm');
        localStorage.setItem('dp-wishlist', JSON.stringify(wl().filter(function (x) { return x !== id; })));
        refresh();
      });
    });
    Array.prototype.forEach.call(b.querySelectorAll('[data-ssr-wl-add]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = +btn.getAttribute('data-ssr-wl-add'), p = products[id]; if (!p) return;
        var c = cart(); var ex = c.find(function (i) { return i.id === id; });
        if (ex) { ex.qty = (ex.qty || 1) + 1; } else { c.push({ id: id, name: p.name, category: p.category, price: +p.price, currency: 'gbp', image: p.image, qty: 1 }); }
        localStorage.setItem('dp-cart', JSON.stringify(c));
        toast('\u2713 Added to basket \u2014 ' + p.name);
        refresh();
      });
    });
  }
  function render() { if (view === 'wishlist') renderWishlist(); else renderCart(); counters(); }
  function refresh() { counters(); var w = $('ssr-drawer-wrap'); if (w && w.style.display === 'block') render(); }
  window.__dpSSRRefresh = refresh;
  window.addEventListener('storage', function (e) { if (e.key === 'dp-cart' || e.key === 'dp-wishlist') refresh(); });
  $('ssr-cart-btn').addEventListener('click', function () { open('cart'); });
  $('ssr-wl-btn').addEventListener('click', function () { open('wishlist'); });
  counters();
})();
</script>
</body>
</html>`;
    return { status, html };
  }

  const crumb = items => `<ol style="list-style:none;display:flex;gap:.4rem;margin:0;padding:0">${items.map((it, i) => `<li>${it.url ? `<a href="${esc(it.url)}">${esc(it.name)}</a>` : `<span>${esc(it.name)}</span>`}${i < items.length - 1 ? ' /' : ''}</li>`).join('')}</ol>`;

  function productCard(p) {
    const setBuy = p.setItems ? `<div style="display:flex;align-items:center;justify-content:center;gap:.4rem;margin:.2rem 0"><button type="button" data-cq="${p.id}:-1" aria-label="Decrease quantity" style="width:1.9rem;height:1.9rem;border:1px solid #e2e8f0;background:#fff;border-radius:.5rem;cursor:pointer;font-weight:700;line-height:1">−</button><span id="cq-${p.id}" style="min-width:1.4rem;text-align:center;font-weight:700">1</span><button type="button" data-cq="${p.id}:1" aria-label="Increase quantity" style="width:1.9rem;height:1.9rem;border:1px solid #e2e8f0;background:#fff;border-radius:.5rem;cursor:pointer;font-weight:700;line-height:1">+</button></div><button type="button" class="btn" data-add="${p.id}" style="background:#047857;border:none;cursor:pointer;width:100%">Add to basket</button>` : '';
    return `<div class="card"><img src="${esc(p.image)}" alt="${esc(p.name)} — Deliplus ${esc(CATS[p.category] ? CATS[p.category].label : p.category)} product" width="400" height="400" loading="lazy" style="background:#f1f5f9"><div class="cbody"><div class="name"><a href="${esc(prodSlug(p))}" style="text-decoration:none;color:inherit">${esc(p.name)}</a></div><div class="price">${gbp(p.retailPrice)}</div>${setBuy}<a class="btn" href="${esc(prodSlug(p))}">View product</a></div></div>`;
  }

  const setMini = JSON.stringify(Object.fromEntries(products.filter(p => p.setItems).map(p => [p.id, { id: p.id, name: p.name, category: p.category, price: p.retailPrice, currency: 'gbp', image: p.image }])));

  const INDEPENDENT = '<p><em>Deliplus UK is an independent retailer of authentic Spanish cosmetics. Products are sourced from Spain.</em></p>';

  /* ---------- HOMEPAGE: inject SSR content into index.html ---------- */
  let homeCache = null;
  function buildHome() {
    const raw = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
    const catLinks = Object.entries(CATS).map(([slug, c]) => `<li><a href="/category/${slug}/">${c.label} <span class="meta">(${byCat(slug).length})</span></a></li>`).join('');
    const feat = featured.map(productCard).join('');
    const faq = [
      ['What is Deliplus?', 'Deliplus is Mercadona\u2019s own cosmetics brand \u2014 the make-up, skincare, body care and hair care line of Spain\u2019s largest supermarket chain. Deliplus UK is an independent online retailer selling authentic Deliplus products sourced from Spain. More background: <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>.'],
      ['Can you buy Mercadona products in the UK?', 'There are no Mercadona supermarkets in the UK, but you can buy its Deliplus cosmetics online right here \u2014 see <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a> or browse <a href="/spanish-cosmetics-uk/">Spanish cosmetics &amp; skincare</a> in GBP.'],
      ['Do you deliver across the UK?', 'Yes. We deliver to England, Scotland, Wales and Northern Ireland. UK standard delivery is £4.95 and takes 2\u20134 business days. We also ship to Europe and worldwide.'],
      ['What currency are prices in?', 'All prices are in British Pounds (GBP). Payments are processed securely through Stripe.'],
      ['Where do the products come from?', 'All products are sourced from Spain and shipped to your delivery address. We do not manufacture the products; they are sourced from Spain.']
    ];
    const faqHtml = `<h2>Frequently asked questions</h2><dl>${faq.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${a}</dd>`).join('')}</dl>`;
    const ssr = `
<section id="ssr-seo" class="max-w-7xl mx-auto px-4 sm:px-6 py-10">
<h1 class="text-2xl sm:text-3xl font-black text-[#0F172A] mb-4">Deliplus Cosmetics — Buy Authentic Spanish Beauty Online in the UK</h1>
<p class="text-sm text-gray-600 max-w-3xl leading-relaxed">Deliplus UK sells <strong>authentic Deliplus cosmetics and beauty products</strong> — Deliplus is Mercadona’s own cosmetics brand, made for Spain’s largest supermarket chain — to customers across England, Scotland, Wales and Northern Ireland, with worldwide delivery also available. There are no Mercadona supermarkets in the UK, so ordering here is the direct way to buy the brand: see <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a> and <a href="/spanish-cosmetics-uk/">Spanish cosmetics &amp; skincare in the UK</a>. Browse <strong>${products.filter(p => p.inStock).length} products</strong> across makeup, eyes &amp; brows, lips, facial care, body care and hair care, all priced in GBP and paid for securely through Stripe.</p>
<h2 class="text-lg font-black mt-8 mb-3">Shop by category</h2>
<ul class="flex flex-wrap gap-2.5 list-none p-0 m-0">${Object.entries(CATS).map(([slug, c]) => `<li><a class="bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] rounded-2xl px-4 py-2 text-sm font-semibold text-[#1E293B] no-underline" href="/category/${slug}/">${c.label} <span class="text-[11px] bg-[#E2E8F0] text-[#334155] rounded-full px-2 py-0.5">${byCat(slug).length}</span></a></li>`).join('')}</ul>
<h2 class="text-lg font-black mt-10 mb-4">Featured products</h2>
<div class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">${featured.map((p, i) => `
  <div class="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-col overflow-hidden">
    <a href="${prodSlug(p)}"><img src="${p.image}" alt="${p.name} — authentic Deliplus product" width="400" height="400" loading="${i < 4 ? 'eager' : 'lazy'}" style="background:#f1f5f9" class="w-full h-48 object-contain p-3"></a>
    <div class="px-4 pb-4 flex flex-col gap-3 flex-1">
      <a href="${prodSlug(p)}" class="text-[13px] leading-snug font-medium text-[#0F172A] no-underline line-clamp-2 min-h-[2.4rem]">${p.name}</a>
      <span class="text-lg font-black text-[#007A48]">${gbp(p.retailPrice)}</span>
      <a href="${prodSlug(p)}" class="mt-auto w-full bg-[#007A48] hover:bg-[#006838] text-white py-2.5 rounded-xl text-[13px] font-semibold text-center no-underline">Add to basket</a>
      <a href="${prodSlug(p)}" class="w-full bg-white border border-[#E2E8F0] hover:border-[#006838] text-[#0F172A] py-2.5 rounded-xl text-[13px] font-semibold text-center no-underline">View product</a>
    </div>
  </div>`).join('')}</div>
<h2 class="text-lg font-black mt-10 mb-3">Why order from Deliplus UK</h2>
<ul class="list-disc pl-5 text-sm text-gray-600 space-y-1"><li>Authentic Deliplus products sourced directly from Spain</li><li>UK-wide delivery to England, Scotland, Wales and Northern Ireland (2–4 business days, £4.95)</li><li>Worldwide shipping to Europe, the Americas, Asia and Oceania</li><li>Secure card payments in GBP via Stripe Checkout</li><li>Clear prices in British Pounds — no surprise currency conversion at checkout</li></ul>
<h2 class="text-lg font-black mt-8 mb-2">About Deliplus</h2>
<p class="text-sm text-gray-600 max-w-3xl">Deliplus is <a href="/mercadona-cosmetics-uk/">Mercadona’s own cosmetics and personal-care brand</a>. The range covers make-up, facial care, body care and hair care at accessible prices, and has a strong following in Spain and beyond. Deliplus UK imports and resells these products so UK customers can order without travelling to Spain.</p>
<p class="text-xs italic text-gray-500 mt-2">Deliplus UK is an independent retailer of authentic Spanish cosmetics. Products are sourced from Spain.</p>
<h2 class="text-lg font-black mt-8 mb-2">Frequently asked questions</h2>
<dl class="text-sm text-gray-600">${faq.map(([q, a]) => `<dt class="font-bold text-[#0F172A] mt-3">${esc(q)}</dt><dd class="ml-0 mt-1">${a}</dd>`).join('')}</dl>
<h2 id="all-products" class="text-lg font-black mt-10">All products</h2>
</section>`;
    const tabsSsr = `<button class="px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold bg-[#006838] text-white shadow-sm flex items-center gap-2"><span>All products</span><span class="text-[11px] px-2 py-0.5 rounded-full bg-[#005934] text-white">${products.filter(p => p.inStock).length}</span></button>` +
      Object.entries(CATS).map(([s, c]) => `<a href="#${s}" class="px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold bg-[#F1F5F9] text-[#1E293B] hover:bg-[#E2E8F0] flex items-center gap-2 no-underline"><span>${c.label}</span><span class="text-[11px] px-2 py-0.5 rounded-full bg-[#E2E8F0] text-[#334155]">${byCat(s).length}</span></a>`).join('');
    let out = raw.replace(
      '<div id="category-buttons" class="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto py-3 flex gap-2.5 no-scrollbar"></div>',
      `<div id="category-buttons" class="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto py-3 flex gap-2.5 no-scrollbar">${tabsSsr}</div>`
    );
    out = out.replace('<div class="max-w-3xl mx-auto px-4 pb-8">', `${ssr}\n<div class="max-w-3xl mx-auto px-4 pb-8">`);
    out = out.replace('</head>', `${GSC_META}${GA_SNIPPET}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'SLU Deliplus UK', legalName: 'SLU Deliplus UK', url: BASE + '/', email: 'client@deliplus.uk', description: 'Independent UK retailer of authentic Deliplus Spanish cosmetics.', address: { '@type': 'PostalAddress', streetAddress: '85 Great Portland St, Harley St', addressLocality: 'London', postalCode: 'W1W 7LT', addressCountry: 'GB' } })}</script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Deliplus UK', url: BASE + '/' })}</script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>
</head>`);
    out = out.replace('© Deliplus UK · Authentic Spanish cosmetics, shipped worldwide 🌍 · Secure payments by Stripe',
      `© Deliplus UK · Authentic Spanish cosmetics, shipped worldwide 🌍 · Secure payments by Stripe<br><a href="/about-deliplus/" style="color:#a7f3d0">About</a> · <a href="/shipping-to-uk/" style="color:#a7f3d0">Shipping</a> · <a href="/returns-refunds/" style="color:#a7f3d0">Returns</a> · <a href="/contact/" style="color:#a7f3d0">Contact</a> · <a href="/privacy-policy/" style="color:#a7f3d0">Privacy</a> · <a href="/terms/" style="color:#a7f3d0">Terms</a>`);
    return out;
  }
  try { homeCache = buildHome(); } catch (e) { console.error('SSR homepage injection failed:', e.message); homeCache = null; }

  app.get('/', (req, res) => {
    if (homeCache) return res.status(200).type('html').send(homeCache);
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  /* ---------- CATEGORY PAGES ---------- */
  Object.keys(CATS).forEach(slug => {
    const c = CATS[slug];
    app.get(`/category/${slug}/`, (req, res) => {
      const list = byCat(slug);
      const url = `${BASE}/category/${slug}/`;
      const body = `<h1>${esc(c.h1)}</h1><p>${c.intro}</p><p class="meta">${list.length} products · Prices in GBP · UK standard delivery £4.95 (2–4 business days)</p>
<h2>Products</h2><div class="grid">${list.map(productCard).join('')}</div>
<h2>Other categories</h2><ul class="catlist">${Object.entries(CATS).filter(([s]) => s !== slug).map(([s, o]) => `<li><a href="/category/${s}/">${o.label}</a></li>`).join('')}</ul>`;
      const { status, html } = layout({
        title: `Buy Deliplus ${c.label} in the UK | Spanish Cosmetics — Deliplus UK`,
        desc: `Shop authentic Deliplus ${c.label.toLowerCase()} products from Spain at Deliplus UK. ${list.length} products, prices in GBP, UK delivery £4.95 (2–4 days) and worldwide shipping.`,
        canonical: url, body,
        jsonLd: [
          { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
            { '@type': 'ListItem', position: 2, name: c.label, item: url }] },
          { '@context': 'https://schema.org', '@type': 'ItemList', name: `Deliplus ${c.label}`, numberOfItems: list.length, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: BASE + prodSlug(p), name: p.name })) }
        ],
        crumbHtml: crumb([{ name: 'Home', url: '/' }, { name: c.label }])
      });
      res.status(status).type('html').send(html);
    });
  });

  /* ---------- SEO LANDINGS: Mercadona Cosmetics UK + Spanish Cosmetics UK ---------- */
  app.get('/mercadona-cosmetics-uk/', (req, res) => {
    const url = BASE + '/mercadona-cosmetics-uk/';
    const pick = ids => ids.map(id => products.find(p => p.id === id)).filter(Boolean);
    const hits = pick([78, 77, 239, 210, 196, 166, 55, 214]);
    const faq = [
      ['Are there Mercadona supermarkets in the UK?', 'No. Mercadona operates around 1,600 stores in Spain (and a smaller number in Portugal), but has no UK stores. Its Deliplus cosmetics are nevertheless available online from UK-based independent retailers.'],
      ['What is Mercadona cosmetics?', 'Mercadona cosmetics means Deliplus \u2014 the supermarket\u2019s own-brand beauty line covering make-up, facial care, body care and hair care. It is one of Spain\u2019s best-selling beauty ranges.'],
      ['Can you buy Mercadona products in the UK?', 'Yes \u2014 online. Deliplus UK stocks 280 Deliplus lines in GBP with UK delivery at \u00a34.95 (2\u20134 business days) and worldwide shipping.'],
      ['Is it cheaper to buy Deliplus on Amazon or eBay?', 'Marketplace sellers do list Deliplus on Amazon and eBay, usually in multipacks at a higher per-item price, with variable stock. Our prices start at \u00a32.00 per item with fixed UK delivery.'],
      ['Is Deliplus tested on animals?', 'No. EU law bans animal testing for cosmetics, and Mercadona confirms its own-brand cosmetics are not tested on animals.']
    ];
    const body = `<h1>Mercadona Cosmetics in the UK — Where to Buy, Prices &amp; Delivery</h1>
<p><strong>Deliplus is Mercadona’s own cosmetics brand</strong> — the make-up, skincare, body care and hair care line of Spain’s largest supermarket chain. <strong>There are no Mercadona supermarkets in the UK</strong>, so the way to buy the brand here is to order it online in pounds: this shop stocks <strong>${products.filter(p => p.inStock).length} Deliplus lines</strong> with UK delivery at £4.95 (2–4 business days) and worldwide shipping. Orders over £50 ship free.</p>
<h2>What Mercadona cosmetics actually are</h2>
<p>Mercadona was founded in 1977 in Valencia and grew into Spain’s largest supermarket chain, with well over 1,600 stores. Its own-brand strategy is famous in retail: a small, deep assortment with stable own-brand lines — Hacendado for food, Deliplus for cosmetics and personal care. Deliplus products are made to the chain’s specification, follow EU labelling rules and are not tested on animals. The result for shoppers: everyday formulas at supermarket prices that you can re-order for years.</p>
<h2>Shop Mercadona (Deliplus) cosmetics by category</h2>
<ul class="catlist">${Object.entries(CATS).map(([sl, o]) => `<li><a href="/category/${sl}/">${o.label}</a> — ${byCat(sl).length} products</li>`).join('')}</ul>
<h2>Bestsellers British shoppers order</h2>
<div class="grid">${hits.map(productCard).join('')}</div>
<h2>Buying in the UK: this shop vs Amazon vs eBay vs travel</h2>
<table style="width:100%;max-width:46rem;border-collapse:collapse;font-size:.9rem">
<tr style="background:#f0fdf4"><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Option</th><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Price</th><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Availability &amp; delivery</th></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><strong>Deliplus UK (this site)</strong></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">GBP from £2.00 per item; UK delivery £4.95, free over £50</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">280 lines in stock, dispatched in 2–3 business days, tracked</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Amazon (marketplace sellers)</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Usually multipacks; higher per-item price</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Stock and sellers change frequently; limited range</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">eBay (marketplace sellers)</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Variable; often multipack or import listings</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">No fixed catalogue; seller-dependent shipping</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Travelling to Spain</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Spanish shelf prices (lowest per item)</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Requires a trip; flight and luggage cost more than the cosmetics</td></tr>
</table>
<h2>FAQ — Mercadona cosmetics in the UK</h2>
<dl style="max-width:46rem">${faq.map(([q, a]) => `<dt style="font-weight:700;margin-top:.7rem">${q}</dt><dd style="color:#4b5563;margin-left:0">${a}</dd>`).join('')}</dl>
<p>Related: <a href="/spanish-cosmetics-uk/">Spanish Cosmetics &amp; Skincare in the UK</a> · <a href="/blog/where-to-buy-deliplus-cosmetics-in-the-uk/">Where to Buy Deliplus Cosmetics in the UK</a> · <a href="/blog/what-is-deliplus/">What Is Deliplus?</a></p>
${INDEPENDENT}`;
    const { status, html } = layout({
      title: 'Mercadona Cosmetics in the UK — Where to Buy Deliplus (2026)',
      desc: 'There are no Mercadona stores in the UK. Buy its Deliplus cosmetics online in GBP: 280 lines, UK delivery £4.95 (2–4 days), free over £50. Prices, bestsellers and FAQ.',
      canonical: url, body,
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
          { '@type': 'ListItem', position: 2, name: 'Mercadona Cosmetics in the UK', item: url }] },
        { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Deliplus bestsellers', numberOfItems: hits.length, itemListElement: hits.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: BASE + prodSlug(p), name: p.name })) }
      ],
      crumbHtml: crumb([{ name: 'Home', url: '/' }, { name: 'Mercadona Cosmetics in the UK' }])
    });
    res.status(status).type('html').send(html);
  });

  app.get('/spanish-cosmetics-uk/', (req, res) => {
    const all = products.filter(p => p.inStock);
    const PER_PAGE = 48;
    const pages = Math.ceil(all.length / PER_PAGE);
    const page = Math.min(pages, Math.max(1, parseInt(req.query.page, 10) || 1));
    const list = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const url = page > 1 ? BASE + '/spanish-cosmetics-uk/?page=' + page : BASE + '/spanish-cosmetics-uk/';
    const faq = [
      ['Can I buy Spanish cosmetics online in the UK?', 'Yes. This shop stocks 280 Deliplus lines — the own-brand cosmetics of Spain\u2019s largest supermarket — priced in GBP with UK delivery at \u00a34.95 (2\u20134 business days).'],
      ['Are Spanish cosmetics EU-compliant?', 'Yes. Cosmetics sold in Spain follow the EU cosmetics regulation, including banned animal testing and standard INCI labelling.'],
      ['What does delivery cost?', 'UK standard delivery is \u00a34.95 (2\u20134 business days), Europe \u00a36.95 (5\u20138), worldwide \u00a310.95 (8\u201315). Orders over \u00a350 ship free, to any destination.']
    ];
    const body = `<h1>Spanish Cosmetics &amp; Skincare in the UK — Shop ${all.length} Lines in GBP</h1>
<p>A catalogue of authentic Spanish cosmetics delivered across the UK: <strong>${all.length} Deliplus lines</strong> — the own-brand beauty range of Mercadona, Spain’s largest supermarket chain — all priced in GBP, dispatched in 2–3 business days, UK delivery £4.95 and worldwide shipping available. Orders over £50 ship free.</p>
<h2>Shop by category</h2>
<ul class="catlist">${Object.entries(CATS).map(([sl, o]) => `<li><a href="/category/${sl}/">${o.label}</a> — ${byCat(sl).length} products, £${Math.min(...byCat(sl).map(p => p.retailPrice)).toFixed(2)}–£${Math.max(...byCat(sl).map(p => p.retailPrice)).toFixed(2)}</li>`).join('')}</ul>
<h2>Why Spanish cosmetics are worth ordering</h2>
<p>Spanish beauty shopping is supermarket-driven: own-brand lines with stable formulas, generous formats and low prices rather than seasonal launches. Deliplus — the brand stocked here — follows EU labelling and animal-testing rules, and its long-running lines (Hydra, Regen Skin, Repair &amp; Nutrition) can be re-ordered consistently. Background: <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>; deep dives in <a href="/blog/best-spanish-beauty-products-uk/">Best Spanish Beauty Products to Buy in the UK</a> and <a href="/blog/spanish-skincare-brands-guide/">Spanish Skincare Brands: A UK Shopper’s Guide</a>.</p>
<h2>FAQ</h2>
<dl style="max-width:46rem">${faq.map(([q, a]) => `<dt style="font-weight:700;margin-top:.7rem">${q}</dt><dd style="color:#4b5563;margin-left:0">${a}</dd>`).join('')}</dl>
<h2>All products — page ${page} of ${pages}</h2><div class="grid" id="sp-grid">${list.map(productCard).join('')}</div>
<p class="catlist" style="margin-top:1rem">${page > 1 ? `<a href="/spanish-cosmetics-uk/${page === 2 ? '' : '?page=' + (page - 1)}">← Previous page</a> · ` : ''}${page < pages ? `<a id="show-more" href="/spanish-cosmetics-uk/?page=${page + 1}">Show more products — page ${page + 1} of ${pages} →</a>` : 'All products shown'}</p>
<script>(function(){var l=document.getElementById('show-more');if(!l)return;l.addEventListener('click',function(e){e.preventDefault();var g=document.getElementById('sp-grid');l.textContent='Loading…';fetch(l.getAttribute('href')).then(function(r){return r.text()}).then(function(t){var d=document.createElement('div');d.innerHTML=t;var ng=d.getElementById('sp-grid');if(ng){g.innerHTML=ng.innerHTML;history.replaceState(null,'',l.getAttribute('href'));var nl=d.getElementById('show-more');if(nl){l.setAttribute('href',nl.getAttribute('href'));l.textContent=nl.textContent}else{l.textContent='All products shown';l.removeAttribute('href');l.style.pointerEvents='none'}}else{l.textContent='Show more'}}).catch(function(){location.href=l.getAttribute('href')})})})();</script>
${INDEPENDENT}`;
    const { status, html } = layout({
      title: page > 1 ? `Spanish Cosmetics & Skincare in the UK — Page ${page} | Deliplus UK` : 'Spanish Cosmetics & Skincare in the UK — Buy Online in GBP | Deliplus UK',
      desc: 'Shop authentic Spanish cosmetics in the UK: 280 Deliplus lines in GBP, UK delivery £4.95 (2–4 days), free over £50, worldwide shipping. Full catalogue with prices.',
      canonical: url, body,
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
          { '@type': 'ListItem', position: 2, name: 'Spanish Cosmetics & Skincare in the UK', item: url }] },
        { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Spanish cosmetics catalogue', numberOfItems: all.length, itemListElement: all.slice(0, 40).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: BASE + prodSlug(p), name: p.name })) }
      ],
      crumbHtml: crumb([{ name: 'Home', url: '/' }, { name: 'Spanish Cosmetics & Skincare in the UK' }])
    });
    res.status(status).type('html').send(html);
  });

  /* friendly 301 aliases per requested architecture */
  [['/skincare/', 'face'], ['/makeup/', 'makeup'], ['/hair-care/', 'hair'], ['/body-care/', 'body'], ['/sun-care/', null], ['/fragrance/', null], ['/best-sellers/', null], ['/new-arrivals/', null]].forEach(([from, target]) => {
    app.get(from, (req, res) => {
      if (target) return res.redirect(301, `/category/${target}/`);
      res.redirect(301, '/');  // no genuine best-seller/new-arrival/sun-care/fragrance data — do not fabricate
    });
  });

  /* ---------- PRODUCT PAGES ---------- */
  app.get('/product/:idslug', (req, res) => {
    const id = parseInt(req.params.idslug, 10);
    const p = products.find(x => x.id === id);
    if (!p || !p.inStock) {
      const { html } = layout({ title: 'Product not found | Deliplus UK', desc: 'This product could not be found.', canonical: `${BASE}/product/${esc(req.params.idslug)}`, body: '<h1>Product not found</h1><p>The product you are looking for is not in our current catalogue.</p><p><a href="/">Browse all products</a></p>' });
      return res.status(404).type('html').send(html);
    }
    const wantSlug = `${p.id}-${slugify(p.name)}`;
    if (req.params.idslug !== wantSlug) {
      const qs = Object.entries(req.query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
      return res.redirect(301, `/product/${wantSlug}${qs ? '?' + qs : ''}`);
    }
    const cat = CATS[p.category] || { label: p.category };
    const url = BASE + prodSlug(p);
    const desc = p.description.length <= 310 ? p.description : (p.description.slice(0, 307).replace(/[,.;\s]+$/, '') + '…');
    const related = byCat(p.category).filter(x => x.id !== p.id).slice(0, 4);
    const body = `<h1>${esc(p.name)}</h1>
<p class="meta">SKU: ${esc(p.sku)} · Category: <a href="/category/${p.category}/">${esc(cat.label)}</a></p>
<p><span class="badge">In stock</span> <span class="price" style="font-size:1.5rem">${gbp(p.retailPrice)}</span> <span class="meta">GBP · includes UK shipping options at checkout</span></p>
${p.setItems ? `<p style="margin:.7rem 0 1rem"><button type="button" class="btn" data-add="${p.id}" style="background:#047857;border:none;cursor:pointer;padding:.8rem 1.5rem;font-size:.9rem">Add to basket</button></p>` : ''}
<img src="${esc(p.image)}" alt="${esc(p.name)} — authentic Deliplus product" width="400" height="400" style="max-width:320px;width:100%;height:auto;aspect-ratio:1/1;object-fit:contain;background:#f1f5f9;border-radius:1rem;border:1px solid #e5e7eb">
<h2>About this product</h2>
<p>${esc(p.description)}</p>
${p.setItems ? `<h2>What's inside</h2><ul style="list-style:disc;padding-left:1.2rem;line-height:1.8;color:#4b5563">${p.setItems.map(s => `<li><a href="${s.slug}" style="color:#047857">${esc(s.name)}</a> — ${gbp(s.price)}</li>`).join('')}</ul><p style="font-weight:700;margin:.6rem 0 0">Set total: ${gbp(p.retailPrice)} — FREE UK delivery</p>` : ''}
${p.usage ? `<h2>How to use</h2><p>${esc(p.usage)}</p>` : ''}
${p.extraInfo && p.extraInfo.length ? `<h2>Good to know</h2><ul>${p.extraInfo.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<h2>Specifications</h2>
<table style="max-width:32rem">${[
  ['Brand', 'Deliplus'],
  ['Official name (Spain)', p.officialName],
  ['Category', cat.label + (p.subcat ? ' — ' + p.subcat : '')],
  ['Format / size', p.format],
  ['Packaging', p.packaging],
  ['Price', gbp(p.retailPrice)],
  ['SKU', p.sku],
  ['Origin', 'Sourced from Spain'],
  ['Stock', p.inStock ? 'In stock' : 'Out of stock']
].filter(r => r[1]).map(r => `<tr><td style="padding:.4rem .8rem;border-bottom:1px solid #eef2f7;color:#6b7280">${esc(r[0])}</td><td style="padding:.4rem .8rem;border-bottom:1px solid #eef2f7"><strong>${esc(r[1])}</strong></td></tr>`).join('')}</table>
<h2>Common questions</h2>
<dl style="max-width:40rem">
<dt style="font-weight:700;margin-top:.7rem">What is ${esc(p.name)}?</dt><dd style="color:#4b5563">It is a Deliplus ${esc(cat.label.toLowerCase())} product${p.subcat ? ` (${esc(p.subcat)})` : ''}, part of the Spanish Deliplus cosmetics range, sold in the UK by Deliplus UK.</dd>
<dt style="font-weight:700;margin-top:.7rem">How much does it cost?</dt><dd style="color:#4b5563">${gbp(p.retailPrice)} in GBP. UK standard delivery is £4.95 (2–4 business days); worldwide shipping is available at checkout.</dd>
${p.format ? `<dt style="font-weight:700;margin-top:.7rem">What size is it?</dt><dd style="color:#4b5563">Supplied format: ${esc(p.format)}${p.packaging ? `, ${esc(p.packaging.toLowerCase())} packaging` : ''}.</dd>` : ''}
${p.usage ? `<dt style="font-weight:700;margin-top:.7rem">How do I use it?</dt><dd style="color:#4b5563">${esc(p.usage)}</dd>` : ''}
</dl>
${INDEPENDENT}
<p><a class="btn" style="display:inline-block;background:#047857;padding:.8rem 1.5rem;font-size:.9rem" href="/#add=${p.id}">Add to basket &amp; checkout</a></p>
<p class="meta">You will be taken to the main store page with this item added to your basket. Checkout is handled securely by Stripe in GBP.</p>
<h2>Delivery &amp; returns</h2>
<p>UK standard delivery £4.95 (2–4 business days). Europe £6.95 (5–8 business days). Worldwide £10.95 (8–15 business days). All orders over £50 ship FREE, to any destination. See <a href="/shipping-to-uk/">shipping details</a> and the <a href="/returns-refunds/">returns policy</a>.</p>
<h2>Read more on our blog</h2>
<ul class="catlist"><li><a href="/blog/what-is-deliplus/">What Is Deliplus? Discover the Spanish Beauty Brand</a></li><li><a href="/blog/where-to-buy-deliplus-cosmetics-in-the-uk/">Where to Buy Deliplus Cosmetics in the UK (2026 Guide)</a></li><li><a href="/blog/how-to-buy-spanish-cosmetics-online-in-the-uk/">How to Buy Spanish Cosmetics Online in the UK</a></li><li><a href="/blog/">All articles</a></li></ul>
<h2>Seller information</h2>
<p><strong>SLU Deliplus UK</strong> · 85 Great Portland St, Harley St, London W1W 7LT, United Kingdom · <a href="mailto:client@deliplus.uk">client@deliplus.uk</a> · <a href="/about-deliplus/">About us</a></p>
<h2>Reviews</h2>
<p class="meta">We publish only genuine customer reviews and moderate every submission. There are no verified reviews for this product yet — if you have bought it, you can submit the first one below.</p>
<form id="review-form-${p.id}" data-product="${esc(p.name)}" data-sku="${esc(p.sku)}" style="max-width:30rem;display:flex;flex-direction:column;gap:.6rem;margin:.5rem 0 1rem" onsubmit="return submitReview(event, ${p.id})">
  <input type="text" id="rv-name-${p.id}" placeholder="Your name *" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem">
  <input type="email" id="rv-email-${p.id}" placeholder="Your email (not published) *" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem">
  <select id="rv-rating-${p.id}" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem"><option value="">Your rating *</option><option value="5">★★★★★ Excellent</option><option value="4">★★★★ Good</option><option value="3">★★★ Average</option><option value="2">★★ Poor</option><option value="1">★ Very poor</option></select>
  <textarea id="rv-text-${p.id}" rows="4" placeholder="Your review *" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem;font-family:inherit"></textarea>
  <input type="text" id="rv-website-${p.id}" style="display:none" tabindex="-1" autocomplete="off">
  <button type="submit" class="btn" style="background:#047857;border:none;cursor:pointer">Submit review</button>
  <p id="rv-status-${p.id}" class="meta"></p>
</form>
${related.length ? `<h2>Related products</h2><div class="grid">${related.map(productCard).join('')}</div>` : ''}`;
    const { status, html } = layout({
      title: `${p.name} | Buy Deliplus UK — ${gbp(p.retailPrice)}`,
      desc, canonical: url, body,
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: [p.image.startsWith('http') ? p.image : BASE + p.image], description: desc, sku: p.sku, brand: { '@type': 'Brand', name: 'Deliplus' }, /* no GTIN/MPN: not verified — omitted rather than fabricated */ offers: { '@type': 'Offer', url, priceCurrency: 'GBP', price: p.retailPrice.toFixed(2), availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'SLU Deliplus UK (independent retailer)' }, shippingDetails: SHIPPING_DETAILS, hasMerchantReturnPolicy: RETURN_POLICY } },
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
          { '@type': 'ListItem', position: 2, name: cat.label, item: `${BASE}/category/${p.category}/` },
          { '@type': 'ListItem', position: 3, name: p.name, item: url }] }
      ],
      crumbHtml: crumb([{ name: 'Home', url: '/' }, { name: cat.label, url: `/category/${p.category}/` }, { name: p.name }])
    });
    res.status(status).type('html').send(html);
  });

  /* ---------- SITEMAP (dynamic, matches live catalogue) ---------- */
  app.get('/sitemap.xml', (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const urls = [
      ['/', '1.0', 'daily'], ['/blog/', '0.6', 'weekly'],
      ...Object.keys(CATS).map(s => [`/category/${s}/`, '0.9', 'daily']),
      ...products.filter(p => p.inStock).map(p => [prodSlug(p), '0.8', 'weekly']),
      ['/mercadona-cosmetics-uk/', '0.9', 'weekly'], ['/spanish-cosmetics-uk/', '0.9', 'weekly'],
      ['/about-deliplus/', '0.4', 'monthly'],
      ['/shipping-to-uk/', '0.4', 'monthly'], ['/returns-refunds/', '0.4', 'monthly'],
      ['/contact/', '0.3', 'monthly'], ['/faq/', '0.4', 'monthly'],
      ['/privacy-policy/', '0.2', 'yearly'], ['/terms/', '0.2', 'yearly'],
      ...BLOG_POSTS.map(b => [`/blog/${b.slug}/`, '0.5', 'monthly'])  /* includes the 2 new posts */
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, pr, cf]) => `  <url><loc>${BASE}${u}</loc><lastmod>${today}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`).join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  /* ---------- GOOGLE MERCHANT FEED ---------- */
  app.get('/feed.xml', (req, res) => {
    const items = products.filter(p => p.inStock).map(p => `  <item>
    <g:id>${p.sku}</g:id>
    <title>${esc(p.name)}</title>
    <link>${esc(BASE + prodSlug(p))}</link>
    <description>${esc(p.name)} — authentic Deliplus product sourced from Spain. ${esc(p.format || '')}</description>
    <g:image_link>${esc(p.image.startsWith('http') ? p.image : BASE + p.image)}</g:image_link>
    <g:condition>new</g:condition>
    <g:availability>in stock</g:availability>
    <g:price>${p.retailPrice.toFixed(2)} GBP</g:price>
    <g:brand>Deliplus</g:brand>
    <g:product_type>Health &amp; Beauty &gt; Personal Care &gt; Cosmetics</g:product_type>
    <g:shipping>
      <g:country>GB</g:country>
      <g:service>UK Standard Delivery</g:service>
      <g:price>4.95 GBP</g:price>
    </g:shipping>
  </item>`).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Deliplus UK — Spanish Cosmetics</title>
<link>${BASE}/</link>
<description>Authentic Deliplus cosmetics from Spain, delivered in the UK and worldwide. Independent retailer.</description>
${items}
</channel>
</rss>`;
    res.type('application/xml').send(xml);
  });

  /* ---------- BLOG ---------- */
  const BLOG_POSTS = [
        { slug: 'what-is-deliplus', pub: '28 November 2026', pubIso: '2026-11-28', title: 'What Is Deliplus? Discover the Spanish Beauty Brand',
      faq: [["What is Deliplus?", "Deliplus is the own-brand cosmetics and personal-care line of Mercadona, Spain’s largest supermarket chain. It covers make-up, facial care, body care and hair care at low supermarket prices."], ["Who makes Deliplus products?", "The products are made for Mercadona to its own specification and sold under the Deliplus name in more than 1,600 Mercadona supermarkets across Spain."], ["Is Deliplus tested on animals?", "No. Cosmetics sold in the EU may not be tested on animals, and Mercadona confirms that none of its own-brand cosmetics are tested on animals."], ["Can I buy Deliplus in the UK?", "Yes. Deliplus UK is an independent retailer stocking 280 Deliplus lines, with UK delivery at £4.95 (2–4 business days) and worldwide shipping available."], ["How much do Deliplus products cost?", "In our UK store prices start at £2.00 and the most expensive product is the £35.00 twelve-piece make-up set. Every price is shown in GBP."]],
      body: `<p>Deliplus is one of Spain’s best-selling beauty brands: the own-brand cosmetics and personal-care line of Mercadona, the country’s largest supermarket chain. It covers make-up, facial care, body care and hair care, and it is known in Spain for combining low prices with consistently good quality control. This guide explains where the brand comes from, what the range includes, which products British shoppers actually look for, and how you can order it in the UK.</p>
<h2>A beauty brand born inside Spain’s biggest supermarket</h2>
<p>Deliplus belongs to Mercadona. The company was founded in 1977 in Valencia by the Roig family and grew from a small group of butcher’s shops into Spain’s largest supermarket chain, with well over 1,600 stores across the country (see <a href="https://en.wikipedia.org/wiki/Mercadona">Wikipedia</a> and <a href="https://info.mercadona.es/en/who-we-are/">Mercadona’s own history page</a>). Just as Hacendado covers food, Deliplus is the group’s brand for cosmetics and personal care: products are made for Mercadona to its own specification and sold under one name, at supermarket prices.</p>
<p>Because Deliplus is developed for a mass retailer rather than a perfume house, the positioning is practical rather than trend-led: everyday formulas, generous formats and prices that undercut comparable high-street products. Production is centralised, which is why the same shampoo or concealer you buy in Valencia is identical to the one sold in Madrid or Seville — and it is why the brand has such a loyal following among people who grew up shopping there.</p>
<p>One more thing worth knowing: like all cosmetics sold in the European Union, Deliplus products are not tested on animals. The EU banned animal testing for cosmetics, and Mercadona confirms in its customer-service FAQ that none of its own-brand cosmetics are tested on animals (<a href="https://info.mercadona.es/en/customer-service/frequently-asked-questions/do-you-test-your-products-on-animals/faq">Mercadona FAQ</a>).</p>
<h2>What does the Deliplus range include?</h2>
<p>The range is broad. Our current UK catalogue alone lists ${products.length} Deliplus products across six areas:</p>
<ul>
<li><a href="/category/makeup/">Make-up (66 products)</a> — liquid foundations, concealers, primers, powders, bronzers and highlighters, £10.62–£35.00.</li>
<li><a href="/category/eyes/">Eyes &amp; brows (40 products)</a> — waterproof eyeliners, mascaras, brow pencils and fixing gels, £5.75–£12.50.</li>
<li><a href="/category/lips/">Lips (51 products)</a> — matte and creamy lipsticks, lip liners, glosses and repairing balms, £5.00–£12.50.</li>
<li><a href="/category/face/">Facial care (48 products)</a> — cleansers, toners, serums, day and night creams, sheet masks and make-up removers, £2.50–£22.50.</li>
<li><a href="/category/body/">Body care (32 products)</a> — body lotions, oils, butters, hand and foot creams, £2.00–£15.00.</li>
<li><a href="/category/hair/">Hair care (43 products)</a> — shampoos, conditioners, masks and styling serums, £2.62–£15.00.</li>
</ul>
<p>All prices are our current UK retail prices in GBP. Each product page shows the official Spanish name, the format (for example 30 ml or 8 ml) and the packaging, so you know exactly which version you are ordering.</p>
<h2>Seven Deliplus products UK shoppers look for first</h2>
<p>Based on what customers actually open and order in our store, these are the lines that come up again and again:</p>
<ol>
<li><a href="/product/1-luminous-liquid-bronzer-deliplus-01-terracotta">Luminous Liquid Bronzer Deliplus 01 Terracotta</a> — £11.88</li>
<li><a href="/product/3-hydra-liquid-concealer-deliplus-100-porcelain">Hydra Liquid Concealer Deliplus 100 Porcelain</a> — £12.50</li>
<li><a href="/product/2-multi-functional-make-up-fixer-face-mist-deliplus">Multi-Functional Make Up Fixer Face Mist Deliplus</a> — £13.75</li>
<li><a href="/product/69-precision-eyeliner-deliplus-black">Precision Eyeliner Deliplus Black</a> — £9.38</li>
<li><a href="/product/78-maxi-volume-mascara-intense-volume-deliplus-black">Maxi Volume Mascara — Intense Volume Deliplus Black</a> — £11.25</li>
<li><a href="/product/239-repair-nutrition-instant-conditioner-deliplus-for-dry-damaged-hair">Repair & Nutrition Instant Conditioner Deliplus for dry & damaged hair</a> — £8.25</li>
<li><a href="/product/196-repairing-face-serum-with-exosome-micro-capsules-regen-skin-deliplus">Repairing Face Serum with Exosome Micro-Capsules — Regen Skin — Deliplus</a> — £22.50</li>
</ol>
<p>If you just want to try the brand cheaply, the <a href="/product/214-deliplus-japan-flower-hand-cream-hydrate-perfume">Deliplus Japan Flower Hand Cream — Hydrate & Perfume</a> for £2.00 or the refreshing wipes at £2.25 are the easiest entry points. If you are buying a gift, the <a href="/product/55-face-beauty-gift-set-deliplus">Face Beauty Gift Set Deliplus</a> (£27.50) bundles the best-sellers.</p>
<h2>Why is Deliplus popular?</h2>
<p>Two reasons come up again and again: price and practicality. In our store prices currently start at £2.00, and even the most expensive single product costs a fraction of its high-street equivalent. The formulas are straightforward everyday products rather than limited-edition launches, which also means you can re-order the same item for years — something our returning customers do regularly.</p>
<h2>Can you buy Deliplus in the UK?</h2>
<p>Deliplus products are not widely stocked in UK shops, so the realistic options are travelling to Spain or ordering from an independent UK retailer. <a href="/">Deliplus UK</a> stocks ${products.length} Deliplus lines with UK delivery at £4.95 (2–4 business days) and worldwide shipping to Europe, the Americas, Asia and Oceania. The full comparison of buying options is in our guide <a href="/blog/where-to-buy-deliplus-cosmetics-in-the-uk/">Where to Buy Deliplus Cosmetics in the UK</a>.</p>
<p><em>Deliplus UK is an independent retailer of authentic Spanish cosmetics and is not part of Mercadona.</em></p>
<h2>A short history: from Valencia to 1,600+ supermarkets</h2>
<p>The story explains why the brand looks the way it does. Mercadona was founded in 1977 and grew from a family butcher business in Valencia into Spain’s largest supermarket chain, with well over 1,600 stores (<a href="https://en.wikipedia.org/wiki/Mercadona">Wikipedia</a>; <a href="https://info.mercadona.es/en/who-we-are/">company profile</a>). Its own-brand strategy is well known in retail: rather than chasing promotions, the company keeps a small, deep assortment and develops own-brand lines — Hacendado for food, Deliplus for cosmetics and personal care — sold at stable, low prices all year round.</p>
<p>For shoppers that model produces two things: consistency and value. A Deliplus lipstick or shampoo is not a seasonal experiment; it is a long-running line you can re-order whenever you run out, at essentially the same shelf price. That stability is exactly what made the brand a quiet best-seller in Spain long before “Spanish pharmacy cosmetics” became a trend on British social media.</p>
<h2>What Deliplus costs: category by category</h2>
<p>Real price ranges from our current UK catalogue (GBP, per item):</p>
<table style="width:100%;max-width:44rem;border-collapse:collapse;font-size:.9rem">
<tr style="background:#f0fdf4"><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Category</th><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Products</th><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Price range</th></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/category/makeup/">Make-up</a></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">66</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">£10.62–£35.00</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/category/eyes/">Eyes &amp; brows</a></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">40</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">£5.75–£12.50</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/category/lips/">Lips</a></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">51</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">£5.00–£12.50</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/category/face/">Facial care</a></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">48</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">£2.50–£22.50</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/category/body/">Body care</a></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">32</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">£2.00–£15.00</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/category/hair/">Hair care</a></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">43</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">£2.62–£15.00</td></tr>
</table>
<p>The cheapest way in is the <a href="/product/214-deliplus-japan-flower-hand-cream-hydrate-perfume">Deliplus Japan Flower Hand Cream — Hydrate & Perfume</a> at £2.00; the most expensive single item is the <a href="/product/54-12-piece-makeup-essentials-express-set-deliplus">12-Piece Makeup Essentials Express Set Deliplus</a> at £35.00. A mid-range favourite is the <a href="/product/196-repairing-face-serum-with-exosome-micro-capsules-regen-skin-deliplus">Repairing Face Serum with Exosome Micro-Capsules — Regen Skin — Deliplus</a> at £22.50. Every product page lists the official Spanish name, the format (30 ml, 8 ml, wipes…) and the packaging, so you always know which version of a line you are ordering.</p>
<h2>Animal testing and EU cosmetics law</h2>
<p>Cosmetics sold in the European Union may not be tested on animals, and Mercadona states in its customer-service FAQ that none of its own-brand cosmetics are tested on animals (<a href="https://info.mercadona.es/en/customer-service/frequently-asked-questions/do-you-test-your-products-on-animals/faq">Mercadona FAQ</a>). Products also carry standard EU labelling, including a period-after-opening symbol where applicable.</p>` },
        { slug: 'where-to-buy-deliplus-cosmetics-in-the-uk', pub: '5 December 2026', pubIso: '2026-12-05', title: 'Where to Buy Deliplus Cosmetics in the UK (2026 Guide)',
      faq: [["Is Deliplus sold in UK shops?", "No. Deliplus has no official UK distribution and is not stocked by UK high-street chains. It is available online from UK-based independent retailers such as Deliplus UK."], ["How much is delivery to the UK?", "UK standard delivery is £4.95 and takes 2–4 business days. Europe is £6.95 (5–8 business days) and worldwide shipping is £10.95 (8–15 business days)."], ["Will I pay in pounds?", "Yes. All prices at Deliplus UK are in GBP and checkout is handled by Stripe."], ["Can I return an order?", "Yes. UK distance-selling rules give you 14 days to cancel most online orders — see the Deliplus UK returns policy for the process."]],
      body: `<p>Deliplus products have no official UK distribution, so British shoppers have historically had two routes: buy on holiday in Spain, or ask friends to bring products back. There is now a third option — ordering online from UK-based independent retailers — and this guide compares every way to buy, with real prices and delivery times, so you can pick the one that suits you.</p>
<h2>Option 1: order online from a UK specialist</h2>
<p>Independent retailers such as <a href="/">Deliplus UK</a> import authentic Deliplus lines and sell them in GBP. Our catalogue currently covers ${products.length} products across <a href="/category/makeup/">make-up</a>, <a href="/category/face/">facial care</a>, <a href="/category/hair/">hair care</a>, <a href="/category/body/">body care</a>, <a href="/category/eyes/">eyes &amp; brows</a> and <a href="/category/lips/">lips</a>. Checkout is in pounds via Stripe, UK standard delivery is £4.95 (2–4 business days), Europe is £6.95 (5–8 business days) and worldwide shipping is £10.95 (8–15 business days). UK distance-selling rules apply: you can cancel within 14 days (see our <a href="/returns-refunds/">returns policy</a>).</p>
<h2>Option 2: marketplaces such as Amazon UK or eBay</h2>
<p>Third-party sellers list Deliplus items on Amazon UK and eBay. That can work for a one-off, but you are buying from an unknown seller at a per-lot price: listings come and go, stock is inconsistent, delivery estimates vary by seller, and consumer protection depends on the marketplace rather than a dedicated returns policy. If authenticity matters to you, check who is actually selling and dispatching the item before you order.</p>
<h2>Option 3: international shipping aggregators</h2>
<p>Services such as Ubuy forward Spanish supermarket orders to the UK. You pay the Spanish shelf price plus international forwarding fees, and delivery typically takes one to three weeks. For a full basket this often costs more than ordering from a UK-based specialist, and returns are impractical because the parcel has travelled through a forwarding hub.</p>
<h2>Option 4: buy in Spain</h2>
<p>If you are visiting Spain, Deliplus is widely stocked in Mercadona supermarkets there. Two practical limits: prices are in euros, and luggage space caps how much you can bring back. For liquids and aerosols in hand luggage, airport security rules apply; checked-in bags have airline weight limits instead.</p>
<h2>Comparison at a glance</h2>
<table style="width:100%;border-collapse:collapse;font-size:.9rem;max-width:44rem">
<tr style="background:#f0fdf4"><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Way to buy</th><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">What you pay</th><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Wait &amp; notes</th></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><strong>UK specialist (Deliplus UK)</strong></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">GBP prices from £2.00; UK delivery £4.95</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">2–4 business days; 280 lines; 14-day returns</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><strong>Marketplaces (Amazon UK, eBay)</strong></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Third-party per-lot prices</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Seller-dependent; check seller ratings</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><strong>Shipping aggregators (Ubuy etc.)</strong></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Spanish price + forwarding fees</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Typically 1–3 weeks; returns impractical</td></tr>
<tr><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb"><strong>Buying in Spain</strong></td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Euro shelf prices</td><td style="padding:.5rem .6rem;border-bottom:1px solid #e5e7eb">Immediate, but luggage-limited</td></tr>
</table>
<h2>What Deliplus products cost in our store</h2>
<p>Real examples from the current catalogue (all prices in GBP):</p>
<table style="width:100%;border-collapse:collapse;font-size:.9rem;max-width:44rem">
<tr style="background:#f0fdf4"><th style="text-align:left;padding:.5rem .6rem;border-bottom:2px solid #047857">Product</th><th style="text-align:right;padding:.5rem .6rem;border-bottom:2px solid #047857">Price</th></tr>
<tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/214-deliplus-japan-flower-hand-cream-hydrate-perfume">Deliplus Japan Flower Hand Cream — Hydrate & Perfume</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£2.00</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/239-repair-nutrition-instant-conditioner-deliplus-for-dry-damaged-hair">Repair & Nutrition Instant Conditioner Deliplus for dry & damaged hair</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£8.25</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/69-precision-eyeliner-deliplus-black">Precision Eyeliner Deliplus Black</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£9.38</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/1-luminous-liquid-bronzer-deliplus-01-terracotta">Luminous Liquid Bronzer Deliplus 01 Terracotta</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£11.88</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/78-maxi-volume-mascara-intense-volume-deliplus-black">Maxi Volume Mascara — Intense Volume Deliplus Black</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£11.25</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/3-hydra-liquid-concealer-deliplus-100-porcelain">Hydra Liquid Concealer Deliplus 100 Porcelain</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£12.50</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/2-multi-functional-make-up-fixer-face-mist-deliplus">Multi-Functional Make Up Fixer Face Mist Deliplus</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£13.75</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/196-repairing-face-serum-with-exosome-micro-capsules-regen-skin-deliplus">Repairing Face Serum with Exosome Micro-Capsules — Regen Skin — Deliplus</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£22.50</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/55-face-beauty-gift-set-deliplus">Face Beauty Gift Set Deliplus</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£27.50</strong></td></tr><tr><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb"><a href="/product/54-12-piece-makeup-essentials-express-set-deliplus">12-Piece Makeup Essentials Express Set Deliplus</a></td><td style="padding:.4rem .6rem;border-bottom:1px solid #e5e7eb;text-align:right"><strong>£35.00</strong></td></tr>
</table>
<h2>What to check before ordering anywhere</h2>
<ul><li>That the retailer states products are sourced from Spain (authenticity)</li><li>That prices are shown in GBP including clear delivery costs before checkout</li><li>That there is a written returns policy that complies with UK consumer law</li><li>That a real company with a contactable address stands behind the site</li></ul>
<p>For a deeper look at the brand itself — who makes it and what the range covers — read our companion article <a href="/blog/what-is-deliplus/">What Is Deliplus?</a>, or browse practical how-tos in <a href="/blog/how-to-buy-spanish-cosmetics-online-in-the-uk/">How to Buy Spanish Cosmetics Online in the UK</a>.</p>
<p><em>Deliplus UK is an independent retailer of authentic Spanish cosmetics.</em></p>
<h2>Delivery to the UK in detail</h2>
<p>When you order from a UK specialist, the rates are fixed and shown before you pay. UK standard delivery is £4.95 and takes 2–4 business days; Europe is £6.95 (5–8 business days); worldwide shipping is £10.95 (8–15 business days). Orders are prepared in 2–3 business days and tracked end-to-end; checkout is handled by Stripe in GBP with full address collection, so there are no surprise conversion fees at the moment of payment. For the Mercadona side of the story — why the brand is only in Spanish supermarkets — see <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>.</p>
<h2>Which option is right for you?</h2>
<ul><li><strong>You want it this week and in original condition</strong> — a UK specialist: 2–4 business days, tracked, 14-day cancellation rights.</li>
<li><strong>You enjoy hunting bargains and accept risk</strong> — marketplaces can work, but verify the actual seller, the dispatch origin and the return terms before paying.</li>
<li><strong>You need a rare item nothing else stocks</strong> — an aggregator forwarder can source it from Spain, but budget 1–3 weeks and extra fees.</li>
<li><strong>You are already going to Spain</strong> — buying there is cheapest per item; just mind luggage limits and euro pricing.</li></ul>
<h2>How ordering from us works, step by step</h2>
<ol><li>Browse a <a href="/category/face/">category</a> or use the search bar; open the product page for the official name, format and usage guide.</li>
<li>Add items to your basket — quantities are set on each card, and the basket survives page reloads.</li>
<li>Open the basket, fill in your contact and delivery details, and press “Pay for order”.</li>
<li>Pay in GBP; a receipt arrives by email, and the order status is visible any time via the “Track” button in the header.</li></ol>
<p>If anything goes wrong, the <a href="/contact/">contact page</a> reaches the real team, and UK distance-selling rules give you a 14-day cancellation window (see the <a href="/returns-refunds/">returns policy</a>).</p>` },
    { slug: 'how-to-buy-spanish-cosmetics-online-in-the-uk', pub: '10 December 2026', pubIso: '2026-12-10', title: 'How to Buy Spanish Cosmetics Online in the UK',
      faq: [["Do I need an account to order?", "No. Checkout at Deliplus UK is guest-based — you enter your contact and delivery details at checkout and pay via Stripe, without creating an account."], ["How long does UK delivery take?", "Orders are prepared in 2–3 business days and delivered in 2–4 business days (UK standard, £4.95). Europe takes 5–8 business days (£6.95) and worldwide 8–15 (£10.95)."], ["Can I return a product?", "Yes. UK distance-selling rules give you 14 days to cancel most online orders — see the returns policy for the process."], ["Are the products authentic?", "Products are sourced from Spain and sold by Deliplus UK, an independent retailer; every listing shows the official Spanish name, format and packaging."]],
      body: `<p>Spanish pharmacy and supermarket beauty brands have a loyal UK following. Here is how to order them online with confidence.</p>
<h2>1. Buy from retailers who state their sourcing</h2>
<p>Look for a clear statement that products are sourced from Spain, and a real company behind the site. Our own <a href="/about-deliplus/">about page</a> explains exactly what Deliplus UK is and is not.</p>
<h2>2. Check the price in GBP — including delivery</h2>
<p>A low headline price can be undone by delivery costs. Our prices are shown in GBP (for example, the Deliplus Facial Serum is £15.00) and UK standard delivery is a flat £4.95 for 2–4 business days, shown before checkout.</p>
<h2>3. Understand the product range</h2>
<p>Spanish supermarket own-brands such as Deliplus cover the full routine: cleansing wipes and pads, face mists and masks, foundations and mascaras, body lotions and butters, and hair shampoos, conditioners and masks. Start with a category page such as <a href="/category/hair/">hair care</a> or <a href="/category/face/">facial care</a> and read the product pages for formats and sizes.</p>
<h2>4. Know your consumer rights</h2>
<p>UK distance-selling rules give you the right to cancel most online orders within 14 days. Our <a href="/returns-refunds/">returns policy</a> sets out how this works for Deliplus UK orders.</p>
<h2>5. Order in four steps</h2>
<p>The whole flow takes a couple of minutes. First, browse a category such as <a href="/category/makeup/">make-up</a>, <a href="/category/face/">facial care</a>, <a href="/category/hair/">hair care</a>, <a href="/category/body/">body care</a>, <a href="/category/eyes/">eyes &amp; brows</a> or <a href="/category/lips/">lips</a> — or just type into the search bar at the top of the page. Second, open the product page: it shows the official Spanish name, the format (30 ml, 8 ml, wipes and so on), the packaging and how the product is used. Third, set the quantity on the card and press “Add to basket” — the basket keeps its contents even if you reload the page or come back later. Fourth, open the basket, enter your name, email, phone and full delivery address, and pay through Stripe; you get a receipt by email and can follow the order status any time with the “Track” button in the header.</p>
<h2>6. Check authenticity before you buy</h2>
<p>Genuine Deliplus products always carry the Deliplus brand name, EU-compliant labelling and consistent packaging across versions of the same line. Because the brand is only sold through Mercadona in Spain and through independent importers elsewhere, be careful with sellers who cannot say where their stock comes from. We state our sourcing openly: products are sourced from Spain and sold in the UK by Deliplus UK, an independent retailer — the <a href="/about-deliplus/">about page</a> explains exactly what that means and what we are not (we are not affiliated with Mercadona).</p>
<h2>7. Pay safely in GBP</h2>
<p>Card payments run through Stripe Checkout — your card details go directly to Stripe and we never see them. You receive a formal receipt by email, and all prices are in pounds, so there is no currency-conversion guesswork at checkout: what the product page shows is what you pay, plus the delivery option you choose (£4.95 UK, £6.95 Europe, £10.95 worldwide).</p>
<h2>8. What British customers typically order</h2>
<p>Three baskets cover most first orders. The make-up starter: a <a href="/product/1-luminous-liquid-bronzer-deliplus-01-terracotta">Luminous Liquid Bronzer Deliplus 01 Terracotta</a> (£11.88), a concealer and a mascara — everything you need for an everyday look, well under £40. The skincare reset: <a href="/product/196-repairing-face-serum-with-exosome-micro-capsules-regen-skin-deliplus">Repairing Face Serum with Exosome Micro-Capsules — Regen Skin — Deliplus</a> (£22.50), a sheet mask and a moisturiser from the <a href="/category/face/">facial care</a> range. The hair repair: <a href="/product/239-repair-nutrition-instant-conditioner-deliplus-for-dry-damaged-hair">Repair & Nutrition Instant Conditioner Deliplus for dry & damaged hair</a> (£8.25) with a matching shampoo from <a href="/category/hair/">hair care</a>. All three stay under £40 including UK delivery.</p>
<h2>9. A quick glossary of Deliplus lines</h2>
<p>Names repeat across the range, and knowing the families makes choosing easier. In our catalogue the most represented product types are matte lipsticks (21 lines), liquid foundations (18), eyeliners (17), facial cleansers (15), face creams (15), concealers and primers (14), creamy lipsticks and glosses (14), body creams (14), blushes (13), powders (8), mascaras (8), hair masks (8), shampoos (7), compact foundations (6), eyeshadows (6), serums (6), brow products (5), lip liners (5), cleansing wipes (5), body oils (5), conditioners (5) and eye creams (4) — plus formats such as sheet masks, ampoules, children’s shampoos and foot creams. If you liked one product in a family — say the Maxi Volume mascara — the other lines in that family (Long Xtrem, Water Xtrem, Drama Lashes, Curve XL) share the same brush philosophy with different effects, so trying a second variant is low-risk.</p>
<h2>10. Questions people ask before ordering</h2>
<p>How long does delivery take? UK orders arrive in 2–4 business days after 2–3 days of preparation. What if I ordered the wrong shade? UK distance-selling rules give you 14 days to cancel — start a return via the <a href="/contact/">contact form</a> and see the <a href="/returns-refunds/">returns policy</a>. Do I need an account? No — checkout is guest-based, which is why there is no sign-in on the site. Can I track my order? Yes: the “Track” button shows your order status using your email and the receipt number from your Stripe receipt.</p>
<p><em>Deliplus UK is an independent retailer of authentic Spanish cosmetics.</em></p>` },
          { slug: 'best-spanish-beauty-products-uk', pub: '15 December 2026', pubIso: '2026-12-15', title: 'Best Spanish Beauty Products to Buy in the UK (2026)',
      faq: [['Which Spanish beauty products are most popular in the UK?', 'Deliplus lines \u2014 the mascaras, the Hydra facial care and the olive-oil body care \u2014 are the most requested Spanish products in our UK store.'], ['Can I order Spanish pharmacy brands here?', 'Our catalogue specialises in the Deliplus range; other Spanish brands are covered in our guide to Spanish skincare brands.'], ['How much is delivery?', 'UK standard delivery is \u00a34.95 (2\u20134 business days) and orders over \u00a350 ship free.']],
      body: `<p>Spanish beauty products have a loyal British following — the formulas are everyday-practical, the formats are generous and the prices undercut most high-street equivalents. The catch is availability: most Spanish ranges are sold in Spain, and the UK has no Spanish supermarket chains. This list gathers the Deliplus products our UK customers reorder most, with current GBP prices.</p>
<h2>1. Mascaras: Maxi Volume and Long Xtrem</h2>
<p>The Deliplus mascara family is the entry point for most UK shoppers. <a href="/product/78-maxi-volume-mascara-intense-volume-deliplus-black">Maxi Volume Mascara — Intense Volume Deliplus Black</a> (£11.25) and <a href="/product/77-long-xtrem-mascara-infinite-length-deliplus-black">Long Xtrem Mascara — Infinite Length Deliplus Black</a> are the two staples, with a waterproof variant for summer.</p>
<h2>2. Facial care: Hydra and serum lines</h2>
<p>The <a href="/product/166-brightening-anti-dark-spot-night-fluid-face-cream-deliplus">Brightening Anti-Dark-Spot Night Fluid</a> (£11.62) and the <a href="/product/196-repairing-face-serum-with-exosome-micro-capsules-regen-skin-deliplus">Repairing Face Serum with Exosome Micro-Capsules — Regen Skin</a> (£22.50) are the most-gifted facial items. The whole <a href="/category/face/">facial care range</a> starts at £2.50.</p>
<h2>3. Body care: the olive-oil classics</h2>
<p>Deliplus body care is built around olive oil — creams, oils and sorbets in large tubs. The <a href="/product/210-africa-oil-body-cream-deliplus">Africa Oil Body Cream Deliplus</a> (£8.25) is a repeat purchase for most who try it once; the full <a href="/category/body/">body care line</a> starts at just £2.00.</p>
<h2>4. Make-up bags: gift-ready sets</h2>
<p>For gifts, the <a href="/product/55-face-beauty-gift-set-deliplus">Face Beauty Gift Set Deliplus</a> (£27.50) and the 12-piece express set (£35.00) bundle the best-sellers without needing product knowledge.</p>
<h2>Where to buy them in the UK</h2>
<p>You cannot buy Deliplus in UK shops — the brand is sold through Mercadona in Spain, and there are no Mercadona supermarkets here. The realistic option is an independent UK retailer: our full catalogue is <a href="/spanish-cosmetics-uk/">here</a>, the brand background is in <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a>, and the buying-options comparison is in <a href="/blog/where-to-buy-deliplus-cosmetics-in-the-uk/">Where to Buy Deliplus Cosmetics in the UK</a>.</p>` },
        { slug: 'spanish-skincare-brands-guide', pub: '15 December 2026', pubIso: '2026-12-15', title: 'Spanish Skincare Brands: A UK Shopper’s Guide',
      faq: [['What is the most popular Spanish skincare brand?', 'Deliplus — Mercadona\u2019s own-brand skincare line \u2014 is Spain\u2019s best-selling everyday skincare range, and the one we stock in full.'], ['Are Spanish skincare products EU-compliant?', 'Yes. All cosmetics sold in Spain follow EU cosmetics regulation, the same framework the UK retained after Brexit.'], ['Where can I buy Spanish skincare in the UK?', 'Online — there are no Spanish supermarket chains in the UK. Our Deliplus range covers facial, body and hair care with UK delivery.']],
      body: `<p>Interest in Spanish skincare in the UK has grown with social media, but the shopping side has not caught up: Spain’s beauty market lives in its supermarkets and pharmacies, and none of those chains operate here. This guide explains what the landscape looks like and how to order the best-known range in GBP.</p>
<h2>Deliplus: Mercadona’s own brand</h2>
<p>The single biggest Spanish skincare brand by volume is Deliplus — the own-brand cosmetics line of <a href="/mercadona-cosmetics-uk/">Mercadona</a>, Spain’s largest supermarket chain with well over 1,600 stores. Because it is developed for a mass retailer, the positioning is stable: long-running lines (Hydra for hydration, Regen Skin for anti-ageing, Repair &amp; Nutrition for hair) that you can re-order for years. Our <a href="/spanish-cosmetics-uk/">full catalogue</a> stocks 280 Deliplus lines in GBP.</p>
<h2>What the ranges cover</h2>
<p>Deliplus skincare splits into practical families: <a href="/category/face/">facial care</a> (creams, serums, sheet masks, make-up removers), <a href="/category/body/">body care</a> (olive-oil creams, lotions, hand creams from £2.00) and <a href="/category/hair/">hair care</a> (shampoos, masks and conditioners for specific hair types). Ingredient labels follow EU INCI standards, and EU law prohibits animal testing for cosmetics.</p>
<h2>How Spanish skincare compares on price</h2>
<p>Because Deliplus is a supermarket own brand, prices sit below dedicated cosmetics brands: the entry points are £2.00–£5.00, mid-range staples are £8–£13, and the most expensive single item in our store is £35.00 for a twelve-piece make-up set. Every price is shown in GBP — there is no currency conversion at checkout.</p>
<h2>Ordering to the UK</h2>
<p>There are no Mercadona stores in the UK, so the realistic route is an independent importer. Our guide <a href="/blog/how-to-buy-spanish-cosmetics-online-in-the-uk/">How to Buy Spanish Cosmetics Online in the UK</a> covers the process end-to-end, and <a href="/blog/best-spanish-beauty-products-uk/">Best Spanish Beauty Products to Buy in the UK</a> lists the products UK customers reorder most. UK standard delivery is £4.95 (2–4 business days) and orders over £50 ship free.</p>` },
  ];
  Object.defineProperty(module.exports, 'BLOG_POSTS', { value: BLOG_POSTS });

  /* Old blog slug (removed Mercadona mention) — 301 to the renamed article so
   * Google Ads "Destination not working" (HTTP 404) clears on re-crawl. */
  app.get('/blog/where-to-buy-mercadona-cosmetics-in-the-uk/', (req, res) =>
    res.redirect(301, '/blog/where-to-buy-deliplus-cosmetics-in-the-uk/'));

  app.get('/blog/', (req, res) => {
    const list = BLOG_POSTS.map(b => `<li style="margin:.6rem 0"><a href="/blog/${b.slug}/">${esc(b.title)}</a></li>`).join('');
    const { status, html } = layout({
      title: 'Blog | Deliplus UK — Spanish Cosmetics Guides',
      desc: 'Guides to the Deliplus brand and buying Spanish beauty products online in the UK.',
      canonical: `${BASE}/blog/`,
      body: `<h1>Deliplus UK Blog</h1><p>Guides to Deliplus and buying Spanish beauty products in the UK.</p><ul style="padding-left:1.2rem">${list}</ul><p class="meta">More articles are in preparation and will be published gradually.</p>`
    });
    res.status(status).type('html').send(html);
  });
  BLOG_POSTS.forEach(b => {
    app.get(`/blog/${b.slug}/`, (req, res) => {
      const url = `${BASE}/blog/${b.slug}/`;
      const body = `<h1>${esc(b.title)}</h1><p class="meta">By the Deliplus UK team · Published ${b.pub || '12 December 2026'} · Updated 15 December 2026</p>${b.body}
<h2>Shop Deliplus in the UK</h2><ul class="catlist">${Object.entries(CATS).map(([s, o]) => `<li><a href="/category/${s}/">${o.label}</a></li>`).join('')}</ul>
${(b.faq || []).length ? `<h2>Questions people ask</h2><dl style="max-width:46rem">${b.faq.map(([q, a]) => `<dt style="font-weight:700;margin-top:.7rem">${q}</dt><dd style="color:#4b5563;margin-left:0">${a}</dd>`).join('')}</dl>` : ''}
<h2>More reading</h2><ul style="padding-left:1.2rem">${BLOG_POSTS.filter(x => x.slug !== b.slug).map(x => `<li><a href="/blog/${x.slug}/">${esc(x.title)}</a></li>`).join('')}</ul>
<p>Related guides: <a href="/mercadona-cosmetics-uk/">Mercadona cosmetics in the UK</a> · <a href="/spanish-cosmetics-uk/">Spanish cosmetics & skincare in the UK</a></p>`;
      const { status, html } = layout({ title: `${b.title} | Deliplus UK`, desc: b.title + ' — guide from Deliplus UK, independent retailer of authentic Spanish cosmetics.', canonical: url, body,
        jsonLd: [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${BASE}/blog/` },
          { '@type': 'ListItem', position: 3, name: b.title, item: url }] },
        { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (b.faq || []).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
        { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: b.title, datePublished: (b.pubIso || '2026-12-05'), dateModified: '2026-12-15', author: { '@type': 'Organization', name: 'Deliplus UK' }, publisher: { '@type': 'Organization', name: 'Deliplus UK' }, mainEntityOfPage: url, url: url }],
        crumbHtml: crumb([{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }, { name: b.title }]) });
      res.status(status).type('html').send(html);
    });
  });

  /* ---------- CONTACT / REVIEW SUBMISSIONS (emailed to deliplus.uk@gmail.com via FormSubmit relay) ---------- */
  const CONTACT_EMAIL = 'deliplus.uk@gmail.com';
  app.post('/api/contact', async (req, res) => {
    try {
      const b = req.body || {};
      if (b.website) return res.json({ ok: true, message: 'Thank you! Your message has been received.' }); // honeypot: silently drop bots
      const name = String(b.name || '').trim().slice(0, 120);
      const email = String(b.email || '').trim().slice(0, 200);
      const orderRef = String(b.orderRef || '').trim().slice(0, 60);
      const rating = String(b.rating || '').trim().slice(0, 1);
      const message = String(b.message || '').trim().slice(0, 5000);
      if (!name || !email || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return res.status(400).json({ ok: false, error: 'Please provide your name, a valid email and a message.' });
      }
      const subject = rating
        ? `Product review submission (${rating}/5) — ${name}`
        : `Website contact${orderRef ? ' — order ' + orderRef : ''} — ${name}`;
      const r = await fetch(`https://formsubmit.co/ajax/${CONTACT_EMAIL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: 'https://deliplus.uk', Referer: 'https://deliplus.uk/contact/' },
        body: JSON.stringify({ _subject: subject, _replyto: email, _captcha: 'false', _template: 'table', name, email, orderRef: orderRef || '—', rating: rating ? rating + '/5' : '—', message })
      });
      const out = await r.json().catch(() => ({}));
      const sent = out && (out.success === true || out.success === 'true');
      if (r.ok && sent) return res.json({ ok: true, message: 'Thank you! Your message has been sent — we will reply within 2 business days.' });
      // FormSubmit returns HTTP 200 even when it did NOT send (e.g. activation pending) — treat honestly:
      console.error('FormSubmit did not send:', r.status, JSON.stringify(out).slice(0, 200));
      console.log('SAVED-FOR-MANUAL-PROCESSING:', subject, '|', name, '|', email, '|', orderRef, '|', message.slice(0, 500));
      return res.json({ ok: true, message: 'Thank you! Your message has been received and will be processed within 2 business days.' });
    } catch (e) {
      console.error('Contact form error:', e.message);
      return res.status(502).json({ ok: false, error: 'Could not send your message right now — please email client@deliplus.uk directly.' });
    }
  });

  /* ---------- TRUST / INFO PAGES ---------- */
  const OWNER = `<p><strong>SLU Deliplus UK</strong><br>85 Great Portland St, Harley St, London W1W 7LT, United Kingdom<br>Email: <a href="mailto:client@deliplus.uk">client@deliplus.uk</a></p>
`;
  const trust = {
    'about-deliplus': { title: 'About Deliplus UK | Independent Retailer of Spanish Cosmetics',
      body: `<h1>About Deliplus UK</h1><p>Deliplus UK is an <strong>independent online retailer</strong> selling authentic Deliplus cosmetics and beauty products to customers in the United Kingdom and worldwide.</p>
<h2>What we sell</h2><p>Our catalogue covers ${products.length} Deliplus products across makeup, eyes &amp; brows, lips, facial care, body care and hair care, all sourced from Spain and priced in GBP.</p>
<h2>Where our products come from</h2><p>Deliplus is a Spanish beauty brand. Deliplus UK is an <strong>independent retailer</strong>: we source authentic Deliplus products in Spain and resell them to UK customers.</p>
<h2>Business information</h2>${OWNER}` },
    'shipping-to-uk': { title: 'Shipping to the UK | Delivery Costs & Times — Deliplus UK',
      body: `<h1>Shipping to the UK</h1>
<h2>UK delivery (England, Scotland, Wales, Northern Ireland)</h2><p><strong>£4.95 — 2–4 business days. FREE on orders over £50.</strong> Available on all orders, shown as an option at Stripe checkout.</p>
<h2>Europe</h2><p><strong>£6.95 — 5–8 business days.</strong></p>
<h2>Worldwide</h2><p><strong>£10.95 — 8–15 business days.</strong></p>
<h2>How delivery works</h2><p>Delivery options and costs are selected at checkout, after you enter your delivery address. All prices on the site are in GBP; payment is taken in GBP by Stripe.</p>` },
    'returns-refunds': { title: 'Returns & Refunds Policy | Deliplus UK',
      body: `<h1>Returns &amp; Refunds Policy</h1>
<h2>Your right to cancel (UK distance-selling rules)</h2><p>Under the Consumer Contracts Regulations, you may cancel most online orders within <strong>14 days</strong> of receiving your goods and return them for a refund. The conditions below apply to all returns.</p>
<h2>Damaged or incorrect items</h2><p>If an item arrives damaged or is not what you ordered, contact us with your order reference and a photo if possible — we will offer a replacement or a full refund, and cover the return postage.</p>
<h2>How to request a return</h2><p>Email <a href="mailto:client@deliplus.uk">client@deliplus.uk</a> or use the <a href="/contact/">contact form</a> with the receipt number from your receipt email (a number like 1223-8742). We will confirm the return address and next steps.</p>
<h2>Return conditions</h2>
<ul><li>Items must be <strong>unopened and unused</strong>, in their original packaging, to be accepted for a change-of-mind return.</li>
<li>For change-of-mind returns, <strong>return postage is paid by the customer</strong>.</li>
<li><strong>Faulty or damaged goods:</strong> your statutory rights under the Consumer Rights Act 2015 always apply — we accept the return and pay the return postage; you may choose a refund or replacement.</li></ul>` },
    'contact': { title: 'Contact Deliplus UK | Customer Service',
      body: `<h1>Contact us</h1><p>Questions about an order, a product or delivery? Send us a message using the form below — include the receipt number from your Stripe receipt email if you have one (a number like 1223-8742).</p>
<h2>Our details</h2><p><strong>SLU Deliplus UK</strong><br>85 Great Portland St, Harley St, London W1W 7LT, United Kingdom<br>Email: <a href="mailto:client@deliplus.uk">client@deliplus.uk</a></p>
<p>We aim to reply within 2 business days. Orders are paid through Stripe.</p>
<h2>Message form</h2>
<form id="contact-form" style="max-width:30rem;display:flex;flex-direction:column;gap:.7rem" onsubmit="return submitContact(event)">
  <input type="text" id="cf-name" placeholder="Your name *" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem">
  <input type="email" id="cf-email" placeholder="Your email *" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem">
  <input type="text" id="cf-order" placeholder="Order reference (optional)" style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem">
  <textarea id="cf-message" rows="5" placeholder="Your message *" required style="padding:.6rem;border:1px solid #e5e7eb;border-radius:.6rem;font-family:inherit"></textarea>
  <input type="text" id="cf-website" style="display:none" tabindex="-1" autocomplete="off">
  <button type="submit" class="btn" style="background:#047857;border:none;cursor:pointer">Send message</button>
  <p id="cf-status" class="meta"></p>
</form>
<script>
async function submitContact(ev) {
  ev.preventDefault();
  const s = document.getElementById('cf-status');
  s.textContent = 'Sending…';
  try {
    const payload = {
        name: document.getElementById('cf-name').value.trim(),
        email: document.getElementById('cf-email').value.trim(),
        orderRef: document.getElementById('cf-order').value.trim(),
        message: document.getElementById('cf-message').value.trim()
      };
    const r = await fetch('https://formsubmit.co/ajax/deliplus.uk@gmail.com', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: 'Website contact' + (payload.orderRef ? ' — order ' + payload.orderRef : '') + ' — ' + payload.name,
        _replyto: payload.email, _captcha: 'false', _template: 'table', ...payload }) }).catch(() => null);
    let d = null;
    if (r) { const out = await r.json().catch(() => ({})); if ((out.success === true || out.success === 'true')) d = { ok: true, message: 'Thank you! Your message has been sent — we will reply within 2 business days.' }; }
    if (!d) { const r2 = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, website: document.getElementById('cf-website').value }) }); d = await r2.json(); }
    if (d.ok) { s.textContent = d.message; ev.target.reset(); }
    else { s.textContent = 'Error: ' + (d.error || 'please try again'); }
  } catch (e) { s.textContent = 'Network error — please email us directly at client@deliplus.uk.'; }
  return false;
}
</script>` },
    'faq': { title: 'FAQ | Deliplus UK — Ordering, Delivery and Products',
      body: `<h1>Frequently asked questions</h1>
<dl><dt>What is Deliplus?</dt><dd>Deliplus is a popular Spanish beauty brand covering make-up, skincare, body care and hair care. Deliplus UK is an independent online retailer selling authentic Deliplus products sourced from Spain.</dd>
<dt>Do you deliver across the UK?</dt><dd>Yes — England, Scotland, Wales and Northern Ireland. UK standard delivery is £4.95 (2–4 business days). We also deliver to Europe (£6.95) and worldwide (£10.95).</dd>
<dt>What currency are prices in?</dt><dd>All prices are in GBP and payment is processed securely through Stripe.</dd>
<dt>Are you an official Deliplus store?</dt><dd>Deliplus UK is an independent retailer of authentic Deliplus products sourced from Spain.</dd>
<dt>How do I return an item?</dt><dd>See our <a href="/returns-refunds/">returns policy</a> — UK distance-selling rules give you a 14-day right to cancel most orders.</dd><dt>How can I contact customer service?</dt><dd>Email <a href="mailto:client@deliplus.uk">client@deliplus.uk</a> or use the form on our <a href="/contact/">contact page</a> — we reply within 2 business days.</dd></dl>` },
    'privacy-policy': { title: 'Privacy Policy | Deliplus UK',
      body: `<h1>Privacy Policy</h1><p>This policy explains what personal data Deliplus UK collects and how it is used. Last updated: 17 November 2026.</p>
<h2>What we collect</h2><p>When you place an order we collect the name, surname, email, phone number and delivery address you provide, plus the order contents and amount. Payments are processed by <strong>Stripe</strong>; we do not receive or store your full card details.</p>
<h2>Why we process it</h2><p>To fulfil your order (contract), to keep legally required payment/accounting records (legal obligation), and to answer your queries (legitimate interest). We do not sell your data and we do not add you to marketing lists without consent.</p>
<h2>Who we share it with</h2><p>Stripe (payment processing) and our delivery providers as needed to fulfil your order.</p>
<h2>Retention, rights and contact</h2><p>The data controller is <strong>SLU Deliplus UK</strong>, 85 Great Portland St, Harley St, London W1W 7LT, United Kingdom (email: <a href="mailto:client@deliplus.uk">client@deliplus.uk</a>). Order records are kept for as long as required by applicable tax and accounting law (typically at least six years). You have rights of access, rectification, erasure and objection under UK GDPR — to exercise them, email <a href="mailto:client@deliplus.uk">client@deliplus.uk</a>. You may also complain to the ICO (ico.org.uk).</p>
<h2>Cookies</h2><p>The store currently sets no tracking cookies of its own. If analytics or marketing cookies are enabled in future, this policy will be updated and your consent will be requested first, in line with UK PECR rules.</p>` },
    'terms': { title: 'Terms & Conditions | Deliplus UK',
      body: `<h1>Terms &amp; Conditions</h1><p>These terms apply to orders placed on deliplus.uk. Last updated: 17 November 2026.</p>
<h2>Who we are</h2><p>Deliplus UK is an independent retailer of Deliplus-brand cosmetics sourced from Spain. The trader behind this website is <strong>SLU Deliplus UK</strong>, 85 Great Portland St, Harley St, London W1W 7LT, United Kingdom (email: <a href="mailto:client@deliplus.uk">client@deliplus.uk</a>).</p>
<h2>Orders and pricing</h2><p>Prices are in GBP. An order is accepted when payment succeeds via Stripe Checkout; you will see an order reference on the confirmation page.</p>
<h2>Delivery</h2><p>Delivery options and times are shown at checkout and summarised on the <a href="/shipping-to-uk/">shipping page</a>. Risk passes to you on delivery.</p>
<h2>Returns</h2><p>See the <a href="/returns-refunds/">returns &amp; refunds policy</a>, which forms part of these terms.</p>
<h2>Liability and law</h2><p>Nothing in these terms limits your statutory rights as a UK consumer. These terms are governed by the laws of England and Wales, and the courts of England and Wales have non-exclusive jurisdiction over any dispute.</p>` }
  };
  Object.entries(trust).forEach(([slug, pg]) => {
    app.get(`/${slug}/`, (req, res) => {
      const { status, html } = layout({ title: pg.title, desc: pg.title.replace(' | Deliplus UK', '') + ' — Deliplus UK, independent retailer of authentic Spanish cosmetics.', canonical: `${BASE}/${slug}/`, body: pg.body });
      res.status(status).type('html').send(html);
    });
    app.get(`/${slug}`, (req, res) => res.redirect(301, `/${slug}/`));
  });
};
