import { expect, it } from "vitest";
import { createGame } from "../game/reducer";
import { defaultConfig, laptopConfig, seededRandom } from "../game/setup";
import { announcement } from "./announce";
import { getNightSchedule, startResolution } from "../game/rules";
import { nightNames } from "../content/roles";
import type { GameState, NightStep, Role, SpecialRole } from "../game/types";
import { parseGame } from "../storage/store";
import { applyAction, toPublicView } from "./game";
import {
  deathGroups,
  nightGuide,
  privateNotices,
  wakeCall,
} from "./moderation";

function fixture(specialRoles: SpecialRole[]) {
  const s = createGame(
    {
      ...defaultConfig(12),
      specialRoles,
      omitOneSpecial: false,
      names: Array.from({ length: 12 }, (_, i) => "Gast" + (i + 1)),
    },
    seededRandom(15),
  );
  s.dealIndex = 12;
  s.round = 1;
  s.phase = "night";
  return s;
}
const player = (s: GameState, role: Role) =>
  s.players.find((p) => p.role === role)!;
function guide(s: GameState, step: NightStep) {
  s.nightStep = step;
  return nightGuide(s);
}

it("trennt Aufruf, Zielzahl und Schließansage für jeden Nachtschritt", () => {
  const s = fixture(["piper"]);
  const piper = player(s, "piper");
  const targets = s.players.filter((p) => p !== piper);
  const call = (step: string) => wakeCall(s.config, step as NightStep);
  for (const step of Object.keys(nightNames)) {
    s.nightStep = step as NightStep;
    expect(toPublicView(s).nightCall).toBe(call(step));
    expect(call(step)).not.toMatch(
      /Gast\d|Platz|schließ|ausgeschieden|verbraucht|Scheinaufruf/i,
    );
  }
  expect(call("piper")).not.toMatch(/zwei|eine Person/);
  s.charmed = targets.slice(1).map((p) => p.id);
  expect(guide(s, "piper").actors).toEqual([piper]);
  s.charmed.push(targets[0].id);
  expect(guide(s, "piper").reason).toContain("schon verzaubert");
  expect(toPublicView(s).nightCall).toBe(call("piper"));
});

it("erklärt verbrauchte Fähigkeiten und zeigt nur tatsächlich Handelnde", () => {
  const s = fixture(["urwolf", "bigBadWolf", "fox", "seer", "piper"]);
  s.infectUsed = true;
  s.foxPower = false;
  player(s, "seer").alive = false;
  s.converted.push(player(s, "piper").id);
  for (const [step, reason] of [
    ["seer", "ausgeschieden"],
    ["fox", "Spürnase"],
    ["urwolf", "Infektion"],
    ["piper", "Rudel"],
  ] as const) {
    const g = guide(s, step);
    expect(g.reason).toContain(reason);
    expect(g.actors).toEqual([]);
    expect(toPublicView(s).nightCall).toBe(wakeCall(s.config, step));
  }
  player(s, "urwolf").alive = false;
  expect(guide(s, "bigBadWolf").reason).toContain("Wolf ist ausgeschieden");
  const pack = guide(s, "werewolf").actors;
  expect(pack).toContain(player(s, "piper"));
  expect(pack).toContain(player(s, "bigBadWolf"));
  expect(pack).not.toContain(player(s, "urwolf"));
});

it("beschränkt Gruppen auf lebende Empfänger und verrät keine Namen im Aufruf", () => {
  const s = fixture(["piper", "sister", "cupid"]);
  s.lovers = [s.players[3].id, s.players[5].id];
  expect(guide(s, "lovers").actors).toEqual([s.players[3], s.players[5]]);
  const sisters = s.players.filter((p) => p.role === "sister");
  sisters[0].alive = false;
  s.charmed = sisters.map((p) => p.id);
  expect(guide(s, "sisters").actors).toEqual([sisters[1]]);
  expect(guide(s, "charmed").actors).toEqual([sisters[1]]);
  player(s, "piper").alive = false;
  expect(guide(s, "charmed").actors).toEqual([]);
  expect(guide(s, "charmed").reason).toContain("ausgeschieden");
  for (const { step } of getNightSchedule(s)) {
    expect(guide(s, step).actors.every((p) => p.alive)).toBe(true);
    expect(toPublicView(s).nightCall).not.toMatch(/Gast\d/);
  }
});

it("zeigt beim Wechsel beide Partner getrennt, nie doppelt oder nach dem Tod", () => {
  const s = fixture(["cupid", "urwolf", "wildChild"]);
  s.config.cupidMode = "mixed";
  const [a, b] = s.players;
  s.lovers = [a.id, b.id];
  s.newlyConverted = [a.id];
  expect(privateNotices(s)).toEqual([
    { person: a, kind: "wolf" },
    { person: b, kind: "partner" },
  ]);
  s.config.cupidMode = "linked";
  expect(privateNotices(s)).toEqual([{ person: a, kind: "wolf" }]);
  s.config.cupidMode = "mixed";
  s.newlyConverted.push(b.id);
  expect(privateNotices(s)).toEqual([
    { person: a, kind: "wolf" },
    { person: b, kind: "wolf" },
  ]);
  a.alive = b.alive = false;
  expect(privateNotices(s)).toEqual([]);
});

