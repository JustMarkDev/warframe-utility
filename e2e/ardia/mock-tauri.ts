// In-browser stand-in for Tauri's IPC, used only by e2e/ardia/harness.html.
// The shipped app always runs inside Tauri; these fixtures exist so the web UI
// can be smoke-tested in a normal browser with Ardia.

const FACTION_KEYS = [
  "arbiters_of_hexis",
  "cephalon_suda",
  "new_loka",
  "perrin_sequence",
  "red_veil",
  "steel_meridian",
] as const;

type FactionKey = (typeof FACTION_KEYS)[number];

type Standing = {
  faction_key: FactionKey;
  standing: number;
  rank: number;
};

const STANDINGS: Standing[] = [
  { faction_key: "arbiters_of_hexis", standing: 50_000, rank: 5 },
  { faction_key: "cephalon_suda", standing: 0, rank: 0 },
  { faction_key: "new_loka", standing: 12_000, rank: 3 },
  { faction_key: "perrin_sequence", standing: 75_000, rank: 4 },
  { faction_key: "red_veil", standing: 25_000, rank: 5 },
  { faction_key: "steel_meridian", standing: 132_000, rank: 5 },
];

const MODS: Record<FactionKey, string[]> = {
  arbiters_of_hexis: ["assimilate", "capacitance"],
  cephalon_suda: [],
  new_loka: [],
  perrin_sequence: ["abating_link", "abundant_mutation"],
  red_veil: ["accumulating_whipclaw", "airburst_rounds"],
  steel_meridian: ["path_of_statues", "scattered_justice"],
};

const ALL_MODS = [...new Set(Object.values(MODS).flat())].sort();

function asFaction(value: unknown): FactionKey | null {
  return FACTION_KEYS.find((key) => key === value) ?? null;
}

function factionMods(args: Record<string, unknown>): string[] {
  const faction = asFaction(args.factionKey);
  const rank = typeof args.rank === "number" ? args.rank : 0;
  return faction && rank >= 4 ? MODS[faction] : [];
}

const handlers: Record<string, (args: Record<string, unknown>) => unknown> = {
  "plugin:event|listen": () => 1,
  "plugin:event|unlisten": () => null,
  "plugin:updater|check": () => null,
  load_syndicates: () => ({
    standings: STANDINGS,
    authenticated: true,
    account_name: "Ardia Tenno",
    auth_refresh_required: false,
  }),
  get_faction_mods: (args) => factionMods(args),
  get_all_mods: () => ALL_MODS,
  publish_syndicate: (args) => factionMods(args),
  record_sale: () => "steel_meridian",
  update_standing: (args) => {
    const faction = asFaction(args.factionKey);
    const state = STANDINGS.find((item) => item.faction_key === faction);
    if (!state) throw new Error(`Unknown faction '${String(args.factionKey)}'`);

    if (typeof args.rank === "number") state.rank = args.rank;
    if (typeof args.standing === "number") state.standing = args.standing;
    return { ...state };
  },
  start_in_app_login: () => null,
  cancel_login: () => null,
  logout: () => null,
};

let nextCallbackId = 0;

const internals = {
  async invoke(command: string, args: Record<string, unknown> = {}) {
    const handler = handlers[command];
    if (!handler) throw new Error(`No Ardia E2E mock for Tauri command '${command}'`);
    return handler(args);
  },
  transformCallback: () => ++nextCallbackId,
};

Object.assign(window, {
  __TAURI_INTERNALS__: internals,
  __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
});
