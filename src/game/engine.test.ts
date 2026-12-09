import { describe, it, expect } from "vitest";
import type { Action, Config, GameState, Role } from "./types";
import {
  defaultConfig,
  validateSetup,
  createDeal,
  seededRandom,
} from "./setup";
import { createGame, reduceCommand, emptyNight } from "./reducer";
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
    const before = getNightSchedule(s).map(item=>item.call);
    s.players.find(p=>p.role==="seer")!.alive=false;
    expect(getNightSchedule(s).map(item=>item.call)).toEqual(before);
    expect(getNightSchedule(s).find(item=>item.step==="seer")?.phantom).toBe(true);
    s.players.find(p=>p.role==="seer")!.role="villager";
    expect(getNightSchedule(s).map(item=>item.call)).toEqual(before);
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
    const d = createGame(cfg(), seededRandom(70));
    expect(parseGame(JSON.stringify(d))).toEqual(d);
    let s = fixture(["werewolf", "werewolf", "hunter", "witch"]);
    s.config = cfg();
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
        "deaths",
        "lastVote",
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
