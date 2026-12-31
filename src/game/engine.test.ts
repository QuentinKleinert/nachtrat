import { describe, it, expect } from "vitest";
import type { Action, Config, GameState, Role } from "./types";
import {
  actorPowers,
  defaultConfig,
  validateSetup,
  createDeal,
  seededRandom,
  specials,
} from "./setup";
import { actorCard, roleCard, thiefCard } from "../content/roles";
import { canJudge, createGame, reduceCommand, emptyNight } from "./reducer";
import {
  advanceResolution,
  applyDeaths,
  evaluateVictory,
  getLegalTargets,
  getNightSchedule,
  pairTeam,
  resolveNight,
  resolveVote,
  seerInformation,
  startResolution,
  toPublicView,
  witchInformation,
  foxInformation,
} from "./rules";
import { parseGame, saveGame, STORAGE_KEY } from "../storage/store";
function cfg(p: Partial<Config> = {}): Config {
  return {
    ...defaultConfig(),
    names: ["Anna", "Ben", "Clara", "David", "Emma", "Finn", "Greta", "Hugo"],
    ...p,
  };
}
function fixture(
  roles: Role[] = [
    "werewolf",
    "witch",
    "hunter",
    "seer",
    "villager",
    "villager",
    "villager",
    "villager",
  ],
): GameState {
  const s = createGame(cfg(), seededRandom(42));
  s.players = s.players.map((p, i) => ({
    ...p,
    id: String(i),
    role: roles[i] ?? "villager",
    initialRole: roles[i] ?? "villager",
  }));
  s.config.wolfCount = s.players.filter((p) => p.role === "werewolf").length;
  s.phase = "nightReview";
  s.round = 1;
  return s;
}
function cmd(s: GameState, a: Action): GameState {
  return reduceCommand(s, {
    ...a,
    actionId: crypto.randomUUID(),
    revision: s.revision,
  });
}
function liveOnly(s: GameState, ids: string[]) {
  s.players.forEach((p) => {
    p.alive = ids.includes(p.id);
    p.deathRecord = p.alive
      ? null
      : { causes: ["wolf_attack"], phaseId: "test" };
  });
  return s;
}
function finish(s: GameState) {
  s = cmd(s, { type: "ANNOUNCE" });
  while (s.resolution!.hunters.length)
    s = cmd(s, { type: "HUNTER", target: null });
  return cmd(s, { type: "FINISH_RESOLUTION" });
}
describe("Karten und Zufall", () => {
  it("R01 – 8 Personen, 2 Wölfe, genau eine Spezialrolle ausgelassen", () => {
    const d = createDeal(cfg(), seededRandom(1));
    expect(d.cards).toHaveLength(8);
    expect(d.cards.filter((r) => r === "werewolf")).toHaveLength(2);
    expect(d.cards.filter((r) => r === "villager")).toHaveLength(4);
    expect(d.cards).not.toContain(d.omittedRole);
  });
  it("R02 – Auslassen ohne Spezialrollen blockiert", () =>
    expect(validateSetup(cfg({ specialRoles: [] })).errors.join()).toContain(
      "mindestens eine",
    ));
  it("R03/R04 – kontrollierte Reserve und ausgelassener Dieb über 240 Seeds", () => {
    let omittedThief = false;
    for (let seed = 0; seed < 240; seed++) {
      const c = cfg({
        specialRoles: ["thief", "seer", "witch", "hunter", "cupid"],
      });
      const d = createDeal(c, seededRandom(seed));
      expect(d.cards).toHaveLength(8);
      expect(d.cards.filter((r) => r === "werewolf")).toHaveLength(2);
      const all = [...d.cards, ...d.reserveCards];
      expect(all).not.toContain(d.omittedRole);
      const special = all.filter((r) => !["werewolf", "villager"].includes(r));
      expect(new Set(special).size).toBe(special.length);
      expect(d.reserveCards).not.toContain("werewolf");
      expect(d.reserveCards).not.toContain("thief");
      if (d.omittedRole === "thief") {
        omittedThief = true;
        expect(d.reserveCards).toHaveLength(0);
        expect(d.cards).not.toContain("thief");
      } else {
        expect(d.reserveCards).toHaveLength(2);
        expect(d.cards).toContain("thief");
        expect(all).toHaveLength(10);
      }
    }
    expect(omittedThief).toBe(true);
  });
  it("R05 – Dieb übernimmt Hexe und handelt in derselben Nacht", () => {
    let s = fixture(["werewolf", "thief", "hunter", "seer"]);
    s.phase = "night";
    s.nightStep = "thief";
    s.reserveCards = ["witch", "villager"];
    s.config.omitOneSpecial = false;
    s = cmd(s, { type: "NIGHT_ACTION", step: "thief", reserveIndex: 0 });
    expect(s.players[1].role).toBe("witch");
    expect(s.reserveCards).toEqual(["thief", "villager"]);
    expect(
      getNightSchedule(s).some((x) => x.step === "witch" && x.actorId === "1"),
    ).toBe(true);
    expect(s.potions).toEqual({ heal: true, poison: true });
    expect(s.players.filter((p) => p.role === "witch")).toHaveLength(1);
  });
  it("Randfälle, jede Auslassung, Namen und unveränderte Konfiguration", () => {
    expect(
      validateSetup(
        cfg({
          names: ["A", "B", "C", "D", "E"],
          wolfCount: 2,
          specialRoles: ["thief", "seer", "witch", "hunter", "cupid"],
          omitOneSpecial: true,
        }),
      ).errors.join(),
    ).toContain("Zu viele");
    expect(
      validateSetup(
        cfg({ names: [" A ", "a", "C", "D", "E"], wolfCount: 1 }),
      ).errors.join(),
    ).toContain("Zusatz");
    const c = cfg();
    const copy = structuredClone(c);
    createDeal(c, seededRandom(9));
    expect(c).toEqual(copy);
  });
  it("Einzelne Spezialrolle wird sicher entfernt", () => {
    const d = createDeal(cfg({ specialRoles: ["thief"] }), seededRandom(2));
    expect(d.omittedRole).toBe("thief");
    expect(d.reserveCards).toEqual([]);
  });
});
describe("Nacht und gültige Ziele", () => {
  it("R06 – Schutz nicht zweimal hintereinander, Überspringen setzt zurück", () => {
    let s = fixture(["werewolf", "witch", "hunter", "bodyguard"]);
    s.guardPreviousTarget = "4";
    expect(getLegalTargets(s, "bodyguard").map((p) => p.id)).not.toContain("4");
    expect(getLegalTargets(s, "bodyguard").map((p) => p.id)).toContain("3");
    s.nightDraft = emptyNight();
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.guardPreviousTarget).toBeNull();
    expect(getLegalTargets(s, "bodyguard").map((p) => p.id)).toContain("4");
  });
  it("R07 – Schutz gilt auch beim gleichzeitigen Gifttod des Leibwächters", () => {
    const s = fixture(["werewolf", "witch", "hunter", "bodyguard"]);
    const r = resolveNight(
      { ...emptyNight(), wolfTarget: "4", guardTarget: "4", poisonTarget: "3" },
      s,
    );
    expect(r.deaths).toEqual({ "3": ["witch_poison"] });
  });
  it.each(["heal", "guard"])(
    "R08 – %s verhindert keinen Gifttod desselben Opfers",
    (kind) => {
      const s = fixture();
      const r = resolveNight(
        {
          ...emptyNight(),
          wolfTarget: "4",
          poisonTarget: "4",
          heal: kind === "heal",
          guardTarget: kind === "guard" ? "4" : null,
        },
        s,
      );
      expect(r.deaths).toEqual({ "4": ["witch_poison"] });
    },
  );
  it("R09 – angegriffene Hexe heilt sich und vergiftet den Wolf", () => {
    let s = fixture();
    s.nightDraft = {
      ...emptyNight(),
      wolfTarget: "1",
      heal: true,
      poisonTarget: "0",
    };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.players[1].alive).toBe(true);
    expect(s.players[0].alive).toBe(false);
    expect(s.potions).toEqual({ heal: false, poison: false });
    expect(s.result).toBeNull();
  });
  it("R10 – verbrauchte Heilung verbirgt Angriff, Gift bleibt", () => {
    const s = fixture();
    s.potions.heal = false;
    s.nightDraft.wolfTarget = "4";
    expect(witchInformation(s)).toEqual({
      healAvailable: false,
      poisonAvailable: true,
      wolfTarget: null,
    });
  });
  it("R15 – Partnerverbote bei Einzelaktionen und Wolfsrudel", () => {
    const s = fixture();
    s.lovers = ["0", "1"];
    expect(getLegalTargets(s, "werewolf").map((p) => p.id)).not.toContain("1");
    for (const action of ["day", "witch", "hunter"] as const)
      expect(getLegalTargets(s, action, "1").map((p) => p.id)).not.toContain(
        "0",
      );
    expect(getLegalTargets(s, "mayor", "1").map((p) => p.id)).toContain("0");
  });
  it("R16 – Seherin erfährt Rolle, nie Paarstatus", () => {
    const s = fixture(["werewolf", "jester", "hunter", "seer"]);
    s.lovers = ["0", "4"];
    expect(seerInformation(s, "1")).toBe("Jester");
    expect(seerInformation(s, "0")).toBe("Werwolf");
    s.config.seerMode = "binary";
    expect(seerInformation(s, "1")).toBe("kein Werwolf");
    expect(seerInformation(s, "0")).toBe("Werwolf");
  });
  it("Heilung ohne Angriff abgelehnt; Wiederholen erlaubt; kein Wolfangriff auf Wölfe", () => {
    const s = fixture();
    s.phase = "night";
    s.nightStep = "witch";
    expect(() =>
      cmd(s, { type: "NIGHT_ACTION", step: "witch", heal: true }),
    ).toThrow("Heilung");
    expect(getLegalTargets(s, "werewolf").map((p) => p.id)).not.toContain("0");
    expect(getLegalTargets(s, "seer").map((p) => p.id)).not.toContain("3");
  });
  it("Eine tote oder unbesetzte Seherin wird auch ohne Zufallsauslassung aufgerufen", () => {
    const s = fixture();
    s.config.omitOneSpecial = false;
    s.round = 2;
    const before = getNightSchedule(s).map((item) => item.call);
    s.players.find((p) => p.role === "seer")!.alive = false;
    expect(getNightSchedule(s).map((item) => item.call)).toEqual(before);
    expect(
      getNightSchedule(s).find((item) => item.step === "seer")?.phantom,
    ).toBe(true);
    s.players.find((p) => p.role === "seer")!.role = "villager";
    expect(getNightSchedule(s).map((item) => item.call)).toEqual(before);
  });
  it("T05 – Scheinaufrufe klingen identisch und erzeugen keine Aktionen", () => {
    let s = fixture(["werewolf", "witch", "hunter"]);
    s.config.specialRoles = ["seer", "witch", "hunter"];
    s.config.omitOneSpecial = true;
    s.omittedRole = "seer";
    const phantom = getNightSchedule(s).find((x) => x.step === "seer")!;
    const active = getNightSchedule(fixture()).find((x) => x.step === "seer")!;
    expect(phantom.phantom).toBe(true);
    expect(phantom.call).toBe(active.call);
    s.phase = "night";
    s.nightStep = "seer";
    s = cmd(s, { type: "NIGHT_ACTION", step: "seer", target: "4" });
    expect(s.nightDraft.seerTarget).toBeNull();
    expect(
      getNightSchedule(s).some((x) => (x.step as string) === "hunter"),
    ).toBe(false);
  });
});
describe("Todesketten und Abstimmungen", () => {
  it("R11 – Liebestod aktiviert Jäger, Schuss und keine Wiederholung", () => {
    let s = fixture();
    s.lovers = ["4", "2"];
    startResolution(s, "night", { "4": ["wolf_attack"] }, "dayDiscussion");
    expect(s.resolution!.deaths).toEqual(["4", "2"]);
    s = cmd(s, { type: "ANNOUNCE" });
    s = cmd(s, { type: "HUNTER", target: "5" });
    expect(s.players[5].alive).toBe(false);
    expect(s.hunterUsed).toEqual(["2"]);
    expect(s.resolution!.hunters).toEqual([]);
    expect(() => cmd(s, { type: "HUNTER", target: "6" })).toThrow();
  });
  it("Schuss löst zusätzliche Liebesschließung aus", () => {
    let s = fixture();
    s.lovers = ["4", "5"];
    startResolution(s, "day", { "2": ["day_vote"] }, "nightIntro");
    s = cmd(s, { type: "ANNOUNCE" });
    s = cmd(s, { type: "HUNTER", target: "4" });
    expect(s.resolution!.deaths).toEqual(["2", "4", "5"]);
  });
  it("R12 – gleichzeitige Primäropfer nicht wählbar", () => {
    const s = fixture();
    startResolution(
      s,
      "night",
      { "2": ["wolf_attack"], "4": ["witch_poison"] },
      "dayDiscussion",
    );
    expect(getLegalTargets(s, "hunter", "2").map((p) => p.id)).not.toContain(
      "4",
    );
    s.resolution!.announced = true;
    expect(() => advanceResolution(s, "4")).toThrow();
  });
  it("R13 – nur führende Kandidaten, Bürgermeister darf sich selbst wählen", () => {
    let s = fixture();
    s.phase = "dayDiscussion";
    s.mayorId = "0";
    s = cmd(s, { type: "START_VOTE" });
    const votes = {
      "0": "1",
      "1": "0",
      "2": "0",
      "3": "0",
      "4": "1",
      "5": "1",
      "6": "2",
      "7": null,
    };
    const r = resolveVote(votes, s);
    expect(r.leaders.sort()).toEqual(["0", "1"]);
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: votes });
    expect(s.phase).toBe("mayorDecision");
    expect(() => cmd(s, { type: "MAYOR_DECISION", target: "2" })).toThrow();
    s = cmd(s, { type: "MAYOR_DECISION", target: "0" });
    expect(s.players[0].deathRecord?.causes).toContain("day_vote");
  });
  it("R14 – einmalige Stichwahl und erneuter Gleichstand ohne Opfer", () => {
    let s = fixture();
    s.phase = "dayDiscussion";
    s = cmd(s, { type: "START_VOTE" });
    const votes = {
      "0": "1",
      "1": "0",
      "2": "0",
      "3": "0",
      "4": "1",
      "5": "1",
      "6": null,
      "7": null,
    };
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: votes });
    expect(s.vote!.runoff).toBe(true);
    expect(s.vote!.candidates.sort()).toEqual(["0", "1"]);
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: votes });
    expect(s.resolution!.deaths).toEqual([]);
    expect(finish(s).phase).toBe("nightIntro");
  });
  it("Tote stimmen nicht, alle müssen erfasst sein, Enthaltungen töten nicht", () => {
    let s = fixture();
    liveOnly(s, ["0", "1", "2"]);
    s.phase = "dayDiscussion";
    s = cmd(s, { type: "START_VOTE" });
    expect(() =>
      resolveVote({ "0": null, "1": null, "2": null, "3": null }, s),
    ).toThrow();
    expect(() => resolveVote({ "0": null }, s)).toThrow();
    s = cmd(s, {
      type: "SUBMIT_VOTES",
      ballots: { "0": null, "1": null, "2": null },
    });
    expect(s.resolution!.deaths).toEqual([]);
  });
  it("Bürgermeisterwahl mit Selbstwahl, eine Stichwahl, dann vakant", () => {
    let s = fixture();
    s.phase = "nightIntro";
    s = cmd(s, { type: "ELECT_MAYOR" });
    const votes = Object.fromEntries(s.players.map((p) => [p.id, p.id]));
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: votes });
    expect(s.vote!.runoff).toBe(true);
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: votes });
    expect(s.mayorId).toBeNull();
    expect(s.phase).toBe("nightIntro");
  });
  it("Nachfolge erst nach Todesauflösung, Verzicht möglich", () => {
    let s = fixture();
    s.mayorId = "4";
    startResolution(s, "night", { "4": ["wolf_attack"] }, "dayDiscussion");
    s = finish(s);
    expect(s.phase).toBe("succession");
    s = cmd(s, { type: "SUCCESSOR", target: null });
    expect(s.phase).toBe("dayDiscussion");
    expect(s.mayorId).toBeNull();
  });
});
describe("Siegprioritäten S01–S12", () => {
  it("S01/S12 – direkte Jesterabwahl gewinnt, sogar wenn alle sterben", () => {
    for (const all of [false, true]) {
      const s = fixture(["werewolf", "jester", "hunter"]);
      if (all) {
        liveOnly(s, ["1", "4"]);
        s.lovers = ["1", "4"];
        s.config.cupidMode = "linked";
      }
      startResolution(s, "day", { "1": ["day_vote"] }, "nightIntro");
      expect(finish(s).result?.kind).toBe("jester");
    }
  });
  it.each([
    "witch_poison",
    "hunter_shot",
    "heartbreak",
    "moderator_correction",
  ] as const)("S02 – %s löst keinen Jestersieg aus", (cause) => {
    const s = fixture(["werewolf", "jester", "hunter"]);
    startResolution(s, "night", { "1": [cause] }, "dayDiscussion");
    expect(finish(s).result?.kind).not.toBe("jester");
  });
  it("S03 – Jester im eigenen Paar verliert Soloziel", () => {
    const s = fixture(["werewolf", "jester", "hunter"]);
    s.lovers = ["1", "4"];
    expect(pairTeam(s)).toBe(true);
    startResolution(s, "day", { "1": ["day_vote"] }, "nightIntro");
    expect(s.players[4].alive).toBe(false);
    expect(finish(s).result?.kind).not.toBe("jester");
  });
  it("S04 – nur gemischtes Paar gewinnt vor Wölfen", () => {
    const s = liveOnly(fixture(), ["0", "4"]);
    s.lovers = ["0", "4"];
    expect(evaluateVictory(s)?.kind).toBe("lovers");
  });
  it("S05 – neutraler Jester verhindert Dorfsieg nicht", () => {
    const s = liveOnly(fixture(["werewolf", "jester", "hunter"]), ["1", "4"]);
    expect(evaluateVictory(s)?.kind).toBe("village");
    expect(evaluateVictory(s)?.winners).not.toContain("1");
  });
  it("S06 – eigenständiges Jester-Dorf-Paar verhindert verfrühten Dorfsieg", () => {
    const s = liveOnly(fixture(["werewolf", "jester", "hunter"]), [
      "1",
      "4",
      "5",
    ]);
    s.lovers = ["1", "4"];
    expect(evaluateVictory(s)).toBeNull();
  });
  it("S07 – Gleichzahl 1 Wolf und 1 Hexe ist kein Sieg", () => {
    const s = liveOnly(fixture(), ["0", "1"]);
    expect(evaluateVictory(s)).toBeNull();
  });
  it("S08 – beide letzten Spieler sterben, unentschieden", () => {
    const s = liveOnly(fixture(), ["0", "1"]);
    startResolution(
      s,
      "night",
      { "0": ["witch_poison"], "1": ["wolf_attack"] },
      "dayDiscussion",
    );
    expect(finish(s).result?.kind).toBe("draw");
  });
  it("S09 – nur neutraler Jester überlebt, unentschieden", () =>
    expect(
      evaluateVictory(liveOnly(fixture(["werewolf", "jester"]), ["1"]))?.kind,
    ).toBe("draw"));
  it("S10 – normale Wölfe gewinnen einschließlich verstorbener Teammitglieder", () => {
    const s = liveOnly(fixture(["werewolf", "werewolf"]), ["0"]);
    const r = evaluateVictory(s);
    expect(r?.kind).toBe("wolves");
    expect(r?.winners).toEqual(["0", "1"]);
  });
  it("S11 – Sieg wartet auf Jäger und dessen letztes Opfer", () => {
    let s = liveOnly(fixture(), ["0", "2"]);
    startResolution(s, "night", { "2": ["wolf_attack"] }, "dayDiscussion");
    expect(() => evaluateVictory(s)).toThrow();
    s = cmd(s, { type: "ANNOUNCE" });
    s = cmd(s, { type: "HUNTER", target: "0" });
    s = cmd(s, { type: "FINISH_RESOLUTION" });
    expect(s.result?.kind).toBe("draw");
  });
  it("Todesursachen bleiben als Menge erhalten", () => {
    const s = fixture();
    startResolution(
      s,
      "day",
      { "4": ["day_vote", "witch_poison"] },
      "nightIntro",
    );
    applyDeaths(s, { "4": ["heartbreak"] });
    expect(s.resolution!.deaths).toEqual(["4"]);
    expect(s.players[4].deathRecord!.causes).toEqual([
      "day_vote",
      "witch_poison",
      "heartbreak",
    ]);
  });
});
describe("Stabilität und Speicherung", () => {
  it("T01 – Reload nach Auslosung und Ressourcenwahl und offenem Jäger", () => {
    // Beim Laden kommen nur die ausgeschriebenen Hausregeln dazu.
    const { config: rules } = parseGame(
      JSON.stringify(createGame(cfg(), seededRandom(70))),
    );
    const d = createGame(rules, seededRandom(70));
    expect(parseGame(JSON.stringify(d))).toEqual(d);
    let s = fixture(["werewolf", "werewolf", "hunter", "witch"]);
    s.config = parseGame(JSON.stringify({ ...s, config: cfg() })).config;
    s.phase = "night";
    s.nightStep = "witch";
    s.nightDraft.wolfTarget = "2";
    s = cmd(s, { type: "NIGHT_ACTION", step: "witch", poisonTarget: "4" });
    expect(parseGame(JSON.stringify(s))).toEqual(s);
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(parseGame(JSON.stringify(s))).toEqual(s);
    expect(s.resolution!.hunters).toEqual(["2"]);
  });
  it("T02 – dieselbe actionId hat genau eine Wirkung", () => {
    const s = fixture();
    s.nightDraft.poisonTarget = "4";
    const c = {
      type: "CONFIRM_NIGHT" as const,
      revision: s.revision,
      actionId: "fixed",
    };
    const next = reduceCommand(s, c);
    expect(reduceCommand(next, c)).toBe(next);
    expect(() => reduceCommand(next, { ...c, actionId: "other" })).toThrow(
      "inzwischen",
    );
  });
  it("T03 – Undo bis zum Wolfsziel verwirft Hexenentscheidung und Ressourcen", () => {
    let s = fixture();
    s.phase = "night";
    s.nightStep = "werewolf";
    s = cmd(s, { type: "NIGHT_ACTION", step: "werewolf", target: "4" });
    s = cmd(s, {
      type: "NIGHT_ACTION",
      step: "witch",
      heal: true,
      poisonTarget: "0",
    });
    s = cmd(s, { type: "UNDO" });
    expect(s.phase).toBe("night");
    expect(s.nightStep).toBe("witch");
    expect(s.nightDraft.heal).toBe(false);
    s = cmd(s, { type: "UNDO" });
    expect(s.nightStep).toBe("werewolf");
    s = cmd(s, { type: "NIGHT_ACTION", step: "werewolf", target: "5" });
    expect(s.nightStep).toBe("witch");
    expect(s.nightDraft.heal).toBe(false);
    expect(s.nightDraft.poisonTarget).toBeNull();
    expect(s.potions).toEqual({ heal: true, poison: true });
  });
  it("T04 – öffentliches Modell hat keine Geheimobjekte", () => {
    const s = fixture();
    s.lovers = ["0", "4"];
    s.nightDraft.wolfTarget = "4";
    s.phase = "night";
    s.nightStep = "seer";
    const v = toPublicView(s);
    expect(Object.keys(v).sort()).toEqual(
      [
        "day",
        "deaths",
        "lastVote",
        "morning",
        "nightCall",
        "phase",
        "players",
        "round",
        "timer",
      ].sort(),
    );
    expect(JSON.stringify(v)).not.toMatch(
      /initialRole|nightDraft|lovers|omittedRole|potions|reserveCards|werewolf/,
    );
    expect(v.players[0]).toEqual({
      id: "0",
      name: "Anna",
      alive: true,
      mayor: false,
    });
  });
  it("T06 – beschädigtes JSON und ungültige Referenzen abweisen", () => {
    expect(() => parseGame("{")).toThrow();
    const s = createGame(cfg(), seededRandom(1));
    s.lovers = ["missing", "missing"];
    expect(() => parseGame(JSON.stringify(s))).toThrow();
  });
  it("T06 – veraltete Revision und voller Speicher werden sichtbar abgewiesen", () => {
    const s = createGame(cfg(), seededRandom(1));
    const data = new Map([
      [STORAGE_KEY, JSON.stringify({ ...s, revision: 2 })],
    ]);
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        getItem: (key: string) => data.get(key),
        setItem: () => {
          throw Error("QuotaExceeded");
        },
      },
      configurable: true,
    });
    expect(() => saveGame(s, s)).toThrow("anderer Tab");
    data.set(STORAGE_KEY, JSON.stringify(s));
    expect(() => saveGame(s, s)).toThrow("voll");
  });
  it("Timer speichert Ablaufzeit, Pause und zusätzliche Minute", () => {
    let s = fixture();
    s.phase = "dayDiscussion";
    s = cmd(s, { type: "TIMER", operation: "start", now: 1000 });
    expect(s.timer.endsAt).toBe(241000);
    s = cmd(s, { type: "TIMER", operation: "pause", now: 61000 });
    expect(s.timer).toEqual({ remaining: 180, endsAt: null });
    s = cmd(s, { type: "TIMER", operation: "add", now: 61000 });
    expect(s.timer.remaining).toBe(240);
  });
  it("Reducer ist unveränderlich und falsche Phasen werden blockiert", () => {
    const s = fixture();
    const before = structuredClone(s);
    cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s).toEqual(before);
    expect(() => cmd(s, { type: "START_VOTE" })).toThrow("Phase");
  });
});

