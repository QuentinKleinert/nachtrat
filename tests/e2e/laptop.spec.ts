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
test("Hexe behält Trankauswahl hinter der PIN-Sperre", async ({ page }) => {
  const s = game(["witch", "raven"]);
  s.phase = "night";
  s.nightStep = "witch";
  s.config.moderatorPin = "4711";
  s.nightDraft.wolfTarget = s.players[1].id;
  await open(page, s);
  const heal = page.getByLabel(/Heiltrank einsetzen/);
  await heal.check();
  await button(page, "Anna").click();
  await button(page, "Der Hexe das Opfer zeigen").click();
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
  await confirm(page);
  expect((await stored(page)).nightDraft).toMatchObject({
    heal: true,
    poisonTarget: s.players[0].id,
  });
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
  await expect(button(page, "Ansage erfolgt")).toHaveCount(0);
  await button(page, "Paarziel für " + partner.name).click();
  await expect(page.locator(".private-full")).not.toContainText(witch.name);
  await closePrivate(page);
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
  test(`Unzulässiges zweites Opfer ist in der Auswahl gesperrt für ${step}`, async ({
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
    await expect(button(page, blocked.name)).toBeDisabled();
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
  await button(page, "Zurück").click();
  await button(page, "Zurück").click();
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

test("Scheinaufruf nennt ausgeschiedene Seherin ausschließlich privat", async ({
  page,
}) => {
  const s = game(["seer"]);
  const seer = s.players.find((p) => p.role === "seer")!;
  seer.alive = false;
  seer.deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
  s.round = 2;
  s.phase = "night";
  s.nightStep = "seer";
  await open(page, s);
  const wake = page.locator(".night-main > .read-aloud .cue-text");
  const text = await wake.innerText();
  await expect(page.locator(".night-task")).toContainText(
    seer.name + " ist ausgeschieden.",
  );
  await expect(page.locator(".acting,.pick-option")).toHaveCount(0);
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-call")).toHaveText(text);
  await expect(page.locator(".public-main")).not.toContainText(seer.name);
  await expect(page.locator(".public-main")).not.toContainText("Scheinaufruf");
});

test("Verliebte: erst antippen, dann rufen, das Paarziel ist freiwillig", async ({
  page,
}) => {
  const s = game(["cupid"]);
  s.phase = "night";
  s.nightStep = "lovers";
  s.lovers = [s.players[2].id, s.players[6].id];
  await open(page, s);
  // Reihenfolge auf dem Bildschirm: Amor schläft ein, antippen, Aufruf.
  await expect(
    page.locator(".night-main > .read-aloud, .night-main > .signal-panel"),
  ).toHaveText([
    /Amor schließt wieder die Augen\.$/,
    /Jetzt leise antippen\s*Clara\s*Greta$/,
    /Öffnet jetzt die Augen/,
  ]);
  await expect(page.locator(".confirm-step")).toBeEnabled();
  await button(page, "Dem Paar sein Ziel zeigen").click();
  await expect(page.locator(".private-big")).toHaveText("Clara & Greta");
  await closePrivate(page);
  await confirm(page);
  await expect(page.locator(".read-aloud")).toContainText(
    "Die Verliebten schließen wieder die Augen.",
  );
  await expect(page.locator(".read-aloud")).toContainText("Die Wölfe erwachen");
});

test("Flötenspieler mit einem Ziel, keine vorzeitige Gruppenansage", async ({
  page,
}) => {
  const s = game(["piper"]);
  s.phase = "night";
  s.nightStep = "piper";
  const [left, ...rest] = s.players.filter((p) => p.role !== "piper");
  s.charmed = rest.map((p) => p.id);
  await open(page, s);
  await expect(page.locator(".cue-text")).not.toContainText("zwei");
  await expect(page.locator(".pick-option:enabled")).toHaveCount(1);
  await button(page, left.name).click();
  await confirm(page);
  await expect(page.locator(".signal-panel .actor-chips span")).toHaveCount(
    rest.length + 1,
  );
  await expect(page.locator(".signal-panel .actor-chips")).toContainText("neu");
  await expect(page.locator(".night-main > .read-aloud").last()).toContainText(
    "verzaubert",
  );
  await confirm(page);
  expect((await stored(page)).phase).toBe("nightReview");
});

test("Ohne Tränke gibt es keine falsche Auswahl und kein sichtbares Wolfsopfer", async ({
  page,
}) => {
  const s = game(["witch"]);
  s.phase = "night";
  s.nightStep = "witch";
  s.nightDraft.wolfTarget = s.players[0].id;
  s.potions = { heal: false, poison: false };
  await open(page, s);
  await expect(page.locator(".night-task")).toContainText(
    "Beide Tränke sind verbraucht. Stell trotzdem beide Fragen",
  );
  await expect(page.locator(".night-task")).not.toContainText("behalten");
  await expect(
    page.locator(".night-task input,.night-task .pick-option"),
  ).toHaveCount(0);
  await confirm(page);
  expect((await stored(page)).nightDraft).toMatchObject({
    heal: false,
    poisonTarget: null,
  });
});

test("Offener Seitenwechsel bleibt bei Fokusverlust, öffentlicher Ansicht und Reload geschützt", async ({
  page,
}) => {
  const s = game(["urwolf"]);
  const p = s.players.find((x) => x.role === "villager")!;
  s.nightDraft.wolfTarget = p.id;
  s.nightDraft.infect = true;
  await open(page, go(s, { type: "CONFIRM_NIGHT" }));
  await button(page, "Privat zeigen · " + p.name).click();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await button(page, "Ich bin der Moderator").click();
  await expect(page.getByLabel(p.name + " informiert")).not.toBeChecked();
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-main")).not.toContainText(p.name);
  await expect(page.locator(".public-main")).not.toContainText("Rudel");
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  await expect(page.locator(".confirm-step")).toHaveCount(0);
  await page.reload();
  await button(page, "Partie fortsetzen").click();
  await button(page, "Ich bin der Moderator").click();
  await expect(page.locator(".resolution-panel .read-aloud")).toHaveCount(0);
  await page.getByLabel(p.name + " informiert").check();
  await expect(page.locator(".resolution-panel .read-aloud")).toContainText(
    "Das Dorf erwacht",
  );
  await confirm(page);
  expect((await stored(page)).phase).toBe("dayDiscussion");
});

test("Jäger folgt separat, Liebestod und Schuss werden nur einmal angesagt", async ({
  page,
}) => {
  let s = game(["hunter", "cupid"]);
  const hunter = s.players.find((p) => p.role === "hunter")!;
  const [a, b] = s.players.filter((p) => p.role === "villager");
  s.lovers = [a.id, b.id];
  s.nightDraft.wolfTarget = hunter.id;
  s = go(s, { type: "CONFIRM_NIGHT" });
  await open(page, s);
  await confirm(page);
  await expect(page.locator(".roster-person.acting")).toContainText(
    hunter.name,
  );
  await button(page, a.name).click();
  await confirm(page);
  await expect(page.locator(".read-aloud")).toContainText(a.name);
  await expect(page.locator(".read-aloud")).toContainText(b.name);
  await expect(page.locator(".read-aloud")).not.toContainText(hunter.name);
  await expect(page.locator(".resolution-panel .muted")).toContainText(
    hunter.name,
  );
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-deaths")).not.toContainText(hunter.name);
  await expect(page.locator(".public-deaths h2")).toHaveText([a.name, b.name]);
});

test("18 Plätze bei geringer Höhe, kein Ziel und kein Knopf unter der Fußleiste", async ({
  page,
}) => {
  const s = game(["cupid"], 18);
  s.phase = "night";
  s.nightStep = "werewolf";
  await page.setViewportSize({ width: 1280, height: 680 });
  await open(page, s);
  const assertTargets = async () => {
    const missing = await page
      .locator(
        ".night-task .pick-option,.night-task .confirm-step,.night-task .secondary",
      )
      .evaluateAll((els) =>
        els
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.top < 0 ||
              r.bottom > innerHeight ||
              !el.contains(
                document.elementFromPoint(
                  r.left + r.width / 2,
                  r.top + r.height / 2,
                ),
              )
            );
          })
          .map((el) => el.textContent),
      );
    expect(missing).toEqual([]);
  };
  await expect(page.locator(".pick-option")).toHaveCount(19);
  await expect(page.locator(".pick-option:enabled")).toHaveCount(
    19 - s.config.wolfCount,
  );
  await assertTargets();
  await page.locator(".pick-option").first().click();
  await assertTargets();
  await page.setViewportSize({ width: 1366, height: 768 });
  await assertTargets();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 680 });
  s.nightStep = "lovers";
  s.lovers = [s.players[0].id, s.players[17].id];
  await open(page, s);
  await expect(button(page, "Dem Paar sein Ziel zeigen")).toBeInViewport({
    ratio: 1,
  });
  await assertTargets();
});

