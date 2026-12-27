import { expect, test } from '@playwright/test';
import { ECONOMY } from '../../src/game/config/economy';
import { specFor } from '../../src/game/engine/project';
import { puzzleFor } from '../../src/game/puzzles';
import type { SecuritySpec } from '../../src/game/puzzles/security';
import { fillGaps, scrub } from './driver';
import { complaints, isKnown, playContract, repairAll, retell, snapshot, stage } from './play';

// An answer that is still being retold when a test ends concerns nobody any more.
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

test('a newcomer ships, upgrades, saves, and finds it all on another computer', async ({ page, browser }) => {
  const errors = complaints(page);
  await page.goto('/');
  const started = Date.now();
  await scrub(page);
  expect(Date.now() - started).toBeLessThan(15_000);
  await fillGaps(page);
  await playContract(page);
  await page.locator('[data-target="next-contract"]').click();
  let snap = await snapshot(page);
  expect(snap.player.stats.contracts).toBe(1);
  expect(snap.player.money).toBeGreaterThan(46);

  await page.locator('[data-nav="shop"]:visible').click();
  await page.locator('[data-item="scrubber"] .keycap').first().click();
  await expect.poll(async () => (await snapshot(page)).equipment.scrubber).toBe(1);

  await page.reload();
  snap = await snapshot(page);
  expect(snap.player.stats.contracts).toBe(1);
  expect(snap.equipment.scrubber).toBe(1);

  const email = `player-${Date.now()}@example.com`;
  await page.locator('[data-nav="settings"]:visible').click();
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill('correct horse battery');
  await page.getByRole('button', { name: 'Save my company' }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.locator('[data-target="corruption"]').waitFor(); // a stranger starts from scratch

  const elsewhere = await browser.newContext();
  const other = await elsewhere.newPage();
  await other.goto(process.env.BASE_URL!);
  await other.getByRole('button', { name: 'Sign in' }).click();
  await expect(other.getByLabel('Email')).toBeFocused();
  await other.locator('input[name="email"]').fill(email);
  await other.locator('input[name="password"]').fill('correct horse battery');
  await other.locator('form').getByRole('button', { name: 'Sign in' }).click();
  await expect(other.getByText(email).or(other.locator('[data-nav="settings"]:visible')).first()).toBeVisible();
  expect((await snapshot(other)).player.id).toBe(snap.player.id);
  await elsewhere.close();
  expect(errors).toEqual([]);
});

test('looking leaves nothing on the server, the first touch does', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/') && calls.push(r.postData() ?? r.url()));
  await page.goto('/');
  await expect(page.locator('[data-bug][data-state="open"]')).toHaveCount(1);
  await page.waitForTimeout(1000);
  expect(calls).toEqual([]);
  expect(await isKnown(page)).toBe(false);
  await page.mouse.click(5, 5);
  await expect.poll(() => isKnown(page)).toBe(true);
  // The bug that was already open is the player's from here on.
  await expect.poll(() => calls.some((c) => c.includes('"claim"'))).toBe(true);
});

test('skipping the intro opens the way to everything', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-nav]:visible')).toHaveCount(0);
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await expect(page.locator('[data-nav="settings"]:visible')).toBeVisible();
});

test('a repair that was refused starts over, and one that was interrupted still counts', async ({ page }) => {
  await page.goto('/');
  const block = page.locator('[data-bug][data-type="corruption"]').first();
  await expect(block).toHaveAttribute('data-state', 'open');
  let refused = false;
  await page.route('**/api/game', (route) => {
    if (refused || (route.request().postDataJSON() as { type: string }).type !== 'repair') return route.continue();
    refused = true;
    return route.fulfill({ status: 422, json: { error: { code: 'invalid', message: 'That repair does not hold.' } } });
  });
  await scrub(page);
  await expect(page.getByText('That repair does not hold.')).toBeVisible();
  // The dirt is back, and the brush still works.
  await expect(block).toHaveAttribute('data-state', 'open');
  await expect(block.locator('[data-solved]')).toHaveCount(0);
  const stroke = scrub(page);
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await stroke;
  await expect(block).toHaveAttribute('data-state', 'fixed');
  await expect.poll(async () => (await snapshot(page)).player.stats.handFixes).toBe(1);
});

