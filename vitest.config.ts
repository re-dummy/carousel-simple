import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import type { BrowserCommand } from 'vitest/node';

// Real Chromium input, so pointer capture behaves as on a device (synthetic PointerEvents never get capture).
const realSwipe: BrowserCommand<[string, number, 'touch' | 'mouse']> = async ({ page, frame }, selector, dx, kind) => {
  const box = await (await frame()).locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (kind === 'mouse') {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 10 });
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, px?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: px == null ? [] : [{ x: px, y }] });
  await touch('touchStart', x);
  for (let i = 1; i <= 10; i++) await touch('touchMove', x + (dx * i) / 10);
  await touch('touchEnd');
  await cdp.detach();
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    api: { host: '127.0.0.1' }, // localhost resolves to ::1 on some Windows hosts, where the browser server is refused
    setupFiles: ['test/setup.ts'],
    browser: { enabled: true, provider: playwright(), instances: [{ browser: 'chromium' }], headless: true, commands: { realSwipe } },
  },
});
