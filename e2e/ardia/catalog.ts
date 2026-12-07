import { expectations } from "./lib";
import type { Smoke } from "./lib";

export const catalog: Smoke = {
  name: "catalog",
  path: (context) => context.harness,
  script: () => `
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('tenno syndicate automator')" });
await page.wait('.syndicate-card');
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('view mod catalog (2 items)')" });
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('scattered justice')" });
${expectations("catalog", ["View Mod Catalog (2 items)"])}

const clicked = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.syndicate-card')].find((item) =>
    item.textContent.includes('steel meridian'),
  );
  const button = card?.querySelector('.btn-mods-toggle');
  if (!button) return false;
  button.click();
  return true;
});
if (!clicked) throw new Error('catalog: steel meridian catalog button is missing');
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('path of statues')" });

const opened = await page.evaluate(() => {
  const clean = (value) => (value || '').replace(/\\s+/g, ' ').trim();
  const card = [...document.querySelectorAll('.syndicate-card')].find((item) =>
    item.textContent.includes('steel meridian'),
  );
  return {
    button: clean(card?.querySelector('.btn-mods-toggle')?.textContent),
    pills: [...(card?.querySelectorAll('.mod-pill') ?? [])].map((pill) => clean(pill.textContent)),
  };
});

if (opened.button !== 'Hide Mod Catalog')
  throw new Error('catalog: expected the toggle to read Hide Mod Catalog, got ' + JSON.stringify(opened.button));
const expectedPills = ['path of statues', 'scattered justice'];
if (JSON.stringify(opened.pills) !== JSON.stringify(expectedPills))
  throw new Error('catalog: expected ' + JSON.stringify(expectedPills) + ', got ' + JSON.stringify(opened.pills));

await page.evaluate(() => {
  const card = [...document.querySelectorAll('.syndicate-card')].find((item) =>
    item.textContent.includes('steel meridian'),
  );
  card?.querySelector('.btn-mods-toggle')?.click();
});
await page.wait('.mods-list-drawer', { state: 'detached' });

return { ok: true, checked: opened.pills.length, collapsed: true };
`,
};
