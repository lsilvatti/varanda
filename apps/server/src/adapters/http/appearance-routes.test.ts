import { randomUUID } from "node:crypto";
import type { Appearance } from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

const send = (method: "post" | "put" | "delete", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);

const upload = (type: string, content = "picture") =>
  request(context.app)
    .post("/api/images")
    .set("Cookie", cookie)
    .set("Content-Type", type)
    .send(Buffer.from(content));

const getAppearance = async (): Promise<Appearance> =>
  (await request(context.app).get("/api/appearance").expect(200)).body;

const ocean = {
  name: "Ocean",
  scheme: "dark",
  primaryColor: "#00aaff",
  accentColor: "#ffcc00",
  background: { kind: "color", color: "#001122" },
  blurInPixels: 0,
  headerSurface: {
    opacityInPercent: 85,
    shadow: "soft",
    shadowColor: "black",
  },
  groupSurface: {
    opacityInPercent: 60,
  },
  serviceSurface: {
    opacityInPercent: 70,
    blurInPercent: 25,
    borderInPixels: 2,
    borderStyle: "dashed",
    borderOpacityInPercent: 80,
    shadow: "glow",
    shadowColor: "primary",
  },
  serverSurface: {
    shadow: "medium",
    shadowColor: "accent",
  },
};

async function addTheme(values: object = ocean) {
  const { themes }: Appearance = (await send("post", "/themes", values).expect(201)).body;
  return themes.at(-1)?.id ?? "";
}

async function uploadImage() {
  return (await upload("image/png").expect(201)).body.id as string;
}

test("starts with the morning Theme, and shows the look before login", async () => {
  expect(await getAppearance()).toEqual({
    identity: { language: null, name: "Varanda", logoId: null, faviconId: null },
    customCss: [],
    choice: {
      themeId: "morning",
      changesWithTime: false,
      changes: [
        { startsAt: "06:00", themeId: "morning" },
        { startsAt: "12:00", themeId: "afternoon-light" },
        { startsAt: "18:00", themeId: "night" },
      ],
    },
    themes: [],
  });
});

test("Themes can be created, changed, chosen and deleted", async () => {
  const id = await addTheme();
  await send("put", `/themes/${id}`, { ...ocean, name: "Deep ocean" }).expect(200);
  const { choice } = await getAppearance();

  const night = { startsAt: "21:30", themeId: id };
  const morning = { startsAt: "07:15", themeId: "morning" };
  await send("put", "/theme-choice", { ...choice, changes: [night, morning] }).expect(200);
  expect(await getAppearance()).toMatchObject({
    choice: { ...choice, changes: [morning, night] },
    themes: [{ ...ocean, id, name: "Deep ocean" }],
  });

  const refused = await send("delete", `/themes/${id}`).expect(409);
  expect(refused.body).toEqual({ error: "theme-in-use" });

  await send("put", "/theme-choice", choice).expect(200);
  await send("delete", `/themes/${id}`).expect(200);
  expect((await getAppearance()).themes).toEqual([]);
});

test("remembers each kind of background", async () => {
  const image = {
    kind: "image",
    imageId: await uploadImage(),
    fill: "contain",
    color: "#112233",
  };
  const dimmed = { ...image, overlay: { color: "#000000", opacityInPercent: 80 } };
  const cobogo = { kind: "cobogo", color: "#efdfbf" };
  const customCobogo = {
    kind: "cobogo",
    color: "#1b2838",
    openingColors: ["#66c0f4", "#2a475e", "#171a21"],
    pattern: "leaves",
  };
  const gradient = {
    kind: "gradient",
    style: "linear",
    angleInDegrees: 135,
    colors: ["#112233", "#445566", "#778899"],
  };
  for (const background of [image, dimmed, cobogo, customCobogo, gradient]) {
    await addTheme({ ...ocean, background });
  }
  expect((await getAppearance()).themes.map(({ background }) => background)).toEqual([
    image,
    dimmed,
    cobogo,
    customCobogo,
    gradient,
  ]);
});

test("accepts two to four changes a day, each at its own time", async () => {
  const { choice } = await getAppearance();
  const save = (...times: string[]) => {
    const changes = times.map((startsAt) => ({ startsAt, themeId: "night" }));
    return send("put", "/theme-choice", { ...choice, changes });
  };
  await save("06:00", "23:59").expect(200);
  await save("00:00", "06:00", "12:00", "18:00").expect(200);

  await save("06:00").expect(400);
  await save("00:00", "05:00", "10:00", "15:00", "20:00").expect(400);
  await save("06:00", "06:00").expect(400);
  await save("06:00", "24:00").expect(400);
});