it("sagt nach Jägerschuss und Liebestod nur neue Namen an, auch nach Import und Rückgängig", () => {
  const s = fixture(["hunter", "cupid"]);
  const hunter = player(s, "hunter");
  const [a, b] = s.players.filter((p) => p.role === "villager");
  s.lovers = [a.id, b.id];
  startResolution(
    s,
    "night",
    { [hunter.id]: ["wolf_attack"] },
    "dayDiscussion",
  );
  expect(deathGroups(s)).toEqual({ previous: [], fresh: [hunter.id] });
  const ready = applyAction(s, { type: "ANNOUNCE" });
  expect(deathGroups(ready)).toEqual({ previous: [hunter.id], fresh: [] });
  const shot = applyAction(ready, { type: "HUNTER", target: a.id });
  for (const result of [
    shot,
    parseGame(JSON.stringify(shot)),
    { ...shot, undoHistory: [] },
  ]) {
    expect(deathGroups(result)).toEqual({
      previous: [hunter.id],
      fresh: [a.id, b.id],
    });
  }
  const declined = applyAction(applyAction(shot, { type: "UNDO" }), {
    type: "HUNTER",
    target: null,
  });
  expect(deathGroups(declined)).toEqual({ previous: [hunter.id], fresh: [] });
});

it("ein zweiter Angriff, fehlende oder tote Rollen sind im Aufruf nicht zu hören", () => {
  const roles: SpecialRole[] = ["wolfCub", "guest", "piper", "thief", "witch"];
  const s = createGame(
    {
      ...laptopConfig(12),
      names: Array.from({ length: 12 }, (_, i) => "Gast" + (i + 1)),
      specialRoles: roles,
      wolfCount: 3,
    },
    seededRandom(5),
  );
  s.round = 2;
  s.phase = "night";
  const calls = () =>
    getNightSchedule(s).map(({ step }) => {
      s.nightStep = step;
      return toPublicView(s).nightCall;
    });
  const usual = calls();
  s.revenge = [{ cub: player(s, "wolfCub").id, night: 2 }];
  s.potions = { heal: false, poison: false };
  for (const role of ["wolfCub", "guest", "piper", "witch"] as const)
    player(s, role).alive = false;
  expect(calls()).toEqual(usual);
  expect(usual.join(" ")).not.toMatch(/Gast\d|zwei/);
  // Private Angaben stehen nie in der öffentlichen Ansicht.
  const open = JSON.stringify(toPublicView(s));
  for (const secret of [
    "revenge",
    "visitTarget",
    "bonusTarget",
    "charmed",
    "omitted",
    "hintRole",
    "theft",
    "luck",
  ])
    expect(open).not.toContain(secret);
});

it("offene Startliste zeigt ausgeteilte Karten ohne Namen und bleibt eingefroren", () => {
  const s = createGame(
    {
      ...laptopConfig(8),
      names: Array.from({ length: 8 }, (_, i) => "Gast" + (i + 1)),
      specialRoles: ["thief", "seer"],
      openStart: true,
    },
    seededRandom(5),
  );
  const list = toPublicView(s).startList!;
  expect(list.map((x) => `${x.count} ${x.name}`)).toEqual([
    "1 Dieb",
    "4 Dorfbewohner",
    "1 Seherin",
    "2 Werwolf",
  ]);
  player(s, "seer").role = "villager";
  player(s, "thief").role = "seer";
  s.players[0].alive = false;
  expect(toPublicView(s).startList).toEqual(list);
  expect(JSON.stringify(list)).not.toContain("Gast");
  s.config.openStart = false;
  expect(toPublicView(s).startList).toBeNull();
});

it("Ansage vor dem Start wie im Briefing", () => {
  const c = {
    ...laptopConfig(10),
    names: Array.from({ length: 10 }, (_, i) => "Gast" + (i + 1)),
    specialRoles: [
      "seer",
      "witch",
      "hunter",
      "cupid",
      "bodyguard",
      "elder",
      "idiot",
      "raven",
      "fox",
    ] as SpecialRole[],
    lockedRoles: ["seer"] as SpecialRole[],
    omitCount: 5,
  };
  expect(announcement(c)).toEqual([
    "Bei uns spielen zwei Wölfe mit.",
    "Sicher dabei: Seherin.",
    "Aus acht weiteren Rollen kommen drei ins Spiel. Welche fünf fehlen, bleibt geheim.",
  ]);
  expect(announcement({ ...c, omitCount: 0 }).join(" ")).toContain(
    "Dazu im Spiel: Seherin",
  );
});
