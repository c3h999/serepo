#!/usr/bin/env node
/**
 * serepo — AltStore / Feather / ESign / SideStore JSON source generator.
 * Zero external dependencies (Node.js 18+).
 *
 * Reads catalog.json, fetches releases from GitHub API, and writes docs/apps.json.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CATALOG_PATH = path.join(ROOT_DIR, "catalog.json");
const OUTPUT_PATH = path.join(ROOT_DIR, "docs", "apps.json");

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

async function fetchReleases(repo) {
  const url = `https://api.github.com/repos/${repo}/releases?per_page=30`;
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "serepo-source-builder/1.0",
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }

  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${repo}: ${await res.text()}`);
  }
  return res.json();
}

function cleanVersionFromTag(tagName, tagPrefix = "v") {
  if (tagPrefix && tagName.startsWith(tagPrefix)) {
    return tagName.slice(tagPrefix.length);
  }
  return tagName.replace(/^v/i, "");
}

function sanitizeReleaseNotes(body, fallbackTitle) {
  if (!body || !body.trim()) {
    return fallbackTitle || "Обновление приложения.";
  }
  return body
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

function shortDate(iso) {
  if (!iso) return new Date().toISOString().slice(0, 10);
  return iso.slice(0, 10);
}

async function buildAppEntry(appCfg, releaseCache) {
  const gh = appCfg.githubRelease;
  let versions = [];

  if (gh) {
    if (!releaseCache.has(gh.repo)) {
      console.log(`Fetching releases from ${gh.repo}...`);
      const releases = await fetchReleases(gh.repo);
      releaseCache.set(gh.repo, releases);
    }

    const allReleases = releaseCache.get(gh.repo);
    const assetRegex = new RegExp(gh.assetPattern || "\\.ipa$", "i");
    const prefix = gh.tagPrefix ?? "";
    const maxVersions = gh.maxVersions ?? 5;
    const overrides = gh.versionOverrides || {};

    const matching = allReleases
      .filter((r) => !r.draft && !r.prerelease)
      .filter((r) => (!prefix ? true : r.tag_name.startsWith(prefix)))
      .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));

    for (const rel of matching) {
      const ipaAsset = (rel.assets || []).find((a) => assetRegex.test(a.name));
      if (!ipaAsset) continue;

      const ov = overrides[rel.tag_name] || {};
      const ver = ov.version || cleanVersionFromTag(rel.tag_name, prefix);
      const entry = {
        version: ver,
        date: rel.published_at || rel.created_at,
        localizedDescription: sanitizeReleaseNotes(rel.body, rel.name),
        downloadURL: ipaAsset.browser_download_url,
        size: ipaAsset.size,
        minOSVersion: appCfg.minOSVersion || "17.0",
      };

      if (ov.buildVersion) {
        entry.buildVersion = String(ov.buildVersion);
      } else if (versions.length === 0 && gh.latestBuildVersion) {
        entry.buildVersion = String(gh.latestBuildVersion);
      }

      if (ov.displayTag) {
        entry._displayTag = ov.displayTag;
      }

      versions.push(entry);
      if (versions.length >= maxVersions) break;
    }
  } else if (Array.isArray(appCfg.staticVersions)) {
    versions = appCfg.staticVersions;
  }

  if (versions.length === 0) {
    console.warn(`WARNING: No IPA releases found for ${appCfg.name} (${appCfg.bundleIdentifier})`);
    return null;
  }

  const latest = versions[0];

  // Clean internal fields from AltStore/Feather version objects while keeping extra storefront metadata in _serepo
  const cleanVersions = versions.map(({ _displayTag, ...rest }) => rest);

  // Dual-format object: AltStore 2.0 / Feather 2.x (`versions[]`) + Legacy ESign / Scarlet top-level fields
  return {
    name: appCfg.name,
    bundleIdentifier: appCfg.bundleIdentifier,
    developerName: appCfg.developerName,
    subtitle: appCfg.subtitle,
    localizedDescription: appCfg.localizedDescription,
    iconURL: appCfg.iconURL,
    tintColor: appCfg.tintColor,
    category: appCfg.category || "utilities",
    // Legacy top-level fields for ESign / Scarlet / older Feather compatibility
    version: latest.version,
    versionDate: latest.date,
    versionDescription: latest.localizedDescription,
    downloadURL: latest.downloadURL,
    size: latest.size,
    // Modern AltStore 2.0 / SideStore / Feather versions array
    versions: cleanVersions,
    appPermissions: appCfg.appPermissions || { entitlements: [], privacy: {} },
    // Extra non-breaking metadata for the serepo web storefront
    _meta: {
      tags: appCfg.tags || [],
      repoUrl: appCfg.repoUrl || "",
      minOSVersion: appCfg.minOSVersion || "17.0",
      displayTag: latest._displayTag || `v${latest.version}`,
    },
  };
}

function buildNews(apps) {
  return apps
    .map((app) => {
      const latest = app.versions[0];
      const firstLine = (latest.localizedDescription || "")
        .split("\n")
        .map((l) => l.trim())
        .find(Boolean);
      return {
        title: `${app.name} ${app._meta?.displayTag || "v" + latest.version}`,
        identifier: `serepo-${app.bundleIdentifier}-${latest.version}-${shortDate(latest.date)}`,
        caption: firstLine || app.subtitle,
        date: latest.date,
        tintColor: app.tintColor,
        appID: app.bundleIdentifier,
        notify: false,
      };
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const releaseCache = new Map();
  const apps = [];

  for (const appCfg of catalog.apps) {
    const built = await buildAppEntry(appCfg, releaseCache);
    if (built) apps.push(built);
  }

  const latestTimestamp = apps
    .map((a) => a.versions[0]?.date)
    .filter(Boolean)
    .sort((a, b) => new Date(b) - new Date(a))[0];

  const output = {
    ...catalog.source,
    generatedAt: latestTimestamp || "2026-12-27T00:00:00Z",
    apps,
    news: buildNews(apps),
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(`Wrote ${OUTPUT_PATH} with ${apps.length} app(s):`);
  for (const a of apps) {
    console.log(
      `  - ${a.name} (${a.bundleIdentifier}) v${a.version} [${a.versions.length} version(s), ${(a.size / 1024 / 1024).toFixed(2)} MB]`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
