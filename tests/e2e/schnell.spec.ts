// Totengräber, Schnellwahl, Wiederanzeige, Auslosen und Gruppenvorlage, dazu die
// Klickzählung aus dem Praxistest.
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { GameState, Role } from "../../src/game/types";
import { at, kill, NAMES, table } from "../testkit";

const V: Role = "villager";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const stored = (page: Page): Promise<GameState> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("nachtrat.game.v1")!));
const ok = (page: Page) => page.locator(".confirm-step").click();
const heading = (page: Page) => page.locator(".game-main h1");
const target = (page: Page, name: string) =>
  page.locator(".pick").getByRole("button", { name, exact: true });
const blur = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
  });
async function load(page: Page, s: GameState) {
  await page.goto("/");
  await expect(button(page, "Neue Partie beginnen")).toBeEnabled();
  await page.locator("input[type=file]").setInputFiles({
    name: "test-privat.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  if (s.config.moderatorPin)
    await page.getByLabel("Moderator-PIN").fill(s.config.moderatorPin);
  await button(page, "Ich bin der Moderator").click();
}
async function publicText(page: Page) {
  await button(page, "Öffentliche Ansicht").click();
  const text = await page.locator(".public-shell").innerText();
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  return text;
}

test.describe("Totengräber", () => {
  const grave = (c = {}) =>
    table(["gravedigger", "witch", "seer", "werewolf", V, V, V, V], {
      revealRoleOnDeath: false,
      ...c,
    });

  test("erfährt als Einziger von der toten Hexe, jeden Tod genau einmal", async ({
    page,
  }) => {
    const s = at(kill(grave(), "1"), "gravedigger", 2);
    await load(page, s);
    await expect(heading(page)).toHaveText("Der Totengräber erwacht.");
    await expect(page.locator(".step-summary")).toHaveText(
      "Neu gestorben: Ben (Hexe).",
    );
    // Öffentlich weder die Rolle der Toten noch, wer der Totengräber ist.
    const open = await publicText(page);
    expect(open).not.toMatch(/Hexe|Scheinaufruf/);
    expect(open).toContain("Der Totengräber erwacht.");
    await ok(page);
    const card = page.locator(".private-full");
    await expect(card).toContainText("Ben war");
    await expect(card.locator("h1")).toHaveText("Hexe");
    await expect(card).not.toContainText(/vergiftet|gewählt|Wölfe/);
    await expect(page.locator(".roster")).toHaveCount(0);
    await button(page, "Verbergen & zum Moderator").click();
    await expect(heading(page)).toHaveText("Die Seherin erwacht.");
    expect((await stored(page)).buried).toEqual(["1"]);
    // Zurück: Die Meldung steht wieder an und bleibt gleich.
    await button(page, "Zurück").click();
    await expect(page.locator(".step-summary")).toHaveText(
      "Neu gestorben: Ben (Hexe).",
    );
  });

  test("mehrere Tote auf einer Karte, ohne Tote eine leere Karte", async ({
    page,
  }) => {
    await load(page, at(kill(grave(), "1", "2", "5"), "gravedigger", 2));
    await ok(page);
    await expect(page.locator(".private-people li")).toHaveText([
      "BenHexe",
      "ClaraSeherin",
      "FinnDorfbewohner",
    ]);
    const quiet = kill(grave(), "1");
    quiet.buried = ["1"];
    await load(page, at(quiet, "gravedigger", 3));
    await ok(page);
    await expect(page.locator(".private-full")).toContainText(
      "Neu gestorben ist",
    );
    await expect(page.locator(".private-full h1")).toHaveText("Niemand");
  });

  test("tot, ausgelassen oder lebendig klingt öffentlich gleich", async ({
    page,
  }) => {
    const seen: string[] = [];
    const omitted = table(["witch", "seer", "werewolf", V, V, V, V, V], {
      specialRoles: ["gravedigger", "witch", "seer"],
      omitCount: 1,
    });
    omitted.omittedRoles = ["gravedigger"];
    for (const s of [kill(grave(), "7"), kill(grave(), "0"), omitted]) {
      if (s === omitted) kill(s, "7");
      await load(page, at(s, "gravedigger", 2));
      const text = await publicText(page);
      seen.push(text.replace(/\d+ leben|Ada|Hugo/g, ""));
      const phantom = s.players.every(
        (p) => p.role !== "gravedigger" || !p.alive,
      );
      await expect(page.locator(".night-task")).toContainText(
        phantom ? "Scheinaufruf" : "Neu gestorben",
      );
    }
    const call = seen.map((t) => t.match(/Der Totengräber[^\n]*/)![0]);
    expect(new Set(call).size).toBe(1);
  });

  test("Warnung, wenn Rollen ohnehin offen gezeigt werden", async ({
    page,
  }) => {
    await page.goto("/");
    await button(page, "Neue Partie beginnen").click();
    await button(page, "Weiter").click();
    await fillNames(page, NAMES.slice(0, 8));
    await button(page, "Weiter").click();
    await page
      .locator(".role-toggle")
      .filter({ hasText: "Totengräber" })
      .click();
    const warning = page.getByText("Der Totengräber erfährt dann nichts");
    await expect(warning).toBeHidden();
    await page.getByText("1 Hinweis", { exact: true }).click();
    await expect(warning).toBeVisible();
    await button(page, "Weiter").click();
    await page.getByLabel("Rollen beim Tod offenlegen").uncheck();
    await expect(warning).toHaveCount(0);
  });
});

test.describe("Schnellwahl", () => {
  const night = () =>
    table([
      "wildChild",
      "bodyguard",
      "raven",
      "cupid",
      "werewolf",
      "werewolf",
      V,
      V,
      V,
      V,
    ]);

  test("ein Tipp genügt, Doppelklick und Tastenwiederholung überspringen nichts", async ({
    page,
  }) => {
    await load(page, night());
    const quick = page.getByLabel(/Schnellwahl/);
    await expect(quick).not.toBeChecked();
    await quick.check();
    await button(page, "Nacht 1 beginnen").click();
    // Paare werden weiter bestätigt.
    await target(page, "Greta").click();
    await target(page, "Hugo").click();
    await expect(heading(page)).toHaveText("Amor erwacht.");
    await ok(page);
    await ok(page);
    await expect(heading(page)).toHaveText("Das Wilde Kind erwacht.");
    await expect(page.locator(".confirm-step")).toHaveCount(0);
    // Doppelklick: Der zweite Klick trifft den Leibwächter an derselben Stelle.
    await target(page, "Eva").dblclick();
    await expect(heading(page)).toHaveText("Der Leibwächter erwacht.");
    await page.waitForTimeout(500);
    let s = await stored(page);
    expect([s.nightStep, s.wildModel, s.nightDraft.guardTarget]).toEqual([
      "bodyguard",
      "4",
      null,
    ]);
    // Gehaltene Eingabetaste löst genau eine Aktion aus.
    await target(page, "Ida").focus();
    await page.keyboard.down("Enter");
    for (let i = 0; i < 8; i++) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(heading(page)).toHaveText("Die Wölfe erwachen.");
    s = await stored(page);
    expect([s.nightStep, s.nightDraft.guardTarget]).toEqual(["werewolf", "8"]);
    // „Zurück“ zeigt die alte Wahl, ein anderer Name ersetzt sie.
    await button(page, "Zurück").click();
    await expect(target(page, "Ida")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".confirm-step")).toBeVisible();
    await target(page, "Jonas").click();
    await expect(heading(page)).toHaveText("Die Wölfe erwachen.");
    // Verzichten ist ein eigener Knopf neben der Überschrift.
    await button(page, "Keine Einigung – kein Angriff").click();
    await expect(heading(page)).toHaveText("Der Rabe erwacht.");
    await target(page, "Klara").waitFor({ state: "detached" });
    await target(page, "Ada").click();
    await expect(heading(page)).toHaveText("Bevor das Dorf erwacht.");
    s = await stored(page);
    expect(s.nightDraft).toMatchObject({
      guardTarget: "9",
      wolfTarget: null,
      ravenTarget: "0",
    });
    // Die Einstellung bleibt auf dem Gerät.
    await page.reload();
    expect(
      await page.evaluate(() => localStorage.getItem("nachtrat.quick.v1")),
    ).toBe("true");
  });

  test("zwei Angriffe und Tränke werden auch mit Schnellwahl bestätigt", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem("nachtrat.quick.v1", "true"),
    );
    const s = table(["wolfCub", "werewolf", "witch", V, V, V, V, V]);
    kill(s, "0");
    s.revenge = [{ cub: "0", night: 2 }];
    await load(page, at(s, "werewolf", 2));
    await target(page, "Dario").click();
    await expect(heading(page)).toHaveText("Die Wölfe erwachen.");
    await page
      .getByRole("group", { name: "Zweites Opfer" })
      .getByRole("button", { name: "Eva" })
      .click();
    await ok(page);
    await expect(heading(page)).toHaveText("Die Hexe erwacht.");
    await target(page, "Finn").click();
    await expect(heading(page)).toHaveText("Die Hexe erwacht.");
    await ok(page);
    expect((await stored(page)).nightDraft).toMatchObject({
      wolfTarget: "3",
      bonusTarget: "4",
      poisonTarget: "5",
    });
  });

  test("Opferwechsel verwirft die Heilung, Namen bleiben an festen Plätzen", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem("nachtrat.quick.v1", "true"),
    );
    const s = table(["bodyguard", "witch", "werewolf", "raven", V, V, V, V]);
    s.guardPreviousTarget = "4";
    const names = NAMES.slice(0, 8);
    const order = () => page.locator(".pick-grid button").allInnerTexts();
    await load(page, at(s, "bodyguard", 2));
    expect(await order()).toEqual(names);
    await expect(target(page, "Eva")).toBeDisabled();
    await target(page, "Ada").click();
    await expect(heading(page)).toHaveText("Die Wölfe erwachen.");
    expect(await order()).toEqual(names);
    await expect(target(page, "Clara")).toBeDisabled();
    await target(page, "Finn").click();
    await expect(heading(page)).toHaveText("Die Hexe erwacht.");
    expect(await order()).toEqual(names);
    await page.getByLabel(/Heiltrank einsetzen/).check();
    await ok(page);
    await expect(heading(page)).toHaveText("Der Rabe erwacht.");
    expect(await order()).toEqual(names);
    await button(page, "Zurück").click();
    await expect(page.getByLabel(/Heiltrank einsetzen/)).toBeChecked();
    await button(page, "Zurück").click();
    await target(page, "Greta").click();
    await expect(page.getByLabel(/Heiltrank einsetzen/)).not.toBeChecked();
    await ok(page);
    expect((await stored(page)).nightDraft).toMatchObject({
      wolfTarget: "6",
      heal: false,
    });
  });
});

