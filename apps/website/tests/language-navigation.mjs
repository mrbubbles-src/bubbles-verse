import assert from 'node:assert/strict';
import process from 'node:process';
import test from 'node:test';

import { chromium } from 'playwright-core';

const { origin } = new URL(
  process.env.WEBSITE_TEST_ORIGIN ?? 'http://127.0.0.1:31743'
);
const suffix = '?tag=one&tag=two#the-crew';

function observePageTurn() {
  const names = [];
  globalThis.document.addEventListener('animationend', ({ animationName }) => {
    if (animationName === 'turn-page' || animationName === 'turn-earth')
      names.push(animationName);
  });
  return names;
}

test('switches languages in place, including a cached return by keyboard', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());

  await t.test(
    'keeps the intro full-screen and the skies connected in both languages and themes',
    async (t) => {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      t.after(() => page.close());
      await page.goto(origin + '/de');
      await page.locator('.site-header[data-hydrated]').waitFor();
      await page.evaluate(() => globalThis.document.fonts.ready);
      for (const language of ['de', 'en']) {
        if (language === 'en') {
          await page.locator('[data-switch="language"]:visible').click();
          await page.locator('html[lang="en"]').waitFor();
        }
        for (const theme of ['dark', 'light']) {
          const root = page.locator('html.' + theme);
          if (!(await root.count()))
            await page.locator('[data-switch="theme"]:visible').click();
          await root.waitFor();
          for (const [width, height] of [
            [390, 844],
            [820, 1180],
            [1441, 867],
            [2490, 1329],
          ]) {
            await page.setViewportSize({ width, height });
            // The router can retain the previous language in a hidden tree.
            const skies = await page.locator('main:visible').evaluate((main) =>
              Array.from(main.querySelectorAll('.section-sky'), (sky) => {
                const { top, bottom } = sky.getBoundingClientRect();
                return { top, bottom };
              })
            );
            const size = `${language} ${theme} ${width}×${height}`;
            assert.ok(
              skies[0]?.top >= height - 0.5,
              `${size}: next section at ${skies[0]?.top}`
            );
            for (let i = 1; i < skies.length; i++) {
              const gap = skies[i].top - skies[i - 1].bottom;
              assert.ok(
                Math.abs(gap) < 0.5,
                `${size}: gap of ${gap}px before sky ${i}`
              );
            }
          }
        }
      }
    }
  );

  await t.test(
    'keeps the portrait at its original angle throughout the page turn',
    async (t) => {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      t.after(() => page.close());
      await page.goto(origin + '/de');
      await page.locator('.site-header[data-hydrated]').waitFor();
      const angle = await page
        .locator('.portrait')
        .evaluate((photo) =>
          parseFloat(globalThis.getComputedStyle(photo).rotate)
        );
      const samples = await page.evaluateHandle(() => {
        const degrees = [];
        function record(event) {
          if (event.animationName !== 'turn-page') return;
          const { transform } = globalThis.getComputedStyle(
            globalThis.document.documentElement,
            '::view-transition-group(language-portrait)'
          );
          const { a, b } = new DOMMatrix(transform);
          degrees.push((Math.atan2(b, a) * 180) / Math.PI);
        }
        globalThis.document.addEventListener('animationstart', record);
        globalThis.document.addEventListener('animationend', record);
        return degrees;
      });
      await page.locator('[data-switch="language"]').click();
      await page.waitForFunction((degrees) => degrees.length >= 4, samples, {
        timeout: 5000,
      });
      for (const sample of await samples.jsonValue())
        assert.ok(Math.abs(sample - angle) < 0.1);
    }
  );

  for (const width of [390, 1440]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      await t.test(`${width}px, ${reducedMotion}`, async (t) => {
        const page = await browser.newPage({
          viewport: { width, height: 820 },
          reducedMotion,
        });
        t.after(() => page.close());
        await page.goto(origin + '/de' + suffix);
        await page.locator('.site-header[data-hydrated]').waitFor();
        await page.evaluate(() => globalThis.document.fonts.ready);

        // The Crew is present even without published Dashboard content.
        await page
          .locator('#the-crew')
          .evaluate((section) =>
            section.scrollIntoView({ block: 'center', behavior: 'instant' })
          );
        const initial = await page.evaluate(() => ({
          document: performance.timeOrigin,
          scroll: globalThis.scrollY,
        }));
        assert.ok(initial.scroll > 0);

        const events = await page.evaluateHandle(observePageTurn);
        for (const language of ['en', 'de']) {
          const link = page.locator('[data-switch="language"]:visible');
          if (language === 'en') {
            await link.focus();
          } else {
            // Return while the neighbouring theme hint is still closing.
            await page.locator('[data-switch="theme"]:visible').focus();
            await page.locator('.switch-hint[data-open][lang="en"]').waitFor();
            await page.keyboard.press('Shift+Tab');
          }
          assert.ok(
            await link.evaluate(
              (node) => node === globalThis.document.activeElement
            )
          );
          await page
            .locator(`.switch-hint[data-open][lang="${language}"]`)
            .waitFor();
          await page.keyboard.press('Enter');
          await page.waitForURL(origin + '/' + language + suffix);
          await page.locator(`html[lang="${language}"]`).waitFor();
          assert.equal(
            await page.evaluate(() => performance.timeOrigin),
            initial.document
          );
          if (reducedMotion === 'no-preference') {
            // Both page snapshots and the globe must complete, even with an open hint.
            await page.waitForFunction((names) => names.length >= 3, events, {
              timeout: 5000,
            });
            assert.deepEqual(
              await events.evaluate((names) => names.splice(0).sort()),
              ['turn-earth', 'turn-page', 'turn-page']
            );
          } else {
            assert.equal(
              await page.evaluate(() =>
                globalThis.document.documentElement.matches(
                  ':active-view-transition-type(language)'
                )
              ),
              false
            );
          }
          const current = await page.evaluate(() => globalThis.scrollY);
          assert.ok(
            Math.abs(current - initial.scroll) <= 1,
            `Scroll moved from ${initial.scroll} to ${current}`
          );
        }
      });
    }
  }
});
