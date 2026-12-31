import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Action, Config, GameState } from "./types";
import {
  defaultConfig,
  houseRules,
  isWolfRole,
  seededRandom,
  specials,
  thiefSteals,
  validateSetup,
} from "./setup";
import { canJudge, createGame } from "./reducer";
import {
  alive,
  getNightSchedule,
  hasBonusBite,
  isWolf,
  newlyDead,
  nightCalls,
  teamOf,
  voters,
} from "./rules";
import {
  applyAction,
  getLegalTargets,
  reduceCommand,
  toPublicView,
} from "../laptop/game";
import { parseGame } from "../storage/store";
import { wolvesCannotLose, wolvesForceWin } from "../../tests/endgame";

type Rng = (max: number) => number;
const pick = <T>(rng: Rng, xs: T[]): T | undefined => xs[rng(xs.length || 1)];

function randomConfig(rng: Rng): Config {
  for (;;) {
    // Paarsiege sind selten: Jede sechste Partie ist eine kleine Runde mit Amor.
    const couple = rng(6) === 0;
    const n = couple ? 5 + rng(3) : 5 + rng(14);
    const share = 10 + rng(35);
    const c: Config = {
      ...defaultConfig(n),
      names: Array.from({ length: n }, (_, i) => `P${i + 1}`),
      wolfCount: 1 + rng(Math.floor((n - 1) / 2)),
      specialRoles: couple
        ? ["cupid", ...(rng(2) ? (["seer"] as const) : [])]
        : specials.filter(() => rng(100) < share),
      omitOneSpecial: rng(2) === 0,
      seerMode: (["exact", "alignment", "binary"] as const)[rng(3)],
      cupidMode: rng(2) ? "mixed" : "linked",
      revealRoleOnDeath: rng(2) === 0,
      mayorEnabled: rng(2) === 0,
      mayorVote: rng(2) ? "tiebreak" : "double",
      wolfWin: rng(2) ? "last" : "early",
      cupidSelf: rng(2) === 0,
      discussionSeconds: rng(2) ? 0 : 240,
    };
    // Jede fünfte Partie spielt mit den Regeln älterer Stände und der
    // Online-Version, alle anderen mit den neuen Hausregeln.
    if (rng(5)) {
      const locked = c.specialRoles.filter(() => rng(5) === 0);
      Object.assign(c, {
        omitOneSpecial: false,
        omitCount: rng(Math.min(6, c.specialRoles.length - locked.length + 1)),
        lockedRoles: locked,
        thiefMode: rng(3) ? "steal" : "reserve",
        piperMode: rng(3) ? "silent" : "classic",
        wolfCubCount: 1 + rng(2),
        knightMode: rng(2) ? "seat" : "random",
        openStart: rng(2) === 0,
        packHint: rng(2) === 0,
      } satisfies Partial<Config>);
    }
    if (!validateSetup(c).errors.length) return c;
  }
}

