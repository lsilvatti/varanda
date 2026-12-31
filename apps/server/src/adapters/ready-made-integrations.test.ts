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

test("all 3 reference Integrations handle empty lists without failing", async () => {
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
