// One-time move of the site's photos and admin data into the S3 bucket.
//
//   npm run move:s3 -- --from=local    the photos kept in this project: 18 work
//                                      photos + the first 6 key handovers
//   npm run move:s3 -- --from=vercel   everything in the old Vercel Blob store,
//                                      including edits made in the Admin Portal
//                                      (only works once Vercel unblocks it)
//
// Everything is read before anything is written, and it stops if the bucket
// already holds data. Add --replace to overwrite that data on purpose; the
// bucket keeps old versions, so even that can be undone for 90 days.
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { list } from "@vercel/blob";
import { putImage, readJson, writeJson } from "../api/_storage.js";

const ROOT = path.join(import.meta.dirname, "..");
const args = process.argv.slice(2);
const source = args.find((a) => a.startsWith("--from="))?.slice("--from=".length);

async function fromLocal() {
  const workDir = path.join(ROOT, "src/assets/work");
  const seedDir = path.join(ROOT, "scripts/happy-clients-seed");
  const files = (await readdir(workDir)).filter((f) => /\.jpe?g$/i.test(f)).sort();
  const work = await Promise.all(
    files.map(async (file, order) => ({
      entry: {
        id: crypto.randomUUID(),
        title: `Project ${String(order + 1).padStart(2, "0")}`,
        category: "Exterior",
        location: "",
        order,
      },
      image: { buffer: await readFile(path.join(workDir, file)), type: "image/jpeg" },
    })),
  );
  const seed = JSON.parse(await readFile(path.join(seedDir, "clients.json"), "utf8"));
  const clients = await Promise.all(
    seed.map(async ({ file, ...details }, order) => ({
      entry: { id: crypto.randomUUID(), ...details, order },
      image: { buffer: await readFile(path.join(seedDir, file)), type: "image/jpeg" },
    })),
  );
  return { work, clients, settings: { clientsEnabled: true } };
}

async function download(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Old store answered ${res.status} (${(await res.text()).trim().slice(0, 80)}) for ${url}`);
  return res;
}

async function fromVercel() {
  const { blobs } = await list();
  const newest = async (base) => {
    const version = (b) => Number(b.pathname.match(/\.v(\d+)\.json$/)?.[1] ?? 0);
    const [latest] = blobs
      .filter((b) => b.pathname === `${base}.json` || b.pathname.startsWith(`${base}.v`))
      .sort((a, b) => version(b) - version(a));
    if (!latest) throw new Error(`${base} not found in the old store`);
    return (await download(latest.url)).json();
  };
  const image = async (url) => {
    const res = await download(url);
    return { buffer: Buffer.from(await res.arrayBuffer()), type: res.headers.get("content-type").split(";")[0] };
  };
  const withImages = (entries) =>
    Promise.all(entries.map(async ({ url, ...entry }) => ({ entry, image: await image(url) })));

  const settings = await newest("site-settings");
  return {
    work: await withImages(await newest("work-manifest")),
    clients: await withImages(await newest("clients-manifest")),
    settings,
    founder: settings.founderPhotoUrl ? await image(settings.founderPhotoUrl) : null,
  };
}

async function main() {
  if (source !== "local" && source !== "vercel") throw new Error("Say where from: --from=local or --from=vercel");

  const names = ["work-manifest.json", "clients-manifest.json", "site-settings.json"];
  const present = [];
  for (const name of names) if ((await readJson(name)) !== null) present.push(name);
  if (present.length && !args.includes("--replace")) {
    throw new Error(`The bucket already has ${present.join(", ")}. Nothing was changed. Add --replace to overwrite.`);
  }

  const data = await (source === "local" ? fromLocal() : fromVercel());
  const upload = async (folder, items) => {
    const entries = [];
    for (const { entry, image } of items) {
      entries.push({ ...entry, url: await putImage(folder, image.buffer, image.type) });
      console.log(`  ${folder}: ${entry.title ?? entry.name}`);
    }
    return entries;
  };
  const work = await upload("work", data.work);
  const clients = await upload("clients", data.clients);
  const settings = { ...data.settings };
  if (data.founder) settings.founderPhotoUrl = await putImage("founder", data.founder.buffer, data.founder.type);

  // Lists last: the site never points at a photo that isn't there yet.
  await writeJson("work-manifest.json", work);
  await writeJson("clients-manifest.json", clients);
  await writeJson("site-settings.json", settings);
  console.log(`\nMoved ${work.length} work photos and ${clients.length} Happy Clients. Section on: ${settings.clientsEnabled}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