/** Eine zufällige, aber zulässige Entscheidung, wie sie der Moderator eingibt. */
function nextAction(s: GameState, rng: Rng): Action {
  const target = (kind: Parameters<typeof getLegalTargets>[1], id?: string) =>
    rng(8) === 0 ? null : (pick(rng, getLegalTargets(s, kind, id))?.id ?? null);
  switch (s.phase) {
    case "deal":
      return { type: "ACK_ROLE" };
    case "nightIntro":
      return canJudge(s) && rng(3) === 0
        ? { type: "SECOND_VOTE" }
        : { type: "BEGIN_NIGHT" };
    case "nightReview":
      return { type: "CONFIRM_NIGHT" };
    case "night": {
      const step = s.nightStep!;
      const item = getNightSchedule(s).find((x) => x.step === step)!;
      if (
        item.phantom ||
        step === "lovers" ||
        step === "sisters" ||
        step === "judge" ||
        step === "gravedigger" ||
        step === "charmed" ||
        step === "stolen"
      )
        return { type: "NIGHT_ACTION", step };
      if (step === "wolfHound")
        return { type: "NIGHT_ACTION", step, join: rng(2) === 0 };
      if (step === "actor") {
        const card = rng(6) === 0 ? null : pick(rng, s.actorCards)!;
        const aims =
          card === "seer" ||
          card === "fox" ||
          card === "raven" ||
          card === "bodyguard";
        return {
          type: "NIGHT_ACTION",
          step,
          card,
          target: aims ? target(card, item.actorId!) : null,
        };
      }
      if (step === "guest")
        return {
          type: "NIGHT_ACTION",
          step,
          target: pick(rng, getLegalTargets(s, "guest"))?.id ?? null,
        };
      if (step === "werewolf") {
        const first = target("werewolf");
        const second =
          first && hasBonusBite(s) && rng(5)
            ? pick(
                rng,
                getLegalTargets(s, "werewolf").filter((p) => p.id !== first),
              )?.id
            : null;
        return {
          type: "NIGHT_ACTION",
          step,
          target: first,
          secondTarget: second ?? null,
        };
      }
      if (step === "piper" && houseRules(s.config).piper === "silent")
        return {
          type: "NIGHT_ACTION",
          step,
          target: pick(rng, getLegalTargets(s, "piper"))!.id,
        };
      if (step === "piper") {
        const pool = getLegalTargets(s, "piper");
        const first = pick(rng, pool)!;
        return {
          type: "NIGHT_ACTION",
          step,
          target: first.id,
          secondTarget:
            pick(
              rng,
              pool.filter((p) => p.id !== first.id),
            )?.id ?? null,
        };
      }
      if (step === "thief" && thiefSteals(s.config))
        return {
          type: "NIGHT_ACTION",
          step,
          target: pick(rng, getLegalTargets(s, "thief", item.actorId!))!.id,
        };
      if (step === "thief")
        return {
          type: "NIGHT_ACTION",
          step,
          reserveIndex: rng(3) === 0 ? null : rng(2),
        };
      if (step === "cupid") {
        const pool = getLegalTargets(s, "cupid");
        const first = pick(rng, pool)!;
        const second = pick(
          rng,
          pool.filter((p) => p.id !== first.id),
        )!;
        return {
          type: "NIGHT_ACTION",
          step,
          target: first.id,
          secondTarget: second.id,
        };
      }
      if (step === "urwolf")
        return {
          type: "NIGHT_ACTION",
          step,
          infect: !!s.nightDraft.wolfTarget && rng(2) === 0,
        };
      if (step === "witch") {
        const known = s.potions.heal && !s.nightDraft.infect;
        return {
          type: "NIGHT_ACTION",
          step,
          heal: known && !!s.nightDraft.wolfTarget && rng(3) === 0,
          poisonTarget:
            s.potions.poison && rng(4) === 0 ? target("witch") : null,
        };
      }
      return { type: "NIGHT_ACTION", step, target: target(step) };
    }
    case "resolution":
      if (!s.resolution!.announced) return { type: "ANNOUNCE" };
      return s.resolution!.hunters.length
        ? { type: "HUNTER", target: target("hunter", s.resolution!.hunters[0]) }
        : { type: "FINISH_RESOLUTION" };
    case "dayDiscussion":
      return s.config.mayorEnabled && !s.mayorId && rng(4) === 0
        ? { type: "ELECT_MAYOR" }
        : { type: "START_VOTE" };
    case "dayVote":
    case "mayorElection": {
      const v = s.vote!;
      if (rng(2)) {
        const ballots: Record<string, string | null> = {};
        for (const p of voters(s))
          ballots[p.id] =
            rng(6) === 0
              ? null
              : (pick(
                  rng,
                  getLegalTargets(
                    s,
                    v.kind === "mayor" ? "mayor" : "day",
                    p.id,
                    v.candidates,
                  ),
                )?.id ?? null);
        return { type: "SUBMIT_VOTES", ballots };
      }
      const counts: Record<string, number> = {};
      const pool = alive(s).filter((p) => v.candidates.includes(p.id));
      const double =
        v.kind === "day" && s.config.mayorVote === "double" && s.mayorId;
      for (let i = rng(voters(s).length + (double ? 0 : 1)); i > 0; i--) {
        const id = pick(rng, pool)!.id;
        counts[id] = (counts[id] ?? 0) + 1;
      }
      const mayorChoice = double
        ? (pick(rng, getLegalTargets(s, "day", s.mayorId!, v.candidates))?.id ??
          null)
        : null;
      if (mayorChoice) counts[mayorChoice] = (counts[mayorChoice] ?? 0) + 1;
      return {
        type: "SUBMIT_COUNTS",
        counts,
        mayorChoice,
      };
    }
    case "mayorDecision":
      return {
        type: "MAYOR_DECISION",
        target:
          rng(4) === 0
            ? null
            : (pick(
                rng,
                getLegalTargets(
                  s,
                  "mayorDecision",
                  s.mayorId!,
                  s.vote!.leaders,
                ),
              )?.id ?? null),
      };
    case "succession":
      return { type: "SUCCESSOR", target: target("successor") };
    case "gameOver":
      throw Error("Die Partie ist vorbei.");
  }
}

