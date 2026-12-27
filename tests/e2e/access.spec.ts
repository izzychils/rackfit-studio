import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = [
  ['landing page', '/'],
  ['shop', '/shop'],
  ['product page', '/shop/halo-bomber'],
  ['lookbook', '/lookbook'],
  ['look', '/lookbook/soft-landing'],
  ['designer', '/design'],
  ['how it works', '/how-it-works'],
  ['about', '/about'],
  ['help', '/help'],
  ['saved', '/saved'],
  ['account', '/account'],
  ['sign-in', '/sign-in'],
  ['sign-up', '/sign-up'],
  ['cart', '/cart'],
  ['checkout', '/checkout'],
  ['dashboard sign-in', '/admin'],
  ['privacy page', '/privacy'],
  ['rack', '/studio'],
  ['studio product', '/studio?item=halo-bomber'],
  ['avatar room', '/studio?item=halo-bomber&room=avatar'],
  ['photo room', '/studio?item=halo-bomber&room=photo'],
] as const;

for (const [name, path] of PAGES)
  test(`${name} has no accessibility violations and no sideways scroll`, async ({ page, viewport }) => {
    if (viewport!.width < 600) await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);
    await expect(page.getByRole('main')).toBeAttached();
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

test('keyboard focus is shown with a border or a fill, never an outline', async ({ page, viewport }) => {
  test.skip(viewport!.width < 600, 'the desktop header has every link in view');
  await page.goto('/shop');
  const look = () =>
    page.evaluate(() => {
      const { borderColor, backgroundColor, outlineColor, outlineStyle } = getComputedStyle(document.activeElement!);
      return { look: `${borderColor} ${backgroundColor}`, outline: `${outlineStyle} ${outlineColor}` };
    });
  const chip = page.getByRole('button', { name: /^Bottoms/ });
  const before = await chip.evaluate((e) => {
    const s = getComputedStyle(e);
    return `${s.borderColor} ${s.backgroundColor}`;
  });
  await page.getByRole('button', { name: /^Tops/ }).focus();
  await page.keyboard.press('Tab');
  await expect(chip).toBeFocused();
  await expect.poll(async () => (await look()).look).not.toBe(before);
  // Drawn only by Windows high-contrast mode, which repaints it.
  expect((await look()).outline).toMatch(/rgba\(0, 0, 0, 0\)$/);
});
