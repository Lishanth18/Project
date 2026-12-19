import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright';

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x640', width: 360, height: 640 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
  // Extra landscape phone verification
  { name: '667x375', width: 667, height: 375 },
];

const PROJECT_DIR = path.resolve(import.meta.dirname, '..');
const SCREENSHOT_DIR = path.join(PROJECT_DIR, 'test-screenshots');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4173;
      srv.close(() => resolve(port));
    });
  });
}

function findChromeExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function assertNoOverflow(page) {
  return page.evaluate(() => {
    const se = document.scrollingElement || document.documentElement;
    return {
      scrollHeight: se.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: se.scrollWidth,
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      verticalOk: se.scrollHeight <= window.innerHeight,
      horizontalOk: se.scrollWidth <= window.innerWidth && se.scrollWidth <= document.documentElement.clientWidth,
    };
  });
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const PORT = await getFreePort();
  const BASE_URL = `http://127.0.0.1:${PORT}`;
  const viteBin = path.join(PROJECT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { cwd: PROJECT_DIR, stdio: 'pipe' }
  );

  const executablePath = findChromeExecutable();
  let browser;
  const failures = [];

  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });

    for (const vp of VIEWPORTS) {
      const vpDir = path.join(SCREENSHOT_DIR, vp.name);
      fs.mkdirSync(vpDir, { recursive: true });

      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const consoleErrors = [];
      page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          // Ignore sandbox offline font DNS errors and optional music.mp3 fallback probe
          if (text.includes('ERR_NAME_NOT_RESOLVED')) return;
          if (text.includes('404 (Not Found)')) return;
          consoleErrors.push(`console.error: ${text}`);
        }
      });
      page.on('response', (res) => {
        const url = res.url();
        if (res.status() >= 400 && url.startsWith(BASE_URL) && !url.endsWith('/assets/music.mp3')) {
          consoleErrors.push(`HTTP ${res.status()} on ${url}`);
        }
      });

      // ---- SCENE 1 ----
      await page.goto(`${BASE_URL}/?scene=1`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const s1Overflow = await assertNoOverflow(page);
      const s1Bounds = await page.evaluate(() => {
        const yes = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Yes')
        );
        const no = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === 'No'
        );
        const yr = yes?.getBoundingClientRect();
        const nr = no?.getBoundingClientRect();
        return {
          yesInView: Boolean(yr && yr.top >= 0 && yr.bottom <= window.innerHeight && yr.left >= 0 && yr.right <= window.innerWidth),
          noInView: Boolean(nr && nr.top >= 0 && nr.bottom <= window.innerHeight && nr.left >= 0 && nr.right <= window.innerWidth),
        };
      });
      await page.screenshot({ path: path.join(vpDir, 'scene1.png') });
      if (!s1Overflow.verticalOk || !s1Overflow.horizontalOk || !s1Bounds.yesInView || !s1Bounds.noInView) {
        failures.push({ viewport: vp.name, scene: 1, s1Overflow, s1Bounds });
      }

      // ---- SCENE 2 (pan, blur, landscape) ----
      const modesToCheck = vp.name === '390x844' ? ['pan', 'blur', 'landscape'] : ['pan'];
      for (const vMode of modesToCheck) {
        await page.goto(`${BASE_URL}/?scene=2&videoMode=${vMode}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(700);
        const s2Overflow = await assertNoOverflow(page);
        const s2Checks = await page.evaluate(() => {
          const video = document.querySelector('video');
          const replayBtn = Array.from(document.querySelectorAll('button')).find((b) =>
            b.textContent?.includes('Replay')
          );
          const muteBtn = Array.from(document.querySelectorAll('button')).find((b) =>
            /mute/i.test(b.getAttribute('aria-label') || '')
          );
          const vr = video?.getBoundingClientRect();
          const rr = replayBtn?.getBoundingClientRect();
          const mr = muteBtn?.getBoundingClientRect();
          const cs = video ? getComputedStyle(video) : null;
          return {
            hasPlaysInline: Boolean(video?.playsInline || video?.hasAttribute('playsinline')),
            hasPoster: Boolean(video?.getAttribute('poster')),
            objectFit: cs?.objectFit || '',
            videoVisible: Boolean(vr && vr.width > 0 && vr.height > 0),
            replayInView: Boolean(
              rr && rr.top >= 0 && rr.bottom <= window.innerHeight && rr.left >= 0 && rr.right <= window.innerWidth
            ),
            muteInView: Boolean(
              mr && mr.top >= 0 && mr.bottom <= window.innerHeight && mr.left >= 0 && mr.right <= window.innerWidth
            ),
          };
        });
        const expectedFit = vMode === 'pan' ? 'cover' : 'contain';
        const shotName = vMode === 'pan' && vp.name !== '390x844' ? 'scene2.png' : `scene2-${vMode}.png`;
        await page.screenshot({ path: path.join(vpDir, shotName) });
        if (
          !s2Overflow.verticalOk ||
          !s2Overflow.horizontalOk ||
          !s2Checks.hasPlaysInline ||
          !s2Checks.hasPoster ||
          s2Checks.objectFit !== expectedFit ||
          !s2Checks.videoVisible ||
          !s2Checks.replayInView ||
          !s2Checks.muteInView
        ) {
          failures.push({ viewport: vp.name, scene: 2, mode: vMode, s2Overflow, s2Checks });
        }
      }

      // ---- SCENE 3 (Magic Words) ----
      await page.goto(`${BASE_URL}/?scene=3`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const s3Overflow = await assertNoOverflow(page);
      const s3Checks = await page.evaluate(() => {
        const bodyText = document.body.innerText || '';
        const fallbackBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Tap to cast the spell')
        );
        const listenBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Listen')
        );
        const fr = fallbackBtn?.getBoundingClientRect();
        return {
          hasPrivacyNote: bodyText.includes("Nothing is recorded by this site"),
          hasPhrase: bodyText.includes('おはよう'),
          hasListen: Boolean(listenBtn),
          fallbackInView: Boolean(fr && fr.top >= 0 && fr.bottom <= window.innerHeight && fr.right <= window.innerWidth),
        };
      });
      await page.screenshot({ path: path.join(vpDir, 'scene3.png') });
      if (
        !s3Overflow.verticalOk ||
        !s3Overflow.horizontalOk ||
        !s3Checks.hasPrivacyNote ||
        !s3Checks.hasPhrase ||
        !s3Checks.hasListen ||
        !s3Checks.fallbackInView
      ) {
        failures.push({ viewport: vp.name, scene: 3, s3Overflow, s3Checks });
      }

      // ---- SCENE 4 (Envelope + Opened Letter) ----
      await page.goto(`${BASE_URL}/?scene=4`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const s4EnvOverflow = await assertNoOverflow(page);
      await page.screenshot({ path: path.join(vpDir, 'scene4-envelope.png') });
      await page.getByRole('button', { name: /open your birthday letter/i }).click();
      const readAllBtn = page.getByRole('button', { name: /read all at once/i });
      await readAllBtn.waitFor({ state: 'visible', timeout: 5000 });
      await readAllBtn.click();
      await page.getByRole('button', { name: /one last thing/i }).waitFor({ state: 'visible', timeout: 5000 });
      await page.waitForTimeout(400);
      const s4Overflow = await assertNoOverflow(page);
      const s4CardCheck = await page.evaluate(() => {
        const scrollEl = document.querySelector('.letter-scroll-fade');
        const article = document.querySelector('article');
        const ar = article?.getBoundingClientRect();
        const cs = scrollEl ? getComputedStyle(scrollEl) : null;
        return {
          hasOverflowYAuto: cs?.overflowY === 'auto',
          cardFitsInViewport: Boolean(ar && ar.top >= 0 && ar.bottom <= window.innerHeight + 1),
        };
      });
      await page.screenshot({ path: path.join(vpDir, 'scene4.png') });
      if (
        !s4EnvOverflow.verticalOk ||
        !s4EnvOverflow.horizontalOk ||
        !s4Overflow.verticalOk ||
        !s4Overflow.horizontalOk ||
        !s4CardCheck.hasOverflowYAuto ||
        !s4CardCheck.cardFitsInViewport
      ) {
        failures.push({ viewport: vp.name, scene: 4, s4EnvOverflow, s4Overflow, s4CardCheck });
      }

      // ---- SCENE 5 ----
      await page.goto(`${BASE_URL}/?scene=5`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const s5Overflow = await assertNoOverflow(page);
      const s5Bounds = await page.evaluate(() => {
        const header = document.querySelector('header');
        const hr = header?.getBoundingClientRect();
        const portraitImg = document.querySelector('img[alt*="birthday cake"]');
        const pr = portraitImg?.parentElement?.getBoundingClientRect();
        const replayBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Replay From Start')
        );
        const rr = replayBtn?.getBoundingClientRect();
        const giftButtons = Array.from(document.querySelectorAll('button')).filter((b) =>
          /Memory Box|Voice Note|Japanese Gift/i.test(b.getAttribute('aria-label') || '')
        );
        return {
          portraitClearOfHeader: Boolean(pr && hr && pr.top >= hr.bottom - 1),
          portraitFitsBottom: Boolean(pr && pr.bottom <= window.innerHeight),
          replayFitsInViewport: Boolean(rr && rr.top >= 0 && rr.bottom <= window.innerHeight && rr.right <= window.innerWidth),
          giftHotspotCount: giftButtons.length,
        };
      });
      await page.screenshot({ path: path.join(vpDir, 'scene5.png') });

      // Also test post-blowout state
      const blowBtn = page.getByRole('button', { name: /blow the candle/i });
      if (await blowBtn.isVisible().catch(() => false)) {
        await blowBtn.click();
        await page.waitForTimeout(300);
      }
      const s5AfterBlowOverflow = await assertNoOverflow(page);
      if (
        !s5Overflow.verticalOk ||
        !s5Overflow.horizontalOk ||
        !s5Bounds.portraitClearOfHeader ||
        !s5Bounds.portraitFitsBottom ||
        !s5Bounds.replayFitsInViewport ||
        s5Bounds.giftHotspotCount !== 0 ||
        !s5AfterBlowOverflow.verticalOk ||
        !s5AfterBlowOverflow.horizontalOk
      ) {
        failures.push({ viewport: vp.name, scene: 5, s5Overflow, s5Bounds, s5AfterBlowOverflow });
      }

      if (consoleErrors.length > 0) {
        failures.push({ viewport: vp.name, scene: 'console', consoleErrors });
      }

      await context.close();
      console.log(`Checked ${vp.name}`);
    }

    // ---- INTERACTIVE FLOW CHECKS AT 390x844 (Bonk timing + Magic Words ?dev=nomic + Reduced Motion) ----
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      const flowErrors = [];
      page.on('pageerror', (err) => flowErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (text.includes('ERR_NAME_NOT_RESOLVED') || text.includes('404 (Not Found)')) return;
          flowErrors.push(text);
        }
      });
      page.on('response', (res) => {
        const url = res.url();
        if (res.status() >= 400 && url.startsWith(BASE_URL) && !url.endsWith('/assets/music.mp3')) {
          flowErrors.push(`HTTP ${res.status()} on ${url}`);
        }
      });

      // 1) Scene 1 Bonk flow: starts directly on bonk.webp -> ends within 9.5s with Try again button
      await page.goto(`${BASE_URL}/?scene=1`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /^No$/ }).click();
      await page.waitForTimeout(950);
      const startsWithBonk = await page.evaluate(() =>
        (document.body.innerText || '').includes('Hmph! Why did you press NO?!') &&
        /Lisanth's bumps:\s*\d+/i.test(document.body.innerText || '')
      );
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '390x844', 'scene1-bonk-loop.png') });
      const tryAgainBtn = page.getByRole('button', { name: /Try again/i });
      await tryAgainBtn.waitFor({ state: 'visible', timeout: 10000 });
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '390x844', 'scene1-bonk-still.png') });
      await tryAgainBtn.click();
      await page.waitForTimeout(300);
      const returnedToQuestion = await page.evaluate(() =>
        (document.body.innerText || '').includes('will you press YES now?')
      );
      if (!startsWithBonk || !returnedToQuestion) {
        failures.push({ scene: 'bonk-flow', startsWithBonk, returnedToQuestion });
      }

      // 2) Scene 3 Magic Words (?dev=nomic) through all 3 spells -> glowing envelope -> Scene 4
      await page.goto(`${BASE_URL}/?scene=3&dev=nomic`, { waitUntil: 'networkidle' });
      for (let i = 0; i < 3; i += 1) {
        const castBtn = page.getByRole('button', { name: /Tap to cast the spell/i });
        await castBtn.waitFor({ state: 'visible', timeout: 6000 });
        await castBtn.click();
        if (i === 0) {
          await page.waitForTimeout(700);
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, '390x844', 'scene3-spell1-awake.png') });
        } else if (i === 1) {
          await page.waitForTimeout(1300);
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, '390x844', 'scene3-spell2-curtains.png') });
        }
      }
      const envBtn = page.getByRole('button', { name: /Open Your Letter/i }).last();
      await envBtn.waitFor({ state: 'visible', timeout: 5000 });
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '390x844', 'scene3-spell3-fireworks.png') });
      await envBtn.click();
      await page.getByRole('button', { name: /open your birthday letter/i }).waitFor({ state: 'visible', timeout: 4000 });

      if (flowErrors.length > 0) {
        failures.push({ scene: 'interactive-flow-console', flowErrors });
      }
      await ctx.close();

      // 3) Reduced motion bonk check: skips directly to still + Try again button
      const rmCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      });
      const rmPage = await rmCtx.newPage();
      await rmPage.goto(`${BASE_URL}/?scene=1`, { waitUntil: 'networkidle' });
      await rmPage.getByRole('button', { name: /^No$/ }).click();
      await rmPage.getByRole('button', { name: /Try again/i }).waitFor({ state: 'visible', timeout: 1500 });
      await rmCtx.close();
      console.log('Checked interactive bonk & Magic Words flows');
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  if (failures.length > 0) {
    console.error('\nFAILURES FOUND:');
    console.error(JSON.stringify(failures, null, 2));
    process.exit(1);
  } else {
    console.log('\nALL VIEWPORTS & SCENES PASSED WITH ZERO OVERFLOW!');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
