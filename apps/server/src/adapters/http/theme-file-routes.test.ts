import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Appearance,
  maximumImageBytes,
  maximumThemeFileBytes,
  type ThemeFile,
} from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

const readJson = (name: string) =>
  JSON.parse(readFileSync(join(import.meta.dirname, name), "utf8"));
/** People have files like these. If one is refused, theirs are too. */
const format1 = readJson("theme-file-format-1.json");
const example: ThemeFile = readJson("theme-file-format-2.json");
const { theme } = example;

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

const send = (method: "get" | "put" | "post", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);
const importTheme = (file: object) => send("post", "/themes/import", file);
const getAppearance = async (): Promise<Appearance> => (await send("get", "/appearance")).body;

const withImage = (image: object) => ({
  ...example,
  theme: { ...theme, background: { kind: "image", fill: "cover", image } },
});

test("a Theme file brings back the Theme and its image, and nothing else", async () => {
  await importTheme(example).expect(201);
  const [added] = (await getAppearance()).themes;

  const exported = await send("get", `/themes/${added?.id}/export`).expect(200);

  expect(exported.body).toEqual(example);
  expect(exported.headers["content-disposition"]).toContain("attachment");
});

test("a file of the first format is still accepted", async () => {
  await importTheme(format1).expect(201);
  const [added] = (await getAppearance()).themes;

  const exported = await send("get", `/themes/${added?.id}/export`).expect(200);

  expect(exported.body).toEqual({ ...format1, themeFormat: 2 });
});

test("a Theme without an image can be exported and imported", async () => {
  const plain = { ...theme, background: { kind: "cobogo", color: "#001122", pattern: "woven" } };
  const { themes }: Appearance = (await send("post", "/themes", plain).expect(201)).body;

  const exported = await send("get", `/themes/${themes[0]?.id}/export`).expect(200);

  expect(exported.body).toEqual({ themeFormat: 2, theme: plain });
  await importTheme(exported.body).expect(201);
  expect((await getAppearance()).themes[1]).toMatchObject(plain);
});

test("importing always adds a Theme, and keeps the one in use", async () => {
  await importTheme(example).expect(201);
  const before = await getAppearance();
  const [first] = before.themes;
  const choice = { ...before.choice, themeId: first?.id };
  await send("put", "/theme-choice", choice).expect(200);

  const answer = await importTheme(example).expect(201);

  const after = await getAppearance();
  expect(answer.body).toEqual(after);
  expect(after.choice).toEqual(choice);
  expect(after.themes).toHaveLength(2);
  expect(after.themes[0]).toEqual(first);
  expect(after.themes[1]?.id).not.toBe(first?.id);
  expect(after.themes[1]?.background).not.toEqual(first?.background);
});

test("a wrong or too new file is refused whole", async () => {
  const before = await getAppearance();
  const configuration = readJson("export-format-3.json");
  const image = { type: "image/png", content: "PHN2Zy8+" };
  const tooLarge = Buffer.alloc(maximumImageBytes + 1).toString("base64");

  const refused: [object, string][] = [
    [{ themeFormat: 3, theme: "unknown" }, "theme-file-too-new"],
    [configuration, "theme-file-not-accepted"],
    [{ name: "another program" }, "theme-file-not-accepted"],
    [{ ...example, theme: { ...theme, primaryColor: "red;}" } }, "theme-file-not-accepted"],
    [withImage({ ...image, type: "text/html" }), "theme-file-not-accepted"],
    [withImage({ ...image, content: "not base64!" }), "theme-file-not-accepted"],
    [withImage({ ...image, content: tooLarge }), "theme-file-not-accepted"],
  ];
  for (const [file, error] of refused) await importTheme(file).expect(400, { error });

  expect(await getAppearance()).toEqual(before);
});

test("accepts an image as large as an upload, and refuses a larger file", async () => {
  const content = Buffer.alloc(maximumImageBytes, "x").toString("base64");
  await importTheme(withImage({ type: "image/png", content })).expect(201);

  const padded = { ...example, padding: "x".repeat(maximumThemeFileBytes) };
  await importTheme(padded).expect(413, { error: "theme-file-too-large" });
  expect((await getAppearance()).themes).toHaveLength(1);
});

test("text that is not JSON is refused as a wrong file", async () => {
  await request(context.app)
    .post("/api/themes/import")
    .set("Cookie", cookie)
    .set("Content-Type", "application/json")
    .send("{ broken")
    .expect(400, { error: "theme-file-not-accepted" });
});

test("only a Theme of the Administrator can be exported", async () => {
  await send("get", "/themes/morning/export").expect(404);
  await send("get", `/themes/${randomUUID()}/export`).expect(404);
});

test("exporting and importing a Theme require login", async () => {
  const { themes }: Appearance = (await importTheme(example).expect(201)).body;

  await request(context.app).get(`/api/themes/${themes[0]?.id}/export`).expect(401);
  await request(context.app).post("/api/themes/import").send(example).expect(401);
});
