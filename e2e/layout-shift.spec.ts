// Layout shift check, written by the integrator.
//
// The design audit failed twice on DESIGN.md checklist item 18 ("no layout
// shift when data loads"): first the Import fix list and the opponent board
// stat row, then the header theme toggle at 390px while the loading status
// line showed. Both faults appeared only when requests were slow, so this check
// holds back every /api request by 1.5 s (the status line shows after 500 ms)
// and loads each of the four screens at 390 and 1440px.
//
// Each screen must end with a cumulative layout shift of 0 and the theme toggle
// at one x position for the whole load. Each viewport shares one browser
// context, so a run creates 2 workspaces (POST /api/workspaces is rate limited).
import { test, expect, type BrowserContext, type Page } from '@playwright/test';

const DELAY_MS = 1_500;
const SCREENS = ['/', '/opponents', '/opponents/team-liquid', '/vs/team-liquid'];
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

interface Watch {
  cls: number;
  shifts: string[];
  toggleX: number[];
  statusSeen: string;
}

// Runs in the page before any app script. Sums layout-shift entries (CLS) and
// samples the theme toggle position and the header status line on every frame.
function watchLayout() {
  const w: Watch = { cls: 0, shifts: [], toggleX: [], statusSeen: '' };
  (window as unknown as { __layout: Watch }).__layout = w;
  type Shift = PerformanceEntry & {
    value: number;
    hadRecentInput: boolean;
    sources?: { node?: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
  };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as Shift[]) {
      if (entry.hadRecentInput) continue;
      w.cls += entry.value;
      for (const s of entry.sources ?? []) {
        const el = s.node instanceof Element ? s.node : s.node?.parentElement;
        const name = el
          ? `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''}`
          : '(text)';
        const p = s.previousRect;
        const c = s.currentRect;
        w.shifts.push(`${name} ${Math.round(p.x)},${Math.round(p.y)} to ${Math.round(c.x)},${Math.round(c.y)} (score ${entry.value.toFixed(4)})`);
      }
    }
  }).observe({ type: 'layout-shift', buffered: true });
  const frame = () => {
    const toggle = document.querySelector('header button[aria-label="Dark theme"]');
    if (toggle) {
      const x = Math.round(toggle.getBoundingClientRect().x);
      if (!w.toggleX.includes(x)) w.toggleX.push(x);
    }
    const status = document.querySelector('header [role="status"]')?.textContent?.trim();
    if (status && !w.statusSeen) w.statusSeen = status;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

for (const viewport of VIEWPORTS) {
  test.describe(`no layout shift while data loads at ${viewport.width}px`, () => {
    let context: BrowserContext;
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      context = await browser.newContext({ viewport });
      await context.addInitScript(watchLayout);
      await context.route('**/api/**', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
        await route.fallback();
      });
      page = await context.newPage();
    });

    test.afterAll(async () => {
      await context?.close();
    });

    for (const path of SCREENS) {
      test(`${path} at ${viewport.width}px`, async () => {
        await page.goto(path);
        await page.waitForLoadState('networkidle', { timeout: 45_000 });
        // Let the last render and the status line's removal settle.
        await page.waitForTimeout(1_000);
        const w = await page.evaluate(() => (window as unknown as { __layout: Watch }).__layout);

        // The check only means something if the slow path ran.
        expect(w.statusSeen, 'the header loading status line never showed, so the slow load was not tested').not.toBe('');
        expect(w.toggleX, `theme toggle x positions during the load: ${w.toggleX.join(', ')}`).toHaveLength(1);
        expect(w.cls, `layout shifts:\n${w.shifts.join('\n')}`).toBe(0);
      });
    }
  });
}