describe("Neue Hausregeln", () => {
  function dayVote(s: GameState) {
    s.phase = "dayDiscussion";
    return cmd(s, { type: "START_VOTE" });
  }
  it("Bürgermeister mit doppelter Stimme: kein Stichentscheid, sondern Stichwahl", () => {
    let s = fixture();
    s.config.mayorVote = "double";
    s.mayorId = "7";
    s = dayVote(s);
    const votes = {
      "0": "1",
      "1": "0",
      "2": "0",
      "3": "1",
      "4": null,
      "5": null,
      "6": null,
      "7": "1",
    };
    expect(resolveVote(votes, s).counts).toEqual({ "0": 2, "1": 4 });
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: { ...votes, "7": null } });
    expect(s.phase).toBe("dayVote");
    expect(s.vote!.runoff).toBe(true);
  });
  it("Schnellzählung: Gleichstand mit Bürgermeister, zu viele Stimmen abgewiesen", () => {
    let s = fixture();
    s.mayorId = "7";
    s = dayVote(s);
    expect(() =>
      cmd(s, { type: "SUBMIT_COUNTS", counts: { "0": 5, "1": 4 } }),
    ).toThrow("nur 8 Stimmen");
    expect(() =>
      cmd(s, { type: "SUBMIT_COUNTS", counts: { "0": -1 } }),
    ).toThrow();
    s = cmd(s, { type: "SUBMIT_COUNTS", counts: { "0": 3, "1": 3, "2": 1 } });
    expect(s.phase).toBe("mayorDecision");
    expect(s.lastVote).toContainEqual({ name: "Anna", count: 3 });
    s = cmd(s, { type: "MAYOR_DECISION", target: "1" });
    expect(s.players[1].alive).toBe(false);
  });
  it("Schnellzählung mit doppelter Bürgermeisterstimme entscheidet", () => {
    let s = fixture();
    s.config.mayorVote = "double";
    s.mayorId = "7";
    s = dayVote(s);
    expect(() =>
      cmd(s, { type: "SUBMIT_COUNTS", counts: { "0": 3 }, mayorChoice: "7" }),
    ).toThrow("Bürgermeisterstimme");
    s = cmd(s, {
      type: "SUBMIT_COUNTS",
      counts: { "0": 3, "1": 3 },
      mayorChoice: "1",
    });
    expect(s.players[1].alive).toBe(false);
  });
  it("Wölfe gewinnen vorzeitig nur, wenn das Dorf nichts mehr drehen kann", () => {
    const s = liveOnly(
      fixture([
        "werewolf",
        "werewolf",
        "villager",
        "villager",
        "witch",
        "hunter",
      ]),
      ["0", "1", "2", "3"],
    );
    expect(evaluateVictory(s)).toBeNull();
    s.config.wolfWin = "early";
    expect(evaluateVictory(s)?.kind).toBe("wolves");
    expect(evaluateVictory(s)?.winners.sort()).toEqual(["0", "1"]);
    s.mayorId = "2";
    expect(evaluateVictory(s)).toBeNull();
    s.config.mayorVote = "double";
    expect(evaluateVictory(s)).toBeNull();
    s.mayorId = "0";
    expect(evaluateVictory(s)?.kind).toBe("wolves");
    s.mayorId = null;
    liveOnly(s, ["0", "1", "2", "4"]);
    expect(evaluateVictory(s)).toBeNull();
    s.potions.poison = false;
    expect(evaluateVictory(s)?.kind).toBe("wolves");
    liveOnly(s, ["0", "1", "2", "5"]);
    expect(evaluateVictory(s)).toBeNull();
    s.hunterUsed.push("5");
    expect(evaluateVictory(s)?.kind).toBe("wolves");
    liveOnly(s, ["0", "2", "3"]);
    expect(evaluateVictory(s)).toBeNull();
  });
  it("Vorzeitiger Wolfssieg wartet bei gemischtem Liebespaar", () => {
    const s = liveOnly(fixture(["werewolf", "villager", "villager"]), [
      "0",
      "1",
    ]);
    s.config.wolfWin = "early";
    s.config.cupidMode = "linked";
    s.lovers = ["0", "2"];
    expect(evaluateVictory(s)?.kind).toBe("wolves");
    liveOnly(s, ["0", "2"]);
    expect(evaluateVictory(s)?.kind).toBe("draw");
  });
  it("Verbundenes gemischtes Paar als letzte zwei endet unentschieden", () => {
    const s = liveOnly(fixture(["werewolf", "villager", "villager"]), [
      "0",
      "1",
    ]);
    s.config.cupidMode = "linked";
    s.lovers = ["0", "1"];
    expect(evaluateVictory(s)).toMatchObject({ kind: "draw", winners: [] });
    s.config.cupidMode = "mixed";
    expect(evaluateVictory(s)?.kind).toBe("lovers");
  });
  it("Amor darf sich je nach Hausregel selbst wählen", () => {
    const s = fixture(["werewolf", "cupid"]);
    expect(getLegalTargets(s, "cupid").map((p) => p.id)).toContain("1");
    s.config.cupidSelf = false;
    expect(getLegalTargets(s, "cupid").map((p) => p.id)).not.toContain("1");
    s.phase = "night";
    s.round = 1;
    s.nightStep = "cupid";
    expect(() =>
      cmd(s, {
        type: "NIGHT_ACTION",
        step: "cupid",
        target: "1",
        secondTarget: "2",
      }),
    ).toThrow();
  });
  it("Diskussion ohne Timer ist gültig, krumme Zeiten nicht", () => {
    expect(validateSetup(cfg({ discussionSeconds: 0 })).errors).toEqual([]);
    expect(
      validateSetup(cfg({ discussionSeconds: 30 })).errors.join(),
    ).toContain("ohne Timer");
  });
  it("Alte Spielstände ohne neue Felder werden mit Standardwerten geladen", () => {
    const s = createGame(cfg(), seededRandom(3)) as unknown as Record<
      string,
      unknown
    >;
    const old = structuredClone(s) as Record<string, Record<string, unknown>>;
    for (const key of ["mayorVote", "wolfWin", "cupidSelf"])
      delete old.config[key];
    for (const key of ["elderHit", "idiotRevealed", "ravenMark", "bearGrowl"])
      delete (old as Record<string, unknown>)[key];
    delete old.nightDraft.ravenTarget;
    const loaded = parseGame(JSON.stringify(old));
    expect(loaded.config.mayorVote).toBe("tiebreak");
    expect(loaded.config.wolfWin).toBe("last");
    expect(loaded.config.cupidSelf).toBe(true);
    expect(loaded.elderHit).toBe(false);
    expect(loaded.nightDraft.ravenTarget).toBeNull();
  });
});
describe("Neue Rollen", () => {
  it("Dorfältester übersteht den ersten echten Wolfsangriff still", () => {
    let s = fixture(["werewolf", "witch", "elder", "bodyguard"]);
    s.nightDraft = { ...emptyNight(), wolfTarget: "2", guardTarget: "2" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.elderHit).toBe(false);
    s = finish(s);
    s.phase = "nightReview";
    s.nightDraft = { ...emptyNight(), wolfTarget: "2" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.resolution!.deaths).toEqual([]);
    expect(s.elderHit).toBe(true);
    s = finish(s);
    s.phase = "nightReview";
    s.nightDraft = { ...emptyNight(), wolfTarget: "2" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.resolution!.deaths).toEqual(["2"]);
  });
  it("Gift tötet den Dorfältesten sofort", () => {
    const s = fixture(["werewolf", "witch", "elder"]);
    expect(
      resolveNight({ ...emptyNight(), poisonTarget: "2" }, s).deaths,
    ).toEqual({ "2": ["witch_poison"] });
  });
  it("Dorfdepp überlebt die erste Abwahl, verliert die Stimme und das Amt", () => {
    let s = fixture(["werewolf", "idiot"]);
    s.mayorId = "1";
    s.phase = "dayDiscussion";
    s = cmd(s, { type: "START_VOTE" });
    const all = (target: string | null) =>
      Object.fromEntries(
        s.players
          .filter((p) => p.alive && p.id !== s.idiotRevealed)
          .map((p) => [p.id, p.id === target ? "0" : target]),
      );
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: all("1") });
    expect(s.players[1].alive).toBe(true);
    expect(s.idiotRevealed).toBe("1");
    expect(s.resolution!.spared).toBe("1");
    expect(toPublicView(s).morning.spared).toBe("Ben");
    expect(toPublicView(s).players[1]).toMatchObject({ silenced: true });
    s = finish(s);
    expect(s.phase).toBe("succession");
    expect(getLegalTargets(s, "successor").map((p) => p.id)).not.toContain("1");
    s = cmd(s, { type: "SUCCESSOR", target: "2" });
    s.phase = "dayDiscussion";
    s = cmd(s, { type: "START_VOTE" });
    expect(() => resolveVote({ ...all(null), "1": null }, s)).toThrow();
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: all("1") });
    expect(s.players[1].alive).toBe(false);
  });
  it("Bärenführer: Bär brummt bei lebendem Wolf als Nachbar", () => {
    let s = fixture(["villager", "bearTamer", "villager", "werewolf"]);
    s.nightDraft = emptyNight();
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.bearGrowl).toBe(false);
    expect(toPublicView(s).morning.bearGrowl).toBe(false);
    s = finish(s);
    s.phase = "nightReview";
    s.nightDraft = { ...emptyNight(), wolfTarget: "2" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.bearGrowl).toBe(true);
    expect(toPublicView(s).morning.bearGrowl).toBe(true);
    s = finish(s);
    s.phase = "nightIntro";
    s = cmd(s, { type: "BEGIN_NIGHT" });
    expect(s.bearGrowl).toBeNull();
  });
  it("Rabe markiert nachts, zwei Zusatzstimmen nur in der ersten Runde", () => {
    let s = fixture(["werewolf", "raven"]);
    s.round = 2;
    s.phase = "night";
    s.nightStep = "raven";
    expect(getNightSchedule(s).at(-1)?.step).toBe("raven");
    expect(() =>
      cmd(s, { type: "NIGHT_ACTION", step: "raven", target: "1" }),
    ).toThrow();
    s = cmd(s, { type: "NIGHT_ACTION", step: "raven", target: "3" });
    expect(s.phase).toBe("nightReview");
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.ravenMark).toBe("3");
    expect(toPublicView(s).morning.ravenMark).toBe("David");
    s = finish(s);
    s = cmd(s, { type: "START_VOTE" });
    const votes = Object.fromEntries(
      s.players.map((p) => [p.id, p.id === "0" ? "1" : "0"]),
    );
    votes["0"] = "3";
    votes["1"] = "3";
    votes["2"] = "3";
    votes["4"] = "3";
    // Anna 4 Stimmen, David 4 + 2 vom Raben
    expect(resolveVote(votes, s).counts).toEqual({ "0": 4, "3": 6 });
    s = cmd(s, { type: "SUBMIT_VOTES", ballots: votes });
    expect(s.players[3].alive).toBe(false);
    expect(s.ravenMark).toBeNull();
  });
  it("Die letzte Auflösung bleibt als öffentliche Meldung erhalten", () => {
    let s = fixture();
    s.nightDraft = { ...emptyNight(), wolfTarget: "4" };
    s = finish(cmd(s, { type: "CONFIRM_NIGHT" }));
    expect(s.news).toEqual({
      round: 1,
      source: "night",
      deaths: ["4"],
      spared: null,
    });
    expect(parseGame(JSON.stringify(s)).news?.deaths).toEqual(["4"]);
  });
  it("Rabenmarke auf ein Nachtopfer verfällt", () => {
    let s = fixture(["werewolf", "raven"]);
    s.nightDraft = { ...emptyNight(), wolfTarget: "3", ravenTarget: "3" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.ravenMark).toBeNull();
  });
});
describe("Weitere Rollen", () => {
  const night = (s: GameState, step: GameState["nightStep"], round = 1) => {
    s.phase = "night";
    s.round = round;
    s.nightStep = step;
    return s;
  };
  it("Sonderwölfe zählen als Wölfe, Schwestern belegen zwei Karten", () => {
    const c = cfg({
      wolfCount: 2,
      specialRoles: ["urwolf", "sister", "seer"],
      omitOneSpecial: false,
    });
    expect(validateSetup(c).errors).toEqual([]);
    for (let seed = 0; seed < 50; seed++) {
      const d = createDeal(c, seededRandom(seed));
      expect(d.cards.filter((r) => r === "werewolf")).toHaveLength(1);
      expect(d.cards.filter((r) => r === "urwolf")).toHaveLength(1);
      expect(d.cards.filter((r) => r === "sister")).toHaveLength(2);
      expect(d.cards).toHaveLength(8);
    }
    expect(
      validateSetup(
        cfg({
          wolfCount: 1,
          specialRoles: ["urwolf", "bigBadWolf"],
          omitOneSpecial: false,
        }),
      ).errors.join(),
    ).toContain("zählen als Wölfe");
  });
  it("Der Dieb bekommt nie einen Sonderwolf in die Reserve", () => {
    for (let seed = 0; seed < 120; seed++) {
      const d = createDeal(
        cfg({
          wolfCount: 2,
          specialRoles: ["thief", "whiteWolf", "fox", "sister"],
          omitOneSpecial: false,
        }),
        seededRandom(seed),
      );
      expect(d.reserveCards).not.toContain("whiteWolf");
      expect(d.cards).toContain("whiteWolf");
      expect(d.cards).toHaveLength(8);
    }
  });
  it("Urwolf infiziert statt zu töten, das Opfer gehört dann zum Rudel", () => {
    let s = night(fixture(["werewolf", "urwolf", "seer", "witch"]), "werewolf");
    expect(getNightSchedule(s).map((x) => x.step)).toEqual([
      "seer",
      "werewolf",
      "urwolf",
      "witch",
    ]);
    s = cmd(s, { type: "NIGHT_ACTION", step: "werewolf", target: "2" });
    expect(s.nightStep).toBe("urwolf");
    s = cmd(s, { type: "NIGHT_ACTION", step: "urwolf", infect: true });
    expect(witchInformation(s).wolfTarget).toBeNull();
    s = cmd(s, { type: "NIGHT_ACTION", step: "witch" });
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.resolution!.deaths).toEqual([]);
    expect(s.converted).toEqual(["2"]);
    expect(s.newlyConverted).toEqual(["2"]);
    expect(seerInformation(s, "2")).toBe("Seherin, inzwischen ein Werwolf");
    s.config.seerMode = "binary";
    expect(seerInformation(s, "2")).toBe("Werwolf");
    expect(getLegalTargets(s, "werewolf").map((p) => p.id)).not.toContain("2");
    s = finish(s);
    s.phase = "nightIntro";
    s = cmd(s, { type: "BEGIN_NIGHT" });
    expect(s.newlyConverted).toEqual([]);
    const urwolf = getNightSchedule(s).find((x) => x.step === "urwolf")!;
    expect(urwolf.phantom).toBe(true);
  });
  it("Der Leibwächter verhindert die Infektion", () => {
    const s = fixture(["werewolf", "urwolf", "bodyguard"]);
    const r = resolveNight(
      { ...emptyNight(), wolfTarget: "3", infect: true, guardTarget: "3" },
      s,
    );
    expect(r.converted).toBeNull();
    expect(r.infectUsed).toBe(true);
    expect(r.deaths).toEqual({});
  });
  it("Großer böser Wolf reißt ein zweites Opfer, bis ein Wolf gestorben ist", () => {
    let s = night(fixture(["werewolf", "bigBadWolf", "witch"]), "werewolf");
    s = cmd(s, { type: "NIGHT_ACTION", step: "werewolf", target: "3" });
    expect(s.nightStep).toBe("bigBadWolf");
    expect(() =>
      cmd(s, { type: "NIGHT_ACTION", step: "bigBadWolf", target: "0" }),
    ).toThrow();
    s = cmd(s, { type: "NIGHT_ACTION", step: "bigBadWolf", target: "4" });
    s = cmd(s, { type: "NIGHT_ACTION", step: "witch" });
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.resolution!.deaths.sort()).toEqual(["3", "4"]);
    s = finish(s);
    liveOnly(
      s,
      s.players.filter((p) => p.id !== "0" && p.alive).map((p) => p.id),
    );
    expect(
      getNightSchedule(s).find((x) => x.step === "bigBadWolf")?.phantom,
    ).toBe(true);
  });
  it("Weißer Werwolf: jede zweite Nacht ein Wolf als Ziel, Sieg nur allein", () => {
    const s = fixture(["werewolf", "whiteWolf", "villager", "villager"]);
    s.round = 1;
    expect(getNightSchedule(s).some((x) => x.step === "whiteWolf")).toBe(false);
    s.round = 2;
    expect(getNightSchedule(s).some((x) => x.step === "whiteWolf")).toBe(true);
    expect(getLegalTargets(s, "whiteWolf").map((p) => p.id)).toEqual(["0"]);
    expect(getLegalTargets(s, "werewolf").map((p) => p.id)).not.toContain("1");
    liveOnly(s, ["0", "1"]);
    expect(evaluateVictory(s)).toBeNull();
    s.config.wolfWin = "early";
    expect(evaluateVictory(s)).toBeNull();
    liveOnly(s, ["1"]);
    expect(evaluateVictory(s)).toMatchObject({ kind: "white", winners: ["1"] });
    liveOnly(s, ["1", "2"]);
    expect(evaluateVictory(s)).toBeNull();
    liveOnly(s, ["2", "3"]);
    expect(evaluateVictory(s)?.kind).toBe("village");
  });
  it("Wildes Kind wird zum Wolf, wenn sein Vorbild stirbt", () => {
    let s = night(fixture(["werewolf", "wildChild", "seer"]), "wildChild");
    expect(() =>
      cmd(s, { type: "NIGHT_ACTION", step: "wildChild", target: "1" }),
    ).toThrow();
    s = cmd(s, { type: "NIGHT_ACTION", step: "wildChild", target: "2" });
    expect(s.wildModel).toBe("2");
    s.phase = "nightReview";
    s.nightDraft = { ...emptyNight(), wolfTarget: "2" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect(s.converted).toEqual(["1"]);
    expect(s.newlyConverted).toEqual(["1"]);
    expect(getLegalTargets(s, "werewolf").map((p) => p.id)).not.toContain("1");
  });
  it("Schwestern erwachen in der ersten Nacht, zwei Karten sind gültig", () => {
    const s = fixture(["werewolf", "sister", "sister", "seer"]);
    s.config.specialRoles = ["sister", "seer"];
    s.round = 1;
    const item = getNightSchedule(s).find((x) => x.step === "sisters")!;
    expect(item.phantom).toBe(false);
    s.round = 2;
    expect(getNightSchedule(s).some((x) => x.step === "sisters")).toBe(false);
    s.config.wolfCount = 1;
    s.config.omitOneSpecial = false;
    s.omittedRole = null;
    expect(() => parseGame(JSON.stringify(s))).not.toThrow();
  });
  it("Fuchs findet Wölfe unter Nachbarn und verliert sonst seine Spürnase", () => {
    let s = night(
      fixture(["villager", "fox", "villager", "villager", "werewolf"]),
      "fox",
      2,
    );
    expect(foxInformation(s, "3")).toBe(true);
    expect(foxInformation(s, "1")).toBe(false);
    s = cmd(s, { type: "NIGHT_ACTION", step: "fox", target: "3" });
    expect(s.foxPower).toBe(true);
    s = night(s, "fox", 3);
    s = cmd(s, { type: "NIGHT_ACTION", step: "fox", target: "0" });
    expect(s.foxPower).toBe(false);
    expect(getNightSchedule(s).find((x) => x.step === "fox")?.phantom).toBe(
      true,
    );
  });
  it("Sündenbock stirbt bei Gleichstand statt Stichwahl oder Stichentscheid", () => {
    let s = fixture(["werewolf", "scapegoat"]);
    s.mayorId = "7";
    s.phase = "dayDiscussion";
    s = cmd(s, { type: "START_VOTE" });
    s = cmd(s, { type: "SUBMIT_COUNTS", counts: { "0": 3, "2": 3 } });
    expect(s.phase).toBe("resolution");
    expect(s.resolution!.deaths).toEqual(["1"]);
    expect(s.eventLog.at(-1)!.text).toContain("Sündenbock");
  });
});

