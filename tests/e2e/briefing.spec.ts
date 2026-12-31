// Vollständige Tischpartien und Abnahmefälle für Rollenpool, Dieb, stillen
// Flötenspieler, Wolfsjunges und Nachtgast.
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { GameState, Role } from "../../src/game/types";
import { at, NAMES, table } from "../testkit";
import { roleInfo } from "../../src/content/roles";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const stored = (page: Page): Promise<GameState> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("nachtrat.game.v1")!));
const ok = (page: Page) => page.locator(".confirm-step").click();
const hide = (page: Page) => button(page, "Verbergen & zum Moderator").click();
async function pick(page: Page, name: string | null, label = "Ziel wählen") {
  const group = page.getByRole("group", { name: label, exact: true });
  await (
    name
      ? group.getByRole("button", { name, exact: true })
      : group.locator(".quiet")
  ).click();
}
async function load(page: Page, s: GameState, moderator = true) {
  await page.goto("/");
  await expect(button(page, "Neue Partie beginnen")).toBeEnabled();
  await page.locator("input[type=file]").setInputFiles({
    name: "test-privat.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  if (moderator) await button(page, "Ich bin der Moderator").click();
}
/** Neu laden und als Moderator weitermachen. Der Stand muss gleich bleiben. */
async function reload(page: Page) {
  const before = await stored(page);
  await page.reload();
  await button(page, "Partie fortsetzen").click();
  await button(page, "Ich bin der Moderator").click();
  expect(await stored(page)).toEqual(before);
}
/** Richtet die Runde wirklich über die Oberfläche ein, bis kurz vor den Start. */
async function wizard(
  page: Page,
  names: string[],
  wolves: number,
  roles: string[],
  mayor = false,
) {
  await page.goto("/");
  await button(page, "Neue Partie beginnen").click();
  const size = page.locator(".counter strong").first();
  while (Number(await size.innerText()) > names.length)
    await page.getByLabel("Weniger Spieler").click();
  while (Number(await size.innerText()) < names.length)
    await page.getByLabel("Mehr Spieler").click();
  await button(page, "Weiter").click();
  for (const [i, n] of names.entries())
    await page.getByLabel(`Name Spieler ${i + 1}`, { exact: true }).fill(n);
  await button(page, "Weiter").click();
  const pack = page.locator(".wolf-config strong").first();
  while (Number(await pack.innerText()) > wolves)
    await page.getByLabel("Weniger Wölfe").click();
  while (Number(await pack.innerText()) < wolves)
    await page.getByLabel("Mehr Wölfe").click();
  for (const cell of await page.locator(".role-toggle").all()) {
    const name = await cell.locator("h3").innerText();
    const on = (await cell.getAttribute("aria-pressed")) === "true";
    if (on !== roles.includes(name)) await cell.click();
  }
  await button(page, "Weiter").click();
  await page.getByLabel(/Bürgermeister wählen/).setChecked(mayor);
  await button(page, "Weiter").click();
}
/**
 * Startet und legt die gemischten Karten auf feste Plätze. Es dürfen nur genau
 * die Karten sein, die die App selbst ausgeteilt hat.
 */
async function deal(page: Page, roles: Role[]) {
  await button(page, "Verbindlich mischen & starten").click();
  await expect(page.locator(".reveal-shell")).toBeVisible();
  const s = await stored(page);
  expect(s.players.map((p) => p.role).sort()).toEqual([...roles].sort());
  expect(s.reserveCards).toEqual([]);
  s.players.forEach((p, i) => (p.role = p.initialRole = roles[i]));
  await page.evaluate(
    (raw) => localStorage.setItem("nachtrat.game.v1", raw),
    JSON.stringify(s),
  );
  await page.reload();
  await button(page, "Partie fortsetzen").click();
  for (const [i, p] of s.players.entries()) {
    await button(page, `Ich bin ${p.name} · Karte ansehen`).click();
    await expect(page.locator(".secret-card h2")).toHaveText(
      roleInfo[roles[i]].name,
    );
    await button(page, /Verstanden/).click();
  }
  await button(page, "Ich bin der Moderator").click();
}
const heading = (page: Page, text: string) =>
  expect(page.locator(".game-main h1")).toHaveText(text);
async function lynch(page: Page, name: string) {
  await button(page, "Zur Abstimmung").click();
  await button(page, `Stimme für ${name} zählen`).click();
  await ok(page);
  await ok(page);
}
/** Öffentliche Ansicht: nur dieser Text, nichts Geheimes. */
async function publicly(page: Page, check: (text: string) => void) {
  await button(page, /^Öffentlich/)
    .first()
    .click();
  await expect(page.locator(".public-main")).toBeVisible();
  expect(await page.locator(".roster,.action-panel,.night-task").count()).toBe(
    0,
  );
  const html = await page.locator("#root").innerHTML();
  const s = await stored(page);
  // Echte Partien haben lange Kennungen, Testimporte nur "0", "1", …
  for (const p of s.players)
    if (p.id.length > 8) expect(html).not.toContain(p.id);
  check(await page.locator(".public-shell").innerText());
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
}
const SECRET = /verzaubert|Nachtgast|Dieb|gestohlen|Scheinaufruf|ausgelassen/i;

test.describe("Tischpartien von der Einrichtung bis zum Ergebnis", () => {
  test.setTimeout(90000);
  test("P01 – der Dieb nimmt den Wolf, der Jäger erschießt ihn", async ({
    page,
  }) => {
    const names = NAMES.slice(0, 6);
    await wizard(page, names, 1, ["Dieb", "Seherin", "Jäger", "Hexe"]);
    await expect(page.locator(".read-aloud")).toContainText(
      "Bei uns spielt ein Wolf mit.",
    );
    await deal(page, [
      "thief",
      "werewolf",
      "seer",
      "hunter",
      "witch",
      "villager",
    ]);
    await button(page, "Nacht 1 beginnen").click();
    await heading(page, "Der Dieb erwacht.");
    await pick(page, "Ben", "Wen bestiehlt der Dieb?");
    await button(page, "Neue Karte zeigen").click();
    await expect(page.locator(".private-cards h2")).toHaveText("Werwolf");
    await expect(page.locator(".private-full")).not.toContainText("Ben");
    await hide(page);
    await button(page, "Neue Karte für Ben").click();
    await expect(page.locator(".private-big")).toHaveText("Dorfbewohner");
    await expect(page.locator(".private-full")).not.toContainText(/Ada|Dieb/);
    await hide(page);
    await ok(page);
    await heading(page, "Die Seherin erwacht.");
    await pick(page, "Ada");
    await ok(page);
    await expect(page.locator(".private-big")).toHaveText("Werwolf");
    await hide(page);
    await expect(page.locator(".actor-chips span")).toHaveText(["Ada"]);
    await pick(page, "Dario");
    await ok(page);
    await heading(page, "Die Hexe erwacht.");
    await ok(page);
    await ok(page);
    await ok(page);
    await pick(page, "Ada");
    await ok(page);
    await ok(page);
    await expect(page.locator(".result-main h1")).toHaveText(
      "Das Dorf sieht den Morgen.",
    );
    const s = await stored(page);
    const won = s.result!.winners.map(
      (id) => s.players.find((p) => p.id === id)!.name,
    );
    expect(won).toEqual(["Ben", "Clara", "Dario", "Eva", "Finn"]);
    await publicly(page, (text) => expect(text).not.toMatch(SECRET));
  });

  test("P02 – Bär, Fuchs und Sitzkreis", async ({ page }) => {
    const names = NAMES.slice(0, 8);
    await wizard(page, names, 1, ["Bärenführer", "Fuchs"]);
    // Ohne bestätigten Sitzkreis kein Start.
    const start = button(page, "Verbindlich mischen & starten");
    await expect(start).toBeDisabled();
    await page.getByLabel("Wir sitzen so").check();
    await expect(start).toBeEnabled();
    await deal(page, [
      "bearTamer",
      "villager",
      "werewolf",
      "villager",
      "villager",
      "fox",
      "villager",
      "villager",
    ]);
    await button(page, "Nacht 1 beginnen").click();
    await pick(page, "Dario");
    await ok(page);
    await expect(page.locator(".private-big")).toHaveText("Ja, Wolf!");
    await hide(page);
    await pick(page, "Ben");
    await ok(page);
    await ok(page);
    await expect(page.locator(".read-aloud")).toContainText("Der Bär hat");
    await publicly(page, (text) => {
      // Weder Seite noch Name, nur das Brummen.
      expect(text).toContain("Beim Erwachen hat der Bär gebrummt.\n");
      expect(text).not.toMatch(SECRET);
    });
    await ok(page);
    await lynch(page, "Clara");
    await expect(page.locator(".result-main h1")).toHaveText(
      "Das Dorf sieht den Morgen.",
    );
    await publicly(page, (text) => {
      expect(text).toContain("Das Dorf sieht den Morgen.");
      expect(text).not.toMatch(/brummt|Fuchs|Bär/);
    });
  });

  test("P03 – Wolfsjunges, Nachtgast und zwei Angriffe", async ({ page }) => {
    const names = NAMES.slice(0, 8);
    await wizard(page, names, 2, [
      "Wolfsjunges",
      "Nachtgast",
      "Leibwächter",
      "Hexe",
    ]);
    await deal(page, [
      "werewolf",
      "wolfCub",
      "guest",
      "bodyguard",
      "witch",
      "villager",
      "villager",
      "villager",
    ]);
    const guest = "Bei wem schläft der Nachtgast?";
    await button(page, "Nacht 1 beginnen").click();
    await pick(page, null);
    await ok(page);
    await pick(page, "Greta", guest);
    await ok(page);
    const call = await page.locator(".night-main > .read-aloud").innerText();
    await expect(page.locator(".night-task")).toContainText("einen Finger");
    await pick(page, null);
    await ok(page);
    await ok(page);
    await ok(page);
    await ok(page);
    await lynch(page, "Ben");
    await button(page, "Nacht 2 beginnen").click();
    await pick(page, "Finn");
    await ok(page);
    // Gretas Haus war gestern dran.
    await expect(
      page
        .getByRole("group", { name: guest })
        .getByRole("button", { name: "Greta" }),
    ).toBeDisabled();
    await pick(page, "Finn", guest);
    await ok(page);
    expect(await page.locator(".night-main > .read-aloud").innerText()).toBe(
      call,
    );
    await expect(page.locator(".night-task")).toContainText("zwei Finger");
    await pick(page, "Hugo", "Erstes Opfer");
    await expect(page.locator(".confirm-step")).toBeDisabled();
    await pick(page, "Finn", "Zweites Opfer");
    await ok(page);
    await expect(page.locator(".night-task")).toContainText(
      "Opfer der Wölfe: Hugo",
    );
    await expect(page.locator(".night-task")).not.toContainText("Zweites");
    await page.getByLabel(/Heiltrank einsetzen/).check();
    await ok(page);
    await expect(page.locator(".review-grid")).toContainText(
      "Nachtgast schläft bei",
    );
    await ok(page);
    await expect(page.locator(".read-aloud")).toContainText("Clara");
    await expect(page.locator(".read-aloud")).not.toContainText("Finn");
    await publicly(page, (text) => {
      const deaths = text.split("ausgeschieden.")[1].trim();
      expect(deaths).toMatch(/^Clara\s+Nachtgast\s+Ada/);
      expect(text).not.toMatch(/besucht|geheilt|geschützt|Angriff/);
    });
    await ok(page);
    await lynch(page, "Ada");
    await expect(page.locator(".result-main h1")).toHaveText(
      "Das Dorf sieht den Morgen.",
    );
  });

  test("P04 – der stille Flötenspieler gewinnt allein", async ({ page }) => {
    const names = NAMES.slice(0, 5);
    await wizard(page, names, 1, ["Flötenspieler"]);
    await deal(page, ["piper", "werewolf", "villager", "villager", "villager"]);
    const night = async (n: number, charm: string, victim: string) => {
      await button(page, `Nacht ${n} beginnen`).click();
      await heading(page, "Der Flötenspieler erwacht.");
      await pick(page, charm, "Eine Person verzaubern");
      await ok(page);
      await heading(page, "Die Wölfe erwachen.");
      await pick(page, victim);
      await ok(page);
      await heading(page, "Bevor das Dorf erwacht.");
      await ok(page);
      await publicly(page, (text) => expect(text).not.toMatch(SECRET));
      await ok(page);
    };
    await night(1, "Ben", "Clara");
    await lynch(page, "Dario");
    await night(2, "Eva", "Eva");
    await expect(page.locator(".result-main h1")).toHaveText(
      "Alle tanzen nach seiner Flöte.",
    );
    const s = await stored(page);
    expect(s.result!.winners).toEqual([s.players[0].id]);
  });
});

test("A03/A04 – Stecknadel, Engpass und Vorschlag in der Einrichtung", async ({
  page,
}) => {
  await wizard(page, NAMES.slice(0, 5), 2, ["Schwester", "Hexe", "Jäger"]);
  const start = button(page, "Verbindlich mischen & starten");
  await expect(start).toBeDisabled();
  await expect(page.locator(".error")).toContainText("Zu viele Karten");
  await button(page, "„Zufällig weglassen“ auf 1 stellen").click();
  await expect(page.locator(".error")).toHaveCount(0);
  await expect(page.locator(".read-aloud")).toContainText(
    "Zur Auswahl stehen Hexe, Jäger und zwei Schwestern. Davon kommen zwei ins Spiel. Welche fehlt, bleibt geheim.",
  );
  await expect(start).toBeEnabled();
  await button(page, "Zurück").click();
  await button(page, "Zurück").click();
  await button(page, /^Seherin /).click();
  await button(page, "Schwester immer dabei").click();
  await expect(page.locator(".wolf-config").nth(1)).toContainText(
    "3 von 4 Rollen spielen mit.",
  );
  await expect(page.locator(".error")).toContainText("Zu viele Karten");
  await button(page, "„Zufällig weglassen“ auf 2 stellen").click();
  await expect(page.locator(".error")).toHaveCount(0);
  await button(page, "Weiter").click();
  await button(page, "Weiter").click();
  await start.click();
  const s = await stored(page);
  expect(s.omittedRoles).toHaveLength(2);
  expect(s.players.filter((p) => p.role === "sister")).toHaveLength(2);
});

test("A09 – Engel und Dieb: Fensterwechsel und Neuladen bestätigen nichts", async ({
  page,
}) => {
  const s = table(["thief", "angel", "werewolf", "villager", "villager"], {
    mayorEnabled: true,
  });
  s.prelude = true;
  await load(page, s);
  await heading(page, "Zuerst kommt der Dieb.");
  await expect(button(page, "Bürgermeister erneut wählen")).toHaveCount(0);
  await publicly(page, (text) => expect(text).toMatch(/vor dem ersten tag/i));
  await button(page, "Alle Augen sind zu").click();
  await pick(page, "Clara", "Wen bestiehlt der Dieb?");
  await button(page, "Neue Karte zeigen").click();
  await expect(page.locator(".private-cards")).toContainText("Werwolf");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator(".private-full")).toHaveCount(0);
  await button(page, "Ich bin der Moderator").click();
  const ada = page.getByLabel("Ada informiert");
  const clara = page.getByLabel("Clara informiert");
  await expect(ada).not.toBeChecked();
  await expect(page.locator(".confirm-step")).toBeDisabled();
  await button(page, "Neue Karte für Ada").click();
  await hide(page);
  await expect(ada).toBeChecked();
  await reload(page);
  // Nach dem Neuladen muss beides erneut bestätigt werden.
  await expect(ada).not.toBeChecked();
  await ada.check();
  await expect(page.locator(".confirm-step")).toBeDisabled();
  await clara.check();
  await ok(page);
  const next = await stored(page);
  expect([next.phase, next.round, next.prelude]).toEqual([
    "mayorElection",
    0,
    false,
  ]);
  await expect(page.locator(".read-aloud")).toContainText(
    "Alle öffnen wieder die Augen.",
  );
});

test("A10 – Sitzkreis: tauschen, umdrehen, Pfeiltasten, neu bestätigen", async ({
  page,
}) => {
  await wizard(page, NAMES.slice(0, 6), 1, ["Fuchs"]);
  const order = () =>
    page
      .locator(".seat-chip")
      .evaluateAll((els) =>
        els.map((e) => e.getAttribute("aria-label")!.split(": ")[1]),
      );
  const seated = page.getByLabel("Wir sitzen so");
  await seated.check();
  await button(page, "Platz 2: Ben").click();
  await button(page, "Platz 5: Eva").click();
  expect(await order()).toEqual([
    "Ada",
    "Eva",
    "Clara",
    "Dario",
    "Ben",
    "Finn",
  ]);
  await expect(seated).not.toBeChecked();
  await seated.check();
  await button(page, "Richtung umdrehen").click();
  expect(await order()).toEqual([
    "Ada",
    "Finn",
    "Ben",
    "Dario",
    "Clara",
    "Eva",
  ]);
  await expect(seated).not.toBeChecked();
  // Mit der Tastatur wandert Finn einen Platz weiter und behält den Fokus.
  await button(page, "Platz 2: Finn").focus();
  await page.keyboard.press("ArrowRight");
  expect(await order()).toEqual([
    "Ada",
    "Ben",
    "Finn",
    "Dario",
    "Clara",
    "Eva",
  ]);
  await expect(button(page, "Platz 3: Finn")).toBeFocused();
  // Letzten Sitz entfernen: Rollen und Regeln bleiben, der Haken nicht.
  for (let i = 0; i < 4; i++) await button(page, "Zurück").click();
  await page.getByLabel("Weniger Spieler").click();
  for (let i = 0; i < 4; i++) await button(page, "Weiter").click();
  expect(await order()).toEqual(["Ada", "Ben", "Finn", "Dario", "Clara"]);
  await expect(seated).not.toBeChecked();
  await seated.check();
  await button(page, "Verbindlich mischen & starten").click();
  const s = await stored(page);
  expect(s.players.map((p) => p.name)).toEqual([
    "Ada",
    "Ben",
    "Finn",
    "Dario",
    "Clara",
  ]);
});

test("Wiederaufnahme: vor und nach Besuch, Zweitbiss, Infektion, Schuss und Sieg", async ({
  page,
}) => {
  test.setTimeout(90000);
  const s = table([
    "werewolf",
    "wolfCub",
    "urwolf",
    "guest",
    "hunter",
    "villager",
    "villager",
    "villager",
    "villager",
  ]);
  s.players[1].alive = false;
  s.players[1].deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
  s.revenge = [{ cub: "1", night: 2 }];
  s.round = 1;
  await load(page, s);
  /** Bestätigen, neu laden, zurück, neu laden, wieder bestätigen. */
  const facts = (x: GameState) => ({
    ...x,
    revision: 0,
    savedAt: "",
    processedActionIds: [],
    undoHistory: [],
  });
  const thereAndBack = async (choose: () => Promise<void>) => {
    const before = await stored(page);
    await choose();
    await ok(page);
    await reload(page);
    const after = await stored(page);
    const night = after.phase === "night" || after.phase === "nightReview";
    if (night) await button(page, "Zurück").click();
    else {
      await button(page, "Rückgängig").click();
      await button(page, "Verbindlich bestätigen").click();
    }
    expect(facts(await stored(page))).toEqual(facts(before));
    await reload(page);
    await choose();
    await ok(page);
    expect(facts(await stored(page))).toEqual(facts(after));
  };
  await button(page, "Nacht 2 beginnen").click();
  await thereAndBack(() =>
    pick(page, "Finn", "Bei wem schläft der Nachtgast?"),
  );
  await thereAndBack(async () => {
    await pick(page, "Greta", "Erstes Opfer");
    await pick(page, "Eva", "Zweites Opfer");
  });
  await thereAndBack(() => page.getByLabel(/Infizieren statt töten/).check());
  await thereAndBack(async () => {});
  let now = await stored(page);
  expect(now.converted).toEqual(["6"]);
  expect(now.revenge).toEqual([]);
  await page.getByLabel("Greta informiert").check();
  await ok(page);
  await thereAndBack(() => pick(page, "Hugo"));
  now = await stored(page);
  expect(now.players.filter((p) => !p.alive).map((p) => p.name)).toEqual([
    "Ben",
    "Eva",
    "Hugo",
  ]);
});

test("Gleicher Pool: echte, ausgelassene und tote Rolle sind öffentlich gleich", async ({
  page,
}) => {
  const seen = new Set<string>();
  for (const kind of ["echt", "tot", "ausgelassen"]) {
    const s = at(
      table(["guest", "werewolf", "wolfCub", "piper", "villager", "villager"], {
        lockedRoles: [],
        omitCount: kind === "ausgelassen" ? 1 : 0,
      }),
      "guest",
      2,
    );
    const guest = s.players[0];
    if (kind === "tot") {
      guest.alive = false;
      guest.deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
    }
    if (kind === "ausgelassen") {
      guest.role = guest.initialRole = "villager";
      s.omittedRoles = ["guest"];
    }
    await load(page, s);
    const call = await page.locator(".night-main > .read-aloud").innerText();
    const count = await page.locator(".game-main > .eyebrow").innerText();
    await button(page, "Öffentliche Ansicht").click();
    const html = await page.locator(".public-shell").innerHTML();
    seen.add([call, count, html].join("|"));
  }
  expect(seen.size).toBe(1);
});

test("Bluff-Hinweis nur für das Rudel, nur in Nacht 1", async ({ page }) => {
  const s = at(
    table(["werewolf", "seer", "villager", "villager", "villager"], {
      packHint: true,
    }),
    "werewolf",
  );
  s.config.specialRoles = ["seer", "witch"];
  s.config.omitCount = 1;
  s.omittedRoles = ["witch"];
  s.hintRole = "witch";
  await load(page, s);
  await button(page, "Dem Rudel die fehlende Rolle zeigen").click();
  await expect(page.locator(".private-big")).toHaveText("Hexe");
  await hide(page);
  await load(page, { ...s, round: 2 });
  await expect(button(page, "Dem Rudel die fehlende Rolle zeigen")).toHaveCount(
    0,
  );
});

test("Ungültiger Import überschreibt die laufende Partie nicht", async ({
  page,
}) => {
  const s = table(["werewolf", "guest", "villager", "villager", "villager"]);
  await load(page, s);
  const before = await stored(page);
  await page.goto("/");
  for (const broken of [
    { ...s, lastHost: "unbekannt" },
    { ...s, revenge: [{ cub: "1", night: 0 }] },
    { ...s, config: { ...s.config, omitCount: 9 } },
    { ...s, nightDraft: { ...s.nightDraft, visitTarget: "x" } },
  ]) {
    await page.locator("input[type=file]").setInputFiles({
      name: "kaputt.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(broken)),
    });
    await expect(page.getByRole("alert")).toContainText(
      "Import fehlgeschlagen",
    );
    expect(await stored(page)).toEqual(before);
  }
});

for (const [width, height] of [
  [1366, 768],
  [390, 844],
])
  test(`18 Namen mit 24 Zeichen bleiben bedienbar bei ${width} × ${height}`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const names = NAMES.map(
      (n, i) => (n + " von Waldhausen-Mühlental").slice(0, 22) + String(i + 10),
    );
    expect(names.every((n) => n.length === 24)).toBe(true);
    await page.setViewportSize({ width, height });
    const fits = async (what: string) =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        what,
      ).toBeLessThanOrEqual(width);
    await wizard(page, names, 4, ["Fuchs", "Wolfsjunges", "Nachtgast", "Dieb"]);
    await fits("Zusammenfassung");
    if (width > 760) {
      // Kein Platz verdeckt im Kreis einen anderen.
      const covered = await page.locator(".seat-chip").evaluateAll((els) => {
        const r = els.map((e) => e.getBoundingClientRect());
        return r.filter((a, i) =>
          r.some(
            (b, j) =>
              i !== j &&
              a.left < b.right - 1 &&
              b.left < a.right - 1 &&
              a.top < b.bottom - 1 &&
              b.top < a.bottom - 1,
          ),
        ).length;
      });
      expect(covered).toBe(0);
    }
    const roles: Role[] = [
      "werewolf",
      "wolfCub",
      "werewolf",
      "werewolf",
      "thief",
      "guest",
      "fox",
      ...Array<Role>(11).fill("villager"),
    ];
    const s = at(table(roles), "werewolf", 2);
    s.players.forEach((p, i) => (p.name = names[i]));
    s.config.names = names;
    s.players[1].alive = false;
    s.players[1].deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
    s.revenge = [{ cub: "1", night: 2 }];
    await load(page, s);
    // Nur mit der Tastatur zwei Häuser wählen und bestätigen.
    const first = page
      .getByRole("group", { name: "Erstes Opfer" })
      .locator(".pick-grid button:enabled")
      .first();
    await expect(first).toBeEnabled();
    await first.focus();
    await page.keyboard.press("Enter");
    const second = page
      .getByRole("group", { name: "Zweites Opfer" })
      .locator(".pick-grid button:enabled")
      .nth(1);
    await expect(second).toBeEnabled();
    await second.focus();
    await page.keyboard.press("Space");
    await fits("zwei Angriffe");
    await page.locator(".confirm-step").focus();
    await page.waitForTimeout(400);
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await stored(page)).nightDraft.bonusTarget)
      .toBeTruthy();
    await fits("Prüfung");
  });