test.describe("Ergebnis erneut zeigen", () => {
  const again = (page: Page) => button(page, /^Ergebnis erneut zeigen/);
  const seer = (pin = "") =>
    at(
      table(["seer", "bodyguard", "werewolf", V, V, V], { moderatorPin: pin }),
      "seer",
      2,
    );

  test("nach Fokusverlust erst freischalten, dann ohne zweite Aktion zeigen", async ({
    page,
  }) => {
    await load(page, seer("4711"));
    await target(page, "Clara").click();
    await ok(page);
    await expect(page.locator(".private-full h1")).toHaveText("Werwolf");
    const before = await stored(page);
    await blur(page);
    await expect(page.locator(".private-full")).toHaveCount(0);
    expect(await page.locator("#root").innerText()).not.toMatch(/Clara|Wolf/);
    await expect(again(page)).toHaveCount(0);
    await page.getByLabel("Moderator-PIN").fill("4711");
    await button(page, "Ich bin der Moderator").click();
    await expect(heading(page)).toHaveText("Der Leibwächter erwacht.");
    await again(page).click();
    await expect(page.locator(".private-full")).toContainText("Clara ist");
    await expect(page.locator(".private-full h1")).toHaveText("Werwolf");
    expect(await stored(page)).toEqual(before);
    // Bewusst geschlossen ist erledigt.
    await button(page, "Verbergen & zum Moderator").click();
    await page.getByLabel("Moderator-PIN").fill("4711");
    await button(page, "Ich bin der Moderator").click();
    await expect(again(page)).toHaveCount(0);
    expect(await stored(page)).toEqual(before);
  });

  test("eine Korrektur oder die nächste Aktion verwirft die Anzeige", async ({
    page,
  }) => {
    await load(page, seer());
    await target(page, "Clara").click();
    await ok(page);
    await blur(page);
    await button(page, "Ich bin der Moderator").click();
    await expect(again(page)).toBeVisible();
    await button(page, "Zurück").click();
    await expect(heading(page)).toHaveText("Die Seherin erwacht.");
    await expect(again(page)).toHaveCount(0);
    await target(page, "Dario").click();
    await ok(page);
    await expect(page.locator(".private-full h1")).toHaveText("Dorfbewohner");
    await blur(page);
    await button(page, "Ich bin der Moderator").click();
    await expect(again(page)).toBeVisible();
    await target(page, "Eva").click();
    await ok(page);
    await expect(heading(page)).toHaveText("Die Wölfe erwachen.");
    await expect(again(page)).toHaveCount(0);
  });
});