test('three contracts in a row from a fresh start', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = complaints(page);
  await page.goto('/');
  for (let n = 1; n <= 3; n++) {
    await playContract(page);
    await page.locator('[data-target="next-contract"]').click();
    expect((await snapshot(page)).player.stats.contracts).toBe(n);
    await page.locator('[data-target="accept"]').first().click();
    await page.waitForTimeout(900);
  }
  expect((await snapshot(page)).player.level).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

for (const level of [14, 30]) {
  test(`a whole level ${level} contract with the team at work`, async ({ page, context }) => {
    test.setTimeout(300_000);
    const errors = complaints(page);
    await stage(context, `level=${level}`);
    await page.goto('/');
    const before = await snapshot(page);
    const kinds = await playContract(page);
    const after = await snapshot(page);
    expect(kinds.length).toBeGreaterThan(0);
    expect(after.player.stats.contracts).toBeGreaterThan(before.player.stats.contracts);
    // Nobody is ever paid twice for one bug, whoever got there first.
    expect(after.player.stats.handFixes - before.player.stats.handFixes).toBeGreaterThanOrEqual(kinds.length);
    expect(errors).toEqual([]);
  });
}

test('a bug that surfaces next to the open one leaves the work in hand alone', async ({ page, context }) => {
  await stage(context, 'level=30');
  await page.goto('/');
  const files = page.getByLabel('Project').getByRole('listitem').getByRole('button');
  const scan = page.getByRole('button', { name: 'Scan' });
  await page.locator('[data-bug]').first().waitFor();
  for (let i = 0; i < (await files.count()); i++) {
    await files.nth(i).click();
    const bug = page.locator('[data-bug]:not([data-type="corruption"]):not([data-type="syntax"]):not([data-state="fixed"])').first();
    if (!(await bug.count())) continue;
    if ((await bug.getAttribute('data-state')) !== 'open') await bug.getByRole('button').first().click();
    await expect(bug).toHaveAttribute('data-state', 'open');
    const known = await page.locator('[data-bug]').count();
    // Lives only as long as the element does, exactly like half-finished work.
    await bug.evaluate((el) => el.setAttribute('data-mine', ''));
    await expect(scan).toBeEnabled({ timeout: 15_000 });
    await scan.click();
    await page.waitForTimeout(1000);
    if ((await page.locator('[data-bug]').count()) === known) continue; // nothing was hiding here
    await expect(page.locator('[data-bug][data-state="open"]')).toHaveAttribute('data-mine', '');
    return;
  }
  throw new Error('No file had a hidden bug, so this proved nothing.');
});

test('an urgent job waits under whatever covers it, and an ignored call stays ignored', async ({ page, context }) => {
  await stage(context, 'level=30', 'hotfix=1');
  await page.goto('/');
  const pager = page.getByLabel('Hotfix request');
  const burnt = () => pager.locator('i').evaluate((el) => Number(el.getAnimations()[0]!.effect!.getComputedTiming().progress));
  const [lit, start] = [await burnt(), Date.now()];
  await page.waitForTimeout(2500);
  // The fuse is as fast as the clock.
  expect((await burnt()) - lit).toBeCloseTo((Date.now() - start) / ECONOMY.hotfixWindowMs, 2);

  const job = page.getByRole('dialog', { name: /^Hotfix for/ });
  const visitShop = async () => {
    await page.locator('[data-nav="shop"]:visible').click();
    await expect(page.getByRole('dialog', { name: 'Shop' })).toBeVisible();
    await expect(job).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Shop' })).toBeHidden();
  };
  await pager.getByRole('button', { name: 'Fix it' }).click();
  const puzzle = job.locator('[data-lab] > *').first();
  await puzzle.evaluate((el) => el.setAttribute('data-mine', ''));
  await visitShop();
  await expect(job).toBeVisible();
  await expect(puzzle).toHaveAttribute('data-mine', '');

  await job.getByRole('button', { name: 'esc' }).click();
  await pager.getByRole('button', { name: 'Ignore' }).click();
  await visitShop();
  await expect(pager).toBeHidden();
});

test('keys go to the job on top, not to the work behind it', async ({ page, context }) => {
  await stage(context, 'level=30', 'hotfix=1', 'agents=0');
  // This kind is played with the arrow keys.
  await retell(page, ({ player }) => player.hotfix && (player.hotfix.type = 'infinite_loop'));
  await page.goto('/');
  const behind = page.locator('[data-bug][data-state="open"]');
  await expect(behind).toHaveCount(1);
  await page.getByLabel('Hotfix request').getByRole('button', { name: 'Fix it' }).click();
  const job = page.getByRole('dialog', { name: /^Hotfix for/ });
  const rings = () => job.locator('[aria-valuenow]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-valuenow')).join());
  await job.locator('[aria-valuenow]').first().waitFor();
  const before = await rings();
  await page.keyboard.press('ArrowRight');
  await expect.poll(rings).not.toBe(before);

  await page.locator('[data-nav="shop"]:visible').click();
  await expect(job).toBeHidden();
  const covered = await rings();
  await page.evaluate('document.activeElement.blur()');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  expect(await rings()).toBe(covered);
  await page.keyboard.press('Escape');
  await expect(job).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(job).toHaveCount(0);
  await expect(behind).toHaveCount(1);
});