describe("Seherin, Einzelgänger und besondere Dorfrollen", () => {
  const night = (s: GameState, step: GameState["nightStep"], round = 1) => {
    s.phase = "night";
    s.round = round;
    s.nightStep = step;
    return s;
  };
  /** Bestätigt die Nacht mit genau diesen Entscheidungen. */
  const resolve = (
    s: GameState,
    draft: Partial<GameState["nightDraft"]>,
    round = 1,
  ) => {
    s.phase = "nightReview";
    s.nightStep = null;
    s.round = round;
    s.nightDraft = { ...emptyNight(), ...draft };
    return cmd(s, { type: "CONFIRM_NIGHT" });
  };
  const vote = (s: GameState, target: string) =>
    finish(
      cmd(cmd(s, { type: "START_VOTE" }), {
        type: "SUBMIT_COUNTS",
        counts: { [target]: 3 },
      }),
    );

  it("Seherin gut/böse: Wölfe und Einzelgänger sind böse, das Dorf ist gut", () => {
    const s = fixture([
      "werewolf",
      "jester",
      "piper",
      "whiteWolf",
      "angel",
      "wolfHound",
      "wildChild",
      "villager",
    ]);
    s.config.seerMode = "alignment";
    const see = () => s.players.map((p) => seerInformation(s, p.id));
    expect(see()).toEqual([
      "Böse",
      "Böse",
      "Böse",
      "Böse",
      "Gut",
      "Gut",
      "Gut",
      "Gut",
    ]);
    // Wer zum Rudel übergelaufen ist, ist ab dann böse.
    s.converted = ["5", "6"];
    expect(see().slice(5, 7)).toEqual(["Böse", "Böse"]);
    s.config.seerMode = "binary";
    expect(seerInformation(s, "1")).toBe("kein Werwolf");
    expect(seerInformation(s, "3")).toBe("Werwolf");
    s.config.seerMode = "exact";
    expect(seerInformation(s, "1")).toBe("Jester");
  });

  it("Flötenspieler verzaubert zwei Neue und gewinnt, wenn alle verzaubert sind", () => {
    let s = night(fixture(["werewolf", "piper", "seer"]), "piper");
    expect(() =>
      cmd(s, {
        type: "NIGHT_ACTION",
        step: "piper",
        target: "1",
        secondTarget: "2",
      }),
    ).toThrow("nicht zulässig");
    expect(() =>
      cmd(s, {
        type: "NIGHT_ACTION",
        step: "piper",
        target: "2",
        secondTarget: "2",
      }),
    ).toThrow("zwei verschiedene");
    s = cmd(s, {
      type: "NIGHT_ACTION",
      step: "piper",
      target: "0",
      secondTarget: "2",
    });
    expect(s.charmed).toEqual(["0", "2"]);
    expect(s.nightStep).toBe("charmed");
    expect(getLegalTargets(s, "piper").map((p) => p.id)).toEqual([
      "3",
      "4",
      "5",
      "6",
      "7",
    ]);
    s = cmd(s, { type: "NIGHT_ACTION", step: "charmed" });
    expect(s.phase).toBe("nightReview");
    // Sind alle anderen Lebenden verzaubert, gewinnt er allein.
    liveOnly(s, ["0", "1", "2", "3"]);
    expect(evaluateVictory(s)).toBeNull();
    s.charmed.push("3");
    expect(evaluateVictory(s)).toMatchObject({ kind: "piper", winners: ["1"] });
    // Tot oder beim Rudel gewinnt er nicht mehr allein.
    s.converted = ["1"];
    expect(evaluateVictory(s)?.kind).not.toBe("piper");
  });
  it("Flötenspieler siegt auch, wenn der letzte Unverzauberte am Tag stirbt", () => {
    let s = fixture(["werewolf", "piper"]);
    liveOnly(s, ["0", "1", "2", "3"]);
    s.charmed = ["0", "2"];
    s.phase = "dayDiscussion";
    s = vote(s, "3");
    expect(s.result?.kind).toBe("piper");
  });
  it("Verliebter Flötenspieler: im eigenen Paar-Team zählt nur noch das Paar", () => {
    const s = night(fixture(["werewolf", "piper", "seer"]), "piper");
    s.config.specialRoles = ["piper", "cupid"];
    s.lovers = ["1", "2"];
    s.config.cupidMode = "mixed";
    expect(getNightSchedule(s).find((x) => x.step === "piper")!.phantom).toBe(
      true,
    );
    s.config.cupidMode = "linked";
    expect(getNightSchedule(s).find((x) => x.step === "piper")!.phantom).toBe(
      false,
    );
  });

  it("Ritter: der nächste Wolf im Uhrzeigersinn stirbt erst in der Nacht darauf", () => {
    let s = fixture([
      "werewolf",
      "villager",
      "villager",
      "knight",
      "villager",
      "werewolf",
    ]);
    s = resolve(s, { wolfTarget: "3" });
    expect(s.resolution!.deaths).toEqual(["3"]);
    expect(s.rustTarget).toBe("5");
    s = finish(s);
    expect(s.players[5].alive).toBe(true);
    // Weder Schutz noch Heiltrank halten den Rost auf.
    s = resolve(s, { guardTarget: "5" }, 2);
    expect(s.resolution!.deaths).toEqual(["5"]);
    expect(s.players[5].deathRecord!.causes).toEqual(["rust"]);
    expect(s.rustTarget).toBeNull();
  });
  it("Ritter: über das Ende der Runde hinweg, nicht bei Gift oder Abstimmung", () => {
    let s = fixture(["werewolf", "villager", "villager", "knight"]);
    s = resolve(s, { wolfTarget: "3" });
    expect(s.rustTarget).toBe("0");
    let p = fixture(["werewolf", "villager", "villager", "knight"]);
    p = resolve(p, { poisonTarget: "3" });
    expect(p.players[3].alive).toBe(false);
    expect(p.rustTarget).toBeNull();
    let d = fixture(["werewolf", "villager", "villager", "knight"]);
    d.phase = "dayDiscussion";
    d = vote(d, "3");
    expect(d.rustTarget).toBeNull();
  });
  it("Ritter: stirbt das Ziel schon am Tag, passiert nachts nichts mehr", () => {
    let s = fixture(["werewolf", "werewolf", "villager", "knight"]);
    s = finish(resolve(s, { wolfTarget: "3" }));
    expect(s.rustTarget).toBe("0");
    s = vote(s, "0");
    s = resolve(s, {}, 2);
    expect(s.resolution!.deaths).toEqual([]);
  });

  it("Wolfshund wählt seine Seite und jagt sofort mit", () => {
    let s = night(fixture(["werewolf", "wolfHound", "seer"]), "wolfHound");
    const order = getNightSchedule(s).map((x) => x.step);
    expect(order.indexOf("wolfHound")).toBeLessThan(order.indexOf("werewolf"));
    const village = cmd(s, {
      type: "NIGHT_ACTION",
      step: "wolfHound",
      join: false,
    });
    expect(village.converted).toEqual([]);
    expect(getLegalTargets(village, "werewolf").some((p) => p.id === "1")).toBe(
      true,
    );
    s = cmd(s, { type: "NIGHT_ACTION", step: "wolfHound", join: true });
    expect(s.converted).toEqual(["1"]);
    expect(getLegalTargets(s, "werewolf").some((p) => p.id === "1")).toBe(
      false,
    );
    liveOnly(s, ["1"]);
    expect(evaluateVictory(s)).toMatchObject({
      kind: "wolves",
      winners: ["0", "1"],
    });
    // In späteren Nächten wird er nicht mehr gefragt.
    s.round = 2;
    expect(getNightSchedule(s).some((x) => x.step === "wolfHound")).toBe(false);
  });

  it("Gaukler bekommt drei Karten, die sonst niemand hat", () => {
    const c = cfg({
      specialRoles: ["actor", "seer", "hunter", "witch"],
      omitOneSpecial: false,
    });
    for (let seed = 0; seed < 80; seed++) {
      const d = createDeal(c, seededRandom(seed));
      expect(new Set(d.actorCards).size).toBe(3);
      for (const r of d.actorCards) {
        expect(actorPowers).toContain(r);
        expect(c.specialRoles).not.toContain(r);
      }
    }
    expect(createDeal(cfg(), seededRandom(1)).actorCards).toEqual([]);
    expect(
      validateSetup(
        cfg({
          names: Array.from({ length: 14 }, (_, i) => `P${i}`),
          specialRoles: ["actor", ...actorPowers.slice(0, 6)],
          omitOneSpecial: false,
        }),
      ).errors.join(),
    ).toContain("Der Gaukler braucht 3 Karten");
  });
  it("Gaukler: jede Karte wirkt eine Nacht und ist danach weg", () => {
    let s = night(fixture(["werewolf", "actor", "seer"]), "actor");
    s.config.specialRoles = ["actor", "seer"];
    s.actorCards = ["bodyguard", "raven", "elder"];
    expect(() =>
      cmd(s, { type: "NIGHT_ACTION", step: "actor", card: "hunter" }),
    ).toThrow("nicht mehr");
    s = cmd(s, {
      type: "NIGHT_ACTION",
      step: "actor",
      card: "bodyguard",
      target: "4",
    });
    expect(s.actorCards).toEqual(["raven", "elder"]);
    expect(s.nightDraft.guardTarget).toBe("4");
    s = cmd(s, { type: "NIGHT_ACTION", step: "werewolf", target: "4" });
    s = finish(cmd(s, { type: "CONFIRM_NIGHT" }));
    expect(s.players[4].alive).toBe(true);
    s = vote(s, "7");
    s = cmd(s, { type: "BEGIN_NIGHT" });
    expect(s.actorRole).toBeNull();
    // Als Dorfältester übersteht er den Angriff dieser Nacht.
    s = night(s, "actor", 2);
    s = cmd(s, { type: "NIGHT_ACTION", step: "actor", card: "elder" });
    s = cmd(s, { type: "NIGHT_ACTION", step: "werewolf", target: "1" });
    s = finish(cmd(s, { type: "CONFIRM_NIGHT" }));
    expect(s.players[1].alive).toBe(true);
  });
  it("Gaukler als Jäger schießt, als Ritter hinterlässt er Rost, als Bärenführer brummt der Bär", () => {
    let h = fixture(["werewolf", "actor", "seer"]);
    h.actorRole = "hunter";
    h = cmd(resolve(h, { wolfTarget: "1" }), { type: "ANNOUNCE" });
    expect(h.resolution!.hunters).toEqual(["1"]);
    expect(() => parseGame(JSON.stringify(h))).not.toThrow();
    h = cmd(h, { type: "HUNTER", target: "0" });
    expect(h.players[0].alive).toBe(false);
    let k = fixture(["werewolf", "actor", "seer"]);
    k.actorRole = "knight";
    k = resolve(k, { wolfTarget: "1" });
    expect(k.rustTarget).toBe("0");
    let b = fixture(["werewolf", "actor", "seer"]);
    b.actorRole = "bearTamer";
    b = resolve(b, {});
    expect(b.bearGrowl).toBe(true);
  });

  it("Stotternder Richter: eine zweite Abstimmung, nur einmal, nicht am Tag vor Nacht 1", () => {
    let s = fixture(["werewolf", "judge", "seer"]);
    s.phase = "dayDiscussion";
    expect(canJudge(s)).toBe(false);
    s = vote(s, "7");
    expect(s.phase).toBe("nightIntro");
    expect(canJudge(s)).toBe(true);
    s = cmd(s, { type: "SECOND_VOTE" });
    expect(s.phase).toBe("dayVote");
    expect(s.vote!.candidates).not.toContain("7");
    s = finish(cmd(s, { type: "SUBMIT_COUNTS", counts: { "6": 3 } }));
    expect(s.players.filter((p) => !p.alive).map((p) => p.id)).toEqual([
      "6",
      "7",
    ]);
    expect(canJudge(s)).toBe(false);
    expect(() => cmd(s, { type: "SECOND_VOTE" })).toThrow("Richter");
    let early = fixture(["werewolf", "judge", "angel"]);
    early.round = 0;
    early.phase = "dayDiscussion";
    early = vote(early, "7");
    expect(canJudge(early)).toBe(false);
    let dead = fixture(["werewolf", "judge", "seer"]);
    dead.phase = "dayDiscussion";
    dead = vote(dead, "1");
    expect(canJudge(dead)).toBe(false);
  });

  it("Kleines Mädchen ist für die Wölfe ein ganz normales Ziel", () => {
    let s = fixture(["werewolf", "girl", "seer"]);
    expect(getLegalTargets(s, "werewolf").some((p) => p.id === "1")).toBe(true);
    s = resolve(s, { wolfTarget: "1" });
    expect(s.resolution!.deaths).toEqual(["1"]);
  });

  const angelGame = (mayorEnabled = false) => {
    let s = createGame(
      cfg({ specialRoles: ["angel"], omitOneSpecial: false, mayorEnabled }),
      seededRandom(3),
    );
    for (let i = 0; i < 8; i++) s = cmd(s, { type: "ACK_ROLE" });
    return s;
  };
  it("Engel: die Partie beginnt mit einem Tag, stirbt er da, gewinnt er allein", () => {
    let s = angelGame();
    const angel = s.players.find((p) => p.role === "angel")!.id;
    expect(s.phase).toBe("dayDiscussion");
    expect(s.round).toBe(0);
    expect(toPublicView(s).day).toBe(1);
    s = vote(s, angel);
    expect(s.result).toMatchObject({ kind: "angel", winners: [angel] });
  });
  it("Engel: Bürgermeisterwahl kommt vor dem ersten Tag", () => {
    let s = angelGame(true);
    expect(s.phase).toBe("mayorElection");
    s = cmd(s, {
      type: "SUBMIT_COUNTS",
      counts: { [s.players[0].id]: 5 },
    });
    expect(s.phase).toBe("dayDiscussion");
    expect(s.mayorId).toBe(s.players[0].id);
  });
  it("Engel: gewinnt in Nacht 1, danach ist er ein Dorfbewohner", () => {
    const start = angelGame();
    const angel = start.players.find((p) => p.role === "angel")!.id;
    const other = start.players.find((p) => p.role === "villager")!.id;
    let s = vote(start, other);
    expect(s.phase).toBe("nightIntro");
    const first = finish(resolve(structuredClone(s), { wolfTarget: angel }));
    expect(first.result).toMatchObject({ kind: "angel", winners: [angel] });
    s = finish(resolve(s, {}));
    expect(s.angelActive).toBe(false);
    expect(toPublicView(s).day).toBe(2);
    s = vote(s, angel);
    expect(s.result).toBeNull();
    s.players.forEach((p) => {
      if (p.role === "werewolf") p.alive = false;
    });
    expect(evaluateVictory(s)).toMatchObject({ kind: "village" });
    expect(evaluateVictory(s)!.winners).toContain(angel);
  });
  it("Engel und Dorfbewohner verliebt: kein eigenes Paar-Team, der Engel gewinnt trotzdem", () => {
    const s = fixture(["werewolf", "angel", "villager"]);
    s.config.cupidMode = "mixed";
    s.lovers = ["1", "2"];
    s.angelActive = true;
    expect(pairTeam(s)).toBe(false);
    expect(
      finish(resolve(structuredClone(s), { wolfTarget: "2" })).result,
    ).toMatchObject({ kind: "angel", winners: ["1"] });
    s.lovers = ["0", "1"];
    expect(pairTeam(s)).toBe(true);
  });
  it("Moderator-Korrektur lässt den Engel nicht gewinnen", () => {
    let s = angelGame();
    const angel = s.players.find((p) => p.role === "angel")!.id;
    s = cmd(s, { type: "CORRECT", target: angel, reason: "musste gehen" });
    expect(finish(s).result).toBeNull();
  });

  it("Nachtreihenfolge mit allen neuen Rollen", () => {
    const s = night(
      fixture([
        "werewolf",
        "piper",
        "wolfHound",
        "actor",
        "judge",
        "seer",
        "witch",
        "raven",
      ]),
      "wolfHound",
    );
    s.config.specialRoles = [
      "piper",
      "wolfHound",
      "actor",
      "judge",
      "seer",
      "witch",
      "raven",
    ];
    expect(getNightSchedule(s).map((x) => x.step)).toEqual([
      "wolfHound",
      "judge",
      "seer",
      "actor",
      "werewolf",
      "witch",
      "raven",
      "piper",
      "charmed",
    ]);
    s.round = 2;
    expect(getNightSchedule(s).map((x) => x.step)).toEqual([
      "seer",
      "actor",
      "werewolf",
      "witch",
      "raven",
      "piper",
      "charmed",
    ]);
  });
  it("Tote neue Rollen werden weiter zum Schein aufgerufen", () => {
    const s = night(fixture(["werewolf", "piper", "actor"]), "actor", 2);
    s.config.specialRoles = ["piper", "actor"];
    s.players[1].alive = s.players[2].alive = false;
    expect(
      getNightSchedule(s)
        .filter((x) => x.phantom)
        .map((x) => x.step),
    ).toEqual(["actor", "piper", "charmed"]);
  });
  it("Vorzeitiger Wolfssieg wartet auf Ritter, Flötenspieler, Gaukler und Rost", () => {
    const early = (role: Role, change?: (s: GameState) => void) => {
      const s = fixture(["werewolf", "werewolf", role, "villager"]);
      s.config.wolfWin = "early";
      s.config.mayorEnabled = false;
      liveOnly(s, ["0", "1", "2", "3"]);
      change?.(s);
      return evaluateVictory(s)?.kind ?? null;
    };
    expect(early("villager")).toBe("wolves");
    expect(early("girl")).toBe("wolves");
    expect(early("knight")).toBeNull();
    expect(early("piper")).toBeNull();
    expect(early("villager", (s) => (s.rustTarget = "0"))).toBeNull();
    expect(early("actor", (s) => (s.actorCards = ["hunter"]))).toBeNull();
    expect(early("actor", (s) => (s.actorCards = []))).toBe("wolves");
  });
  it("Alte Spielstände ohne die neuen Felder bleiben ladbar", () => {
    const s = JSON.parse(JSON.stringify(fixture()));
    for (const key of [
      "charmed",
      "rustTarget",
      "actorCards",
      "actorRole",
      "judgeUsed",
      "dayVotes",
      "angelActive",
    ])
      delete s[key];
    delete s.nightDraft.piperTargets;
    expect(parseGame(JSON.stringify(s))).toMatchObject({
      charmed: [],
      actorCards: [],
      judgeUsed: false,
      angelActive: false,
    });
  });
});