function must(ok: boolean, text: string) {
  if (!ok) throw Error(`Regelverstoß: ${text}`);
}
/** Gilt nach jedem einzelnen Schritt. */
function checkStep(s: GameState) {
  if (s.phase === "night") {
    // Die Anzeige beim Aufbau verspricht genau so viele Aufrufe.
    const calls = nightCalls(s.config);
    must(
      getNightSchedule(s).length ===
        (s.prelude
          ? calls.prelude
          : s.round === 1
            ? calls.first
            : s.round % 2
              ? calls.odd
              : calls.even),
      `Nacht ${s.round} hat eine andere Zahl an Aufrufen als angekündigt`,
    );
    const item = getNightSchedule(s).find((x) => x.step === s.nightStep)!;
    if (!item.phantom && item.actorId)
      must(
        s.players.find((p) => p.id === item.actorId)!.alive,
        `${s.nightStep} ist tot und wird trotzdem gefragt`,
      );
  }
  for (const p of s.players)
    if (p.deathRecord?.causes.includes("rust"))
      must(isWolf(s, p), "Rost traf jemanden außerhalb des Rudels");
  must(new Set(s.charmed).size === s.charmed.length, "doppelt verzaubert");
  must(
    !s.charmed.some(
      (id) => s.players.find((p) => p.id === id)!.role === "piper",
    ),
    "Flötenspieler verzaubert sich selbst",
  );
  // Eins gegen eins vor der Nacht: weiter geht es nur mit echter Chance. Mit
  // dem Weißen Werwolf wird immer ausgespielt, er jagt auch das Rudel.
  if (
    s.config.wolfWin === "early" &&
    s.phase === "nightIntro" &&
    s.round > 1 &&
    alive(s).length === 2 &&
    !alive(s).some((p) => p.role === "whiteWolf")
  )
    must(
      !wolvesForceWin(s),
      "Partie läuft weiter, obwohl die Wölfe sicher sind",
    );
  must(s.actorCards.length <= 3, "zu viele Gauklerkarten");
  if (s.phase === "dayVote")
    must(
      s.vote!.candidates.every(
        (id) => s.players.find((p) => p.id === id)!.alive,
      ),
      "Tote stehen zur Wahl",
    );
}
/**
 * Zweite, unabhängige Rechnung: Wer schläft wo, und was trifft dieses Haus?
 * Vergleicht das Ergebnis der Nacht mit der Auflösung im Spiel.
 */