test('escape starts the lock of an urgent job over before it puts the job down', async ({ page, context }) => {
  await stage(context, 'level=30', 'hotfix=1', 'agents=0');
  await retell(page, ({ player }) => player.hotfix && (player.hotfix.type = 'security'));
  await page.goto('/');
  await page.getByLabel('Hotfix request').getByRole('button', { name: 'Fix it' }).click();
  const job = page.getByRole('dialog', { name: /^Hotfix for/ });
  await job.locator('[data-field]').focus();
  const visited = () => job.locator('[data-lock][data-on]').count();
  const start = await visited();
  const call = { ...(await snapshot(page)).player.hotfix!, type: 'security' } as const;
  const spec = specFor({ key: call.key, kind: 'standard' }, call) as SecuritySpec;
  const route = puzzleFor('security').solve(spec) as number[];
  const by = route[start]! - route[start - 1]!;
  await page.keyboard.press(by === 1 ? 'ArrowRight' : by === -1 ? 'ArrowLeft' : by > 0 ? 'ArrowDown' : 'ArrowUp');
  await expect.poll(visited).toBe(start + 1);
  await page.keyboard.press('Escape');
  await expect.poll(visited).toBe(start);
  await expect(job).toBeVisible();
  // Nothing left to start over: now it means the job.
  await page.keyboard.press('Escape');
  await expect(job).toHaveCount(0);
});

test('escape closes the night report, wherever the focus is, and nothing behind it', async ({ page, context }) => {
  await stage(context, 'level=30', 'away=8');
  await page.goto('/');
  const report = page.getByRole('dialog', { name: 'While you were away' });
  await expect(report).toBeVisible();
  await page.evaluate('document.activeElement.blur()');
  await page.keyboard.press('Escape');
  await expect(report).toHaveCount(0);
});

test('orders leave at once, however long their stamp takes', async ({ page, context }) => {
  await stage(context, 'level=8', 'agents=0');
  await page.goto('/');
  await page.locator('[data-nav="contracts"]:visible').click();
  await page.getByRole('button', { name: 'Drop' }).first().click();
  await page.getByRole('button', { name: /^Lose/ }).click();
  const offers = page.locator('[data-target="accept"]');
  await expect(offers.nth(1)).toBeEnabled();
  // From here on no animation or pause ever ends.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  const order = page.waitForRequest((r) => !!r.postData()?.includes('"accept"'));
  await offers.first().click();
  await order;
  await expect(page.getByText('Accepted')).toBeVisible();
  // It was the last free place.
  await expect(offers.nth(1)).toBeDisabled();
});