describe("Kartentexte", () => {
  const all = [...new Set<Role>(["werewolf", "villager", ...specials])];
  const text = (role: Role, c: Partial<Config>, cards?: Role[]) => {
    const t = roleCard(role, cfg(c), cards);
    return [t.description, t.goal, t.love ?? ""].join(" ");
  };
  it("nennen nie eine offene Hausregel und erwähnen nur Rollen, die mitspielen", () => {
    for (const seerMode of ["exact", "alignment", "binary"] as const)
      for (const cupidMode of ["mixed", "linked"] as const)
        for (const wolfWin of ["last", "early"] as const)
          for (const cupidSelf of [true, false])
            for (const pool of [specials, []])
              for (const role of all) {
                const t = text(role, {
                  seerMode,
                  cupidMode,
                  wolfWin,
                  cupidSelf,
                  specialRoles: pool,
                });
                expect(t, role).not.toMatch(
                  /hausregel|je nach|eventuell|undefined|null|\s\s\S/i,
                );
                expect(t.length, `${role}: ${t}`).toBeLessThan(620);
                if (!pool.length) {
                  if (role !== "cupid")
                    expect(t, role).not.toMatch(/Amor|verlieb/);
                  if (role !== "witch") expect(t, role).not.toMatch(/Hexe/);
                }
              }
  });
  it("Wölfe lesen genau die Siegregel dieser Runde", () => {
    expect(text("werewolf", { wolfWin: "last" })).toContain(
      "erst, wenn nur noch Wölfe leben",
    );
    expect(text("werewolf", { wolfWin: "early" })).toContain(
      "nicht alle fressen",
    );
  });
  it("Seherin liest, was sie wirklich erfährt", () => {
    expect(text("seer", { seerMode: "exact" })).toContain("genaue Rolle");
    expect(text("seer", { seerMode: "binary" })).toContain(
      "ob sie ein Werwolf ist oder nicht",
    );
    expect(
      text("seer", { seerMode: "alignment", specialRoles: ["seer"] }),
    ).toContain("Böse sind alle Wölfe. Alle anderen sind gut.");
    expect(
      text("seer", {
        seerMode: "alignment",
        specialRoles: ["seer", "jester", "piper"],
      }),
    ).toContain("und auch Jester und Flötenspieler");
  });
  it("Amor liest, ob er sich selbst wählen darf und für wen das Paar spielt", () => {
    const pool: Config["specialRoles"] = ["cupid"];
    expect(text("cupid", { cupidSelf: false, specialRoles: pool })).toContain(
      "Dich selbst darfst du in dieser Runde nicht wählen",
    );
    expect(text("cupid", { cupidSelf: true, specialRoles: pool })).toContain(
      "auch dich selbst wählen",
    );
    expect(text("cupid", { cupidMode: "mixed", specialRoles: pool })).toContain(
      "spielen sie nur noch für sich",
    );
    expect(
      text("cupid", { cupidMode: "linked", specialRoles: pool }),
    ).toContain("behalten ihr bisheriges Ziel");
  });
  it("Amor mit sich selbst: sein Ziel ändert sich nur beim gemischten Paar", () => {
    const pool: Config["specialRoles"] = ["cupid"];
    const love = (c: Partial<Config>) =>
      roleCard("cupid", cfg({ specialRoles: pool, ...c })).love;
    expect(love({ cupidSelf: true, cupidMode: "mixed" })).toContain(
      "Wählst du dich selbst",
    );
    expect(love({ cupidSelf: true, cupidMode: "linked" })).toBeNull();
    expect(love({ cupidSelf: false, cupidMode: "mixed" })).toBeNull();
  });
  it("Gaukler-Karten gelten nur für eine Nacht, Dieb liest das Ziel fremder Teams", () => {
    for (const role of actorPowers) {
      const t = actorCard(role, cfg());
      expect(t, role).not.toBe(roleCard(role, cfg()).description);
      expect(t, role).not.toMatch(/jede Nacht|jeden Morgen|für immer/i);
    }
    expect(thiefCard("piper", cfg()).goal).toContain("verzaubert");
    expect(thiefCard("angel", cfg()).goal).toContain("in dieser Nacht");
    expect(thiefCard("seer", cfg()).goal).toBeUndefined();
  });
  it("Einzelner Wolf liest, dass er allein ist", () => {
    expect(text("werewolf", { wolfCount: 1 })).toContain(
      "nur eine Wolfskarte: deine",
    );
    expect(text("werewolf", { wolfCount: 2 })).toContain(
      "mit den anderen Wölfen",
    );
  });
  it("Gaukler liest seine drei Karten", () => {
    expect(text("actor", {}, ["fox", "raven", "elder"])).toContain(
      "Fuchs, Rabe und Dorfältester",
    );
  });
});