function expectedNight(s: GameState) {
  const d = s.nightDraft;
  const doomed = new Set<string>();
  const bites = [
    d.infect || d.heal ? null : d.wolfTarget,
    d.bonusTarget,
    d.bigWolfTarget,
    d.whiteTarget,
  ];
  for (const p of alive(s)) {
    const bed = p.role === "guest" && d.visitTarget ? d.visitTarget : p.id;
    const tough =
      (p.role === "elder" && !s.elderHit) ||
      (p.role === "actor" && s.actorRole === "elder");
    if (bites.includes(bed) && d.guardTarget !== p.id && !tough)
      doomed.add(p.id);
    if (d.poisonTarget === bed || s.rustTarget === p.id) doomed.add(p.id);
  }
  if (s.lovers?.some((id) => doomed.has(id)))
    s.lovers
      .filter((id) => s.players.find((p) => p.id === id)!.alive)
      .forEach((id) => doomed.add(id));
  return [...doomed].sort().join();
}
/** Was zwischen zwei Schritten nie passieren darf. */
function checkMove(old: GameState, a: Action, s: GameState) {
  for (const p of old.players) {
    const now = s.players.find((x) => x.id === p.id)!;
    must(p.alive || !now.alive, "Tote stehen wieder auf");
    if (!p.alive && p.deathRecord!.phaseId !== now.deathRecord!.phaseId)
      must(false, "zweimal gestorben");
    must(p.initialRole === now.initialRole, "ausgeteilte Karte geändert");
  }
  const wolves = (x: GameState) =>
    x.players.filter((p) => isWolfRole(p.role)).length;
  must(wolves(old) === wolves(s), "Wolfskarten verändert");
  for (const potion of ["heal", "poison"] as const)
    must(old.potions[potion] || !s.potions[potion], "Trank wieder voll");
  must(
    s.buried.every((id) => !s.players.find((p) => p.id === id)!.alive),
    "Totengräber sieht eine lebende Person",
  );
  must(
    old.buried.every((id) => s.buried.includes(id)),
    "Totengräber vergisst Verstorbene",
  );
  if (a.type === "NIGHT_ACTION" && a.step === "gravedigger") {
    // Tot oder ausgelassen gibt es nur den Scheinaufruf, dann erfährt er nichts.
    const awake = alive(old).some((p) => p.role === "gravedigger");
    must(
      awake ? !newlyDead(s).length : s.buried.length === old.buried.length,
      "Totengräber erfährt jemanden doppelt oder nach seinem Tod",
    );
  }
  must(!old.theft || old.theft.target === s.theft?.target, "zweiter Diebstahl");
  must(!old.infectUsed || s.infectUsed, "Infektion wieder frei");
  must(
    s.nightDraft.visitTarget === null ||
      s.nightDraft.visitTarget !== s.lastHost ||
      s.phase !== "night",
    "zweimal dasselbe Haus",
  );
  must(
    new Set(s.revenge.map((r) => r.cub)).size === s.revenge.length &&
      s.revenge.every((r) => !s.players.find((p) => p.id === r.cub)!.alive),
    "Rache ohne totes Wolfsjunges",
  );
  if (a.type === "CONFIRM_NIGHT") {
    must(
      [...s.resolution!.deaths].sort().join() === expectedNight(old),
      `Nacht falsch ausgewertet, erwartet ${expectedNight(old)}`,
    );
    must(old.revenge.length - s.revenge.length <= 1, "zwei Racheangriffe");
  }
}
/** Der Sieg muss zu den Überlebenden passen. */
function checkResult(s: GameState) {
  const living = alive(s);
  const { kind, winners } = s.result!;
  const role = (id: string) => s.players.find((p) => p.id === id)!.role;
  if (kind === "village") {
    must(!living.some((p) => isWolf(s, p)), "Dorfsieg trotz lebendem Wolf");
    must(
      !s.players.some((p) => isWolf(s, p) && winners.includes(p.id)),
      "Wolf gewinnt mit dem Dorf",
    );
  }
  if (kind === "wolves") {
    must(
      living.some((p) => isWolf(s, p)),
      "Wolfssieg ohne Wolf",
    );
    // Vorzeitig nur, wenn wirklich niemand mehr etwas drehen kann. Der Jester
    // gehört nicht zum Dorf und hält die Wölfe nicht auf.
    if (
      s.config.wolfWin === "early" &&
      living.length <= 3 &&
      living.some((p) => !isWolf(s, p)) &&
      !living.some((p) => p.role === "jester") &&
      s.news?.source !== "correction"
    )
      must(
        wolvesCannotLose({
          ...s,
          result: null,
          phase: s.news?.source === "day" ? "nightIntro" : "dayDiscussion",
        }),
        "Wolfssieg zu früh",
      );
    if (s.config.wolfWin === "last")
      must(
        living.every((p) => teamOf(s, p) === "wolves"),
        "Wolfssieg, obwohl noch andere leben",
      );
  }
  if (kind === "piper")
    must(
      winners.length === 1 &&
        role(winners[0]) === "piper" &&
        living.some((p) => p.id === winners[0]) &&
        living.every((p) => p.id === winners[0] || s.charmed.includes(p.id)),
      "Flötenspieler gewinnt zu früh",
    );
  if (kind === "angel")
    must(
      s.round <= 1 && role(winners[0]) === "angel" && winners.length === 1,
      "Engel gewinnt zu spät",
    );
  if (kind === "jester")
    must(role(winners[0]) === "jester", "falscher Jester-Sieg");
  if (kind === "white")
    must(
      living.length === 1 && role(winners[0]) === "whiteWolf",
      "Weißer Wolf",
    );
  if (kind === "lovers")
    must(
      living.length === 2 && living.every((p) => s.lovers!.includes(p.id)),
      "Paarsieg mit weiteren Überlebenden",
    );
}

