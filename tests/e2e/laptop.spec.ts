import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { createGame } from "../../src/game/reducer";
import { defaultConfig, seededRandom } from "../../src/game/setup";
import { reduceCommand } from "../../src/laptop/game";
import type { GameState, SpecialRole, Action } from "../../src/game/types";

function game(specialRoles: SpecialRole[] = [], n = 8) {
  const names = [
    "Anna",
    "Ben",
    "Clara",
    "David",
    "Emma",
    "Finn",
    "Greta",
    "Hugo",
    "Ida",
    "Jonas",
    "Klara",
    "Leon",
    "Mia",
    "Noah",
    "Olga",
    "Paul",
    "Rosa",
    "Sven",
  ];
  const s = createGame(
    {
      ...defaultConfig(n),
      names: names.slice(0, n),
      specialRoles,
      omitOneSpecial: false,
    },
    seededRandom(42),
  );
  s.dealIndex = n;
  s.phase = "nightReview";
  s.round = 1;
  return s;
}
function go(s: GameState, a: Action) {
  return reduceCommand(s, {
    ...a,
    actionId: crypto.randomUUID(),
    revision: s.revision,
  });
}
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const confirm = (p: Page) => p.locator(".confirm-step").click();
const stored = (p: Page): Promise<GameState> =>
  p.evaluate(() => JSON.parse(localStorage.getItem("nachtrat.game.v1")!));