test('a puzzle keeps its keys, and rests while nobody can see it', async ({ page, context }) => {
  await stage(context, 'level=30', 'agents=0');
  await retell(page, (snap) => snap.contracts.forEach((c) => c.bugs.forEach((b) => (b.type = 'infinite_loop'))));
  await page.goto('/');
  const open = page.locator('[data-bug][data-state="open"]');
  await expect(open).toHaveCount(1);
  const name = await open.getAttribute('data-bug');
  await open.locator('[data-ring]').first().focus();
  // Elsewhere this is the key to the next bug.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  await expect(open).toHaveAttribute('data-bug', name!);

  const laps = open.locator('p > b');
  const running = async () => {
    const before = await laps.textContent();
    await page.waitForTimeout(250);
    return (await laps.textContent()) !== before;
  };
  expect(await running()).toBe(true);
  await page.locator('[data-nav="shop"]:visible').click();
  await expect(page.getByRole('dialog', { name: 'Shop' })).toBeVisible();
  expect(await running()).toBe(false);
  await page.keyboard.press('Escape');
  await expect.poll(running).toBe(true);
});

test('the tests show their result at the end, and the receipt gives way to a screen on top', async ({ page, context }) => {
  await stage(context, 'level=3', 'agents=0');
  await repairAll(page);
  await page.goto('/');
  const run = page.locator('[data-target="run-tests"]');
  await run.waitFor();
  await page.evaluate(`
    window.said = [];
    new MutationObserver(() => {
      const now = document.querySelector('footer p').textContent;
      if (said.at(-1) !== now) said.push(now);
    }).observe(document.querySelector('footer'), { subtree: true, childList: true, characterData: true });
  `);
  await run.dblclick();
  await expect.poll(() => page.evaluate('said')).toEqual(['Running tests', 'All tests pass']);

  await page.locator('[data-target="deliver"]').click();
  const receipt = page.getByRole('dialog', { name: /delivered$/ });
  await expect(receipt.getByText('Paid')).toBeVisible();
  const onTop = () => page.evaluate("document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('[role=dialog]')?.getAttribute('aria-label')");
  expect(await onTop()).toMatch(/delivered$/);
  await page.locator('[data-nav="shop"]:visible').click();
  await expect.poll(onTop).toBe('Shop');
  await page.keyboard.press('Escape');
  await expect.poll(onTop).toMatch(/delivered$/);
  await page.locator('[data-nav="office"]:visible').click();
  await expect(receipt).toHaveCount(0);
});

test('a verdict leaves at once, too', async ({ page, context }) => {
  await stage(context, 'level=30', 'review=1');
  await page.goto('/');
  await page.locator('[data-nav="team"]:visible').click();
  const approve = page.getByLabel('Patches to review').getByRole('button', { name: 'Approve' }).first();
  await expect(approve).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  const order = page.waitForRequest((r) => !!r.postData()?.includes('"review"'));
  await approve.click();
  await order;
  await expect(page.getByText('Approved', { exact: true })).toBeVisible();
});

