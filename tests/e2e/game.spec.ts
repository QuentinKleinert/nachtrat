import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { GameState, Role } from "../../src/game/types";
import { createGame } from "../../src/game/reducer";
import { defaultConfig, seededRandom } from "../../src/game/setup";
import {
  alive,
  getLegalTargets,
  getNightSchedule,
  startResolution,
} from "../../src/game/rules";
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
async function confirm(page: Page) {
  await page
    .getByRole("button", { name: "Verbindlich bestätigen", exact: true })
    .click();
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
  await page.getByRole("button", { name: "Stimmen prüfen" }).click();
  await confirm(page);
}
async function nightStep(page: Page, s: GameState) {
  const item = getNightSchedule(s).find((x) => x.step === s.nightStep)!;
  if (!item.phantom) {
    if (["seer", "bodyguard", "werewolf"].includes(item.step))
      await page
        .getByLabel("Ziel wählen", { exact: true })
        .selectOption(
          item.step === "werewolf"
            ? (getLegalTargets(s, "werewolf")[0]?.id ?? "none")
            : "none",
        );
    if (item.step === "thief")
      await page.getByLabel("Entscheidung des Diebes").selectOption("none");
  }
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
}
async function resolution(page: Page, s: GameState) {
  if (!s.resolution!.announced)
    await page.getByRole("button", { name: "Ansage erfolgt" }).click();
  else if (s.resolution!.hunters.length) {
    await page.getByLabel("Ziel wählen", { exact: true }).selectOption("none");
    await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
    await confirm(page);
  } else
    await page.getByRole("button", { name: "Auflösung abschließen" }).click();
}
test("8 Personen: Einrichtung, sichere Verteilung, vollständige Partie, Reload, neue Runde", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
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
    await page
      .getByRole("button", { name: `Ich bin ${name}`, exact: true })
      .click();
    await page
      .getByRole("button", { name: "Rolle anzeigen", exact: true })
      .click();
    await expect(page.locator(".secret-card h2")).toBeVisible();
    await page.getByRole("button", { name: /Karte verbergen/ }).click();
    expect(await page.locator(".secret-card h2").count()).toBe(0);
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
        await page
          .getByRole("button", { name: "Morgen auswerten", exact: true })
          .click();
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
        await page
          .getByLabel("Ziel wählen", { exact: true })
          .selectOption("none");
        await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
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
    .getByRole("button", { name: "Neue Partie mit gleichen Namen" })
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
    page.getByRole("heading", { name: "Die Reserve · nur für den Dieb" }),
  ).toBeVisible();
  expect(await page.locator(".roster,.game-footer,.phase-rail").count()).toBe(
    0,
  );
  expect(await page.locator("body").innerText()).not.toContain("Ausgelassen");
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
  await page.getByLabel("Entscheidung des Diebes").selectOption("0");
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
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
  await page.getByLabel("Heiltrank einsetzen").check();
  await page.getByLabel("Gifttrank", { exact: true }).selectOption("0");
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  await page
    .getByRole("button", { name: "Morgen auswerten", exact: true })
    .click();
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
  await page.getByLabel("Erste Person").selectOption("0");
  await page.getByLabel("Zweite Person").selectOption("4");
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  await page.getByRole("button", { name: "Paar privat informieren" }).click();
  const text = await page.locator("body").innerText();
  expect(text).toContain("Anna & Emma");
  expect(text).toContain("eigenständiges Paar-Team");
  expect(text).not.toContain("Werwolf");
  expect(await page.locator(".roster").count()).toBe(0);
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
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
  await page.getByRole("button", { name: "Ich bin Anna" }).click();
  await page
    .getByRole("button", { name: "Rolle anzeigen", exact: true })
    .click();
  await expect(page.locator(".secret-card h2")).toHaveText("Werwolf");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  expect(await page.locator(".secret-card h2").count()).toBe(0);
  expect(await page.locator("body").innerText()).not.toContain("Gewinne");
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
test("Karte bleibt offen bis zum Verdecken, lässt sich erneut ansehen; Doppelklick überspringt keine Person", async ({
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
  await page.clock.install();
  await page.getByRole("button", { name: "Ich bin Anna" }).click();
  await page
    .getByRole("button", { name: "Rolle anzeigen", exact: true })
    .click();
  await page.clock.fastForward(5 * 60 * 1000);
  await expect(page.locator(".secret-card h2")).toHaveCount(1);
  await page.getByRole("button", { name: "Karte verbergen" }).click();
  await expect(page.locator(".secret-card h2")).toHaveCount(0);
  await page.getByRole("button", { name: "Nochmal ansehen" }).click();
  await expect(page.locator(".secret-card h2")).toHaveCount(1);
  await page.getByRole("button", { name: "Karte verbergen" }).click();
  await page.getByRole("button", { name: /Verstanden/ }).dblclick();
  await expect(
    page.getByRole("heading", { name: "Bitte an Ben weitergeben." }),
  ).toBeVisible();
  expect((await stored(page)).dealIndex).toBe(1);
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
  await expect(
    page.getByRole("button", { name: "Stimmen prüfen" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Eine Stimme für Anna abziehen" })
    .click();
  await page.getByRole("button", { name: "Stimmen prüfen" }).click();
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
  await page.getByRole("button", { name: "Weiter" }).click();
  for (const [i, n] of names.entries())
    await page.getByLabel(`Name Spieler ${i + 1}`).fill(n);
  await page.getByRole("button", { name: "Weiter" }).click();
  for (const role of ["Dorfältester", "Dorfdepp", "Bärenführer", "Rabe"])
    await expect(
      page.getByRole("button", { name: new RegExp(role) }),
    ).toBeVisible();
  await page.getByRole("button", { name: /Rabe/ }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByLabel("Wann gewinnen die Wölfe?").selectOption("early");
  await page.getByLabel("Stimme des Bürgermeisters").selectOption("double");
  await page.getByLabel("Diskussionszeit").selectOption("0");
  await expect(
    page.getByRole("option", { name: "1 Minute", exact: true }),
  ).toBeAttached();
  await page.getByRole("button", { name: "Weiter" }).click();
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
  await expect(page.getByText("Clara und David sind Schwestern")).toBeVisible();
  await page.keyboard.press("Escape");
  await unlock(page).catch(() => {});
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  // Seherin
  await page.getByLabel("Ziel wählen", { exact: true }).selectOption("none");
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  // Fuchs
  await expect(
    page.getByRole("heading", { name: "Der Fuchs erwacht." }),
  ).toBeVisible();
  await page.getByLabel("Ziel wählen", { exact: true }).selectOption("6");
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  await expect(page.getByText("Nein: Hier ist kein Werwolf.")).toBeVisible();
  await page.keyboard.press("Escape");
  await unlock(page).catch(() => {});
  // Rudel
  await expect(page.getByText("Private Aktion · Anna und Ben")).toBeVisible();
  await page.getByLabel("Ziel wählen", { exact: true }).selectOption("5");
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  // Urwolf
  await expect(
    page.getByRole("heading", { name: "Der Urwolf erwacht." }),
  ).toBeVisible();
  await page.getByLabel(/Infizieren statt töten/).check();
  await page.getByRole("button", { name: "Entscheidung prüfen" }).click();
  await confirm(page);
  await page.getByRole("button", { name: "Morgen auswerten" }).click();
  await confirm(page);
  await expect(page.getByText("Niemand ist ausgeschieden.")).toBeVisible();
  await expect(
    page.getByText("gehört ab jetzt heimlich zum Rudel", { exact: false }),
  ).toBeVisible();
  const st = await stored(page);
  expect(st.converted).toEqual(["5"]);
  expect(st.foxPower).toBe(false);
  await page.getByRole("button", { name: "Öffentlich zeigen" }).click();
  expect(await page.locator("body").innerText()).not.toMatch(
    /Rudel|infiz|Urwolf/i,
  );
});