async function open(page: Page, s: GameState) {
  await page.goto("/");
  await expect(button(page, "Neue Partie beginnen")).toBeEnabled();
  await page.locator("input[type=file]").setInputFiles({
    name: "privat.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  if (s.config.moderatorPin)
    await page.getByLabel("Moderator-PIN").fill(s.config.moderatorPin);
  await button(page, "Ich bin der Moderator").click();
}
/** Mit PIN sperrt das Gerät nach jeder Einzelkarte, ohne PIN geht es weiter. */
async function closePrivate(page: Page, pin = false) {
  await button(page, "Verbergen & zum Moderator").click();
  await expect(page.locator(".private-full")).toHaveCount(0);
  if (pin) {
    await expect(page.locator(".roster,.game-footer")).toHaveCount(0);
    await expect(button(page, "Ich bin der Moderator")).toBeVisible();
  } else await expect(page.locator(".roster")).toBeVisible();
}
test("Hexe behält Trankauswahl hinter der PIN-Sperre, kein doppelter Aufruf", async ({
  page,
}) => {
  const s = game(["witch", "raven"]);
  s.phase = "night";
  s.nightStep = "witch";
  s.config.moderatorPin = "4711";
  s.nightDraft.wolfTarget = s.players[1].id;
  await page.addInitScript(() => {
    localStorage.setItem("nachtrat.autoRead", "on");
    const calls: string[] = [];
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak: (u: { text: string }) => {
          calls.push(u.text);
          document.documentElement.dataset.spoken = String(calls.length);
        },
        getVoices: () => [],
        cancel: () => {},
      },
      configurable: true,
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class {
        constructor(public text: string) {}
      },
      configurable: true,
    });
  });
  await open(page, s);
  const heal = page.getByLabel(/Heiltrank einsetzen/);
  await heal.check();
  await button(page, "Anna").click();
  await button(page, "Hexeninformation privat zeigen").click();
  await expect(page.locator(".roster")).toHaveCount(0);
  await expect(page.locator(".private-big")).toHaveText("Ben");
  await closePrivate(page, true);
  await page.getByLabel("Moderator-PIN").fill("1111");
  await button(page, "Ich bin der Moderator").click();
  await expect(page.locator(".roster")).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("stimmt nicht");
  await page.getByLabel("Moderator-PIN").fill("4711");
  await page.getByLabel("Moderator-PIN").press("Enter");
  await expect(heal).toBeChecked();
  await expect(button(page, "Anna")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-spoken", "1");
  await confirm(page);
  expect((await stored(page)).nightDraft).toMatchObject({
    heal: true,
    poisonTarget: s.players[0].id,
  });
  await expect(page.locator("html")).toHaveAttribute("data-spoken", "2");
  await expect(page.locator(".pick-option[aria-pressed=true]")).toHaveCount(0);
});
test("Doppelte Stimme lässt sich enthalten, öffentliche Ansicht behält den Wahlentwurf", async ({
  page,
}) => {
  const s = game();
  s.phase = "dayDiscussion";
  s.config.mayorVote = "double";
  s.mayorId = s.players[1].id;
  await open(page, s);
  await button(page, "Zur Abstimmung").click();
  await button(page, "Stimme für Anna zählen").click();
  await expect(page.locator(".confirm-step")).toBeDisabled();
  await button(page, "Clara").click();
  await expect(page.locator(".confirm-step")).toBeDisabled();
  await button(page, "Enthaltung").click();
  await expect(page.locator(".step-summary")).not.toContainText("niemand");
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".roster,.tally-main,.public-tally")).toHaveCount(
    0,
  );
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  await expect(button(page, "Enthaltung")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await confirm(page);
  await expect(page.locator(".game-main h1")).toHaveText(
    "Das Dorf hat entschieden.",
  );
  expect((await stored(page)).lastVote).toEqual([{ name: "Anna", count: 1 }]);
});
test("Rabe, Stichwahl und Phasenwechsel zeigen nur die richtigen Kandidaten", async ({
  page,
}) => {
  const s = game(["raven"], 18);
  s.phase = "dayDiscussion";
  s.ravenMark = s.players[0].id;
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, s);
  await button(page, "Zur Abstimmung").click();
  await expect(page.locator(".step-summary")).not.toContainText(
    "reicht ein Tipp",
  );
  await button(page, "Stimme für Sven zählen").click({ clickCount: 2 });
  await expect(page.locator(".step-summary")).toContainText("Gleichstand");
  await confirm(page);
  await expect(page.getByText("Stichwahl", { exact: true })).toBeInViewport();
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-main h1")).toHaveText("Stichwahl im Dorf");
  await expect(page.locator(".public-candidates > span")).toHaveText([
    "Anna",
    "Sven",
  ]);
  await expect(page.locator(".public-candidates > span").first()).toHaveCSS(
    "font-size",
    "18px",
  );
  await expect(page.locator(".public-main")).not.toContainText("Der Rabe hat");
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  await button(page, "Stimme für Sven zählen").click();
  await confirm(page);
  await expect(page.locator(".game-main h1")).toBeInViewport();
  expect((await stored(page)).lastVote).toEqual([{ name: "Sven", count: 1 }]);
});
test("Spielende öffentlich zeigen und dann zurücknehmen", async ({ page }) => {
  const s = game(["jester"]);
  s.phase = "dayDiscussion";
  const j = s.players.find((p) => p.role === "jester")!;
  await open(page, s);
  await button(page, "Zur Abstimmung").click();
  await button(page, "Stimme für " + j.name + " zählen").click();
  await confirm(page);
  const before = await stored(page);
  await confirm(page);
  await expect(page.locator(".result-grid")).not.toBeVisible();
  await button(page, "Öffentlich zeigen").click();
  await expect(page.locator(".public-main h1")).toHaveText(
    "Der letzte Lacher gehört dir.",
  );
  await expect(page.locator(".public-main .winner-names")).toHaveText(j.name);
  await expect(
    page.locator(".roster,.result-grid,.public-players"),
  ).toHaveCount(0);
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  await button(page, "Spielende rückgängig").click();
  await button(page, "Verbindlich bestätigen").click();
  await expect(button(page, "Ansage erfolgt")).toBeVisible();
  expect((await stored(page)).resolution).toEqual(before.resolution);
  expect((await stored(page)).result).toBeNull();
});
test("Zwei Wechsel, zwei getrennte Ziele, kein erneuter Hinweis nach der Tageswahl", async ({
  page,
}) => {
  let s = game(["urwolf", "wildChild", "witch", "cupid"]);
  const witch = s.players.find((p) => p.role === "witch")!;
  const child = s.players.find((p) => p.role === "wildChild")!;
  const [model, partner] = s.players.filter((p) => p.role === "villager");
  s.lovers = [child.id, partner.id];
  s.wildModel = model.id;
  s.nightDraft.wolfTarget = witch.id;
  s.nightDraft.infect = true;
  s.nightDraft.poisonTarget = model.id;
  s = go(s, { type: "CONFIRM_NIGHT" });
  await open(page, s);
  await button(page, "Privat zeigen · " + witch.name).click();
  await expect(page.locator(".private-full")).toContainText("mit dem Rudel");
  await expect(page.locator(".private-full")).not.toContainText(child.name);
  await expect(page.locator(".private-full")).not.toContainText("Partner");
  await closePrivate(page);
  await button(page, "Privat zeigen · " + child.name).click();
  await expect(page.locator(".private-full")).toContainText(
    "nur mit deinem Partner",
  );
  await expect(page.locator(".private-full")).not.toContainText(witch.name);
  await closePrivate(page);
  await expect(button(page, "Paarziel für " + partner.name)).toBeVisible();
  await confirm(page);
  await button(page, "Zur Abstimmung").click();
  await confirm(page);
  await expect(page.locator(".conversion-notices")).toHaveCount(0);
});
test("Jägerschuss auf das Vorbild zeigt den Wechsel vor dem Weitergehen an", async ({
  page,
}) => {
  let s = game(["wildChild", "hunter"]);
  const child = s.players.find((p) => p.role === "wildChild")!;
  const model = s.players.find((p) => p.role === "villager")!;
  s.wildModel = model.id;
  s.nightDraft.wolfTarget = s.players.find((p) => p.role === "hunter")!.id;
  s = go(s, { type: "CONFIRM_NIGHT" });
  await open(page, s);
  await confirm(page);
  await button(page, model.name).click();
  await confirm(page);
  await expect(button(page, "Privat zeigen · " + child.name)).toBeVisible();
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-main")).not.toContainText("Rudel");
});
test("Rückgabe bleibt bei Wildem Kind und drei Gauklerkarten erreichbar", async ({
  page,
}) => {
  const s = game(["wildChild", "actor", "seer"]);
  s.phase = "night";
  s.nightStep = "seer";
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, s);
  await button(
    page,
    s.players.find((p) => p.role === "wildChild")!.name,
  ).click();
  await confirm(page);
  await expect(page.locator(".private-big")).toHaveText("Wildes Kind");
  await expect(page.locator(".private-full > button")).toBeInViewport({
    ratio: 1,
  });
  expect(
    await page
      .locator(".private-full main")
      .evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThan(2);
  await closePrivate(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Karten privat zeigen").click();
  await expect(page.locator(".private-cards section")).toHaveCount(3);
  await expect(page.locator(".private-full > button")).toBeInViewport({
    ratio: 1,
  });
  await page.locator(".private-cards section").last().scrollIntoViewIfNeeded();
  await expect(page.locator(".private-full > button")).toBeInViewport({
    ratio: 1,
  });
});
test("Beim infizierten Flötenspieler entfällt das Verzaubern", async ({
  page,
}) => {
  const s = game(["urwolf", "piper"]);
  const piper = s.players.find((p) => p.role === "piper")!;
  s.nightDraft.wolfTarget = piper.id;
  s.nightDraft.infect = true;
  await open(page, s);
  await confirm(page);
  await button(page, "Privat zeigen · " + piper.name).click();
  await expect(page.locator(".private-text")).toContainText(
    "Du verzauberst niemanden mehr.",
  );
  await expect(page.locator(".private-text")).toContainText("mit dem Rudel");
});
test("Der Leibwächter verhindert die Infektion bereits in der Nachtvorschau", async ({
  page,
}) => {
  const s = game(["urwolf", "bodyguard", "elder"]);
  const elder = s.players.find((p) => p.role === "elder")!;
  s.nightDraft.wolfTarget = s.nightDraft.guardTarget = elder.id;
  s.nightDraft.infect = true;
  await open(page, s);
  await expect(page.locator(".review-grid")).toContainText(
    "Infektion durch Schutz verhindert",
  );
  await expect(page.locator(".action-panel")).not.toContainText("Extraleben");
  await confirm(page);
  await expect(page.locator(".conversion-notices")).toHaveCount(0);
  expect(await stored(page)).toMatchObject({
    converted: [],
    elderHit: false,
    resolution: { deaths: [] },
  });
});
test("Eine verliebte Schwester sieht nur ihre Schwester und kein falsches Siegziel", async ({
  page,
}) => {
  const s = game(["sister", "cupid"]);
  const sisters = s.players.filter((p) => p.role === "sister");
  const wolf = s.players.find((p) => p.role === "werewolf")!;
  s.lovers = [sisters[0].id, wolf.id];
  s.phase = "night";
  s.nightStep = "sisters";
  await open(page, s);
  await button(page, "Schwestern privat informieren").click();
  await expect(page.locator(".private-big")).toHaveText(
    sisters.map((p) => p.name).join(" & "),
  );
  await expect(page.locator(".private-full")).not.toContainText(wolf.name);
  await expect(page.locator(".private-full")).not.toContainText("Dorf");
  await page.keyboard.press("Escape");
  await expect(page.locator(".private-full")).toHaveCount(0);
  await expect(page.locator(".roster")).toBeVisible();
});
for (const step of ["whiteWolf", "bigBadWolf"] as const) {
  test(`Unzulässiges zweites Opfer fehlt in der Auswahl für ${step}`, async ({
    page,
  }) => {
    const s = game([step, "cupid"]);
    const special = s.players.find((p) => p.role === step)!;
    const blocked = s.players.find(
      (p) => p.role === (step === "whiteWolf" ? "werewolf" : "villager"),
    )!;
    if (step === "whiteWolf") s.lovers = [special.id, blocked.id];
    else s.nightDraft.wolfTarget = blocked.id;
    s.phase = "night";
    s.round = 2;
    s.nightStep = step;
    await open(page, s);
    await expect(button(page, blocked.name)).toHaveCount(0);
    await button(page, "Niemanden reißen").click();
    await confirm(page);
    await expect(page.locator(".review-grid")).toBeVisible();
  });
}
test("Zusätzlicher Gast setzt Rollen und Hausregeln nicht zurück", async ({
  page,
}) => {
  const s = game(["raven", "witch"]);
  s.config.wolfWin = "early";
  s.config.seerMode = "alignment";
  s.config.mayorVote = "double";
  s.config.discussionSeconds = 0;
  await open(page, go(s, { type: "ABORT", reason: "Test" }));
  await button(page, "Gleiche Namen, Rollen anpassen").click();
  await button(page, "Mehr Spieler").click();
  await button(page, "Weiter").click();
  await page.getByLabel("Name Spieler 9").fill("Ida");
  await button(page, "Weiter").click();
  await expect(page.getByRole("button", { name: /Rabe/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: /Rabe/ })).not.toContainText(
    "als Letztes",
  );
  await button(page, "Weiter").click();
  await expect(page.getByLabel("Wann gewinnen die Wölfe?")).toHaveValue(
    "early",
  );
  await expect(page.getByLabel("Diskussionszeit")).toHaveValue("0");
  await expect(page.getByLabel("Stimme des Bürgermeisters")).toHaveValue(
    "double",
  );
});
