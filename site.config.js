/* ==========================================================================
   SITE CONFIG — edit this file to re-brand the template.
   Everything here is read by js/content.js and js/app.js (no build step).
   UI translations live in js/content.js (object `cz`).
   ========================================================================== */
window.SITE_CONFIG = {
  /* "en" | "ar" | "so" */
  defaultLanguage: "en",

  brand: {
    name: "AMB NEWS",                 // full name (used in texts and emails)
    nameTitle: "AMB News",            // title-case name (footer copyright)
    first: "AMB",                     // logo text, first word (dark)
    second: "NEWS",                   // logo text, second word (red)
    tagline: "Reliable News",         // browser-tab title suffix
    servicesName: "AMB MEDIA SERVICES",
    domain: "www.ambnews.so",
    logo: "assets/logo.png",          // small logo (header, footer)
    heroLogo: "assets/logo-hero.png"  // large logo on the hero card
  },

  contact: {
    whatsappIntl: "00252611186130",   // shown to people
    whatsappDigits: "252611186130",   // used in https://wa.me/<digits>
    evc: "0611186130",
    email: "ambnews333@gmail.com"
  },

  hosting: { host: "ambnews.netlify.app" },

  social: [
    { name: "Facebook",    handle: "AMB NEWS",             letter: "f", bg: "#1877F2", href: "https://www.facebook.com/ambnews.so" },
    { name: "YouTube",     handle: "AMB NEWS",             letter: "▶", bg: "#FF0000", href: "https://www.youtube.com/@AMBNewsSO" },
    { name: "X / Twitter", handle: "@AMBNEWS",             letter: "X", bg: "#000000", href: "https://x.com/ambnews_so" },
    { name: "Instagram",   handle: "@ambnews",             letter: "◉", bg: "#E1306C", href: "https://www.instagram.com/ambnews.so" },
    { name: "TikTok",      handle: "@ambnews",             letter: "♪", bg: "#111111", href: "https://www.tiktok.com/@ambnews.so" },
    { name: "Snapchat",    handle: "AMB NEWS",             letter: "◐", bg: "#E8B800", href: "https://www.snapchat.com/add/ambnews.so" },
    { name: "Telegram",    handle: "AMB NEWS",             letter: "✈", bg: "#229ED9", href: "https://t.me/ambnews" },
    { name: "WhatsApp",    handle: "AMB NEWS",             letter: "✆", bg: "#25D366", href: "https://wa.me/252611186130" },
    { name: "Google News", handle: "AMB NEWS",             letter: "G", bg: "#1A73E8", href: "https://news.google.com/search?q=AMB%20News" },
    { name: "Google Maps", handle: "AMB NEWS • Muqdisho",  letter: "⌖", bg: "#34A853", href: "https://www.google.com/maps/search/AMB+News+Mogadishu" }
  ]
};
