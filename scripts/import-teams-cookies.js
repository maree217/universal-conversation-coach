// Import Teams cookies into the persistent Playwright context
// Usage: node scripts/import-teams-cookies.js teams-cookies.json
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

async function run() {
  const file = process.argv[2] || 'teams-cookies.json';
  if (!fs.existsSync(file)) {
    console.error(`[cookies] File not found: ${file}`);
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (!Array.isArray(raw)) {
    console.error('[cookies] JSON must be an array exported from browser.');
    process.exit(1);
  }

  // Map Chrome/Brave export format to Playwright format
  const mapped = raw.map(c => ({
    name: c.name,
    value: c.value,
    domain: c.domain.startsWith('.') ? c.domain.substring(1) : c.domain,
    path: c.path || '/',
    httpOnly: !!c.httpOnly,
    secure: !!c.secure,
    sameSite: c.sameSite === 'no_restriction' ? 'None' : (c.sameSite ? c.sameSite.charAt(0).toUpperCase() + c.sameSite.slice(1) : 'Lax'),
    expires: c.session ? -1 : Math.floor(c.expirationDate || Date.now()/1000 + 3600)
  }));

  const profileDir = path.join(process.cwd(), 'browser-profile');
  const context = await chromium.launchPersistentContext(profileDir, { headless: false });
  await context.addCookies(mapped);
  const page = context.pages()[0] || await context.newPage();
  await page.goto('https://teams.microsoft.com');
  console.log('[cookies] Cookies imported and Teams opened. Verify you are logged in.');
}

run();