test("Richterzeichen vor dem Einschlafen, kein geheimer Name auf der öffentlichen Seite", async ({
  page,
}) => {
  const s = game(["judge"]);
  s.phase = "nightIntro";
  s.dayVotes = 1;
  await open(page, s);
  await expect(page.locator(".judge-offer")).toContainText(
    s.players.find((p) => p.role === "judge")!.name,
  );
  await expect(page.locator(".judge-offer ~ .read-aloud")).toContainText(
    "Nur ohne Zeichen vorlesen",
  );
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-main")).not.toContainText("Richter");
  await expect(page.locator(".public-main")).not.toContainText("schließen");
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  await button(page, "Zweite Abstimmung").click();
  expect(await stored(page)).toMatchObject({
    phase: "dayVote",
    judgeUsed: true,
    dayVotes: 2,
  });
});

test("Die Hexe wird immer gleich aufgerufen, egal was sie noch hat", async ({
  page,
}) => {
  const texts = new Set<string>();
  for (const [heal, poison, alive] of [
    [true, true, true],
    [false, true, true],
    [true, false, true],
    [false, false, true],
    [true, true, false],
  ]) {
    const s = game(["witch"]);
    const witch = s.players.find((p) => p.role === "witch")!;
    const victim = s.players.find((p) => p.role === "villager")!;
    s.phase = "night";
    s.nightStep = "witch";
    s.potions = { heal, poison };
    s.nightDraft.wolfTarget = victim.id;
    if (!alive) {
      witch.alive = false;
      witch.deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
    }
    await open(page, s);
    texts.add(await page.locator(".night-main > .read-aloud").innerText());
    // Ohne Heiltrank erfährt auch der Moderatorbereich kein Opfer.
    const task = page.locator(".night-task");
    if (heal && alive) await expect(task).toContainText("Opfer der Wölfe: ");
    else await expect(task).not.toContainText("Opfer der Wölfe: ");
    await expect(button(page, "Der Hexe das Opfer zeigen")).toHaveCount(
      heal && alive ? 1 : 0,
    );
  }
  expect([...texts]).toHaveLength(1);
  expect([...texts][0]).toMatch(/heilen\?.*vergiften\?/s);
});

