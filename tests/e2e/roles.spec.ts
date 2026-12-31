import { getLegalTargets } from "../../src/laptop/game";
import { wakeCall } from "../../src/laptop/moderation";
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Config, GameState, Role } from "../../src/game/types";
import { canJudge, createGame } from "../../src/game/reducer";
import {
  defaultConfig,
  houseRules,
  isWolfRole,
  seededRandom,
  specials,
  thiefSteals,
  validateSetup,
} from "../../src/game/setup";
import {
  alive,
  getNightSchedule,
  hasBonusBite,
  uncharmed,
  voters,
} from "../../src/game/rules";
import { roleInfo } from "../../src/content/roles";
import { startList } from "../../src/laptop/announce";

const NAMES = [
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
const stored = (page: Page): Promise<GameState> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("nachtrat.game.v1")!));
const confirm = (page: Page) => page.locator(".confirm-step").click();
async function tap(page: Page, label: string, name: string | null) {
  const group = page.getByRole("group", { name: label, exact: true });
  await (
    name
      ? group.getByRole("button", { name, exact: true })
      : group.locator(".quiet")
  ).click();
}
async function open(page: Page, s: GameState) {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "test-privat.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
}
/** Zeigt eine private Anzeige, prüft sie und verdeckt sie wieder. */
async function hidePrivate(page: Page) {
  await expect(page.locator(".private-full")).toBeVisible();
  expect(await page.locator(".roster,.game-footer").count()).toBe(0);
  const fits = await page.evaluate(() => {
    const b = document.querySelector(".private-full > button")!;
    return (
      document.documentElement.scrollWidth <= innerWidth &&
      b.getBoundingClientRect().bottom <=
        Math.max(innerHeight, document.documentElement.scrollHeight)
    );
  });
  expect(fits).toBe(true);
  await page.getByRole("button", { name: "Verbergen & zum Moderator" }).click();
  // Ohne PIN geht es direkt weiter, ohne Zwischenklick.
  await expect(page.locator(".private-full")).toHaveCount(0);
  await expect(page.locator(".roster")).toBeVisible();
}

