// „Wölfe gewinnen vorzeitig“ gegen die vollständige Gegenrechnung.
import { describe, expect, it } from "vitest";
import type { GameState, Role } from "./types";
import { evaluateVictory } from "./rules";
import { act, dawn, kill, settle, table } from "../../tests/testkit";
import { wolvesCannotLose, wolvesForceWin } from "../../tests/endgame";

const V: Role = "villager";
type Case = {
  role: Role;
  what: string;
  set?: (s: GameState, id: string) => void;
};
const potions = (heal: boolean, poison: boolean) => (s: GameState) => {
  s.potions = { heal, poison };
};
const cards =
  (...hand: Role[]) =>
  (s: GameState) => {
    s.actorCards = hand;
  };
const cases: Case[] = [
  ...(
    [V, "seer", "raven", "knight", "piper", "scapegoat", "idiot"] as Role[]
  ).map((role) => ({ role, what: "" })),
  { role: "judge", what: "" },
  { role: "bodyguard", what: "" },
  {
    role: "bodyguard",
    what: "zuletzt sich",
    set: (s, id) => (s.guardPreviousTarget = id),
  },
  { role: "elder", what: "" },
  { role: "elder", what: "Leben weg", set: (s) => (s.elderHit = true) },
  { role: "guest", what: "" },
  { role: "guest", what: "zuletzt beim Wolf", set: (s) => (s.lastHost = "0") },
  { role: "idiot", what: "enttarnt", set: (s, id) => (s.idiotRevealed = id) },
  { role: "hunter", what: "" },
  { role: "hunter", what: "verbraucht", set: (s, id) => s.hunterUsed.push(id) },
  { role: "witch", what: "beide", set: potions(true, true) },
  { role: "witch", what: "nur Heiltrank", set: potions(true, false) },
  { role: "witch", what: "nur Gift", set: potions(false, true) },
  { role: "witch", what: "leer", set: potions(false, false) },
  { role: "actor", what: "Jäger", set: cards("hunter") },
  {
    role: "actor",
    what: "Leibwächter, Rabe",
    set: cards("bodyguard", "raven"),
  },
  { role: "actor", what: "Ritter, Ältester", set: cards("knight", "elder") },
  {
    role: "actor",
    what: "spielt gerade Jäger",
    set: (s) => {
      s.actorCards = [];
      s.actorRole = "hunter";
    },
  },
  { role: "actor", what: "leer", set: cards() },
];
const phases = ["nightIntro", "dayDiscussion"] as const;
/** Die Wölfe sind "0" und "1", die übrigen Lebenden "2", "3" und "4". */
function endgame(
  wolves: number,
  left: Case[],
  phase: (typeof phases)[number],
  mayor: string | null = null,
  vote: "tiebreak" | "double" = "tiebreak",
) {
  const roles = left.map((x) => x.role);
  const s = table(
    [
      "werewolf",
      "werewolf",
      ...roles,
      ...Array<Role>(5 - roles.length).fill(V),
    ],
    { wolfWin: "early", mayorEnabled: !!mayor, mayorVote: vote },
  );
  s.players.forEach((p, i) => {
    if ((i < 2 && i >= wolves) || i > 1 + left.length) kill(s, p.id);
  });
  Object.assign(s, { round: 2, phase, mayorId: mayor });
  left.forEach((x, i) => x.set?.(s, String(i + 2)));
  return s;
}
const over = (s: GameState) => evaluateVictory(s)?.kind === "wolves";
const seats = (wolves: number, left: Case[]) => [
  null,
  ...Array.from({ length: wolves }, (_, i) => String(i)).slice(0, 1),
  ...left.map((_, i) => String(i + 2)),
];
function* tables(wolves: number, left: Case[]) {
  for (const phase of phases)
    for (const mayor of seats(wolves, left))
      for (const vote of ["tiebreak", "double"] as const) {
        if (!mayor && vote === "double") continue;
        // Ein enttarnter Dorfdepp verliert das Amt.
        if (mayor && left[Number(mayor) - 2]?.what === "enttarnt") continue;
        yield {
          s: endgame(wolves, left, phase, mayor, vote),
          name: `${wolves} gegen ${left.map((x) => `${x.role} ${x.what}`).join(" + ")} · ${phase} · Amt ${mayor} ${vote}`,
        };
      }
}