test("Zurück in der Nacht: Auswahl bleibt, Heilung gilt nie für ein anderes Opfer", async ({
  page,
}) => {
  const s = game(["seer", "witch"]);
  const [a, b] = s.players.filter((p) => p.role === "villager");
  s.phase = "nightIntro";
  s.round = 1;
  await open(page, s);
  await button(page, "Nacht 2 beginnen").click();
  await button(page, a.name).click();
  await button(page, "Ergebnis zeigen").click();
  await closePrivate(page);
  await expect(page.locator(".read-aloud")).toContainText(
    "Die Seherin schließt wieder die Augen.",
  );
  await button(page, a.name).click();
  await confirm(page);
  await page.getByLabel(/Heiltrank einsetzen/).check();
  await confirm(page);
  await expect(page.locator("h1")).toHaveText("Bevor das Dorf erwacht.");
  // Ein Doppelklick geht nur einen Schritt zurück.
  await button(page, "Zurück").dblclick();
  await expect(page.locator("h1")).toHaveText("Die Hexe erwacht.");
  await expect(page.getByLabel(/Heiltrank einsetzen/)).toBeChecked();
  await button(page, "Zurück").click();
  await expect(page.locator("h1")).toHaveText("Die Wölfe erwachen.");
  await expect(button(page, a.name)).toHaveAttribute("aria-pressed", "true");
  await button(page, b.name).click();
  await confirm(page);
  // Neues Opfer: Die Heilung für das alte darf nicht stehen bleiben.
  await expect(page.locator(".night-task")).toContainText(
    "Opfer der Wölfe: " + b.name,
  );
  await expect(page.getByLabel(/Heiltrank einsetzen/)).not.toBeChecked();
  await confirm(page);
  expect((await stored(page)).nightDraft).toMatchObject({
    wolfTarget: b.id,
    heal: false,
  });
  // Bis ganz an den Anfang und wieder vor.
  for (const title of [
    "Die Hexe erwacht.",
    "Die Wölfe erwachen.",
    "Die Seherin erwacht.",
    "Die Nacht beginnt.",
  ]) {
    await button(page, "Zurück").click();
    await expect(page.locator("h1")).toHaveText(title);
  }
  expect((await stored(page)).round).toBe(1);
  await expect(button(page, "Nacht 2 beginnen")).toBeVisible();
});

