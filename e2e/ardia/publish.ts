import { expectations } from "./lib";
import type { Smoke } from "./lib";

export const publish: Smoke = {
  name: "publish",
  path: (context) => context.harness,
  script: () => `
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('tenno syndicate automator')" });
await page.wait('.syndicate-card');
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('view mod catalog (2 items)')" });
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('scattered justice')" });
${expectations("publish", ["Publish Offerings"])}

const openFor = async (faction) => {
  const clicked = await page.evaluate((name) => {
    const card = [...document.querySelectorAll('.syndicate-card')].find((item) =>
      item.textContent.includes(name),
    );
    const button = card?.querySelector('.btn-action');
    if (!button) return false;
    button.click();
    return true;
  }, faction);
  if (!clicked) throw new Error('publish: ' + faction + ' publish button is missing');
  await page.wait({ fn: "document.body.innerText.toLowerCase().includes('confirm market publication')" });
};

const readModal = () =>
  page.evaluate(() => {
    const clean = (value) => (value || '').replace(/\\s+/g, ' ').trim();
    const modal = document.querySelector('.publish-confirm');
    return {
      statValues: [...(modal?.querySelectorAll('.stat-value') ?? [])].map((value) =>
        clean(value.textContent),
      ),
      labels: [...(modal?.querySelectorAll('.stat-label') ?? [])].map((value) =>
        clean(value.textContent),
      ),
      mods: [...(modal?.querySelectorAll('.mod-pill-preview') ?? [])].map((value) =>
        clean(value.textContent),
      ),
      warning: clean(modal?.querySelector('.warning-text')?.textContent),
      empty: clean(modal?.querySelector('.no-mods-msg')?.textContent),
      confirm: clean(modal?.querySelector('.btn-confirm-publish')?.textContent),
    };
  });

const cancel = async () => {
  await page.evaluate(() => {
    document.querySelector('.publish-confirm .modal-footer .btn-secondary')?.click();
  });
  await page.wait('.publish-confirm', { state: 'detached' });
};

await openFor('steel meridian');
const funded = await readModal();
if (JSON.stringify(funded.labels) !== JSON.stringify(['Quantity per Mod', 'Total Mods to Publish']))
  throw new Error('publish: unexpected stat labels ' + JSON.stringify(funded.labels));
if (JSON.stringify(funded.statValues) !== JSON.stringify(['5', '2']))
  throw new Error('publish: expected 5 per mod and 2 mods, got ' + JSON.stringify(funded.statValues));
if (JSON.stringify(funded.mods) !== JSON.stringify(['path of statues', 'scattered justice']))
  throw new Error('publish: unexpected preview mods ' + JSON.stringify(funded.mods));
if (funded.confirm !== 'Confirm & Publish')
  throw new Error('publish: funded confirm should say Confirm & Publish, got ' + JSON.stringify(funded.confirm));
await cancel();

await openFor('cephalon suda');
const unfunded = await readModal();
if (!unfunded.warning.includes('below the 25,000 threshold'))
  throw new Error('publish: missing threshold warning, got ' + JSON.stringify(unfunded.warning));
if (unfunded.confirm !== 'Confirm Deletion')
  throw new Error('publish: unfunded confirm should say Confirm Deletion, got ' + JSON.stringify(unfunded.confirm));
if (unfunded.empty !== 'No mods available at this rank level.')
  throw new Error('publish: missing empty catalog message, got ' + JSON.stringify(unfunded.empty));
await cancel();

return { ok: true, funded: funded.mods.length, unfunded: unfunded.mods.length };
`,
};
