import { getLegalTargets } from "../../src/laptop/game";
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { GameState, Role } from "../../src/game/types";
import { createGame } from "../../src/game/reducer";
import { defaultConfig, seededRandom } from "../../src/game/setup";
import { alive, getNightSchedule, startResolution } from "../../src/game/rules";
const names = [
  "Anna",
  "Ben",
  "Clara",
  "David",
  "Emma",
  "Finn",
  "Greta",
  "Hugo",
];
async function stored(page: Page): Promise<GameState> {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("nachtrat.game.v1")!),
  );
}
/** Der eine Knopf, der den Schritt abschließt. */
async function confirm(page: Page) {
  await page.locator(".confirm-step").click();
}
/** Tippt einen Namen an, ohne Namen die Möglichkeit „verzichten“. */
async function tap(page: Page, name: string | null, label = "Ziel wählen") {
  const group = page.getByRole("group", { name: label, exact: true });
  await (
    name
      ? group.getByRole("button", { name, exact: true })
      : group.locator(".quiet")
  ).click();
}
async function unlock(page: Page) {
  await page.getByRole("button", { name: "Ich bin der Moderator" }).click();
}
async function importFixture(page: Page, s: GameState) {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "test-privat.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await unlock(page);
}
function fixture(
  roles: Role[] = [
    "werewolf",
    "werewolf",
    "witch",
    "hunter",
    "seer",
    "villager",
    "villager",
    "villager",
  ],
): GameState {
  const s = createGame(
    {
      ...defaultConfig(),
      names,
      specialRoles: [
        "seer",
        "witch",
        "hunter",
        "cupid",
        "thief",
        "bodyguard",
        "jester",
      ],
      omitOneSpecial: true,
      wolfCount: 1,
    },
    seededRandom(1),
  );
  s.players.forEach((p, i) => {
    p.id = String(i);
    p.role = roles[i] ?? "villager";
    p.initialRole = p.role;
  });
  s.config.wolfCount = s.players.filter((p) => p.role === "werewolf").length;
  s.config.specialRoles = [
    ...new Set(
      s.players
        .filter((p) => p.role !== "werewolf" && p.role !== "villager")
        .map((p) => p.role as Exclude<Role, "werewolf" | "villager">),
    ),
  ];
  s.config.omitOneSpecial = false;
  s.omittedRole = null;
  s.reserveCards = [];
  s.dealIndex = 8;
  s.phase = "nightIntro";
  s.round = 0;
  return s;
}
async function vote(page: Page, s: GameState, target: string | null) {
  await page.getByRole("button", { name: "Einzeln erfassen" }).click();
  for (const p of alive(s)) {
    const options = getLegalTargets(
      s,
      s.vote!.kind === "mayor" ? "mayor" : "day",
      p.id,
      s.vote!.candidates,
    );
    const selected =
      target && options.some((x) => x.id === target) ? target : null;
    await page
      .getByLabel(`Stimme von ${p.name}`, { exact: true })
      .selectOption(selected ?? "none");
  }
  await confirm(page);
}
async function nightStep(page: Page, s: GameState) {
  const item = getNightSchedule(s).find((x) => x.step === s.nightStep)!;
  if (!item.phantom) {
    if (["seer", "bodyguard", "werewolf"].includes(item.step))
      await tap(
        page,
        item.step === "werewolf"
          ? (getLegalTargets(s, "werewolf")[0]?.name ?? null)
          : null,
      );
    if (item.step === "thief") await tap(page, null, "Entscheidung des Diebes");
  }
  await confirm(page);
}
async function resolution(page: Page, s: GameState) {
  if (s.resolution!.announced && s.resolution!.hunters.length)
    await tap(page, null);
  await confirm(page);
}
test("8 Personen: Einrichtung, sichere Verteilung, vollständige Partie, Reload, neue Runde", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.stack ?? e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Wenn die Nacht/ }),
  ).toBeVisible();
  await page.screenshot({ path: "docs/start-desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Neue Partie beginnen" }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  for (let i = 0; i < 8; i++)
    await page
      .getByLabel(`Name Spieler ${i + 1}`, { exact: true })
      .fill(names[i]);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page
    .getByRole("button", { name: "Verbindlich mischen & starten" })
    .click();
  for (const name of names) {
    await expect(
      page.getByRole("heading", { name: `Bitte an ${name} weitergeben.` }),
    ).toBeVisible();
    expect(await page.locator(".roster").count()).toBe(0);
    expect(await page.locator(".secret-card h2").count()).toBe(0);
    // Genau zwei Klicks pro Person.
    await page
      .getByRole("button", { name: `Ich bin ${name} · Karte ansehen` })
      .click();
    await expect(page.locator(".secret-card h2")).toBeVisible();
    await page.getByRole("button", { name: /Verstanden/ }).click();
  }
  await unlock(page);
  let didReload = false;
  let turns = 0;
  while ((await stored(page)).phase !== "gameOver" && turns++ < 100) {
    const s = await stored(page);
    switch (s.phase) {
      case "mayorElection":
        await vote(page, s, s.players[7].id);
        break;
      case "nightIntro":
        await page.getByRole("button", { name: /Nacht \d+ beginnen/ }).click();
        break;
      case "night":
        await nightStep(page, s);
        break;
      case "nightReview":
        await confirm(page);
        break;
      case "resolution":
        if (!didReload) {
          const previous = await stored(page);
          await page.reload();
          await page.getByRole("button", { name: "Partie fortsetzen" }).click();
          await unlock(page);
          expect(await stored(page)).toEqual(previous);
          didReload = true;
        }
        await resolution(page, s);
        break;
      case "dayDiscussion":
        await page.screenshot({
          path: "docs/moderator-desktop.png",
          fullPage: true,
        });
        await page.getByRole("button", { name: "Zur Abstimmung" }).click();
        break;
      case "dayVote":
        await vote(page, s, alive(s).find((p) => p.role === "werewolf")!.id);
        break;
      case "succession":
        await tap(page, null);
        await confirm(page);
        break;
      default:
        throw Error(`Unexpected phase ${s.phase}`);
    }
  }
  expect((await stored(page)).result?.kind).toBe("village");
  expect(didReload).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Das Dorf sieht den Morgen." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Gleiche Namen, Rollen anpassen" })
    .click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(page.getByLabel("Name Spieler 1", { exact: true })).toHaveValue(
    "Anna",
  );
  expect(errors).toEqual([]);
});
test("Dieb übernimmt Hexe; Einzelkarte enthält keine Moderator-DOM-Daten", async ({
  page,
}) => {
  const s = fixture(["werewolf", "werewolf", "thief", "hunter", "seer"]);
  s.reserveCards = ["witch", "villager"];
  s.round = 1;
  s.phase = "night";
  s.nightStep = "thief";
  await importFixture(page, s);
  await page.getByRole("button", { name: "Reserve privat zeigen" }).click();
  await expect(
    page.getByRole("heading", { name: "Hexe", exact: true }),
  ).toBeVisible();
  expect(await page.locator(".roster,.game-footer,.phase-rail").count()).toBe(
    0,
  );
  expect(await page.locator("body").innerText()).not.toContain("Ausgelassen");
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
  await expect(page.locator(".roster")).toBeVisible();
  await tap(page, "Karte 1: Hexe", "Entscheidung des Diebes");
  await confirm(page);
  expect((await stored(page)).players[2].role).toBe("witch");
  while ((await stored(page)).nightStep !== "witch")
    await nightStep(page, await stored(page));
  await page
    .getByRole("button", { name: "Hexeninformation privat zeigen" })
    .click();
  expect(await page.locator("body").innerText()).toContain(
    "Gifttrank: verfügbar",
  );
  expect(await page.locator(".roster").count()).toBe(0);
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
  await expect(page.locator(".roster")).toBeVisible();
  await page.getByLabel("Heiltrank einsetzen").check();
  await tap(page, "Anna", "Gifttrank");
  await confirm(page);
  await confirm(page);
  expect((await stored(page)).potions).toEqual({ heal: false, poison: false });
});
test("Gemischtes Paar: Information geheim, Jägerfolge, Paarsieg", async ({
  page,
}) => {
  const s = fixture([
    "werewolf",
    "cupid",
    "hunter",
    "villager",
    "villager",
    "villager",
    "villager",
    "villager",
  ]);
  s.round = 1;
  s.phase = "night";
  s.nightStep = "cupid";
  await importFixture(page, s);
  await tap(page, "Anna", "Zwei Verliebte antippen");
  await tap(page, "Emma", "Zwei Verliebte antippen");
  await confirm(page);
  await expect(page.locator(".signal-panel")).toContainText("Anna (Platz 1)");
  await expect(page.locator(".signal-panel")).toContainText("Emma (Platz 5)");
  await page.getByRole("button", { name: "Zeichen gegeben" }).click();
  await expect(page.locator(".confirm-step")).toBeDisabled();
  await page.getByRole("button", { name: "Paar privat informieren" }).click();
  const text = await page.locator("body").innerText();
  expect(text).toContain("Anna & Emma");
  expect(text).toContain("wenn ihr beide als Letzte übrig seid");
  expect(text).not.toContain("Werwolf");
  expect(await page.locator(".roster").count()).toBe(0);
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
  await expect(page.locator(".roster")).toBeVisible();
  const end = await stored(page);
  end.phase = "nightReview";
  end.nightStep = null;
  end.undoHistory = [];
  end.players.forEach((p) => {
    p.alive = ["0", "2", "4"].includes(p.id);
    p.deathRecord = p.alive ? null : { causes: ["day_vote"], phaseId: "test" };
  });
  startResolution(end, "night", { "2": ["witch_poison"] }, "dayDiscussion");
  await page.reload();
  await page.locator("input[type=file]").setInputFiles({
    name: "test-end.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(end)),
  });
  await unlock(page);
  await resolution(page, await stored(page));
  await resolution(page, await stored(page));
  await resolution(page, await stored(page));
  await expect(
    page.getByRole("heading", { name: "Zwei Herzen. Ein Sieg." }),
  ).toBeVisible();
});
test("Jester gewinnt nur durch reguläre Tagesabstimmung", async ({ page }) => {
  const s = fixture(["werewolf", "werewolf", "jester", "hunter", "seer"]);
  s.phase = "dayDiscussion";
  s.round = 1;
  await importFixture(page, s);
  await page.getByRole("button", { name: "Zur Abstimmung" }).click();
  await vote(page, await stored(page), "2");
  await resolution(page, await stored(page));
  await expect(
    page.getByRole("heading", { name: "Der letzte Lacher gehört dir." }),
  ).toBeVisible();
  expect((await stored(page)).result?.winners).toEqual(["2"]);
});
test("Reload bei offenem Jäger; öffentliche Ansicht enthält keine privaten Daten", async ({
  page,
}) => {
  const s = fixture();
  s.round = 1;
  startResolution(s, "night", { "3": ["wolf_attack"] }, "dayDiscussion");
  await importFixture(page, s);
  await page.getByRole("button", { name: "Öffentliche Ansicht" }).click();
  expect(await page.locator(".roster,.action-panel").count()).toBe(0);
  const html = await page.locator("body").innerHTML();
  expect(html).not.toContain("Heiltrank");
  expect(html).not.toContain("Ausgelassen");
  expect(html).not.toContain("Wolfsangriff");
  await page.getByRole("button", { name: "Zum Moderator" }).click();
  await unlock(page);
  await resolution(page, await stored(page));
  const before = await stored(page);
  await page.reload();
  await page.getByRole("button", { name: "Partie fortsetzen" }).click();
  await unlock(page);
  expect(await stored(page)).toEqual(before);
  await expect(
    page.getByRole("heading", { name: "Ein letzter Schuss." }),
  ).toBeVisible();
  await resolution(page, await stored(page));
  expect((await stored(page)).hunterUsed).toEqual(["3"]);
});
test("390px Smartphone, kein horizontales Abschneiden; Rollenkarten und Geheimhaltung bei blur", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.screenshot({ path: "docs/start-mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const s = fixture();
  s.phase = "deal";
  s.dealIndex = 0;
  await page.locator("input[type=file]").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await page.getByRole("button", { name: /Ich bin Anna/ }).click();
  await expect(page.locator(".secret-card h2")).toHaveText("Werwolf");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  expect(await page.locator(".secret-card h2").count()).toBe(0);
  expect(await page.locator("body").innerText()).not.toMatch(/Werwolf|gewinn/i);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("Zweiter Tab ist schreibgeschützt und kann bewusst übernehmen", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/");
  await expect(
    other.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeDisabled();
  await other
    .getByRole("button", { name: "Steuerung übernehmen", exact: true })
    .click();
  await other
    .getByRole("dialog")
    .getByRole("button", { name: "Steuerung übernehmen", exact: true })
    .click();
  await expect(
    other.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeDisabled();
});
test("Übernehmen klappt auch, wenn der andere Tab gerade langsam ist", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/");
  await other
    .getByRole("button", { name: "Steuerung übernehmen", exact: true })
    .click();
  // Der erste Tab reagiert anderthalb Sekunden lang auf nichts.
  const busy = page.evaluate(() => {
    const end = Date.now() + 1500;
    while (Date.now() < end);
  });
  await other
    .getByRole("dialog")
    .getByRole("button", { name: "Steuerung übernehmen", exact: true })
    .click();
  await busy;
  await expect(
    other.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeDisabled();
});
test("Beschädigter Speicher erklärt Fehler und bietet Rohdatenexport", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("nachtrat.game.v1", "{broken"),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("beschädigt");
  await expect(
    page.getByRole("button", { name: "Rohdaten privat exportieren" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Neue Partie beginnen" }),
  ).toBeEnabled();
});

test("Mobile Einrichtung und Moderator bleiben vollständig bedienbar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Neue Partie beginnen" }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  for (let i = 0; i < 8; i++)
    await page
      .getByLabel(`Name Spieler ${i + 1}`, { exact: true })
      .fill(names[i]);
  await page.screenshot({ path: "docs/setup-mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.screenshot({ path: "docs/roles-mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const s = fixture();
  s.phase = "dayDiscussion";
  s.round = 1;
  await page.locator("input[type=file]").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await unlock(page);
  await page.screenshot({ path: "docs/moderator-mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Zur Abstimmung" }).click();
  await expect(
    page.getByRole("heading", { name: "Das Dorf hat die Wahl." }),
  ).toBeVisible();
});
test("Karte: zwei Klicks, bleibt offen, nach Fensterwechsel wieder da; Doppelklick zeigt keine fremde Karte", async ({
  page,
}) => {
  const s = fixture();
  s.phase = "deal";
  s.dealIndex = 0;
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  // Ein Doppelklick öffnet die Karte, schließt sie aber nicht gleich wieder.
  await page.getByRole("button", { name: /Ich bin Anna/ }).dblclick();
  await expect(page.locator(".secret-card h2")).toHaveCount(1);
  expect((await stored(page)).dealIndex).toBe(0);
  await page.clock.install();
  await page.clock.fastForward(5 * 60 * 1000);
  await expect(page.locator(".secret-card h2")).toHaveCount(1);
  await page.clock.resume();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator(".secret-card h2")).toHaveCount(0);
  await page.getByRole("button", { name: "Karte wieder ansehen" }).click();
  await expect(page.locator(".secret-card h2")).toHaveCount(1);
  // Fünf hastige Klicks auf dieselbe Stelle: Bens Karte bleibt verdeckt.
  const box = (await page
    .getByRole("button", { name: /Verstanden/ })
    .boundingBox())!;
  await expect(page.getByRole("button", { name: /Verstanden/ })).toBeEnabled();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, {
    clickCount: 5,
    delay: 20,
  });
  await expect(
    page.getByRole("heading", { name: "Bitte an Ben weitergeben." }),
  ).toBeVisible();
  await expect(page.locator(".secret-card h2")).toHaveCount(0);
  expect((await stored(page)).dealIndex).toBe(1);
});

test("Karte ansehen ist sofort bereit; die Karte steht hochkant mit Knopf im Bild", async ({
  page,
}) => {
  const s = fixture();
  s.phase = "deal";
  s.dealIndex = 0;
  await page.setViewportSize({ width: 1440, height: 773 });
  await page.goto("/");
  // Zeichnet auf, ob der Knopf irgendwann blass (gesperrt) erscheint.
  await page.evaluate(() => {
    const w = window as unknown as { pale: number };
    w.pale = 0;
    new MutationObserver(() => {
      w.pale += document.querySelectorAll(
        ".reveal-main button:disabled",
      ).length;
    }).observe(document.body, { subtree: true, childList: true });
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  for (const name of ["Anna", "Ben"]) {
    await page.getByRole("button", { name: `Ich bin ${name}` }).click();
    const card = (await page.locator(".secret-card.open").boundingBox())!;
    const button = (await page
      .getByRole("button", { name: /Verstanden/ })
      .boundingBox())!;
    expect(card.height).toBeGreaterThan(card.width);
    expect(button.y + button.height).toBeLessThan(773);
    await page.getByRole("button", { name: /Verstanden/ }).click();
  }
  expect(
    await page.evaluate(() => (window as unknown as { pale: number }).pale),
  ).toBe(0);
});
test("Hände zählen: Rabe, Gleichstand und Bürgermeister-Stichentscheid", async ({
  page,
}) => {
  const s = fixture([
    "werewolf",
    "raven",
    "seer",
    "villager",
    "villager",
    "villager",
    "villager",
    "villager",
  ]);
  s.phase = "dayDiscussion";
  s.round = 1;
  s.mayorId = "7";
  s.ravenMark = "3";
  await importFixture(page, s);
  await expect(
    page.getByText("Der Rabe hat David markiert", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zur Abstimmung" }).click();
  const tap = async (name: string, n: number) => {
    for (let i = 0; i < n; i++)
      await page
        .getByRole("button", { name: `Stimme für ${name} zählen` })
        .click();
  };
  await tap("Anna", 5);
  await tap("David", 3);
  await expect(page.getByText("gesamt 5")).toBeVisible();
  await tap("Anna", 1);
  await expect(page.getByText("9 Stimmen, aber nur 8")).toBeVisible();
  await expect(page.getByRole("button", { name: "Auswerten" })).toBeDisabled();
  await page
    .getByRole("button", { name: "Eine Stimme für Anna abziehen" })
    .click();
  await expect(page.getByText("Gleichstand: Anna, David")).toBeVisible();
  await confirm(page);
  await expect(
    page.getByRole("heading", { name: "Eine Stimme entscheidet." }),
  ).toBeVisible();
  expect((await stored(page)).lastVote).toEqual(
    expect.arrayContaining([
      { name: "Anna", count: 5 },
      { name: "David", count: 5 },
    ]),
  );
});
test("Einrichtung mit neuen Hausregeln und neuen Rollen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Neue Partie beginnen" }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  for (const [i, n] of names.entries())
    await page.getByLabel(`Name Spieler ${i + 1}`).fill(n);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  for (const role of ["Dorfältester", "Dorfdepp", "Bärenführer", "Rabe"])
    await expect(
      page.getByRole("button", { name: new RegExp(role) }),
    ).toBeVisible();
  await page.getByRole("button", { name: /Rabe/ }).click();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await page.getByLabel("Wann gewinnen die Wölfe?").selectOption("early");
  await page.getByLabel("Stimme des Bürgermeisters").selectOption("double");
  await page.getByLabel("Diskussionszeit").selectOption("0");
  await expect(
    page.getByRole("option", { name: "1 Minute", exact: true }),
  ).toBeAttached();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(page.getByText("Bürgermeister: doppelte Stimme")).toBeVisible();
  await expect(page.getByText("Diskussion ohne Timer")).toBeVisible();
  await expect(page.getByText(/Wölfe gewinnen vorzeitig/)).toBeVisible();
  await page
    .getByRole("button", { name: "Verbindlich mischen & starten" })
    .click();
  const st = await stored(page);
  expect(st.config.wolfWin).toBe("early");
  expect(st.config.mayorVote).toBe("double");
  expect(st.config.discussionSeconds).toBe(0);
  expect(st.config.specialRoles).toContain("raven");
});
test("Erste Nacht mit Schwestern, Fuchs und Urwolf: Infektion wird nur privat gemeldet", async ({
  page,
}) => {
  const s = fixture([
    "werewolf",
    "urwolf",
    "sister",
    "sister",
    "fox",
    "seer",
    "villager",
    "villager",
  ]);
  s.config.wolfCount = 2;
  s.config.mayorEnabled = false;
  await importFixture(page, s);
  await page.getByRole("button", { name: "Nacht 1 beginnen" }).click();
  await expect(
    page.getByRole("heading", { name: "Die Schwestern erwachen." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Schwestern privat informieren" })
    .click();
  await expect(page.getByText("Clara & David")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".roster")).toBeVisible();
  await confirm(page);
  // Seherin
  await tap(page, null);
  await confirm(page);
  // Fuchs
  await expect(
    page.getByRole("heading", { name: "Der Fuchs erwacht." }),
  ).toBeVisible();
  await tap(page, names[6]);
  await confirm(page);
  await expect(page.getByText("Hier ist kein Werwolf.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".roster")).toBeVisible();
  // Rudel
  await expect(page.locator(".actor-chips span")).toHaveText([
    "Anna (Platz 1)",
    "Ben (Platz 2)",
  ]);
  await tap(page, names[5]);
  await confirm(page);
  // Urwolf
  await expect(
    page.getByRole("heading", { name: "Der Urwolf erwacht." }),
  ).toBeVisible();
  await page.getByLabel(/Infizieren statt töten/).check();
  await confirm(page);
  await confirm(page);
  await expect(page.locator(".resolution-panel .read-aloud")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Ansage erfolgt" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("gehört ab jetzt heimlich zum Rudel", { exact: false }),
  ).toBeVisible();
  const st = await stored(page);
  expect(st.converted).toEqual(["5"]);
  expect(st.foxPower).toBe(false);
  await page
    .getByRole("button", { name: "Privat zeigen · " + names[5] })
    .click();
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
  await expect(page.getByText("Niemand ist ausgeschieden.")).toBeVisible();
  await page.getByRole("button", { name: "Öffentlich zeigen" }).click();
  expect(await page.locator("body").innerText()).not.toMatch(
    /Rudel|infiz|Urwolf/i,
  );
});

for (const [width, height] of [
  [1366, 768],
  [820, 1180],
  [390, 844],
])
  test(`Seherin: Rolle bildschirmfüllend lesbar bei ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // Kürzester, längster und ein häufiger Rollenname.
    const s = fixture(["werewolf", "seer", "fox", "bigBadWolf", "elder"]);
    s.config.specialRoles = ["seer", "fox", "bigBadWolf", "elder"];
    s.config.wolfCount = 2;
    s.phase = "night";
    s.nightStep = "seer";
    s.round = 2;
    for (const [target, role] of [
      ["Clara", "Fuchs"],
      ["David", "Großer böser Wolf"],
      ["Finn", "Dorfbewohner"],
    ]) {
      await importFixture(page, s);
      await tap(page, target);
      await page.getByRole("button", { name: "Ergebnis zeigen" }).click();
      const big = page.getByRole("heading", { name: role, exact: true });
      await expect(big).toBeVisible();
      const size = await big.evaluate((el) =>
        parseFloat(getComputedStyle(el).fontSize),
      );
      // Vorher waren es 19 Pixel.
      expect(size, role).toBeGreaterThan(width > 600 ? 100 : 44);
      await expect(page.getByText(`${target} ist`)).toBeVisible();
      const fits = await page.evaluate(() => {
        const button = document.querySelector(".private-full > button")!;
        return {
          wide: document.documentElement.scrollWidth <= innerWidth,
          button: button.getBoundingClientRect().bottom <= innerHeight,
        };
      });
      expect(fits, role).toEqual({ wide: true, button: true });
    }
  });
test("Sofort nochmal: gleiche Namen, Rollen und Regeln, direkt die erste Karte", async ({
  page,
}) => {
  const s = fixture();
  s.config.specialRoles = ["seer", "witch", "hunter"];
  s.config.wolfWin = "early";
  s.config.discussionSeconds = 0;
  s.phase = "gameOver";
  s.round = 3;
  s.result = { kind: "village", winners: ["2"], reason: "Test" };
  await importFixture(page, s);
  await page
    .getByRole("button", { name: "Sofort nochmal, alles gleich" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bitte an Anna weitergeben." }),
  ).toBeVisible();
  const next = await stored(page);
  expect(next.config).toEqual(s.config);
  expect(next.gameId).not.toBe(s.gameId);
  expect(next).toMatchObject({ phase: "deal", round: 0, result: null });
});
test("Ein Klick pro Entscheidung: Doppelklick überspringt nichts, Rückgängig holt alles zurück", async ({
  page,
}) => {
  const s = fixture(["werewolf", "seer", "witch"]);
  s.round = 1;
  s.phase = "night";
  s.nightStep = "werewolf";
  await importFixture(page, s);
  await tap(page, "Emma");
  await page.locator(".confirm-step").dblclick();
  // Der zweite Klick darf die Hexe nicht überspringen.
  await expect(
    page.getByRole("heading", { name: "Die Hexe erwacht." }),
  ).toBeVisible();
  expect((await stored(page)).nightStep).toBe("witch");
  await confirm(page);
  await confirm(page);
  await expect(page.getByText("Emma (Dorfbewohner)")).toBeVisible();
  const before = await stored(page);
  // Ohne Jäger führt die Ansage direkt in die Diskussion …
  await page.getByRole("button", { name: "Ansage erfolgt" }).click();
  await expect(page.getByText("Heute Nacht: Emma")).toBeVisible();
  expect((await stored(page)).phase).toBe("dayDiscussion");
  // … und ein einziges Rückgängig zurück vor die Ansage.
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await page.getByRole("button", { name: "Verbindlich bestätigen" }).click();
  await expect(
    page.getByRole("button", { name: "Ansage erfolgt" }),
  ).toBeVisible();
  expect((await stored(page)).resolution).toEqual(before.resolution);
});