async function fillNames(page: Page, names: string[]) {
  await button(page, "Namen gesammelt einfügen").click();
  await page.locator("textarea").fill(names.join("\n"));
  await button(page, "Namen übernehmen").click();
}
async function toRoles(page: Page, n: number) {
  await page.goto("/");
  await button(page, "Neue Partie beginnen").click();
  const size = page.locator(".counter strong").first();
  while (Number(await size.innerText()) < n)
    await page.getByLabel("Mehr Spieler").click();
  await button(page, "Weiter").click();
  await fillNames(page, NAMES.slice(0, n));
  await button(page, "Weiter").click();
}
const marked = (page: Page) =>
  page.locator('.role-toggle[aria-pressed="true"] h3').allInnerTexts();
async function mark(page: Page, roles: string[]) {
  for (const cell of await page.locator(".role-toggle").all()) {
    const name = await cell.locator("h3").innerText();
    if (
      ((await cell.getAttribute("aria-pressed")) === "true") !==
      roles.includes(name)
    )
      await cell.click();
  }
}

test.describe("Aufbau", () => {
  test("Nachtlänge, Filter und Leiste sind immer erreichbar", async ({
    page,
  }) => {
    await toRoles(page, 12);
    const load = page.locator(".night-load");
    const next = button(page, "Weiter");
    await page.getByLabel("Mehr Wölfe").click();
    await mark(page, [
      "Urwolf",
      "Seherin",
      "Hexe",
      "Jäger",
      "Amor",
      "Wildes Kind",
      "Bärenführer",
      "Dorfdepp",
    ]);
    await expect(load).toHaveText("Aufrufe in Nacht 1: 7 · ab Nacht 2: 4");
    for (const y of [0, 400, 5000]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await expect(load).toBeInViewport({ ratio: 1 });
      await expect(next).toBeInViewport({ ratio: 1 });
    }
    await button(page, "Wölfe").click();
    await expect(page.locator(".role-toggle h3")).toHaveText([
      "Urwolf",
      "Großer böser Wolf",
      "Weißer Werwolf",
      "Wolfsjunges",
    ]);
    await page
      .locator(".role-toggle")
      .filter({ hasText: "Weißer Werwolf" })
      .click();
    await expect(load).toHaveText(
      "Aufrufe in Nacht 1: 7 · Nacht 2, 4, …: 5 · Nacht 3, 5, …: 4",
    );
    await button(page, /^Gewählt/).click();
    expect((await marked(page)).length).toBe(9);
    await button(page, "Rollentexte zeigen").click();
    await expect(
      page.locator(".role-toggle").filter({ hasText: "Hexe" }),
    ).toContainText("Heiltrank");
    // Ein Fehler steht ebenfalls in der Leiste.
    await button(page, "Wölfe").click();
    for (const name of ["Großer böser Wolf", "Wolfsjunges"])
      await page.locator(".role-toggle").filter({ hasText: name }).click();
    await expect(page.locator(".wizard-status .error")).toBeInViewport();
  });

  test("aus 15 Favoriten fünf auslosen, begrenzen, neu ziehen und ansagen", async ({
    page,
  }) => {
    const favorites = [
      "Seherin",
      "Hexe",
      "Jäger",
      "Amor",
      "Fuchs",
      "Rabe",
      "Leibwächter",
      "Dorfältester",
      "Dorfdepp",
      "Bärenführer",
      "Schwester",
      "Ritter der rostigen Klinge",
      "Urwolf",
      "Totengräber",
      "Sündenbock",
    ];
    await toRoles(page, 10);
    await mark(page, favorites);
    await page.getByText("Aus Favoriten auslosen").click();
    await page.getByLabel(/Aufrufe begrenzen/).check();
    const draws = new Set<string>();
    await button(page, "Auslosen").click();
    for (let i = 0; i < 6; i++) {
      const roles = await marked(page);
      expect(roles).toHaveLength(5);
      for (const r of roles) expect(favorites).toContain(r);
      const calls = (await page.locator(".night-load").innerText()).match(
        /ab Nacht 2: (\d+)/,
      )![1];
      expect(Number(calls)).toBeLessThanOrEqual(5);
      draws.add(roles.join());
      await button(page, "Neu auslosen").click();
    }
    expect(draws.size).toBeGreaterThan(1);
    // Eine der fünf fehlt geheim. Angesagt wird nur der Kreis.
    await page.getByLabel("Mehr Rollen weglassen").click();
    const circle = await marked(page);
    await button(page, "Weiter").click();
    await button(page, "Weiter").click();
    const spoken = page.locator(".summary-panel .read-aloud");
    await expect(spoken).toContainText("Davon kommen vier ins Spiel.");
    for (const name of circle) await expect(spoken).toContainText(name);
    // Nach dem Neuladen stehen die Favoriten noch zum Ziehen bereit.
    const from = await page.evaluate(
      () => JSON.parse(localStorage.getItem("nachtrat.draw.v1")!).from,
    );
    expect(from).toHaveLength(15);
    await button(page, "Zurück").click();
    await button(page, "Zurück").click();
    await page.getByText("Aus Favoriten auslosen").click();
    await button(page, "Alle 15 Favoriten markieren").click();
    expect((await marked(page)).sort()).toEqual([...favorites].sort());
  });

  test("Unmögliche Ziehung nennt Grund und Ausweg", async ({ page }) => {
    await toRoles(page, 10);
    await mark(page, ["Seherin", "Hexe", "Fuchs", "Rabe", "Leibwächter"]);
    await page.getByText("Aus Favoriten auslosen").click();
    await page.getByLabel(/Aufrufe begrenzen/).check();
    await button(page, "Auslosen").click();
    await expect(page.getByRole("alert")).toContainText(
      "5 dieser Rollen brauchen mindestens 6 Aufrufe pro Nacht.",
    );
    await button(page, "Bis zu 6 Aufrufe erlauben").click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.locator(".night-load")).toContainText("ab Nacht 2: 6");
  });

  test("Gruppenvorlage: Namen und Regeln, nie PIN oder Partie", async ({
    page,
  }) => {
    await page.goto("/");
    await button(page, "Neue Partie beginnen").click();
    await page.getByLabel(/Moderator-PIN/).fill("4711");
    await button(page, "Weiter").click();
    await fillNames(page, NAMES.slice(0, 8));
    await button(page, "Weiter").click();
    await mark(page, ["Seherin", "Bärenführer"]);
    await button(page, "Weiter").click();
    await page.getByLabel("Rollen beim Tod offenlegen").uncheck();
    await button(page, "Weiter").click();
    await button(page, "Gruppe speichern").click();
    await expect(button(page, "Gespeichert")).toBeDisabled();
    const raw = await page.evaluate(() =>
      localStorage.getItem("nachtrat.group.v1"),
    );
    expect(raw).not.toContain("4711");
    expect(Object.keys(JSON.parse(raw!))).not.toContain("players");
    await page.reload();
    await button(page, "Neue Partie beginnen").click();
    await expect(page.locator(".group-panel")).toContainText(
      "Ada, Ben, Clara, Dario, Eva, Finn, Greta, Hugo",
    );
    await button(page, "Gruppe laden").click();
    await expect(page.getByLabel("Name Spieler 8")).toHaveValue("Hugo");
    await button(page, "Weiter").click();
    expect(await marked(page)).toEqual(["Seherin", "Bärenführer"]);
    await button(page, "Weiter").click();
    await expect(
      page.getByLabel("Rollen beim Tod offenlegen"),
    ).not.toBeChecked();
    await button(page, "Weiter").click();
    // Die Sitzfolge zählt beim Bärenführer und wird neu geprüft.
    const start = button(page, "Verbindlich mischen & starten");
    await expect(start).toBeDisabled();
    await page.getByLabel("Wir sitzen so").check();
    await start.click();
    await expect(page.locator(".reveal-shell")).toBeVisible();
    expect((await stored(page)).config.moderatorPin).toBe("");
    // Löschen räumt auf.
    await page.reload();
    await button(page, "Neue Partie beginnen").click();
    await button(page, "Ganz neu beginnen").click();
    await button(page, "Löschen").click();
    await expect(page.locator(".group-panel")).toHaveCount(0);
    expect(
      await page.evaluate(() => localStorage.getItem("nachtrat.group.v1")),
    ).toBeNull();
  });

  test("Beschädigte Vorlagen stören den Aufbau nicht", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("nachtrat.group.v1", '{"names":[1]}');
      localStorage.setItem("nachtrat.draw.v1", "{kaputt");
      localStorage.setItem("nachtrat.quick.v1", '"vielleicht"');
    });
    await toRoles(page, 8);
    await expect(page.locator(".role-toggle")).toHaveCount(28);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("„Gleiche Namen, Rollen anpassen“ springt direkt zu den Rollen", async ({
    page,
  }) => {
    const s = table(["seer", "werewolf", V, V, V, V]);
    s.phase = "gameOver";
    s.result = { kind: "village", winners: ["0"], reason: "Test" };
    await load(page, s);
    await button(page, "Gleiche Namen, Rollen anpassen").click();
    await expect(page.locator(".role-grid")).toBeVisible();
    expect(await marked(page)).toEqual(["Seherin"]);
    await button(page, "Zurück").click();
    await expect(page.getByLabel("Name Spieler 1")).toHaveValue("Ada");
  });
});