test("refuses what does not exist or is not valid", async () => {
  const { choice } = await getAppearance();
  await send("put", "/theme-choice", { ...choice, themeId: randomUUID() }).expect(404);
  await send("put", `/themes/${randomUUID()}`, ocean).expect(404);
  await send("delete", `/themes/${randomUUID()}`).expect(404);
  await send("post", "/themes", { ...ocean, primaryColor: "red;}" }).expect(400);
  await send("post", "/themes", {
    ...ocean,
    background: { kind: "gradient", style: "linear", angleInDegrees: 135, colors: ["#112233"] },
  }).expect(400);
  await send("post", "/themes", {
    ...ocean,
    background: {
      kind: "cobogo",
      color: "#112233",
      openingColors: ["#445566", "#778899"],
    },
  }).expect(400);
  await send("post", "/themes", {
    ...ocean,
    background: { kind: "cobogo", color: "#112233", pattern: "unknown" },
  }).expect(400);
  const imageId = await uploadImage();
  for (const overlay of [
    { color: "#000000", opacityInPercent: 81 },
    { color: "#000000", opacityInPercent: -1 },
    { color: "black", opacityInPercent: 40 },
    { opacityInPercent: 40 },
  ]) {
    const background = { kind: "image", imageId, fill: "cover", overlay };
    await send("post", "/themes", { ...ocean, background }).expect(400);
  }
  const background = { kind: "image", imageId: randomUUID(), fill: "cover" };
  await send("post", "/themes", { ...ocean, background }).expect(404);
});

test("keeps an image only while a Theme uses it", async () => {
  const imageId = await uploadImage();
  const id = await addTheme({ ...ocean, background: { kind: "image", imageId, fill: "repeat" } });

  const image = await request(context.app).get(`/api/images/${imageId}`).expect(200);
  expect(image.type).toBe("image/png");
  expect(image.body.toString()).toBe("picture");

  await send("put", `/themes/${id}`, ocean).expect(200);
  await request(context.app).get(`/api/images/${imageId}`).expect(404);
});

test("keeps an image shared by two Themes until neither uses it", async () => {
  const imageId = await uploadImage();
  const background = { kind: "image", imageId, fill: "cover" };
  const original = await addTheme({ ...ocean, background });
  const duplicate = await addTheme({ ...ocean, name: "Ocean copy", background });

  await send("delete", `/themes/${original}`).expect(200);
  await request(context.app).get(`/api/images/${imageId}`).expect(200);
  await send("delete", `/themes/${duplicate}`).expect(200);
  await request(context.app).get(`/api/images/${imageId}`).expect(404);
});

test("shows the name, logo and favicon of the installation before login", async () => {
  const logoId = await uploadImage();
  const faviconId = await uploadImage();
  const identity = { language: "pt", name: "Casa da praia", logoId, faviconId };
  await send("put", "/identity", identity).expect(200);
  expect((await getAppearance()).identity).toEqual(identity);

  // Changing Themes keeps the images, and replacing one of them deletes only that one.
  await addTheme();
  await request(context.app).get(`/api/images/${logoId}`).expect(200);
  await send("put", "/identity", { ...identity, logoId: null }).expect(200);
  await request(context.app).get(`/api/images/${logoId}`).expect(404);
  await request(context.app).get(`/api/images/${faviconId}`).expect(200);

  await send("put", "/identity", { ...identity, logoId: randomUUID() }).expect(404);
  await send("put", "/identity", { ...identity, logoId: null, name: " " }).expect(400);
});

test("custom CSS is public and custom JavaScript is not", async () => {
  const customCss = [
    { name: "Second by name", content: `/* ${"x".repeat(150_000)} */` },
    { name: "First by name", content: "" },
  ];
  await send("put", "/custom-css", { customCss }).expect(200);
  expect((await getAppearance()).customCss).toEqual(customCss);

  const settings = {
    checkIntervalInSeconds: 60,
    integrationIntervalInSeconds: 30,
    searchEngine: "google",
  };
  const customJavaScript = [{ name: "Token", content: "const token = 'secret';" }];
  await send("put", "/settings", {
    ...settings,
    opensInNewTab: false,
    temperatureUnit: "celsius",
    sizeUnit: "automatic",
    statusShownAs: "text",
    hidesEditingButton: false,
    openNetworks: [],
    trustedProxies: [],
    customJavaScript,
  }).expect(200);
  const saved = await request(context.app).get("/api/settings").set("Cookie", cookie);
  expect(saved.body.customJavaScript).toEqual(customJavaScript);
  expect((await getAppearance()).customCss).toEqual(customCss);

  await request(context.app).get("/api/settings").expect(401);
  await request(context.app).put("/api/custom-css").send({ customCss: [] }).expect(401);
  const tooLong = [...customCss, { name: "Too long", content: "x".repeat(50_000) }];
  await send("put", "/custom-css", { customCss: tooLong }).expect(400);
  await send("put", "/custom-css", { customCss: [] }).expect(200);
  expect((await getAppearance()).customCss).toEqual([]);
});

test("accepts only images, and keeps scripts inside them from running", async () => {
  const refused = await upload("text/html").expect(400);
  expect(refused.body).toEqual({ error: "invalid-request" });
  const tooLarge = await upload("image/png", "x".repeat(10 * 1024 * 1024 + 1)).expect(400);
  expect(tooLarge.body).toEqual({ error: "image-not-accepted" });

  const { id } = (await upload("image/svg+xml", "<svg/>").expect(201)).body;
  const image = await request(context.app).get(`/api/images/${id}`).expect(200);
  expect(image.headers["content-security-policy"]).toContain("sandbox");
  expect(image.headers["x-content-type-options"]).toBe("nosniff");
});

test("only the Administrator can change the look", async () => {
  const { app } = context;
  await request(app).post("/api/themes").send(ocean).expect(401);
  await request(app).put("/api/theme-choice").send({}).expect(401);
  await request(app).put("/api/identity").send({}).expect(401);
  await request(app).post("/api/images").set("Content-Type", "image/png").send("x").expect(401);
});
