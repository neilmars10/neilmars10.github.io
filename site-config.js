'use strict';
window.PORTFOLIO_CONFIG = {
  // Published tabs from Neil's Google Sheet. Edit rows in the sheet to update the site.
  experiencesCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR3kMWxLlL7-i5tNDTNpt4klnfdWuiVlND7aMenuhO3sQ9NHU36bf4dlDaASnwd3mxM4Nereh3jVUJ4/pub?gid=0&single=true&output=csv',
  skillsCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR3kMWxLlL7-i5tNDTNpt4klnfdWuiVlND7aMenuhO3sQ9NHU36bf4dlDaASnwd3mxM4Nereh3jVUJ4/pub?gid=1443987031&single=true&output=csv',
  courseworkCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR3kMWxLlL7-i5tNDTNpt4klnfdWuiVlND7aMenuhO3sQ9NHU36bf4dlDaASnwd3mxM4Nereh3jVUJ4/pub?gid=1604241136&single=true&output=csv',
  // Optional: '/api/sheets' uses the included Cloudflare proxy instead.
  // Set EXPERIENCES_CSV_URL and SKILLS_CSV_URL on the Worker first;
  // also set COURSEWORK_CSV_URL if courseworkCsvUrl is filled in.
  proxyBaseUrl: '',
  fetchTimeoutMs: 10000
};
