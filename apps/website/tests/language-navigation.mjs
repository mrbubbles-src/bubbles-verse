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

function mobileSkyLayout(main) {
  const obstacles = [
    globalThis.document.querySelector('.site-header'),
    main.querySelector('.intro h1'),
    main.querySelector('.portrait'),
  ].map((el) => el.getBoundingClientRect());
  const stars = [...main.querySelectorAll('.city-sky .starlight span')];
  const covered = stars.filter((star) => {
    const { left, top, width, height } = star.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    return obstacles.some(
      (box) =>
        x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
    );
  });
  const grouped = [...main.querySelectorAll('.starlight')].some(
    (el) => globalThis.getComputedStyle(el).maskImage !== 'none'
  );
  return { count: stars.length, covered: covered.length, grouped };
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
            [320, 640],
            [390, 844],
            [440, 956],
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
            if (width <= 440) {
              const main = page.locator('main:visible');
              if (theme === 'dark') {
                const sky = await main.evaluate(mobileSkyLayout);
                assert.ok(sky.count > 0, `${size}: missing highlights`);
                assert.equal(sky.covered, 0, `${size}: obscured highlights`);
                assert.equal(
                  sky.grouped,
                  false,
                  `${size}: masked animation group`
                );
              } else {
                assert.equal(
                  await main.locator('.starlight:visible').count(),
                  0
                );
              }
              const footer = page.locator('.footer-row:visible');
              const lines = await footer
                .locator('a')
                .evaluateAll((links) =>
                  links.map((link) =>
                    Math.round(link.getBoundingClientRect().top)
                  )
                );
              const [author, imprint, privacy, credit] = lines;
              assert.equal(imprint, privacy, `${size}: legal links split`);
              assert.ok(
                author < imprint && privacy < credit,
                `${size}: signature order`
              );
              const gap = privacy - author;
              assert.ok(
                Math.abs(credit - privacy - gap) <= 2,
                `${size}: uneven footer rows`
              );
            }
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
    'restores glints and the greeting after scrolling past the night sky',
    async (t) => {
      const page = await browser.newPage({
        colorScheme: 'dark',
        reducedMotion: 'no-preference',
      });
      t.after(() => page.close());
      await page.goto(origin + '/de');
      await page.locator('.site-header[data-hydrated]').waitFor();
      const sky = page.locator('.city-sky');
      const glint = sky.locator('.starlight span').first();
      for (const [width, height] of [
        [440, 868],
        [1441, 867],
      ]) {
        await page.setViewportSize({ width, height });
        // Without published projects, centering the crew can leave the skyline in view.
        await page.evaluate(() =>
          globalThis.scrollTo({
            top: globalThis.document.documentElement.scrollHeight,
            behavior: 'instant',
          })
        );
        assert.ok(
          await sky.evaluate((el) => el.getBoundingClientRect().bottom < 0),
          `${width}px: the sky must be fully off screen`
        );
        await page
          .locator('.city-sky[data-offscreen]')
          .waitFor({ state: 'attached' });
        assert.equal(
          await glint.evaluate((el) => el.getAnimations().length),
          0
        );
        await page.evaluate(() =>
          globalThis.scrollTo({ top: 0, behavior: 'instant' })
        );
        await page.locator('.city-sky[data-still="false"]').waitFor();
        assert.ok(await glint.evaluate((el) => el.getAnimations().length > 0));
        for (const selector of [
          '.intro h1',
          '.intro-copy p',
          '.portrait img',
        ]) {
          assert.ok(
            await page.locator(selector).isVisible(),
            `${width}px: ${selector}`
          );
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
