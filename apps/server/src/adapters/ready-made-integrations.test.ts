import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { integrationTestSchema } from "@varanda/contract";
import { expect, test } from "vitest";
import type { Answers } from "../integrations/ports.ts";
import {
  findReadyMadeIntegration,
  type ReadyMadeIntegration,
  readyMadeIntegrations,
} from "../integrations/ready-made.ts";
import { createSession } from "../integrations/session.ts";
import { createExpressions } from "./expressions.ts";
import { createIntegrationRoutes } from "./integration-routes.ts";
import { createSessionLogins } from "./session-logins.ts";

const readAnswers = createExpressions();

function loadFixtures(entry: ReadyMadeIntegration): Answers {
  return Object.fromEntries(
    entry.definition.routes.map(({ name }) => [
      name,
      readFileSync(
        new URL(`../integrations/fixtures/${entry.id}/${name}.json`, import.meta.url),
        "utf8",
      ),
    ]),
  );
}

async function evaluate(id: string, answers?: Answers) {
  const entry = findReadyMadeIntegration(id);
  if (!entry) throw new Error(`Missing ready-made Integration "${id}"`);
  const { figures, list } = entry.definition;
  const result = await readAnswers(answers ?? loadFixtures(entry), { figures, list });
  expect(integrationTestSchema.parse(result)).toEqual(result);
  return result;
}

test.each(readyMadeIntegrations)(
  "$id evaluates cleanly against its checked-in example answers",
  async (entry) => {
    const result = await evaluate(entry.id);
    expect(result.isSuccessful).toBe(true);
  },
);

test("qBittorrent reads transfer speeds, active counts and downloading progress list", async () => {
  expect(await evaluate("qbittorrent")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "download-speed",
        description: { en: "Download", pt: "Download" },
        unit: "bytes-per-second",
        value: 12_582_912,
      },
      {
        id: "upload-speed",
        description: { en: "Upload", pt: "Upload" },
        unit: "bytes-per-second",
        value: 1_048_576,
      },
      {
        id: "downloading",
        description: { en: "Downloading", pt: "Baixando" },
        unit: "number",
        value: 4,
      },
      {
        id: "seeding",
        description: { en: "Seeding", pt: "Semeando" },
        unit: "number",
        value: 2,
      },
    ],
    list: {
      rows: [
        { title: "ubuntu-24.04-desktop-amd64.iso", detail: "linux", progressPercent: 74 },
        { title: "debian-12.8.0-amd64-netinst.iso", detail: "downloading", progressPercent: 25 },
        { title: "opensuse-leap-15.6-x86_64.iso", detail: "linux", progressPercent: 0 },
        { title: "fedora-workstation-41.iso", detail: "linux", progressPercent: 0 },
      ],
      remainingCount: 0,
    },
  });
});

test("Jellyfin reads library counts, filtered active sessions and calculated playback/transcode progress", async () => {
  expect(await evaluate("jellyfin")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "movies",
        description: { en: "Movies", pt: "Filmes" },
        unit: "number",
        value: 142,
      },
      {
        id: "series",
        description: { en: "Series", pt: "Séries" },
        unit: "number",
        value: 28,
      },
      {
        id: "episodes",
        description: { en: "Episodes", pt: "Episódios" },
        unit: "number",
        value: 1250,
      },
      {
        id: "playing",
        description: { en: "Playing", pt: "Reproduzindo" },
        unit: "number",
        value: 4,
      },
    ],
    list: {
      rows: [
        { title: "Andor — One Way Out", detail: "alice", progressPercent: 50 },
        { title: "Big Buck Bunny", detail: "bob", progressPercent: 0 },
        { title: "Local News", detail: "carol", progressPercent: 64.5 },
        { title: "Weather Channel", detail: "dave", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Portainer reads container counts and strips leading slashes from container names", async () => {
  expect(await evaluate("portainer")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "running",
        description: { en: "Running", pt: "Em execução" },
        unit: "number",
        value: 5,
      },
      {
        id: "stopped",
        description: { en: "Stopped", pt: "Parados" },
        unit: "number",
        value: 2,
      },
      {
        id: "total",
        description: { en: "Total", pt: "Total" },
        unit: "number",
        value: 7,
      },
    ],
    list: {
      rows: [
        { title: "backup-runner", detail: "Exited (0) 2 hours ago", progressPercent: null },
        { title: "caddy", detail: "Up 14 days", progressPercent: null },
        { title: "jellyfin", detail: "Up 6 days (healthy)", progressPercent: null },
        { title: "pihole", detail: "Up 14 days (healthy)", progressPercent: null },
        { title: "portainer", detail: "Up 14 days", progressPercent: null },
      ],
      remainingCount: 2,
    },
  });
});