test("Das Rudel darf den Partner eines verliebten Wolfs wählen, der einzige Wolf nicht", async ({
  page,
}) => {
  const s = game(["cupid"]);
  const [wolf, second] = s.players.filter((p) => p.role === "werewolf");
  const lover = s.players.find((p) => p.role === "villager")!;
  s.phase = "night";
  s.round = 2;
  s.nightStep = "werewolf";
  s.lovers = [wolf.id, lover.id];
  await open(page, s);
  await expect(page.locator(".night-task")).toContainText(
    "Dann sterben beide.",
  );
  await button(page, lover.name).click();
  await confirm(page);
  await confirm(page);
  await expect(page.locator(".read-aloud")).toContainText(lover.name);
  await expect(page.locator(".read-aloud")).toContainText(wolf.name);
  second.alive = false;
  second.deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
  await open(page, s);
  await expect(button(page, lover.name)).toBeDisabled();
  await expect(page.locator(".night-task")).toContainText(
    "steht nicht zur Wahl",
  );
});

test("Keine Platznummern und keine Vorlesestimme mehr", async ({ page }) => {
  const s = game(["seer", "judge"]);
  s.phase = "night";
  s.nightStep = "seer";
  await open(page, s);
  expect(await page.locator(".game-shell").innerText()).not.toMatch(/Platz/);
  await expect(page.getByRole("button", { name: /Ton|vorlesen/i })).toHaveCount(
    0,
  );
  await button(page, "Moderator-Menü").click();
  await expect(page.getByRole("dialog")).not.toContainText(/vorlesen|Stimme/i);
});

/** Wahl mit Liebespaar und Rabenbonus, wie im Praxistest gemessen. */
function election(n: number, long = false) {
  const s = game(["cupid", "raven"], n);
  s.phase = "dayVote";
  const [a, b, c] = s.players.filter((p) => p.role === "villager");
  s.lovers = [a.id, b.id];
  s.ravenMark = c.id;
  s.vote = {
    kind: "day",
    runoff: false,
    candidates: s.players.map((p) => p.id),
    ballots: {},
    counts: {},
    leaders: [],
    returnPhase: "nightIntro",
  };
  if (long)
    s.players.forEach((p, i) => {
      p.name = `${p.name} von Waldhausen-Mühl`.slice(0, 22) + (i + 10);
      s.config.names[i] = p.name;
    });
  return s;
}
/** Knöpfe, die außerhalb des Bildes liegen oder verdeckt sind. */
const hidden = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        return r.top < 0 || r.bottom > innerHeight || !el.contains(hit);
      })
      .map((el) => el.getAttribute("aria-label") ?? el.textContent),
  );