describe("Vorzeitiger Wolfssieg", () => {
  it("Seherin gegen Wolf: Vor der Nacht ist Schluss, am Tag entscheidet das Amt", () => {
    const start = (mayor: string | null) => {
      const s = table(["werewolf", "seer", V, V, V], {
        wolfWin: "early",
        mayorEnabled: true,
      });
      kill(s, "3", "4");
      s.round = 2;
      s.mayorId = mayor;
      return s;
    };
    for (const mayor of [null, "0", "1"]) {
      // Das Dorf wählt die dritte Person ab, danach käme die Nacht.
      let s = start(mayor);
      s.phase = "dayDiscussion";
      s = act(s, { type: "START_VOTE" });
      s = settle(act(s, { type: "SUBMIT_COUNTS", counts: { "2": 2 } }));
      expect(s.result?.kind, `Nacht, Amt ${mayor}`).toBe("wolves");
      // Sie stirbt nachts, danach kommt eine Abstimmung.
      const day = settle(dawn(start(mayor), { wolfTarget: "2" }, 2));
      expect(day.result?.kind, `Tag, Amt ${mayor}`).toBe(
        mayor === "1" ? undefined : "wolves",
      );
      if (mayor !== "1") continue;
      // Die Bürgermeisterin wählt im Gleichstand wirklich den Wolf ab.
      let vote = act(day, { type: "START_VOTE" });
      vote = act(vote, { type: "SUBMIT_COUNTS", counts: { "0": 1, "1": 1 } });
      expect(
        settle(act(vote, { type: "MAYOR_DECISION", target: "0" })).result?.kind,
      ).toBe("village");
      // Verzichtet sie, bleibt der Gleichstand und die Nacht entscheidet.
      let pass = act(vote, { type: "MAYOR_DECISION", target: null });
      pass = act(pass, { type: "SUBMIT_COUNTS", counts: { "0": 1, "1": 1 } });
      pass = settle(act(pass, { type: "MAYOR_DECISION", target: null }));
      expect(pass.result?.kind).toBe("wolves");
    }
  });
  it("fragt nur nach der Nachfolge, wenn sie noch etwas ändert", () => {
    const start = () => {
      const s = table(["werewolf", "seer", V, V, V], {
        wolfWin: "early",
        mayorEnabled: true,
      });
      kill(s, "3", "4");
      return Object.assign(s, { round: 2, mayorId: "2" });
    };
    // Abgewählt, danach Nacht: Das Amt hilft niemandem mehr.
    let s = act(Object.assign(start(), { phase: "dayDiscussion" }), {
      type: "START_VOTE",
    });
    s = settle(act(s, { type: "SUBMIT_COUNTS", counts: { "2": 2 } }));
    expect([s.phase, s.result?.kind]).toEqual(["gameOver", "wolves"]);
    // Nachts gestorben, danach Tag: Der Stichentscheid zählt noch.
    s = settle(dawn(start(), { wolfTarget: "2" }, 2));
    expect(s.phase).toBe("succession");
    expect(act(s, { type: "SUCCESSOR", target: "1" }).phase).toBe(
      "dayDiscussion",
    );
    for (const target of ["0", null])
      expect(act(s, { type: "SUCCESSOR", target }).result?.kind).toBe("wolves");
  });
  it("Jester gegen Wolf endet ebenso", () => {
    const left = [{ role: "jester" as Role, what: "" }];
    expect(over(endgame(1, left, "nightIntro"))).toBe(true);
    expect(over(endgame(1, left, "nightIntro", "2"))).toBe(true);
    expect(over(endgame(1, left, "dayDiscussion"))).toBe(true);
  });
  it("eine letzte Person: endet genau dann, wenn nichts mehr zu machen ist", () => {
    let n = 0;
    for (const wolves of [1, 2])
      for (const last of cases)
        for (const { s, name } of tables(wolves, [last])) {
          n++;
          if (over(s)) expect(wolvesCannotLose(s), name).toBe(true);
          else expect(wolvesForceWin(s), name).toBe(false);
        }
    expect(n).toBeGreaterThan(450);
  }, 60000);
  it("Markierung und Rost: nur wenn sie den letzten Wolf noch treffen", () => {
    for (const { s, name } of tables(1, [cases[0]])) {
      if (s.phase === "dayDiscussion") {
        s.ravenMark = "0";
        expect([over(s), wolvesForceWin(s)], name).toEqual([false, false]);
        s.ravenMark = "2";
        if (over(s)) expect(wolvesCannotLose(s), name).toBe(true);
        s.ravenMark = null;
      }
      s.rustTarget = "0";
      expect(over(s), name).toBe(false);
    }
  });
  it("zwei Übrige: endet nie, solange noch etwas zu machen ist", () => {
    const all = cases.flatMap((a, i) =>
      cases.slice(i).map((b) => [a, b] as const),
    );
    const step = Number(process.env.ENDGAME_STEP ?? 7);
    const from = Number(process.env.ENDGAME_FROM ?? 0);
    let ended = 0;
    all.forEach(([a, b], i) => {
      if (i % step !== from || (a.role === b.role && a.role !== V)) return;
      for (const wolves of [1, 2])
        for (const { s, name } of tables(wolves, [a, b])) {
          if (!over(s)) continue;
          ended++;
          expect(wolvesCannotLose(s), name).toBe(true);
        }
    });
    expect(ended).toBeGreaterThan(50);
  }, 240000);
});