test('a guest whose session is gone can start over', async ({ page, context }) => {
  await stage(context, 'level=30', '');
  await page.goto('/');
  await context.clearCookies();
  // Coming back to the page makes it ask the server.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('This browser lost the key')).toBeVisible();
  await page.getByRole('button', { name: 'Start a new company' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.locator('[data-nav]')).toHaveCount(0);
});

test('the daily contract can be taken with a full desk, and nothing else', async ({ page, context }) => {
  await stage(context, 'level=30', '');
  await page.goto('/');
  await page.locator('[data-nav="contracts"]:visible').click();
  await expect(page.getByText('today’s contract still fits')).toBeVisible();
  const take = (kind: string) => page.locator(`li[data-kind="${kind}"]`).getByRole('button', { name: 'Take the job' });
  await expect(take('standard').first()).toBeDisabled();
  await take('daily').click();
  await expect(take('daily')).toHaveCount(0);
  await page.locator('[data-nav="contracts"]:visible').click();
  await expect(page.getByText('screens are full')).toBeVisible();
});

test('signing in waits for the guest that the first touch is creating', async ({ page }) => {
  const asked: string[] = [];
  await page.route('**/api/auth', async (route) => {
    const { type } = route.request().postDataJSON() as { type: string };
    asked.push(type);
    // A guest who arrived after the sign-in would take its place in this browser.
    if (type === 'guest') await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
    asked.push(`${type} done`);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('input[name="email"]').fill('nobody@example.com');
  await page.locator('input[name="password"]').fill('correct horse battery');
  await page.locator('form').getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Wrong email or password.')).toBeVisible();
  expect(asked.slice(0, 3)).toEqual(['guest', 'guest done', 'sign_in']);
});

test('asking what is wrong with a patch does not throw it away', async ({ page, context }) => {
  await stage(context, 'level=30', 'review=1');
  const { jobs, contracts } = await snapshot(page);
  const patch = jobs.find((j) => j.status === 'review')!;
  const desk = contracts.filter((c) => c.status === 'active');
  const contract = desk.find((c) => c.id === patch.contractId)!;
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Open contracts' }).getByRole('button').nth(desk.indexOf(contract)).click();
  await page.getByLabel('Project').getByRole('listitem').getByRole('button').nth(contract.bugs.find((b) => b.id === patch.bugId)!.fileIndex).click();
  await page.getByRole('button', { name: /Is it any good/ }).click();
  await expect(page.getByRole('dialog', { name: 'Team' })).toBeVisible();
  expect((await snapshot(page)).jobs).toContainEqual(expect.objectContaining({ id: patch.id, status: 'review' }));
});

test('an agent is hired, told to stop, sent on a break and let go', async ({ page, context }) => {
  const errors = complaints(page);
  await stage(context, 'level=30', 'agents=0', 'money=1000000');
  // Missing on plain http, which is what a phone gets from a computer in the same room.
  await page.addInitScript(() => Reflect.deleteProperty(Crypto.prototype, 'randomUUID'));
  await page.goto('/');
  await page.locator('[data-nav="team"]:visible').click();
  await page.getByRole('button', { name: /^Hire/ }).first().click();
  const file = page.getByRole('complementary', { name: /file$/ });
  const at = async () => (await snapshot(page)).jobs.map((j) => j.bugId);
  await expect(file.getByRole('button', { name: 'Stop' })).toBeVisible();
  const [bug] = await at();
  const left = (await snapshot(page)).player.money;
  await file.getByRole('button', { name: 'Stop' }).first().click();
  await expect.poll(at).not.toContain(bug);

  await file.getByRole('button', { name: 'Take a break' }).click();
  await expect.poll(at).toEqual([]);
  await file.getByRole('button', { name: 'Back to work' }).click();
  await expect.poll(async () => (await at()).length).toBe(1);

  await file.getByRole('button', { name: /^Let go/ }).click();
  await file.getByRole('button', { name: 'Say goodbye' }).click();
  await expect(file).toHaveCount(0);
  const { agents, jobs, player } = await snapshot(page);
  expect([agents, jobs]).toEqual([[], []]);
  expect(player.money).toBe((1_000_000 + left) / 2); // half of the price comes back
  expect(errors).toEqual([]);
});

test('a double click on the board counts once', async ({ page, context }) => {
  await stage(context, 'level=8', 'agents=0');
  await page.goto('/');
  const desk = async () => (await snapshot(page)).contracts.filter((c) => c.status === 'active').length;
  const before = await desk();
  await page.locator('[data-nav="contracts"]:visible').click();
  await page.getByRole('button', { name: 'Drop' }).first().dblclick();
  await page.waitForTimeout(500);
  expect(await desk()).toBe(before);
  await page.getByRole('button', { name: /^Lose/ }).click();
  await expect.poll(desk).toBe(before - 1);

  let rerolls = 0;
  page.on('request', (r) => void (r.postData()?.includes('"reroll"') && rerolls++));
  await page.getByRole('button', { name: 'New offers' }).dblclick();
  await page.waitForTimeout(500);
  expect(rerolls).toBe(1);
});

test.describe('by touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a finger that scrolls over broken code leaves it alone, and one that taps picks it up', async ({ page, context }) => {
    await stage(context, 'level=12', 'agents=0');
    await retell(page, (snap) => snap.contracts.forEach((c) => c.bugs.forEach((b) => (b.type = 'infinite_loop'))));
    await page.goto('/');
    const open = page.locator('[data-bug][data-state="open"]');
    const other = page.locator('[data-bug][data-state="dirty"]').first();
    await expect(open).toHaveCount(1);
    const files = page.getByLabel('Project').getByRole('listitem').getByRole('button');
    for (let i = 0; !(await other.count()); i++) await files.nth(i).tap();
    await page.waitForTimeout(700);
    const mine = await open.getAttribute('data-bug');
    await other.scrollIntoViewIfNeeded();
    const place = (await other.boundingBox())!;
    const swipe = { x: place.x + 120, y: place.y + place.height / 2, yDistance: 160, speed: 600, gestureSourceType: 'touch' } as const;
    await (await context.newCDPSession(page)).send('Input.synthesizeScrollGesture', swipe);
    await expect(open).toHaveAttribute('data-bug', mine!);
    await other.tap();
    await expect(open).not.toHaveAttribute('data-bug', mine!);
  });
});

test('a puzzle whose file is lost on the way is asked for again', async ({ page, context }) => {
  await stage(context, 'level=30', 'agents=0');
  await retell(page, (snap) => snap.contracts.forEach((c) => c.bugs.forEach((b) => (b.type = 'infinite_loop'))));
  let lost = 0;
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    const response = await route.fetch();
    if (lost >= 5 || !(await response.text()).includes('data-ring')) return route.fulfill({ response });
    lost++;
    return route.abort();
  });
  await page.goto('/');
  await expect(page.locator('[data-ring]').first()).toBeVisible({ timeout: 20_000 });
  expect(lost).toBe(5);
});

