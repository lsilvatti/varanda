import { randomUUID } from "node:crypto";
import type { Page } from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

function call(method: "get" | "post" | "put" | "delete", path: string, body?: object) {
  const sent = request(context.app)[method](`/api${path}`).set("Cookie", cookie);
  return body ? sent.send(body) : sent;
}

const getPage = async (): Promise<Page> => (await call("get", "/page").expect(200)).body;

const details = {
  shownAs: "banner",
  isChecked: true,
  checkAddress: null,
  acceptsInvalidCertificate: false,
};

/** Describes the page by names alone, such as { Media: ["Plex"] }. */
const outline = ({ groups }: Page) =>
  Object.fromEntries(groups.map((group) => [group.name, group.services.map(({ name }) => name)]));

async function addGroup(name: string) {
  const response = await call("post", "/groups", { name }).expect(201);
  return response.body.groups.at(-1).id as string;
}

async function addService(groupId: string, name: string) {
  const body = { ...details, groupId, name, url: `http://${name.toLowerCase()}:8080` };
  const page: Page = (await call("post", "/services", body).expect(201)).body;
  return page.groups.find(({ id }) => id === groupId)?.services.at(-1)?.id ?? "";
}

test("a new page is empty", async () => {
  expect(await getPage()).toEqual({ groups: [] });
});

test("new Groups and Services go to the end", async () => {
  const media = await addGroup("Media");
  await addGroup("Network");
  await addService(media, "Plex");
  await addService(media, "Jellyfin");

  expect(outline(await getPage())).toEqual({ Media: ["Plex", "Jellyfin"], Network: [] });
});

describe("Groups", () => {
  test("start a third of the page wide, and can be renamed and resized", async () => {
    const id = await addGroup("Media");
    expect((await getPage()).groups[0]?.columns).toBe(4);

    await call("put", `/groups/${id}`, { name: "  Movies ", columns: 6 }).expect(200);

    expect(await getPage()).toEqual({ groups: [{ id, name: "Movies", columns: 6, services: [] }] });
  });

  test.each([2, 13, 4.5])("cannot be %s columns wide", async (columns) => {
    const id = await addGroup("Media");
    await call("put", `/groups/${id}`, { name: "Media", columns }).expect(400);
  });

  test("can be deleted only when empty, so Services are never lost with them", async () => {
    const id = await addGroup("Media");
    const service = await addService(id, "Plex");

    const refused = await call("delete", `/groups/${id}`).expect(409);
    expect(refused.body).toEqual({ error: "group-not-empty" });

    await call("delete", `/services/${service}`).expect(200);
    await call("delete", `/groups/${id}`).expect(200);
    expect(await getPage()).toEqual({ groups: [] });
  });
});

describe("Services", () => {
  test("keep their place when edited, and go to the end of a Group they move to", async () => {
    const media = await addGroup("Media");
    const network = await addGroup("Network");
    const plex = await addService(media, "Plex");
    await addService(media, "Jellyfin");
    await addService(network, "Router");
    const edited = { ...details, name: "Plex TV", url: "https://plex.example.com" };

    await call("put", `/services/${plex}`, { ...edited, groupId: media }).expect(200);
    expect(outline(await getPage())).toEqual({
      Media: ["Plex TV", "Jellyfin"],
      Network: ["Router"],
    });

    await call("put", `/services/${plex}`, { ...edited, groupId: network }).expect(200);
    expect(outline(await getPage())).toEqual({
      Media: ["Jellyfin"],
      Network: ["Router", "Plex TV"],
    });
  });

  test("keep how they are shown and checked", async () => {
    const groupId = await addGroup("Media");
    const choices = {
      shownAs: "tile",
      isChecked: false,
      checkAddress: "http://plex:32400",
      acceptsInvalidCertificate: true,
    };
    const id = await addService(groupId, "Plex");
    const body = { groupId, name: "Plex", url: "http://plex", ...choices };

    await call("put", `/services/${id}`, body).expect(200);

    expect((await getPage()).groups[0]?.services[0]).toMatchObject(choices);
  });

  test.each(["javascript:alert(1)", "ftp://nas", "plex"])("refuse the link %s", async (url) => {
    const groupId = await addGroup("Media");
    await call("post", "/services", { ...details, groupId, name: "Plex", url }).expect(400);
  });

  test("need an existing Group", async () => {
    const body = { ...details, groupId: randomUUID(), name: "Plex", url: "http://plex" };
    await call("post", "/services", body).expect(404);
  });
});

describe("order", () => {
  test("rearranges Groups and Services, including between Groups", async () => {
    const media = await addGroup("Media");
    const network = await addGroup("Network");
    const plex = await addService(media, "Plex");
    const jellyfin = await addService(media, "Jellyfin");
    const groups = [
      { id: network, services: [plex] },
      { id: media, services: [jellyfin] },
    ];

    await call("put", "/page/order", { groups }).expect(200);

    const page = await getPage();
    expect(page.groups.map(({ name }) => name)).toEqual(["Network", "Media"]);
    expect(outline(page)).toEqual({ Network: ["Plex"], Media: ["Jellyfin"] });
  });

  test("is refused when it does not match the current page", async () => {
    const media = await addGroup("Media");
    const plex = await addService(media, "Plex");
    const before = await getPage();

    for (const services of [[], [plex, plex], [plex, randomUUID()]]) {
      const groups = [{ id: media, services }];
      const refused = await call("put", "/page/order", { groups }).expect(409);
      expect(refused.body).toEqual({ error: "page-changed" });
    }
    expect(await getPage()).toEqual(before);
  });
});

test("unknown Groups and Services are not found", async () => {
  await call("put", `/groups/${randomUUID()}`, { name: "Media", columns: 4 }).expect(404);
  await call("delete", `/groups/${randomUUID()}`).expect(404);
  await call("delete", `/services/${randomUUID()}`).expect(404);
});

test("the page is closed to people who are not logged in", async () => {
  await request(context.app).get("/api/page").expect(401);
});
