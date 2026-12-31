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
import { createExpressions } from "./expressions.ts";
import { createIntegrationRoutes } from "./integration-routes.ts";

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

test("all ready-made Integrations handle empty lists without failing", async () => {
  expect(
    await evaluate("qbittorrent", {
      transfer: JSON.stringify({ dl_info_speed: 0, up_info_speed: 0 }),
      torrents: "[]",
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(
    await evaluate("jellyfin", {
      counts: JSON.stringify({ MovieCount: 0, SeriesCount: 0, EpisodeCount: 0 }),
      sessions: "[]",
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(await evaluate("portainer", { containers: "[]" })).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(
    await evaluate("sonarr", {
      series: "[]",
      missing: JSON.stringify({ totalRecords: 0, records: [] }),
      queue: JSON.stringify({ totalRecords: 0, records: [] }),
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(
    await evaluate("radarr", {
      movies: "[]",
      missing: JSON.stringify({ totalRecords: 0, records: [] }),
      queue: JSON.stringify({ totalRecords: 0, records: [] }),
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(
    await evaluate("prowlarr", {
      indexers: "[]",
      stats: JSON.stringify({ indexers: [], userAgents: [], hosts: [] }),
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(
    await evaluate("bazarr", {
      badges: JSON.stringify({ episodes: 0, movies: 0, providers: 0, status: 0 }),
      episodes: JSON.stringify({ data: [], total: 0 }),
      movies: JSON.stringify({ data: [], total: 0 }),
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: { rows: [], remainingCount: 0 },
  });

  expect(
    await evaluate("seerr", {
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
    }),
  ).toMatchObject({
    isSuccessful: true,
    figures: [{ value: 0 }, { value: 0 }, { value: 0 }, { value: 0 }],
    list: null,
  });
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
