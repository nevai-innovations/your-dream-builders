// Editable site numbers (the blue stats band), changed from the /update page.
//   GET  -> { stats: { projectsCompleted, yearsExperience } } -- public; a null
//           value means "use the site's built-in default"
//   POST -> password-protected { stats: { projectsCompleted, yearsExperience } }
//           an empty/null value resets that number to its default
import { readSettings, writeSettings, checkPassword } from "./_manifest.js";
import { withStorage } from "./_storage.js";

const MAX = 100000;

// "" / null -> null (use default); otherwise a whole number in range, or an error
function parseCount(value, label) {
  if (value === null || value === undefined || value === "") return { value: null };
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > MAX) return { error: `${label} must be a whole number from 0 to ${MAX}` };
  return { value: n };
}

export default withStorage(async function handler(req, res) {
  if (req.method === "GET") {
    const { stats } = await readSettings();
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.status(200).json({ stats });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  if (!checkPassword(req)) {
    res.status(401).json({ error: "Incorrect password" });
    return;
  }

  const input = (req.body || {}).stats || {};
  const projects = parseCount(input.projectsCompleted, "Projects completed");
  const years = parseCount(input.yearsExperience, "Years experience");
  const error = projects.error || years.error;
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const settings = await readSettings();
  const stats = { projectsCompleted: projects.value, yearsExperience: years.value };
  await writeSettings({ ...settings, stats });
  res.status(200).json({ stats });
});