describe("Verliebter Wolf", () => {
  const game = () => {
    const s = fixture(["werewolf", "bigBadWolf", "villager", "villager"]);
    s.config.wolfCount = 2;
    return s;
  };
  const ids = (s: GameState, action: "werewolf" | "bigBadWolf", a?: string) =>
    getLegalTargets(s, action, a).map((p) => p.id);
  it("Das übrige Rudel darf den Partner wählen, dann sterben beide", () => {
    let s = game();
    s.lovers = ["0", "2"];
    expect(ids(s, "werewolf")).toContain("2");
    // Er selbst darf seinem Partner nicht schaden.
    expect(ids(s, "werewolf", "0")).not.toContain("2");
    expect(ids(s, "werewolf", "1")).toContain("2");
    s.nightDraft = { ...emptyNight(), wolfTarget: "2" };
    s = cmd(s, { type: "CONFIRM_NIGHT" });
    expect([...s.resolution!.deaths].sort()).toEqual(["0", "2"]);
  });
  it("Jagt er allein, bleibt der Partner geschützt", () => {
    const s = game();
    s.lovers = ["0", "2"];
    s.players[1].alive = false;
    expect(ids(s, "werewolf")).not.toContain("2");
    expect(ids(s, "werewolf")).toContain("3");
  });
  it("Der Große böse Wolf verschont nur den eigenen Partner", () => {
    const s = game();
    s.lovers = ["1", "2"];
    expect(ids(s, "bigBadWolf")).not.toContain("2");
    s.lovers = ["0", "2"];
    expect(ids(s, "bigBadWolf")).toContain("2");
  });
});