/**
 * Klicks ab „Nacht beginnen“ bis „Ansage erfolgt“, wie im Praxistest: keine
 * Tränke, keine Infektion, der Leibwächter schützt das Opfer oder es stirbt
 * jemand ohne Folgen. Privatkarten werden genutzt.
 */
async function countNight(page: Page, quick: boolean, victim: string) {
  let clicks = 0;
  let calls = 0;
  const click = async (name: string | RegExp) => {
    await button(page, name).first().click();
    clicks++;
  };
  const tap = async (name: string) => {
    await target(page, name).first().click();
    clicks++;
  };
  const confirm = async () => {
    await ok(page);
    clicks++;
  };
  await click(/^Nacht \d+ beginnen$/);
  for (;;) {
    const s = await stored(page);
    if (s.phase !== "night") break;
    calls++;
    const step = s.nightStep!;
    const before = s.revision;
    if (step === "cupid") {
      await tap("Jonas");
      await tap("Klara");
      await confirm();
    } else if (step === "witch") {
      await click("Der Hexe das Opfer zeigen");
      await click("Verbergen & zum Moderator");
      await confirm();
    } else if (step === "seer") {
      await tap("Jonas");
      await confirm();
      await click("Verbergen & zum Moderator");
    } else if (["wildChild", "bodyguard", "werewolf"].includes(step)) {
      if ((await page.getByText("Scheinaufruf").count()) === 0)
        await tap(step === "wildChild" ? "Leon" : victim);
      if (!quick || (await page.getByText("Scheinaufruf").count())) {
        if ((await stored(page)).revision === before) await confirm();
      }
    } else await confirm();
    await expect
      .poll(async () => (await stored(page)).revision)
      .toBeGreaterThan(before);
  }
  await confirm(); // Morgen auswerten
  await confirm(); // Ansage erfolgt
  return { calls, clicks };
}
test("Klickzählung der empfohlenen Runde, geführt und mit Schnellwahl", async ({
  page,
}) => {
  test.setTimeout(90000);
  const roles: Role[] = [
    "werewolf",
    "werewolf",
    "urwolf",
    "seer",
    "witch",
    "hunter",
    "cupid",
    "wildChild",
    "idiot",
    V,
    V,
    "bearTamer",
  ];
  const result: Record<string, { calls: number; clicks: number }[]> = {};
  for (const quick of [false, true]) {
    await load(page, table(roles));
    await page.getByLabel(/Schnellwahl/).setChecked(quick);
    // Der Dorfdepp Ida stirbt in Nacht 1, danach wählt das Dorf Amor ab.
    const first = await countNight(page, quick, "Ida");
    const day = await stored(page);
    if (day.phase === "resolution") await ok(page);
    await button(page, "Zur Abstimmung").click();
    await button(page, "Stimme für Greta zählen").click();
    await ok(page);
    await ok(page);
    if ((await stored(page)).phase === "resolution") await ok(page);
    const second = await countNight(page, quick, "Dario");
    result[quick ? "Schnellwahl" : "Geführt"] = [first, second];
  }
  console.log("Klickzählung", JSON.stringify(result));
  expect(result["Geführt"].map((x) => x.calls)).toEqual([7, 4]);
  expect(result["Schnellwahl"].map((x) => x.calls)).toEqual([7, 4]);
  // Je ein Klick weniger bei Wildem Kind und Rudel.
  expect(result["Geführt"][0].clicks - result["Schnellwahl"][0].clicks).toBe(2);
  expect(result["Geführt"][1].clicks - result["Schnellwahl"][1].clicks).toBe(1);
});

