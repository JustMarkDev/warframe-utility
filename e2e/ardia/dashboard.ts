import { expectations } from "./lib";
import type { Smoke } from "./lib";

export const dashboard: Smoke = {
  name: "dashboard",
  path: (context) => context.harness,
  script: () => `
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('tenno syndicate automator')" });
await page.wait('.syndicate-card');
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('view mod catalog (2 items)')" });
await page.wait({ fn: "document.body.innerText.toLowerCase().includes('scattered justice')" });
${expectations("dashboard", [
  "Tenno Syndicate Automator",
  "Ardia Tenno",
  "Publish Offerings",
  "Record Market Transaction",
  "Log Completed Sale",
])}

const view = await page.evaluate(() => {
  const clean = (value) => (value || "").replace(/\\s+/g, " ").trim();
  const cards = [...document.querySelectorAll(".syndicate-card")].map((card) => {
    const slider = card.querySelector('input[type="range"]');
    return {
      faction: clean(card.querySelector(".faction-name")?.textContent),
      rank: card.querySelector(".rank-select")?.value ?? null,
      standing: slider?.value ?? null,
      max: slider?.max ?? null,
      offerings: clean(card.querySelector(".offerings-count")?.textContent),
      catalog: clean(card.querySelector(".btn-mods-toggle")?.textContent),
    };
  });
  return {
    cards,
    account: clean(document.querySelector(".user-badge")?.textContent),
    saleOptions: [...document.querySelectorAll("#mod-slug option")].map((option) => option.value),
    saleQuantity: document.querySelector("#quantity")?.value ?? null,
    logCount: document.querySelectorAll(".log-entry").length,
    errors: [...document.querySelectorAll(".log-msg.error")].map((entry) => clean(entry.textContent)),
  };
});

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};
const byFaction = Object.fromEntries(view.cards.map((card) => [card.faction, card]));

check(view.cards.length === 6, 'expected 6 syndicate cards, got ' + view.cards.length);
check(view.account === 'Ardia Tenno', 'unexpected account badge: ' + JSON.stringify(view.account));
check(view.saleQuantity === '1', 'sale quantity should start at 1, got ' + JSON.stringify(view.saleQuantity));
check(view.logCount > 0, 'the transaction console should show load logs');
check(view.errors.length === 0, 'unexpected error logs: ' + JSON.stringify(view.errors));

const steel = byFaction['steel meridian'];
check(Boolean(steel), 'steel meridian card is missing');
if (steel) {
  check(steel.rank === '5', 'steel meridian rank should be 5, got ' + JSON.stringify(steel.rank));
  check(steel.standing === '132000', 'steel meridian standing should be 132000, got ' + JSON.stringify(steel.standing));
  check(steel.max === '132000', 'steel meridian cap should be 132000, got ' + JSON.stringify(steel.max));
  check(steel.offerings === '5', 'steel meridian should list 5 offerings, got ' + JSON.stringify(steel.offerings));
  check(steel.catalog === 'View Mod Catalog (2 items)', 'unexpected steel meridian catalog button: ' + JSON.stringify(steel.catalog));
}

const perrin = byFaction['perrin sequence'];
check(Boolean(perrin), 'perrin sequence card is missing');
if (perrin) {
  check(perrin.rank === '4', 'perrin sequence rank should be 4, got ' + JSON.stringify(perrin.rank));
  check(perrin.standing === '75000', 'perrin sequence standing should be 75000, got ' + JSON.stringify(perrin.standing));
  check(perrin.max === '99000', 'perrin sequence cap should be 99000, got ' + JSON.stringify(perrin.max));
  check(perrin.offerings === '3', 'perrin sequence should list 3 offerings, got ' + JSON.stringify(perrin.offerings));
}

const loka = byFaction['new loka'];
check(Boolean(loka), 'new loka card is missing');
if (loka) {
  check(loka.rank === '3', 'new loka rank should be 3, got ' + JSON.stringify(loka.rank));
  check(loka.max === '70000', 'new loka cap should be 70000, got ' + JSON.stringify(loka.max));
  check(loka.offerings === '0', 'new loka should list 0 offerings, got ' + JSON.stringify(loka.offerings));
}

const expectedMods = [
  'abating_link',
  'abundant_mutation',
  'accumulating_whipclaw',
  'airburst_rounds',
  'assimilate',
  'capacitance',
  'path_of_statues',
  'scattered_justice',
];
check(
  JSON.stringify(view.saleOptions) === JSON.stringify(expectedMods),
  'sale dropdown should be the sorted mod catalog, got ' + JSON.stringify(view.saleOptions),
);

if (failures.length) throw new Error('dashboard: ' + failures.join('; '));
return { ok: true, cards: view.cards.length, saleOptions: view.saleOptions.length };
`,
};