test("Sonarr reads series, episodes, missing and queue with cross-route series lookup", async () => {
  expect(await evaluate("sonarr")).toEqual({
    isSuccessful: true,
    figures: [
      { id: "series", description: { en: "Series", pt: "Séries" }, unit: "number", value: 3 },
      {
        id: "episodes",
        description: { en: "Episodes", pt: "Episódios" },
        unit: "number",
        value: 47,
      },
      { id: "missing", description: { en: "Missing", pt: "Faltando" }, unit: "number", value: 14 },
      { id: "queued", description: { en: "Queued", pt: "Na fila" }, unit: "number", value: 4 },
    ],
    list: {
      rows: [
        { title: "Andor — Make It Stop", detail: "downloading", progressPercent: 50 },
        { title: "Severance — Cold Harbor", detail: "queued", progressPercent: 0 },
        { title: "Unmatched.Release.S01E01.1080p", detail: "warning", progressPercent: null },
        { title: "Chernobyl", detail: "completed", progressPercent: 100 },
      ],
      remainingCount: 0,
    },
  });
});

test("Radarr reads movie counts, missing count and download queue progress", async () => {
  expect(await evaluate("radarr")).toEqual({
    isSuccessful: true,
    figures: [
      { id: "movies", description: { en: "Movies", pt: "Filmes" }, unit: "number", value: 4 },
      {
        id: "downloaded",
        description: { en: "Downloaded", pt: "Baixados" },
        unit: "number",
        value: 3,
      },
      { id: "missing", description: { en: "Missing", pt: "Faltando" }, unit: "number", value: 1 },
      { id: "queued", description: { en: "Queued", pt: "Na fila" }, unit: "number", value: 3 },
    ],
    list: {
      rows: [
        { title: "Blade Runner 2049", detail: "downloading", progressPercent: 60 },
        { title: "Interstellar.2014.1080p.BluRay", detail: "queued", progressPercent: 0 },
        { title: "Metadata.Pending.2025.1080p", detail: "delay", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Prowlarr reads enabled indexers, aggregate stats and sorted indexer list", async () => {
  expect(await evaluate("prowlarr")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "indexers",
        description: { en: "Indexers", pt: "Indexadores" },
        unit: "number",
        value: 6,
      },
      {
        id: "queries",
        description: { en: "Queries", pt: "Consultas" },
        unit: "number",
        value: 350,
      },
      { id: "grabs", description: { en: "Grabs", pt: "Capturas" }, unit: "number", value: 40 },
      { id: "failed", description: { en: "Failed", pt: "Falhas" }, unit: "number", value: 6 },
    ],
    list: {
      rows: [
        { title: "AlphaTracker", detail: "torrent", progressPercent: null },
        { title: "BetaUsenet", detail: "usenet", progressPercent: null },
        { title: "DeltaTracker", detail: "torrent", progressPercent: null },
        { title: "GammaUsenet", detail: "usenet", progressPercent: null },
        { title: "OmegaTracker", detail: "torrent", progressPercent: null },
      ],
      remainingCount: 1,
    },
  });
});

test("Bazarr reads missing subtitle counts, health badges and combined wanted list", async () => {
  expect(await evaluate("bazarr")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "missing-episodes",
        description: { en: "Missing episodes", pt: "Episódios sem legenda" },
        unit: "number",
        value: 6,
      },
      {
        id: "missing-movies",
        description: { en: "Missing movies", pt: "Filmes sem legenda" },
        unit: "number",
        value: 2,
      },
      {
        id: "throttled-providers",
        description: { en: "Throttled providers", pt: "Provedores limitados" },
        unit: "number",
        value: 1,
      },
      {
        id: "health-issues",
        description: { en: "Health issues", pt: "Alertas" },
        unit: "number",
        value: 0,
      },
    ],
    list: {
      rows: [
        { title: "Andor — 2x10", detail: "Portuguese, English", progressPercent: null },
        { title: "Severance — 2x09", detail: "Portuguese", progressPercent: null },
        { title: "Arrival", detail: "Portuguese", progressPercent: null },
        { title: "Dune", detail: "English", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Beszel counts systems and triggered alerts, and lists the offline systems first", async () => {
  expect(await evaluate("beszel")).toEqual({
    isSuccessful: true,
    figures: [
      { id: "systems", description: { en: "Systems", pt: "Sistemas" }, unit: "number", value: 6 },
      { id: "online", description: { en: "Online", pt: "Online" }, unit: "number", value: 3 },
      { id: "offline", description: { en: "Offline", pt: "Offline" }, unit: "number", value: 3 },
      {
        id: "alerts",
        description: { en: "Active alerts", pt: "Alertas ativos" },
        unit: "number",
        value: 2,
      },
    ],
    list: {
      rows: [
        { title: "backup", detail: "down", progressPercent: null },
        { title: "media-server", detail: "paused", progressPercent: null },
        { title: "workshop", detail: "pending", progressPercent: null },
        { title: "gateway", detail: "CPU 3% · RAM 17%", progressPercent: null },
        { title: "hypervisor", detail: "CPU 46% · RAM 82%", progressPercent: null },
      ],
      remainingCount: 1,
    },
  });
});

test("Beszel shows the status of a system that has no usage to show", async () => {
  const systems = [
    { name: "no-info", status: "down", info: null },
    { name: "empty-info", status: "pending", info: {} },
    { name: "old-info", status: "paused", info: { cpu: 90, mp: 80 } },
    { name: "up-empty-info", status: "up", info: {} },
    { name: "up-no-memory", status: "up", info: { cpu: 5 } },
    { name: "up-idle", status: "up", info: { cpu: 0, mp: 0 } },
  ];
  const detailsOf = async (items: typeof systems) => {
    const result = await evaluate("beszel", {
      systems: JSON.stringify({ items, totalItems: items.length }),
      alerts: JSON.stringify({ items: [], totalItems: 0 }),
    });
    return result.isSuccessful && result.list?.rows.map(({ detail }) => detail);
  };
  expect(await detailsOf(systems.slice(0, 3))).toEqual(["down", "pending", "paused"]);
  expect(await detailsOf(systems.slice(3))).toEqual(["up", "up", "CPU 0% · RAM 0%"]);
});

test("Seerr reads request and open issue counts without a list", async () => {
  expect(await evaluate("seerr")).toEqual({
    isSuccessful: true,
    figures: [
      { id: "pending", description: { en: "Pending", pt: "Pendentes" }, unit: "number", value: 3 },
      {
        id: "processing",
        description: { en: "Processing", pt: "Em andamento" },
        unit: "number",
        value: 4,
      },
      {
        id: "available",
        description: { en: "Available", pt: "Disponíveis" },
        unit: "number",
        value: 30,
      },
      {
        id: "open-issues",
        description: { en: "Open issues", pt: "Problemas abertos" },
        unit: "number",
        value: 2,
      },
    ],
    list: null,
  });
});

test("Cleanuparr reads v2 stats and recent struck download items", async () => {
  expect(await evaluate("cleanuparr")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "strikes",
        description: { en: "Strikes", pt: "Penalidades" },
        unit: "number",
        value: 18,
      },
      { id: "removed", description: { en: "Removed", pt: "Removidos" }, unit: "number", value: 4 },
      { id: "cleaned", description: { en: "Cleaned", pt: "Limpos" }, unit: "number", value: 15 },
      {
        id: "recovered",
        description: { en: "Recovered", pt: "Recuperados" },
        unit: "number",
        value: 5,
      },
    ],
    list: {
      rows: [
        { title: "Andor.S02E03.1080p.WEB-DL", detail: "Stalled", progressPercent: null },
        { title: "Dune.Part.Two.2024.2160p.Remux", detail: "FailedImport", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Maintainerr reads what it handled, the reclaimable space and its largest active collections", async () => {
  expect(await evaluate("maintainerr")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "items",
        description: { en: "Items handled", pt: "Itens gerenciados" },
        unit: "number",
        value: 389,
      },
      { id: "movies", description: { en: "Movies", pt: "Filmes" }, unit: "number", value: 56 },
      {
        id: "episodes",
        description: { en: "Episodes", pt: "Episódios" },
        unit: "number",
        value: 318,
      },
      {
        id: "reclaimable",
        description: { en: "Reclaimable", pt: "Recuperável" },
        unit: "bytes",
        value: 393_526_378_496,
      },
    ],
    list: {
      rows: [
        { title: "Ended shows", detail: "2 · 240 GB", progressPercent: null },
        { title: "Unwatched movies", detail: "3 · 96 GB", progressPercent: null },
        { title: "Watched episodes", detail: "2 · 19 GB", progressPercent: null },
        { title: "Leaving soon", detail: "1 · 12 GB", progressPercent: null },
        { title: "Old seasons", detail: "1 · 512 MB", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Pi-hole reads DNS query summary, blocklist size and top blocked domains", async () => {
  expect(await evaluate("pi-hole")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "queries",
        description: { en: "Queries", pt: "Consultas" },
        unit: "number",
        value: 48_250,
      },
      {
        id: "blocked",
        description: { en: "Blocked", pt: "Bloqueadas" },
        unit: "number",
        value: 9_650,
      },
      {
        id: "percent-blocked",
        description: { en: "Percent blocked", pt: "Bloqueio" },
        unit: "percentage",
        value: 20,
      },
      {
        id: "blocklist",
        description: { en: "Domains on blocklist", pt: "Domínios bloqueados" },
        unit: "number",
        value: 142_850,
      },
    ],
    list: {
      rows: [
        { title: "telemetry.example.test", detail: "2140", progressPercent: null },
        { title: "ads.example.test", detail: "1580", progressPercent: null },
        { title: "metrics.example.test", detail: "910", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Nginx Proxy Manager reads host counts, certificate count and sorted proxy hosts", async () => {
  expect(await evaluate("nginx-proxy-manager")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "proxy-hosts",
        description: { en: "Proxy hosts", pt: "Hosts proxy" },
        unit: "number",
        value: 6,
      },
      {
        id: "redirections",
        description: { en: "Redirections", pt: "Redirecionamentos" },
        unit: "number",
        value: 2,
      },
      { id: "streams", description: { en: "Streams", pt: "Streams" }, unit: "number", value: 1 },
      {
        id: "certificates",
        description: { en: "Certificates", pt: "Certificados" },
        unit: "number",
        value: 2,
      },
    ],
    list: {
      rows: [
        { title: "git.example.test", detail: "http://10.0.0.15:3000", progressPercent: null },
        { title: "home.example.test", detail: "http://10.0.0.5:3000", progressPercent: null },
        { title: "jellyfin.example.test", detail: "http://10.0.0.10:8096", progressPercent: null },
        { title: "radarr.example.test", detail: "http://10.0.0.13:7878", progressPercent: null },
        { title: "romm.example.test", detail: "https://10.0.0.20:8080", progressPercent: null },
      ],
      remainingCount: 1,
    },
  });
});

test("Recyclarr reads the last finished sync and lists the instances that need attention first", async () => {
  expect(await evaluate("recyclarr")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "instances",
        description: { en: "Instances", pt: "Instâncias" },
        unit: "number",
        value: 5,
      },
      {
        id: "last-status",
        description: { en: "Last sync", pt: "Último sync" },
        unit: "text",
        value: "partial",
      },
      { id: "errors", description: { en: "Errors", pt: "Erros" }, unit: "number", value: 3 },
      { id: "warnings", description: { en: "Warnings", pt: "Avisos" }, unit: "number", value: 4 },
    ],
    list: {
      rows: [
        { title: "anime", detail: "left out", progressPercent: null },
        { title: "movies-4k", detail: "partial", progressPercent: null },
        { title: "series", detail: "failed", progressPercent: null },
        { title: "movies", detail: "succeeded", progressPercent: null },
        { title: "new-series", detail: null, progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

test("Recyclarr counts an instance that a failure stopped as an error, although it reports none", async () => {
  const lastSync = { status: "failed", outcomeCounts: { error: 0, warning: 0, info: 0 } };
  expect(
    await evaluate("recyclarr", {
      instances: JSON.stringify({ instances: [{ name: "movies", status: "valid", lastSync }] }),
      jobs: JSON.stringify({ jobs: [{ status: "Failed", result: "failed" }] }),
    }),
  ).toMatchObject({ figures: [{ value: 1 }, { value: "failed" }, { value: 1 }, { value: 0 }] });
});

test("Recyclarr shows its instances before the first sync", async () => {
  expect(
    await evaluate("recyclarr", {
      instances: JSON.stringify({ instances: [{ name: "movies", status: "valid", errors: [] }] }),
      jobs: JSON.stringify({ jobs: [] }),
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 1 }, { value: "–" }, { value: 0 }, { value: 0 }],
    list: { rows: [{ title: "movies", detail: null }], remainingCount: 0 },
  });
});

test("RomM reads library totals and platforms sorted by game count", async () => {
  expect(await evaluate("romm")).toEqual({
    isSuccessful: true,
    figures: [
      {
        id: "platforms",
        description: { en: "Platforms", pt: "Plataformas" },
        unit: "number",
        value: 6,
      },
      { id: "games", description: { en: "Games", pt: "Jogos" }, unit: "number", value: 312 },
      { id: "saves", description: { en: "Saves", pt: "Saves" }, unit: "number", value: 48 },
      {
        id: "size",
        description: { en: "Library size", pt: "Tamanho" },
        unit: "bytes",
        value: 128_849_018_880,
      },
    ],
    list: {
      rows: [
        { title: "Game Boy Advance", detail: "115", progressPercent: null },
        { title: "SNES", detail: "84", progressPercent: null },
        { title: "PlayStation", detail: "42", progressPercent: null },
        { title: "Nintendo 64", detail: "31", progressPercent: null },
        { title: "PlayStation 2", detail: "25", progressPercent: null },
      ],
      remainingCount: 1,
    },
  });
});

test("TeamSpeak reads its limits and lists the people online, without query clients", async () => {
  expect(await evaluate("teamspeak")).toEqual({
    isSuccessful: true,
    figures: [
      { id: "online", description: { en: "Online", pt: "Online" }, unit: "number", value: 3 },
      { id: "slots", description: { en: "Max clients", pt: "Limite" }, unit: "number", value: 32 },
      { id: "channels", description: { en: "Channels", pt: "Canais" }, unit: "number", value: 4 },
      {
        id: "uptime",
        description: { en: "Uptime", pt: "Tempo ativo" },
        unit: "duration",
        value: 432_180,
      },
    ],
    list: {
      rows: [
        { title: "Alice", detail: null, progressPercent: null },
        { title: "Bob", detail: "Back in 10 minutes", progressPercent: null },
        { title: "Carol", detail: "away", progressPercent: null },
      ],
      remainingCount: 0,
    },
  });
});

const teamspeakAnswer = (body: unknown) =>
  JSON.stringify({ body, status: { code: 0, message: "ok" } });
const teamspeakAnswers = {
  host: teamspeakAnswer([{ instance_uptime: "60", virtualservers_total_maxclients: "32" }]),
  channels: teamspeakAnswer([{ cid: "1", channel_name: "Default Channel" }]),
};
const teamspeakError = (code: number, message: string) =>
  JSON.stringify({ status: { code, message } });

test.each([
  ["only query clients", teamspeakAnswer([{ client_nickname: "serveradmin", client_type: "1" }])],
  ["an empty list", teamspeakAnswer([])],
  ["a null body", teamspeakAnswer(null)],
  ["the error for an empty result", teamspeakError(1281, "database empty result set")],
])("TeamSpeak shows nobody online for %s", async (_case, clients) => {
  expect(await evaluate("teamspeak", { ...teamspeakAnswers, clients })).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 32 }, { value: 1 }, { value: 60 }],
    list: { rows: [], remainingCount: 0 },
  });
});

test("TeamSpeak also reads numbers that are not in text", async () => {
  expect(
    await evaluate("teamspeak", {
      host: teamspeakAnswer([{ instance_uptime: 60, virtualservers_total_maxclients: 32 }]),
      channels: teamspeakAnswers.channels,
      clients: teamspeakAnswer([
        { client_nickname: "Alice", client_type: 0, client_away: 1, client_away_message: "" },
        { client_nickname: "serveradmin", client_type: 1 },
      ]),
    }),
  ).toMatchObject({
    figures: [{ value: 1 }, { value: 32 }, { value: 1 }, { value: 60 }],
    list: { rows: [{ title: "Alice", detail: "away" }] },
  });
});

test.each([
  ["host", 2568, "insufficient client permissions"],
  ["channels", 1024, "invalid serverID"],
  ["clients", 5120, "out of scope"],
])("TeamSpeak does not take a refused %s route for zeros", async (route, code, message) => {
  expect(
    await evaluate("teamspeak", {
      ...teamspeakAnswers,
      clients: teamspeakAnswer([]),
      [route]: teamspeakError(code, message),
    }),
  ).toEqual({ isSuccessful: false, reason: "answer-changed" });
});

test.each<{
  id: string;
  answers: Answers;
  expected: { figures: { value: number | string }[]; list: { rows: []; remainingCount: 0 } | null };
}>([
  {
    id: "qbittorrent",
    answers: {
      transfer: JSON.stringify({ dl_info_speed: 0, up_info_speed: 0 }),
      torrents: "[]",
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "jellyfin",
    answers: {
      counts: JSON.stringify({ MovieCount: 0, SeriesCount: 0, EpisodeCount: 0 }),
      sessions: "[]",
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "portainer",
    answers: { containers: "[]" },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "sonarr",
    answers: {
      series: "[]",
      missing: JSON.stringify({ totalRecords: 0, records: [] }),
      queue: JSON.stringify({ totalRecords: 0, records: [] }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "radarr",
    answers: {
      movies: "[]",
      missing: JSON.stringify({ totalRecords: 0, records: [] }),
      queue: JSON.stringify({ totalRecords: 0, records: [] }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "prowlarr",
    answers: {
      indexers: "[]",
      stats: JSON.stringify({ indexers: [], userAgents: [], hosts: [] }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "bazarr",
    answers: {
      badges: JSON.stringify({ episodes: 0, movies: 0, providers: 0, status: 0 }),
      episodes: JSON.stringify({ data: [], total: 0 }),
      movies: JSON.stringify({ data: [], total: 0 }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "beszel",
    answers: {
      systems: JSON.stringify({ page: 1, perPage: 1000, totalItems: 0, totalPages: 0, items: [] }),
      alerts: JSON.stringify({ page: 1, perPage: 1, totalItems: 0, totalPages: 0, items: [] }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "seerr",
    answers: {
      requests: JSON.stringify({
        total: 0,
        movie: 0,
        tv: 0,
        pending: 0,
        approved: 0,
        declined: 0,
        processing: 0,
        available: 0,
        completed: 0,
      }),
      issues: JSON.stringify({
        total: 0,
        video: 0,
        audio: 0,
        subtitles: 0,
        others: 0,
        open: 0,
        closed: 0,
      }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: null,
    },
  },
  {
    id: "cleanuparr",
    answers: {
      stats: JSON.stringify({
        strikes: { total: 0, byType: {}, recovered: 0 },
        removals: { total: 0, byReason: {} },
        cleaned: { total: 0, byReason: {} },
      }),
      strikes: JSON.stringify({ items: [], page: 1, pageSize: 5, totalCount: 0, totalPages: 0 }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "maintainerr",
    answers: {
      metrics: JSON.stringify({
        collectionSummary: { reclaimableCount: 0, activeSizeBytes: 0, totalCollectionCount: 0 },
        topCollections: [],
        cleanupTotals: { itemsHandled: 0, moviesHandled: 0, episodesHandled: 0 },
      }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "pi-hole",
    answers: {
      summary: JSON.stringify({
        queries: { total: 0, blocked: 0, percent_blocked: 0 },
        gravity: { domains_being_blocked: 0 },
      }),
      topBlocked: JSON.stringify({ domains: [], total_queries: 0, blocked_queries: 0 }),
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "nginx-proxy-manager",
    answers: {
      hosts: JSON.stringify({ proxy: 0, redirection: 0, stream: 0, dead: 0 }),
      proxies: "[]",
      certificates: "[]",
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "recyclarr",
    answers: {
      instances: JSON.stringify({ instances: [] }),
      jobs: JSON.stringify({ jobs: [] }),
    },
    expected: {
      figures: [{ value: 0 }, { value: "–" }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
  {
    id: "romm",
    answers: {
      stats: JSON.stringify({
        PLATFORMS: 0,
        ROMS: 0,
        SAVES: 0,
        STATES: 0,
        SCREENSHOTS: 0,
        TOTAL_FILESIZE_BYTES: 0,
        PLAY_TIME_MS: 0,
      }),
      platforms: "[]",
    },
    expected: {
      figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
      list: { rows: [], remainingCount: 0 },
    },
  },
])("$id handles empty lists without failing", async ({ id, answers, expected }) => {
  expect(await evaluate(id, answers)).toMatchObject({ isSuccessful: true, ...expected });
});

test("Pi-hole logs in with its session handler, evaluates its fixtures and logs out", async () => {
  const entry = findReadyMadeIntegration("pi-hole");
  if (!entry) throw new Error("Missing pi-hole ready-made Integration");
  const fixtures = loadFixtures(entry);
  const requests: { method: string | undefined; url: string | undefined; sid: unknown }[] = [];
  const server = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, sid: req.headers["x-ftl-sid"] });
    if (req.method === "POST" && req.url === "/api/auth") {
      res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify({ session: { valid: true, sid: "pihole-sid-1" } }));
      return;
    }
    if (req.method === "DELETE" && req.url === "/api/auth") {
      res.writeHead(204).end();
      return;
    }
    if (req.headers["x-ftl-sid"] !== "pihole-sid-1") {
      res.writeHead(401).end();
      return;
    }
    if (req.url === "/api/stats/summary") {
      res.writeHead(200, { "Content-Type": "application/json" }).end(fixtures.summary);
      return;
    }
    if (req.url === "/api/stats/top_domains?blocked=true&count=5") {
      res.writeHead(200, { "Content-Type": "application/json" }).end(fixtures.topBlocked);
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const logger = { info: () => {} };
    const fetchAnswers = createIntegrationRoutes({ logger });
    const { logIn, logOut } = createSessionLogins({ logger });
    const address = `http://127.0.0.1:${port}`;
    const session = createSession(
      { logIn, logOut, fetchAnswers },
      {
        login: "pi-hole",
        address,
        acceptsInvalidCertificate: false,
        credentials: { password: "secret" },
      },
    );
    const fetched = await session.ask({
      address,
      acceptsInvalidCertificate: false,
      routes: entry.definition.routes,
      extraFields: {},
    });
    await session.end();

    expect(fetched.isSuccessful).toBe(true);
    expect(requests).toEqual([
      { method: "POST", url: "/api/auth", sid: undefined },
      { method: "GET", url: "/api/stats/summary", sid: "pihole-sid-1" },
      { method: "GET", url: "/api/stats/top_domains?blocked=true&count=5", sid: "pihole-sid-1" },
      { method: "DELETE", url: "/api/auth", sid: "pihole-sid-1" },
    ]);
    if (fetched.isSuccessful) {
      const evaluated = await readAnswers(fetched.answers, {
        figures: entry.definition.figures,
        list: entry.definition.list,
      });
      expect(evaluated).toMatchObject({
        isSuccessful: true,
        figures: [
          { id: "queries", value: 48_250 },
          { id: "blocked", value: 9_650 },
          { id: "percent-blocked", value: 20 },
          { id: "blocklist", value: 142_850 },
        ],
        list: { remainingCount: 0 },
      });
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("Nginx Proxy Manager logs in with its session handler and evaluates its fixtures", async () => {
  const entry = findReadyMadeIntegration("nginx-proxy-manager");
  if (!entry) throw new Error("Missing nginx-proxy-manager ready-made Integration");
  const fixtures = loadFixtures(entry);
  const requests: { method: string | undefined; url: string | undefined; auth: unknown }[] = [];
  const server = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, auth: req.headers.authorization });
    if (req.method === "POST" && req.url === "/api/tokens") {
      res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify({ token: "npm-jwt-token" }));
      return;
    }
    if (req.headers.authorization !== "Bearer npm-jwt-token") {
      res.writeHead(400).end();
      return;
    }
    if (req.url === "/api/reports/hosts") {
      res.writeHead(200, { "Content-Type": "application/json" }).end(fixtures.hosts);
      return;
    }
    if (req.url === "/api/nginx/proxy-hosts") {
      res.writeHead(200, { "Content-Type": "application/json" }).end(fixtures.proxies);
      return;
    }
    if (req.url === "/api/nginx/certificates") {
      res.writeHead(200, { "Content-Type": "application/json" }).end(fixtures.certificates);
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const logger = { info: () => {} };
    const fetchAnswers = createIntegrationRoutes({ logger });
    const { logIn, logOut } = createSessionLogins({ logger });
    const address = `http://127.0.0.1:${port}`;
    const session = createSession(
      { logIn, logOut, fetchAnswers },
      {
        login: "nginx-proxy-manager",
        address,
        acceptsInvalidCertificate: false,
        credentials: { email: "admin@example.test", password: "secret" },
      },
    );
    const fetched = await session.ask({
      address,
      acceptsInvalidCertificate: false,
      routes: entry.definition.routes,
      extraFields: {},
    });
    await session.end();

    expect(fetched.isSuccessful).toBe(true);
    expect(requests).toEqual([
      { method: "POST", url: "/api/tokens", auth: undefined },
      { method: "GET", url: "/api/reports/hosts", auth: "Bearer npm-jwt-token" },
      { method: "GET", url: "/api/nginx/proxy-hosts", auth: "Bearer npm-jwt-token" },
      { method: "GET", url: "/api/nginx/certificates", auth: "Bearer npm-jwt-token" },
    ]);
    if (fetched.isSuccessful) {
      const evaluated = await readAnswers(fetched.answers, {
        figures: entry.definition.figures,
        list: entry.definition.list,
      });
      expect(evaluated).toMatchObject({
        isSuccessful: true,
        figures: [
          { id: "proxy-hosts", value: 6 },
          { id: "redirections", value: 2 },
          { id: "streams", value: 1 },
          { id: "certificates", value: 2 },
        ],
        list: { remainingCount: 1 },
      });
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("Portainer fetches and evaluates end-to-end with X-API-Key and environment extra field", async () => {
  const portainer = findReadyMadeIntegration("portainer");
  if (!portainer) throw new Error("Missing portainer ready-made Integration");
  const containersFixture = readFileSync(
    new URL("../integrations/fixtures/portainer/containers.json", import.meta.url),
    "utf8",
  );
  const requests: { url: string | undefined; apiKey: string | string[] | undefined }[] = [];
  const server = createServer((req, res) => {
    requests.push({ url: req.url, apiKey: req.headers["x-api-key"] });
    if (req.headers["x-api-key"] !== "ptr_test_token") {
      res.writeHead(401).end();
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" }).end(containersFixture);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const fetchAnswers = createIntegrationRoutes({ logger: { info: () => {} } });
    const fetched = await fetchAnswers({
      address: `http://127.0.0.1:${port}`,
      acceptsInvalidCertificate: false,
      routes: portainer.definition.routes,
      extraFields: { environment: "2" },
      key: { kind: "header", name: "X-API-Key", pattern: "{key}", text: "ptr_test_token" },
    });
    expect(fetched.isSuccessful).toBe(true);
    expect(requests).toEqual([
      {
        url: "/api/endpoints/2/docker/containers/json?all=true",
        apiKey: "ptr_test_token",
      },
    ]);
    if (fetched.isSuccessful) {
      const evaluated = await readAnswers(fetched.answers, {
        figures: portainer.definition.figures,
        list: portainer.definition.list,
      });
      expect(evaluated).toMatchObject({
        isSuccessful: true,
        figures: [
          { id: "running", value: 5 },
          { id: "stopped", value: 2 },
          { id: "total", value: 7 },
        ],
        list: { remainingCount: 2 },
      });
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
