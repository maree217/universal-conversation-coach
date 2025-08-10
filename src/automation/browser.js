import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROFILE_DIR = path.join(__dirname, '..', '..', 'browser-profile');

export async function launchBrowser(config) {
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    args: [
      '--use-fake-ui-for-media-stream',
      '--disable-features=AudioServiceOutOfProcess',
    ],
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto(config.teams.url, { waitUntil: 'load' });
  console.log('[browser] Navigated to Teams URL.');

  const loginSelector = '#i0116';
  const appShellSelector = '[data-tid="appBarTeams"], [data-tid="appBarChat"]';

  try {
    const result = await Promise.race([
      page.waitForSelector(loginSelector, { timeout: 15000 }).then(() => 'login'),
      page.waitForSelector(appShellSelector, { timeout: 15000 }).then(() => 'app'),
    ]);

    if (result === 'login') {
      console.log('[auth] Login required. Please complete MFA manually. Session will be saved.');
    } else {
      console.log('[auth] Authenticated session found.');
    }
  } catch (error) {
    console.warn('[auth] Could not determine auth state within timeout. The page might be slow to load.');
  }

  return { browser: context, page };
}
