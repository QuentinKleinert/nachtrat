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
  await expect(page.locator(".closing-cue")).toContainText(
    "Schließt jetzt wieder die Augen.",
  );
  await button(page, "Alle Augen zu · Weiter").click();
  await expect(page.locator("html")).toHaveAttribute("data-spoken", "3");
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
    seer.name + " (Platz " + (seer.seat + 1) + ") ist ausgeschieden.",
  );
  await expect(page.locator(".acting,.pick-option")).toHaveCount(0);
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-call")).toHaveText(text);
  await expect(page.locator(".public-main")).not.toContainText(seer.name);
  await expect(page.locator(".public-main")).not.toContainText("Scheinaufruf");
});

test("Stilles Zeichen vor dem Aufruf, dann Paarziel und automatische Schließpause", async ({
  page,
}) => {
  const s = game(["cupid"]);
  s.phase = "night";
  s.nightStep = "lovers";
  s.lovers = [s.players[2].id, s.players[6].id];
  await page.addInitScript(() => {
    localStorage.setItem("nachtrat.autoRead", "on");
    const calls: string[] = [];
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak: (u: SpeechSynthesisUtterance) => {
          calls.push(u.text);
          document.documentElement.dataset.calls = JSON.stringify(calls);
          setTimeout(
            () => u.onend?.call(u, new Event("end") as SpeechSynthesisEvent),
            80,
          );
        },
        cancel: () => {},
        getVoices: () => [],
      },
    });
  });
  const calls = () =>
    page.evaluate(
      () =>
        JSON.parse(document.documentElement.dataset.calls ?? "[]") as string[],
    );
  await open(page, s);
  await expect(page.locator(".signal-panel")).toBeVisible();
  expect(await calls()).toEqual([]);
  await button(page, "Öffentliche Ansicht").click();
  await expect(page.locator(".public-main")).not.toContainText("öffnet");
  await button(page, "Zum Moderator").click();
  await button(page, "Ich bin der Moderator").click();
  await button(page, "Zeichen gegeben").click();
  await expect(page.locator(".confirm-step")).toBeDisabled();
  await button(page, "Paar privat informieren").click();
  await expect(page.locator(".private-big")).toHaveText("Clara & Greta");
  await closePrivate(page);
  expect(await calls()).toHaveLength(1);
  await confirm(page);
  await expect(page.locator(".closing-cue")).toBeVisible();
  expect(await calls()).toHaveLength(2);
  await expect(page.locator(".night-main .actor-line")).toBeVisible();
  const spoken = await calls();
  expect(spoken).toHaveLength(3);
  expect(spoken[0]).toContain("Zeichen");
  expect(spoken[1]).toContain("Schließt");
  expect(spoken[2]).toContain("Wölfe");
  expect(spoken.join(" ")).not.toMatch(/Clara|Greta|Platz|Paarziel/);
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
  await expect(page.locator(".pick-option")).toHaveCount(1);
  await button(page, left.name).click();
  await confirm(page);
  await expect(page.locator(".signal-panel .actor-chips span")).toHaveCount(
    rest.length + 1,
  );
  await expect(page.locator(".signal-panel .actor-chips")).toContainText("neu");
  await expect(page.locator(".read-aloud")).toHaveCount(0);
  await button(page, "Zeichen gegeben").click();
  await expect(page.locator(".night-main > .read-aloud")).toContainText(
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
  await expect(page.locator(".step-summary")).toContainText(
    "Beide Tränke verbraucht",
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
  await expect(page.locator(".pick-option")).toHaveCount(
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
  await button(page, "Zeichen gegeben").click();
  await expect(button(page, "Paar privat informieren")).toBeInViewport({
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

test("Seherin liest erst die private Karte, dann schließt die Stimme die Nachtaktion ab", async ({
  page,
}) => {
  const s = game(["seer"]);
  s.phase = "night";
  s.nightStep = "seer";
  await page.addInitScript(() => {
    localStorage.setItem("nachtrat.autoRead", "on");
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak: (u: SpeechSynthesisUtterance) => {
          document.documentElement.dataset.lastCall = u.text;
        },
        cancel: () => {},
        getVoices: () => [],
      },
    });
  });
  const html = page.locator("html");
  await open(page, s);
  await page.locator(".pick-option").first().click();
  await confirm(page);
  await expect(page.locator(".private-big")).toBeVisible();
  await expect(html).toHaveAttribute("data-last-call", /Die Seherin erwacht/);
  await closePrivateWithPause();
  async function closePrivateWithPause() {
    await button(page, "Verbergen & zum Moderator").click();
    await expect(html).toHaveAttribute("data-last-call", /Schließt jetzt/);
    await button(page, "Alle Augen zu · Weiter").click();
    await expect(html).toHaveAttribute("data-last-call", /Die Wölfe erwachen/);
  }
});
