#!/usr/bin/env node
// Switch this checkout between its published identity and a local
// development identity, so a dev copy can run beside the npm-installed
// plugin. bb derives the plugin id from the package name, and one id can be
// installed only once, so the dev copy needs its own name.
//
//   node scripts/dev-name.mjs on      bb-plugin-tiger-typography-dev → id tiger-typography-dev
//   node scripts/dev-name.mjs off     back to bb-plugin-tiger-typography
//   node scripts/dev-name.mjs check   exit 1 while the dev identity is on, or while dist/ was built for
//                                     another id or version (used by `npm run check` and prepublishOnly)
//
// `on` keeps the original fields under `bbDevOriginal` and `off` restores
// them, so the file comes back byte for byte. The dev copy declares no skills
// (the published plugin's skill would be injected twice) and is private.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "package.json");
const manifest = JSON.parse(readFileSync(file, "utf8"));
const mode = process.argv[2];
const DEV_SUFFIX = "-dev";
const isDev = manifest.bbDevOriginal !== undefined || manifest.name.endsWith(DEV_SUFFIX);

function save(next) {
  writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
}

function pluginId(name) {
  return name.replace(/^@[^/]+\//, "").replace(/^bb-plugin-/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

switch (mode) {
  case "on": {
    if (isDev) {
      console.log(`Already on: ${manifest.name} (id ${pluginId(manifest.name)}).`);
      break;
    }
    const original = { name: manifest.name, bbName: manifest.bb.name, bbDescription: manifest.bb.description, bbSkills: manifest.bb.skills, private: manifest.private };
    const next = { ...manifest, name: `${manifest.name}${DEV_SUFFIX}`, private: true, bbDevOriginal: original };
    next.bb = { ...manifest.bb, name: `${manifest.bb.name} (dev)`, description: `Local development copy. ${manifest.bb.description}`, skills: [] };
    save(next);
    console.log(`Dev identity on: ${next.name} (id ${pluginId(next.name)}).`);
    console.log("Next: bb plugin install .   (once)   then   npm run dev");
    console.log("Both copies write the same CSS tokens, so disable the other while developing:");
    console.log(`  bb plugin disable ${pluginId(original.name)}`);
    break;
  }
  case "off": {
    if (!isDev) {
      console.log(`Already off: ${manifest.name}.`);
      break;
    }
    const original = manifest.bbDevOriginal ?? {};
    const { bbDevOriginal: _dropped, private: _private, ...rest } = manifest;
    const next = { ...rest, name: original.name ?? manifest.name.replace(/-dev$/, "") };
    const { skills: _skills, ...bb } = manifest.bb;
    next.bb = { ...bb, name: original.bbName ?? manifest.bb.name.replace(/ \(dev\)$/, ""), description: original.bbDescription ?? manifest.bb.description.replace(/^Local development copy\. /, "") };
    if (original.bbSkills !== undefined) next.bb.skills = original.bbSkills;
    if (original.private !== undefined) next.private = original.private;
    // Keep the published key order: name first, bb block intact.
    const order = ["name", "version", "type", "description", "license", "repository", "homepage", "keywords", "files", "engines", "bb", "bbMarketplace", "dependencies", "devDependencies", "scripts"];
    const ordered = {};
    for (const key of order) if (key in next) ordered[key] = next[key];
    for (const key of Object.keys(next)) if (!(key in ordered)) ordered[key] = next[key];
    save(ordered);
    console.log(`Dev identity off: ${ordered.name} (id ${pluginId(ordered.name)}).`);
    break;
  }
  case "check": {
    if (isDev) {
      console.error(`package.json carries the dev identity (${manifest.name}). Run \`npm run dev:off\` before committing, checking or publishing.`);
      process.exit(1);
    }
    console.log(`Identity: ${manifest.name} (id ${pluginId(manifest.name)}).`);
    // A stale dist/ (built under the dev identity, or before a version bump)
    // ships bundles bb rejects: managed installs compare each *.meta.json's
    // pluginId and pluginVersion with the manifest. 0.2.0 went out that way.
    const id = pluginId(manifest.name);
    const distDir = join(dirname(file), "dist");
    for (const name of ["server.meta.json", "app.meta.json"]) {
      const path = join(distDir, name);
      if (!existsSync(path)) continue;
      const meta = JSON.parse(readFileSync(path, "utf8"));
      if (meta.pluginId !== id || meta.pluginVersion !== manifest.version) {
        console.error(`dist/${name} was built for ${meta.pluginId}@${meta.pluginVersion}, but package.json is ${id}@${manifest.version}. Run \`bb plugin build\` before publishing.`);
        process.exit(1);
      }
    }
    if (existsSync(join(distDir, "app.meta.json"))) console.log(`dist/ matches ${id}@${manifest.version}.`);
    break;
  }
  default:
    console.error("Usage: node scripts/dev-name.mjs on|off|check");
    process.exit(2);
}
