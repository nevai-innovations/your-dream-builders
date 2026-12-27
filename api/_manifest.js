// Shared helpers for the lists behind the site: work photos, Happy Clients and
// the site settings. Each is one small JSON file in the bucket's private data/
// folder, which keeps display order in one place.
import { readJson, writeJson } from "./_storage.js";

const MANIFEST_PATH = "work-manifest.json";
// Happy Clients (key handovers + testimonials) keep their own list alongside.
export const CLIENTS_MANIFEST_PATH = "clients-manifest.json";

// Empty only when nothing was ever saved; throws if storage can't be read.
export async function readManifest(path = MANIFEST_PATH) {
  return (await readJson(path)) ?? [];
}

export async function writeManifest(entries, path = MANIFEST_PATH) {
  return writeJson(path, entries);
}

// Small site-wide switches set from the /update page (e.g. whether the Happy
// Clients section is shown). Stored as one JSON object, like the manifests.
const SETTINGS_PATH = "site-settings.json";
const DEFAULT_SETTINGS = {
  clientsEnabled: false,
  founderPhotoUrl: null,
  // stats band numbers; null values fall back to the site's built-in defaults
  stats: { projectsCompleted: null, yearsExperience: null },
};

export async function readSettings() {
  return { ...DEFAULT_SETTINGS, ...(await readJson(SETTINGS_PATH)) };
}

export async function writeSettings(settings) {
  return writeJson(SETTINGS_PATH, settings);
}

export function checkPassword(req) {
  const expected = process.env.UPDATE_PAGE_PASSWORD;
  const provided = req.headers["x-update-password"];
  return Boolean(expected) && provided === expected;
}