/** Neue Hausregeln: Diebstahl, stiller Zauber, Wolfsjunge und Nachtgast. */
const NEW_RULES: Partial<Config> = {
  omitCount: 0,
  lockedRoles: [],
  thiefMode: "steal",
  piperMode: "silent",
  wolfCubCount: 1,
};
const POOLS: Partial<Config>[] = [
  {
    ...NEW_RULES,
    names: NAMES.slice(0, 10),
    wolfCount: 3,
    specialRoles: ["wolfCub", "guest", "thief", "witch", "bodyguard", "piper"],
    wolfCubCount: 2,
  },
  {
    ...NEW_RULES,
    names: NAMES.slice(0, 12),
    wolfCount: 3,
    specialRoles: ["angel", "thief", "guest", "urwolf", "wolfCub", "actor"],
    openStart: true,
  },
  {
    ...NEW_RULES,
    names: NAMES.slice(0, 13),
    wolfCount: 3,
    specialRoles: [
      "wolfCub",
      "guest",
      "hunter",
      "cupid",
      "sister",
      "knight",
      "seer",
      "elder",
      "whiteWolf",
      "thief",
    ],
    lockedRoles: ["wolfCub", "guest"],
    omitCount: 4,
    packHint: true,
    knightMode: "random",
  },
  {
    names: NAMES.slice(0, 10),
    wolfCount: 2,
    specialRoles: ["piper", "knight", "wolfHound", "seer", "witch", "girl"],
    seerMode: "alignment",
  },
  {
    names: NAMES.slice(0, 12),
    wolfCount: 2,
    specialRoles: ["actor", "judge", "angel", "cupid", "witch", "jester"],
    cupidSelf: false,
    wolfWin: "early",
  },
  {
    names: NAMES.slice(0, 14),
    wolfCount: 3,
    specialRoles: [
      "angel",
      "piper",
      "actor",
      "thief",
      "urwolf",
      "whiteWolf",
      "wolfHound",
      "judge",
    ],
    seerMode: "binary",
    mayorVote: "double",
  },
  {
    names: NAMES.slice(0, 11),
    wolfCount: 2,
    specialRoles: ["girl", "knight", "hunter", "elder", "fox", "bigBadWolf"],
    mayorEnabled: false,
    omitOneSpecial: true,
  },
  {
    names: NAMES.slice(0, 16),
    wolfCount: 4,
    specialRoles: [
      "wildChild",
      "sister",
      "raven",
      "bearTamer",
      "idiot",
      "scapegoat",
      "bodyguard",
      "actor",
      "cupid",
      "wolfHound",
    ],
    cupidMode: "linked",
    revealRoleOnDeath: true,
  },
  {
    names: NAMES,
    wolfCount: 4,
    specialRoles: [
      "seer",
      "witch",
      "hunter",
      "cupid",
      "jester",
      "piper",
      "knight",
      "judge",
      "girl",
      "angel",
      "urwolf",
      "whiteWolf",
    ],
    seerMode: "exact",
  },
];
POOLS.forEach((part, i) =>
  test(`Ganze Partie im Browser ${i + 1}: ${part.specialRoles!.map((r) => roleInfo[r].name).join(", ")}`, async ({
    page,
  }) => {
    // Ganze Partien mit bis zu 260 Schritten, auch auf ausgelasteten Rechnern.
    test.setTimeout(300000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.stack ?? e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const config: Config = {
      ...defaultConfig(part.names!.length),
      omitOneSpecial: false,
      ...part,
    };
    expect(validateSetup(config).errors).toEqual([]);
    const rng = seededRandom(100 + i);
    const pick = <T>(xs: T[]) => xs[rng(xs.length)];
    const start = createGame(config, rng);
    await open(page, start);
    if (config.openStart) {
      const list = startList(start.players);
      await expect(page.locator(".start-list li")).toHaveCount(list.length);
      expect(await page.locator(".start-list").innerText()).not.toMatch(
        new RegExp(config.names.join("|")),
      );
      await page.getByRole("button", { name: "Karten austeilen" }).click();
    }
    // Karten austeilen: genau zwei Klicks pro Person.
    for (const p of start.players) {
      await page
        .getByRole("button", { name: `Ich bin ${p.name} · Karte ansehen` })
        .click();
      await expect(page.locator(".secret-card h2")).toHaveText(
        roleInfo[p.role].name,
      );
      await page.getByRole("button", { name: /Verstanden/ }).click();
    }
    await page.getByRole("button", { name: "Ich bin der Moderator" }).click();
    let turns = 0;
    let s = await stored(page);
    while (s.phase !== "gameOver") {
      if (++turns > 260) throw Error("Die Partie findet kein Ende.");
      const revision = s.revision;
      switch (s.phase) {
        case "nightIntro":
          if (s.prelude)
            await page
              .getByRole("button", { name: "Alle Augen sind zu" })
              .click();
          else if (canJudge(s) && rng(2))
            await page
              .getByRole("button", { name: "Zweite Abstimmung" })
              .click();
          else
            await page
              .getByRole("button", { name: `Nacht ${s.round + 1} beginnen` })
              .click();
          break;
        case "night": {
          const step = s.nightStep!;
          const item = getNightSchedule(s).find((x) => x.step === step)!;
          const target = (kind: Parameters<typeof getLegalTargets>[1]) =>
            rng(6) === 0
              ? null
              : (pick(getLegalTargets(s, kind, item.actorId ?? undefined))
                  ?.name ?? null);
          let result = false;
          await expect(page.locator(".read-aloud").last()).toContainText(
            wakeCall(s.config, step),
          );
          if (item.phantom)
            await expect(page.locator(".night-main")).toContainText(
              "Scheinaufruf",
            );
          else if (step === "thief" && thiefSteals(s.config)) {
            const names = getLegalTargets(s, "thief", item.actorId!);
            await tap(page, "Wen bestiehlt der Dieb?", pick(names).name);
            result = true;
          } else if (step === "stolen") {
            // Der Dieb hat seine Karte schon gesehen, fehlt noch die Person.
            await expect(page.locator(".confirm-step")).toBeDisabled();
            const { target: victim } = s.theft!;
            await page
              .getByRole("button", {
                name: `Neue Karte für ${s.players.find((p) => p.id === victim)!.name}`,
              })
              .click();
            await expect(page.locator(".private-big")).toHaveText(
              "Dorfbewohner",
            );
            await hidePrivate(page);
          } else if (step === "guest") {
            const pool = getLegalTargets(s, "guest");
            if (pool.length)
              await tap(
                page,
                "Bei wem schläft der Nachtgast?",
                pick(pool).name,
              );
          } else if (
            step === "piper" &&
            houseRules(s.config).piper === "silent"
          )
            await tap(
              page,
              "Eine Person verzaubern",
              pick(getLegalTargets(s, "piper")).name,
            );
          else if (step === "werewolf" && hasBonusBite(s)) {
            const pool = getLegalTargets(s, "werewolf").map((p) => p.name);
            const first = pick(pool);
            await tap(page, "Erstes Opfer", first);
            await expect(page.locator(".confirm-step")).toBeDisabled();
            const others = pool.filter((n) => n !== first);
            await tap(
              page,
              "Zweites Opfer",
              others.length && rng(5) ? pick(others) : null,
            );
          } else if (step === "cupid" || step === "piper") {
            const pool = getLegalTargets(s, step).map((p) => p.name);
            const label =
              step === "cupid"
                ? "Zwei Verliebte antippen"
                : uncharmed(s).length === 1
                  ? "Die letzte Person verzaubern"
                  : "Zwei Personen verzaubern";
            const first = pick(pool);
            await tap(page, label, first);
            if (pool.length > 1) {
              await expect(page.locator(".confirm-step")).toBeDisabled();
              await tap(page, label, pick(pool.filter((n) => n !== first)));
            }
          } else if (step === "thief") {
            await page
              .getByRole("button", { name: "Reserve privat zeigen" })
              .click();
            await hidePrivate(page);
            const k = rng(3);
            await tap(
              page,
              "Entscheidung des Diebes",
              k === 2
                ? null
                : `Karte ${k + 1}: ${roleInfo[s.reserveCards[k]].name}`,
            );
          } else if (step === "wolfHound")
            await tap(
              page,
              "Entscheidung des Wolfshunds",
              rng(2) ? "Dorf (Daumen hoch)" : "Wölfe (Daumen runter)",
            );
          else if (step === "actor") {
            await page
              .getByRole("button", { name: "Karten privat zeigen" })
              .click();
            await hidePrivate(page);
            const k = rng(s.actorCards.length);
            const card = s.actorCards[k];
            await tap(
              page,
              "Karte des Gauklers",
              `Karte ${k + 1}: ${roleInfo[card].name}`,
            );
            if (["seer", "fox", "bodyguard", "raven"].includes(card)) {
              await expect(page.locator(".confirm-step")).toBeDisabled();
              const name = target(card as "seer");
              await tap(page, `Ziel als ${roleInfo[card].name}`, name);
              result = !!name && (card === "seer" || card === "fox");
            }
          } else if (step === "lovers") {
            await page
              .getByRole("button", { name: "Dem Paar sein Ziel zeigen" })
              .click();
            await hidePrivate(page);
          } else if (step === "urwolf") {
            if (s.nightDraft.wolfTarget && rng(2))
              await page.getByLabel(/Infizieren statt töten/).check();
          } else if (step === "witch") {
            if (s.potions.heal && s.nightDraft.wolfTarget && !rng(3))
              if (!s.nightDraft.infect)
                await page.getByLabel(/Heiltrank einsetzen/).check();
            if (s.potions.poison && !rng(3))
              await tap(
                page,
                "Gifttrank",
                pick(getLegalTargets(s, "witch")).name,
              );
          } else if (!["sisters", "judge", "charmed"].includes(step)) {
            const name = target(step as "seer");
            await tap(page, "Ziel wählen", name);
            result = !!name && (step === "seer" || step === "fox");
            if (step === "werewolf") {
              const girl = s.players.some(
                (p) =>
                  p.alive && p.role === "girl" && !s.converted.includes(p.id),
              );
              await expect(
                page.getByText("ist das Kleine Mädchen"),
              ).toHaveCount(girl ? 1 : 0);
            }
          }
          await confirm(page);
          if (result) await hidePrivate(page);
          // Zwischendurch „Zurück“: Die Auswahl steht wieder da, und erneutes
          // Bestätigen ergibt genau denselben Spielstand.
          const after = (await stored(page)).phase;
          if (rng(4) === 0 && (after === "night" || after === "nightReview")) {
            const facts = (x: GameState) => ({
              ...x,
              revision: 0,
              savedAt: "",
              processedActionIds: [],
              undoHistory: [],
            });
            await expect
              .poll(async () => (await stored(page)).revision)
              .toBe(revision + 1);
            const before = await stored(page);
            await page
              .getByRole("button", { name: "Zurück", exact: true })
              .click();
            await expect
              .poll(async () => (await stored(page)).revision)
              .toBe(revision + 2);
            expect(facts(await stored(page))).toEqual(facts(s));
            await confirm(page);
            if (result) await hidePrivate(page);
            await expect
              .poll(async () => (await stored(page)).revision)
              .toBe(revision + 3);
            expect(facts(await stored(page))).toEqual(facts(before));
          }
          break;
        }
        case "nightReview":
          await confirm(page);
          break;
        case "resolution":
          for (const recipient of await page
            .locator(".notice-recipient button")
            .all()) {
            await recipient.click();
            await hidePrivate(page);
          }
          if (s.resolution!.announced && s.resolution!.hunters.length)
            await tap(
              page,
              "Ziel wählen",
              pick(getLegalTargets(s, "hunter", s.resolution!.hunters[0])).name,
            );
          await confirm(page);
          break;
        case "dayDiscussion":
          await expect(
            page.getByText(
              `Tag ${s.round + (config.specialRoles.includes("angel") ? 1 : 0)} ·`,
            ),
          ).toBeVisible();
          await page.getByRole("button", { name: "Zur Abstimmung" }).click();
          break;
        case "mayorElection":
        case "dayVote": {
          const pool = alive(s).filter((p) =>
            s.vote!.candidates.includes(p.id),
          );
          const a = pick(pool).name;
          for (let n = Math.ceil(voters(s).length / 2); n > 0; n--)
            await page
              .getByRole("button", { name: `Stimme für ${a} zählen` })
              .click();
          if (voters(s).length > 3 && rng(2))
            await page
              .getByRole("button", {
                name: `Stimme für ${pick(pool).name} zählen`,
              })
              .click();
          if (
            s.vote!.kind === "day" &&
            s.config.mayorVote === "double" &&
            s.mayorId
          ) {
            const legal = getLegalTargets(
              s,
              "day",
              s.mayorId,
              s.vote!.candidates,
            );
            const mayorTarget = legal.find((p) => p.name === a);
            if (!mayorTarget && voters(s).length === 1)
              await page
                .getByRole("button", { name: `Eine Stimme für ${a} abziehen` })
                .click();
            await page
              .locator(".pick")
              .getByRole("button", {
                name: mayorTarget?.name ?? "Enthaltung",
                exact: true,
              })
              .click();
          }
          await confirm(page);
          break;
        }
        case "mayorDecision":
          await tap(page, "Ziel wählen", null);
          await confirm(page);
          break;
        case "succession":
          await tap(
            page,
            "Ziel wählen",
            pick(getLegalTargets(s, "successor")).name,
          );
          await confirm(page);
          break;
      }
      await expect
        .poll(async () => (await stored(page)).revision)
        .toBeGreaterThan(revision);
      s = await stored(page);
    }
    await expect(page.locator(".result-main h1")).toBeVisible();
    await expect(page.locator(".result-main h1")).not.toBeEmpty();
    // Gleich die nächste Runde: gleiche Leute, gleiche Rollen, neu gemischt.
    await page
      .getByRole("button", { name: "Sofort nochmal, alles gleich" })
      .click();
    if (config.openStart)
      await page.getByRole("button", { name: "Karten austeilen" }).click();
    await expect(
      page.getByRole("heading", { name: "Bitte an Anna weitergeben." }),
    ).toBeVisible();
    const next = await stored(page);
    expect(next.config).toMatchObject({ ...s.config });
    expect(next.revenge).toEqual([]);
    expect(next.theft).toBeNull();
    expect(next.charmed).toEqual([]);
    expect(next.judgeUsed).toBe(false);
    expect(errors).toEqual([]);
  }),
);

for (const [width, height] of [
  [1366, 768],
  [1280, 680],
  [390, 844],
])
  test(`Jede Rollenkarte passt mit Knopf auf ${width} × ${height}, auch mit dem längsten Text`, async ({
    page,
  }) => {
    test.setTimeout(150000);
    const all = [...new Set<Role>(["werewolf", "villager", ...specials])];
    const tooTall: string[] = [];
    await page.setViewportSize({ width, height });
    for (const role of all) {
      const config: Config = {
        ...defaultConfig(18),
        names: NAMES,
        wolfCount: 3,
        specialRoles: [
          ...new Set([
            ...(role === "werewolf" || role === "villager" ? [] : [role]),
            "cupid" as const,
            "witch" as const,
            "hunter" as const,
            "jester" as const,
            "piper" as const,
            "girl" as const,
            "whiteWolf" as const,
          ]),
        ],
        omitOneSpecial: false,
        seerMode: "alignment",
        cupidMode: "mixed",
        wolfWin: "early",
      };
      const s = createGame(config, seededRandom(5));
      // Diese Rolle bekommt die erste Karte.
      const k = s.players.findIndex((p) => p.role === role);
      if (k < 0) throw Error(`${role} nicht verteilt`);
      [s.players[0].role, s.players[k].role] = [
        s.players[k].role,
        s.players[0].role,
      ];
      s.players.forEach((p) => (p.initialRole = p.role));
      expect(s.players.filter((p) => isWolfRole(p.role))).toHaveLength(3);
      await open(page, s);
      await page.getByRole("button", { name: /Ich bin Anna/ }).click();
      await expect(page.locator(".secret-card h2")).toHaveText(
        roleInfo[role].name,
      );
      const fits = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth <= innerWidth,
        bottom: Math.round(
          document.querySelector(".secret-card button")!.getBoundingClientRect()
            .bottom - innerHeight,
        ),
      }));
      expect(fits.wide, role).toBe(true);
      // Auf dem Handy darf gescrollt werden, am Laptop nicht.
      if (width > 600 && fits.bottom > 0)
        tooTall.push(`${role} +${fits.bottom}px`);
    }
    expect(tooTall).toEqual([]);
  });