for (const [n, width, height] of [
  [12, 1366, 768],
  [18, 1366, 768],
  [18, 1280, 680],
])
  test(`Wahl mit ${n} Personen bei ${width} × ${height}: alles ohne Scrollen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, election(n));
    await expect(page.locator(".tally-main")).toHaveCount(n);
    const all = ".tally-main,.tally-minus,.confirm-step,.segmented button";
    expect(await hidden(page, all)).toEqual([]);
    const minus = await page.locator(".tally-minus").first().boundingBox();
    expect([minus!.width, minus!.height]).toEqual([44, 44]);
    // Nach dem Zählen bleibt alles an seinem Platz.
    await page.locator(".tally-main").last().click();
    await expect(page.locator(".tally-main strong").last()).toHaveText("1");
    expect(await hidden(page, all)).toEqual([]);
    await page.locator(".tally-minus").last().click();
    await expect(page.locator(".tally-main strong").last()).toHaveText("0");
  });

test("Hexe mit 18 Personen bei 1280 × 680: Heilung, Karte und Tränke ohne Scrollen", async ({
  page,
}) => {
  const s = game(["witch"], 18);
  s.phase = "night";
  s.nightStep = "witch";
  s.nightDraft.wolfTarget = s.players.find((p) => p.role === "villager")!.id;
  await page.setViewportSize({ width: 1280, height: 680 });
  await open(page, s);
  await expect(page.locator(".pick-option")).toHaveCount(19);
  expect(
    await hidden(
      page,
      ".night-task .pick-option,.night-task .secondary,.night-task input,.confirm-step",
    ),
  ).toEqual([]);
  // Heilung und Opferkarte stehen nebeneinander.
  const row = page.locator(".heal-row > *");
  const [card, heal] = [
    await row.first().boundingBox(),
    await row.last().boundingBox(),
  ];
  expect(heal!.x).toBeGreaterThan(card!.x + card!.width - 1);
});

// 1093 × 614 entspricht einem Laptop mit 1366 × 768 bei 125 % Zoom.
for (const [width, height] of [
  [1093, 614],
  [390, 844],
])
  test(`24 Zeichen bei ${width} × ${height}: Aktion immer im Bild, jede Zeile erreichbar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const s = election(18, true);
    const witch = structuredClone(s);
    witch.config.specialRoles.push("witch");
    witch.players.find((p) => p.role === "villager")!.role = "witch";
    witch.phase = "night";
    witch.vote = null;
    witch.nightStep = "witch";
    witch.nightDraft.wolfTarget = s.ravenMark;
    for (const [state, selector] of [
      [s, ".tally-main,.tally-minus,.confirm-step"],
      [
        witch,
        ".night-task .pick-option,.night-task .secondary,.night-task input,.confirm-step",
      ],
    ] as const) {
      await open(page, state);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect(await hidden(page, ".confirm-step")).toEqual([]);
      // Jede Fläche einzeln ins Bild holen: Nichts bleibt hinter der Leiste.
      const covered = await page.locator(selector).evaluateAll((els) =>
        els
          .filter((el) => {
            el.scrollIntoView({ block: "center" });
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(
              r.left + r.width / 2,
              r.top + r.height / 2,
            );
            return !el.contains(hit);
          })
          .map((el) => el.getAttribute("aria-label") ?? el.textContent),
      );
      expect(covered).toEqual([]);
    }
  });

test("Seherin als Bürgermeisterin gegen den letzten Wolf: Nacht beendet, Tag entscheidet sie", async ({
  page,
}) => {
  const start = () => {
    const s = game(["seer"], 6);
    s.config.wolfWin = "early";
    const seer = s.players.find((p) => p.role === "seer")!;
    const wolf = s.players.find((p) => p.role === "werewolf")!;
    const third = s.players.find((p) => p.role === "villager")!;
    for (const p of s.players)
      if (![seer, wolf, third].includes(p)) {
        p.alive = false;
        p.deathRecord = { causes: ["day_vote"], phaseId: "1-day" };
      }
    s.mayorId = seer.id;
    s.round = 2;
    return { s, seer, wolf, third };
  };
  // Das Dorf wählt die dritte Person ab. Danach käme die Nacht: Schluss.
  const night = start();
  night.s.phase = "dayDiscussion";
  await open(page, night.s);
  await button(page, "Zur Abstimmung").click();
  await button(page, `Stimme für ${night.third.name} zählen`).click();
  await confirm(page);
  await confirm(page);
  await expect(page.locator(".result-main")).toBeVisible();
  expect((await stored(page)).result?.kind).toBe("wolves");
  // Stirbt sie dagegen nachts, darf die Bürgermeisterin den Wolf noch abwählen.
  const day = start();
  day.s.nightDraft.wolfTarget = day.third.id;
  await open(page, day.s);
  await confirm(page);
  await confirm(page);
  await button(page, "Zur Abstimmung").click();
  await button(page, `Stimme für ${day.wolf.name} zählen`).click();
  await button(page, `Stimme für ${day.seer.name} zählen`).click();
  await confirm(page);
  await page
    .locator(".pick")
    .getByRole("button", { name: day.wolf.name, exact: true })
    .click();
  await confirm(page);
  await confirm(page);
  await expect(page.locator(".result-main")).toBeVisible();
  expect((await stored(page)).result?.kind).toBe("village");
});