describe("Zufällige vollständige Partien", () => {
  it("5 bis 18 Personen mit Timer, Neuladen und vollständigem Rückgängig-Verlauf", () => {
    const perSize = Number(process.env.HISTORY_GAMES_PER_SIZE ?? 1);
    const snapshot = (s: GameState) => ({
      ...s,
      revision: 0,
      savedAt: "",
      processedActionIds: [],
      undoHistory: [],
    });
    for (let n = 5; n <= 18; n++) {
      for (let i = 0; i < perSize; i++) {
        const rng = seededRandom(726138 + (n * perSize + i) * 21);
        const config = defaultConfig(n);
        config.names = Array.from({ length: n }, (_, j) => "Person " + (j + 1));
        config.moderatorPin = "4711";
        if (n >= 11) {
          config.wolfCount = n >= 15 ? 4 : 3;
          config.specialRoles = [
            "seer",
            "witch",
            "hunter",
            "cupid",
            "bodyguard",
            "raven",
          ];
          if (n >= 12) config.specialRoles.push("wildChild", "elder");
          if (n >= 14) config.specialRoles.push("urwolf", "fox");
          if (n >= 16) config.specialRoles.push("bigBadWolf", "knight");
          if (n >= 18) config.specialRoles.push("judge", "girl");
          config.omitOneSpecial = i % 2 === 0;
        }
        let s = createGame(config, rng);
        let steps = 0;
        while (!s.result) {
          if (++steps > 1500) throw Error("Die Partie findet kein Ende.");
          const action = nextAction(s, rng);
          if (action.type === "START_VOTE" && i % 2 === 0) {
            const now = Date.now();
            s = applyAction(s, { type: "TIMER", operation: "start", now });
            s = applyAction(s, {
              type: "TIMER",
              operation: "pause",
              now: now + 10000,
            });
            s = applyAction(s, {
              type: "TIMER",
              operation: "add",
              now: now + 11000,
            });
            expect(s.timer.remaining).toBe(config.discussionSeconds + 50);
          }
          const before = s;
          s = applyAction(s, action);
          if (action.type !== "ACK_ROLE" && (s.result || rng(14) === 0)) {
            const after = s;
            s = applyAction(s, { type: "UNDO" });
            expect(snapshot(s)).toEqual(snapshot(before));
            s = applyAction(s, action);
            expect(snapshot(s)).toEqual(snapshot(after));
          }
          checkStep(s);
          if (
            action.type === "BEGIN_NIGHT" ||
            action.type === "ANNOUNCE" ||
            s.result
          ) {
            const loaded = parseGame(JSON.stringify(s));
            expect(loaded.undoHistory.length).toBe(s.undoHistory.length);
            expect(toPublicView(loaded)).toEqual(toPublicView(s));
            s = loaded;
          }
        }
        checkResult(s);
      }
    }
  }, 600000);

  // Jeder Zwischenstand muss speicherbar sein: Sonst hängt der Spieleabend.
  it("Alle Rollen und Hausregeln: kein Fehler, immer speicherbar, immer ein Ende", () => {
    const games = Number(process.env.FUZZ_GAMES ?? 400);
    const kinds = new Map<string, number>(),
      seen = new Map<string, number>();
    // Eigener Bereich je Lauf, damit mehrere Läufe nebeneinander prüfen können.
    const from = Number(process.env.FUZZ_FROM ?? 0);
    for (let seed = from + 1; seed <= from + games; seed++) {
      const rng = seededRandom(seed);
      let s = createGame(randomConfig(rng), rng);
      const log: string[] = [];
      let steps = 0;
      let bonus = false;
      let guestHit = false;
      try {
        while (s.phase !== "gameOver") {
          if (++steps > 1500) throw Error("Die Partie findet kein Ende.");
          const a = nextAction(s, rng);
          const old = s;
          log.push(`${s.phase}/${s.nightStep}: ${JSON.stringify(a)}`);
          s = reduceCommand(s, {
            ...a,
            actionId: `${seed}-${steps}`,
            revision: s.revision,
          });
          // Rückgängig-Verlauf klein halten, damit der Test schnell bleibt.
          s = { ...s, undoHistory: s.undoHistory.slice(-1) };
          parseGame(JSON.stringify(s));
          toPublicView(s);
          checkStep(s);
          checkMove(old, a, s);
          if (a.type === "CONFIRM_NIGHT") {
            bonus ||= !!old.nightDraft.bonusTarget;
            guestHit ||=
              !!old.nightDraft.visitTarget &&
              s.resolution!.deaths.includes(old.nightDraft.visitTarget) &&
              s.resolution!.deaths.some(
                (id) => s.players.find((p) => p.id === id)!.role === "guest",
              );
          }
        }
        checkResult(s);
      } catch (e) {
        throw Error(
          `Seed ${seed}, Schritt ${steps}: ${(e as Error).message}\n${JSON.stringify(s.config)}\n${log.slice(-6).join("\n")}`,
        );
      }
      const count = (key: string, hit: boolean) =>
        hit && seen.set(key, (seen.get(key) ?? 0) + 1);
      kinds.set(s.result!.kind, (kinds.get(s.result!.kind) ?? 0) + 1);
      count("infiziert", s.infectUsed && s.converted.length > 0);
      count(
        "wildes Kind verwandelt",
        s.players.some(
          (p) => p.role === "wildChild" && s.converted.includes(p.id),
        ),
      );
      count("Dorfdepp enttarnt", !!s.idiotRevealed);
      count("Ältester getroffen", s.elderHit);
      count("Fuchs ohne Spürnase", !s.foxPower);
      count("Jäger geschossen", s.hunterUsed.length > 0);
      count("Dieb getauscht", !!s.thiefChoice && !s.theft);
      count("Dieb bestiehlt", !!s.theft);
      count(
        "Diebstahl vor dem Engel-Tag",
        !!s.theft && s.config.specialRoles.includes("angel"),
      );
      count("mehrere ausgelassen", s.omittedRoles.length > 1);
      count("Bluff-Hinweis", !!s.hintRole);
      count("Racheangriff", bonus);
      count("Nachtgast getroffen", guestHit);
      count(
        "Sündenbock",
        s.eventLog.some((e) => e.text.includes("Sündenbock")),
      );
      count(
        "Wolfshund beim Rudel",
        s.players.some(
          (p) => p.role === "wolfHound" && s.converted.includes(p.id),
        ),
      );
      count(
        "Rostige Klinge",
        s.players.some((p) => p.deathRecord?.causes.includes("rust")),
      );
      count("Richter", s.judgeUsed);
      count(
        "Gaukler spielt",
        s.players.some((p) => p.role === "actor") && s.actorCards.length < 3,
      );
      count("Verzaubert", s.charmed.length > 0);
    }
    expect([...kinds.values()].reduce((a, b) => a + b, 0)).toBe(games);
    // Der Test ist nur etwas wert, wenn auch die seltenen Fälle vorkommen.
    for (const kind of [
      "village",
      "wolves",
      "lovers",
      "jester",
      "white",
      "piper",
      "angel",
    ])
      expect(kinds.get(kind) ?? 0, kind).toBeGreaterThan(0);
    expect([...seen.keys()].sort()).toEqual(
      [
        "infiziert",
        "wildes Kind verwandelt",
        "Dorfdepp enttarnt",
        "Ältester getroffen",
        "Fuchs ohne Spürnase",
        "Jäger geschossen",
        "Dieb getauscht",
        "Sündenbock",
        "Wolfshund beim Rudel",
        "Rostige Klinge",
        "Richter",
        "Gaukler spielt",
        "Verzaubert",
        "Dieb bestiehlt",
        "Diebstahl vor dem Engel-Tag",
        "mehrere ausgelassen",
        "Bluff-Hinweis",
        "Racheangriff",
        "Nachtgast getroffen",
      ].sort(),
    );
    if (process.env.FUZZ_OUT)
      writeFileSync(
        process.env.FUZZ_OUT,
        JSON.stringify([...kinds, ...seen], null, 1),
      );
  }, 600000);
});