test('when the game breaks down, one press brings it back', async ({ page, context }) => {
  await stage(context, 'level=8', 'agents=0');
  await retell(page, (snap) => snap.contracts.forEach((c) => c.bugs.forEach((b) => (b.type = 'unheard_of' as never))));
  await page.goto('/');
  const again = page.getByRole('button', { name: 'Load it again' });
  await expect(again).toBeVisible();
  await page.unroute('**/api/game');
  await again.click();
  await expect(page.locator('[data-bug][data-state="open"]')).toHaveCount(1);
});

test('two tabs share one company', async ({ context }) => {
  await stage(context, 'level=12');
  const [a, b] = [await context.newPage(), await context.newPage()];
  await Promise.all([a.goto('/'), b.goto('/')]);
  for (const tab of [a, b]) await tab.locator('[data-nav="shop"]:visible').click();
  const before = await snapshot(a);
  const next = before.equipment.scrubber + 1;
  const buy = (tab: typeof a) => tab.request.post('/api/game', { data: { type: 'buy_equipment', key: 'coffee', tier: before.equipment.coffee + 1 } });
  await Promise.all([buy(a), buy(b), buy(a), buy(b)]);
  const after = await snapshot(b);
  expect(after.equipment.coffee - before.equipment.coffee).toBeLessThanOrEqual(1);
  expect(after.equipment.scrubber).toBeLessThan(next + 1);
  expect(after.player.money).toBeGreaterThanOrEqual(0);
});

test('a repair made offline is paid once the network returns', async ({ page, context }) => {
  await page.goto('/');
  await scrub(page);
  await expect.poll(async () => (await snapshot(page)).player.stats.handFixes).toBe(1);
  await page.locator('[data-target="syntax-slot"]').first().waitFor();
  await page.waitForTimeout(600);
  await context.setOffline(true);
  await fillGaps(page);
  await expect(page.getByText(/connection|offline|reconnect/i).first()).toBeVisible({ timeout: 10_000 });
  await context.setOffline(false);
  await expect.poll(async () => (await snapshot(page)).player.stats.handFixes, { timeout: 30_000 }).toBe(2);
});

