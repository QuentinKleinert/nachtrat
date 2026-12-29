import { expect, it } from "vitest";
import { createGame } from "../game/reducer";
import { defaultConfig, seededRandom } from "../game/setup";
import { getNightSchedule, startResolution } from "../game/rules";
import type { GameState, NightStep, Role, SpecialRole } from "../game/types";
import { parseGame } from "../storage/store";
import { applyAction, toPublicView } from "./game";
import {
  deathGroups,
  nightGuide,
  privateNotices,
  wakeCalls,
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
  for (const [step, text] of Object.entries(wakeCalls)) {
    s.nightStep = step as NightStep;
    expect(toPublicView(s).nightCall).toBe(text);
    expect(text).not.toMatch(
      /Gast|Platz|schließ|ausgeschieden|verbraucht|Scheinaufruf/i,
    );
  }
  expect(wakeCalls.piper).not.toMatch(/zwei|eine Person/);
  s.charmed = targets.slice(1).map((p) => p.id);
  expect(guide(s, "piper").actors).toEqual([piper]);
  s.charmed.push(targets[0].id);
  expect(guide(s, "piper").reason).toContain("schon verzaubert");
  expect(toPublicView(s).nightCall).toBe(wakeCalls.piper);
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
    expect(toPublicView(s).nightCall).toBe(wakeCalls[step]);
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
    expect(toPublicView(s).nightCall).not.toMatch(/Gast/);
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