test("Patt trifft den Sündenbock; danach startet die Revanche ohne alte Effekte", async ({
  page,
}) => {
  const s = table(["scapegoat", "raven", "gravedigger", "werewolf", V, V, V], {
    mayorEnabled: true,
  });
  s.round = 1;
  s.phase = "dayVote";
  s.mayorId = "4";
  s.ravenMark = "5";
  s.charmed = ["6"];
  s.vote = {
    kind: "day",
    runoff: false,
    candidates: s.players.map((p) => p.id),
    ballots: {},
    counts: {},
    leaders: [],
    returnPhase: "nightIntro",
  };
  await load(page, s);
  // Der Rabe gibt Finn zwei Stimmen, zwei Hände für Greta machen ein Patt.
  await button(page, "Stimme für Greta zählen").click();
  await button(page, "Stimme für Greta zählen").click();
  await expect(page.locator(".step-summary")).toContainText(
    "Gleichstand: Finn, Greta. Der Sündenbock Ada scheidet aus.",
  );
  await ok(page);
  await expect(page.locator(".read-aloud")).toContainText("Ada");
  await ok(page);
  expect((await stored(page)).players.filter((p) => !p.alive)).toHaveLength(1);
  await button(page, "Moderator-Menü").click();
  await button(page, "Partie manuell abbrechen").click();
  await page.getByLabel("Begründung").fill("Test");
  await button(page, "Verbindlich bestätigen").click();
  await button(page, "Sofort nochmal, alles gleich").click();
  await expect(page.locator(".reveal-shell")).toBeVisible();
  const next = await stored(page);
  expect(next).toMatchObject({
    phase: "deal",
    round: 0,
    mayorId: null,
    ravenMark: null,
    lovers: null,
    vote: null,
    news: null,
    charmed: [],
    buried: [],
    undoHistory: [],
    potions: { heal: true, poison: true },
  });
  expect(next.gameId).not.toBe(s.gameId);
  expect(next.players.every((p) => p.alive && !p.deathRecord)).toBe(true);
});