test('the keyboard reaches every screen, and escape leaves it', async ({ page, context }) => {
  await stage(context, 'level=26');
  await page.goto('/');
  const bench = page.locator('[data-bug][data-state="open"]');
  await expect(bench).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(bench).toHaveCount(0);
  for (const screen of ['contracts', 'shop', 'team', 'career', 'settings']) {
    const nav = page.locator(`[data-nav="${screen}"]:visible`);
    await nav.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Tab');
    expect(await page.evaluate("document.activeElement !== document.body")).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(nav).toBeFocused();
  }
  // A file within a screen hands the focus back, too.
  await page.locator('[data-nav="team"]:visible').click();
  const badge = page.getByRole('dialog').locator('button[aria-expanded]').first();
  await badge.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('complementary', { name: /'s file$/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(badge).toBeFocused();
});

test('a file opened from the desk hands the focus back to the desk', async ({ page, context }) => {
  await stage(context, 'level=30');
  // Nobody finishes while this is going on, or the button would be gone.
  await retell(page, ({ jobs }) => jobs.forEach((j) => (j.endsAt += 3_600_000)));
  const told = page.waitForResponse('**/api/game');
  await page.goto('/');
  await told;
  const colleague = page.getByLabel('Agents at work').getByRole('button').first();
  await colleague.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('complementary', { name: /'s file$/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(colleague).toBeFocused();
});

test('sound settings survive a reload, and less motion means less motion', async ({ page, context }) => {
  await stage(context, 'level=8');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.locator('[data-nav="settings"]:visible').click();
  const music = page.getByRole('slider', { name: 'Music' });
  await music.focus();
  await page.keyboard.press('Home');
  // Leaving at once does not lose it.
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await snapshot(page)).settings.music).toBe(0);
  await page.reload();
  expect((await snapshot(page)).settings.music).toBe(0);
});

/** Whatever is wider than the sheet it is on and cannot be scrolled to, and every button that lies under another one. */
const MISFITS = `(() => {
  const sheet = document.querySelector('[role=dialog]'), out = [];
  for (const el of [document.documentElement, ...document.querySelectorAll('[role=dialog], [role=dialog] > *')])
    if (el.scrollWidth > el.clientWidth + 1 && !/auto|scroll/.test(getComputedStyle(el).overflowX)) out.push(el.tagName + '.' + el.className + ' is ' + (el.scrollWidth - el.clientWidth) + 'px too wide');
  for (const b of sheet?.querySelectorAll(':scope > header button') ?? []) {
    const r = b.getBoundingClientRect();
    for (const share of [0.05, 0.95]) if (!b.contains(document.elementFromPoint(r.left + r.width * share, r.top + r.height / 2))) out.push(b.textContent + ' is covered');
  }
  return out;
})()`;
for (const [name, width, height] of [['desktop', 1920, 1080], ['laptop', 1366, 768], ['tablet', 820, 1180], ['small tablet', 768, 1024], ['phone', 390, 844], ['small phone', 360, 640], ['phone held sideways', 750, 342], ['big phone held sideways', 915, 356]] as const) {
  test(`every screen fits a ${name}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900 });
    await stage(context, 'level=30');
    const page = await context.newPage();
    const errors = complaints(page);
    await page.goto(process.env.BASE_URL!);
    for (const screen of ['desk', 'office', 'contracts', 'shop', 'team', 'career', 'settings']) {
      const nav = page.locator(`[data-nav="${screen}"]:visible`);
      if (await nav.count()) await nav.first().click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `.data/screens/${width}-${screen}.png` });
      expect(await page.evaluate(MISFITS), screen).toEqual([]);
      if (screen === 'desk') expect((await page.locator('[data-editor]').boundingBox())!.height, 'room for the code').toBeGreaterThan(180);
    }
    for (const nav of await page.locator('[data-nav]:visible').all()) await expect(nav).toBeInViewport({ ratio: 1 });
    expect(errors).toEqual([]);
    await context.close();
  });
}

test('all of the first dirt can be reached on the narrowest of screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const dirt = page.locator('[data-target="corruption"]').first();
  await dirt.waitFor();
  await page.mouse.move(160, 480);
  await page.mouse.wheel(400, 0);
  await expect.poll(async () => { const b = (await dirt.boundingBox())!; return b.x + b.width; }).toBeLessThan(321);
});

test('one email belongs to one player, even when several ask for it at once', async ({ playwright }) => {
  const email = `race-${Date.now()}@example.com`;
  const people = await Promise.all([1, 2, 3].map(() => playwright.request.newContext({ baseURL: process.env.BASE_URL })));
  const answers = await Promise.all(people.map((p) => p.post('/api/auth', { data: { type: 'sign_up', email, password: 'correct horse battery' } })));
  expect(answers.map((a) => a.status()).sort()).toEqual([200, 409, 409]);
  await Promise.all(people.map((p) => p.dispose()));
});

test('strangers see no workbench data and get no session from bad requests', async ({ request }) => {
  const refused = await request.post('/api/game', { data: { type: 'sync' } });
  expect(refused.status()).toBe(401);
  expect(refused.headers()['cache-control']).toBe('no-store');
  expect((await request.post('/api/game', { data: { type: 'give_money', amount: 1 } })).status()).toBe(422);
});
