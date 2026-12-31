import { useState } from "react";
import { Check, Dices, Minus, Moon, Pin, Plus, Shuffle } from "lucide-react";
import type { Config, SpecialRole } from "../game/types";
import {
  houseRules,
  isWolfRole,
  poolPlan,
  specials,
  thiefSteals,
} from "../game/setup";
import { nightCalls } from "../game/rules";
import { drawFavorites, roleCalls } from "../laptop/favorites";
import type { Draw } from "../laptop/favorites";
import { roleCard, timing } from "../laptop/cards";
import { roleInfo } from "../content/roles";
import { readDraw, saveDraw } from "../storage/prefs";
import type { DrawPrefs } from "../storage/prefs";
import { RoleIcon } from "./common";

function Counter({
  value,
  less,
  more,
  min,
  max,
  onChange,
}: {
  value: number;
  less: string;
  more: string;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="counter small-counter">
      <button
        aria-label={less}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={18} />
      </button>
      <strong>{value}</strong>
      <button
        aria-label={more}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={18} />
      </button>
    </div>
  );
}
/** Wie oft eine Rolle geweckt wird, in zwei Worten. */
function wakes(c: Config, role: SpecialRole) {
  const { first, even, odd } = roleCalls(c, role);
  return even && odd
    ? "jede Nacht"
    : even
      ? "jede 2. Nacht"
      : first
        ? "nur Nacht 1"
        : "kein Aufruf";
}
/** Die Zahl der Aufrufe steht fest, denn fehlende Rollen werden mit aufgerufen. */
export function NightLoad({ c }: { c: Config }) {
  const { prelude, first, even, odd } = nightCalls(c);
  return (
    <p className="night-load" aria-live="polite">
      <Moon size={16} />
      <span>
        Aufrufe in Nacht 1: <b>{first}</b>
        {even === odd ? (
          <>
            {" "}
            · ab Nacht 2: <b>{even}</b>
          </>
        ) : (
          <>
            {" "}
            · Nacht 2, 4, …: <b>{even}</b> · Nacht 3, 5, …: <b>{odd}</b>
          </>
        )}
        {prelude > 0 && (
          <>
            {" "}
            · vor dem ersten Tag: <b>{prelude}</b>
          </>
        )}
      </span>
    </p>
  );
}
const filters: [string, (role: SpecialRole, c: Config) => boolean][] = [
  ["Alle", () => true],
  ["Gewählt", (r, c) => c.specialRoles.includes(r)],
  ["Dorf", (r) => roleInfo[r].team.startsWith("Dorf")],
  ["Wölfe", isWolfRole],
  ["Eigenes Ziel", (r) => /^(Allein|Neutral)/.test(roleInfo[r].team)],
  ["Ohne Aufruf", (r, c) => wakes(c, r) === "kein Aufruf"],
];
export function RolePicker({
  c,
  patch,
}: {
  c: Config;
  patch: (p: Partial<Config>) => void;
}) {
  const rules = houseRules(c);
  const plan = poolPlan(c);
  const [filter, setFilter] = useState(0);
  const [texts, setTexts] = useState(false);
  const [prefs, setPrefs] = useState(readDraw);
  const [problem, setProblem] = useState<Extract<Draw, { roles: null }> | null>(
    null,
  );
  const names = (roles: SpecialRole[]) =>
    new Intl.ListFormat("de", { type: "conjunction" }).format(
      roles.map((r) => roleInfo[r].name),
    );
  /** Schon ausgelost? Dann bleiben die Favoriten der Vorrat zum Neuziehen. */
  const drawn =
    !!prefs.from &&
    prefs.from.length > c.specialRoles.length &&
    c.specialRoles.length > 0 &&
    c.specialRoles.every((r) => prefs.from!.includes(r));
  const favorites = drawn ? prefs.from! : c.specialRoles;
  const keep = (p: Partial<DrawPrefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    saveDraw(next);
    setProblem(null);
  };
  const toggle = (role: SpecialRole) => {
    const on = c.specialRoles.includes(role);
    setProblem(null);
    patch({
      specialRoles: on
        ? c.specialRoles.filter((r) => r !== role)
        : [...c.specialRoles, role],
      lockedRoles: rules.locked.filter((r) => r !== role),
    });
  };
  const draw = (size = prefs.size, limit = prefs.limit) => {
    const result = drawFavorites(
      { ...c, specialRoles: favorites },
      size,
      limit,
    );
    if (!result.roles) {
      setProblem(result);
      return;
    }
    keep({ from: favorites, size, limit });
    patch({ specialRoles: result.roles, omitCount: result.omitCount });
  };
  const shown = specials.filter((r) => filters[filter][1](r, c));
  return (
    <>
      <div className="setup-pair">
        <section className="panel wolf-config">
          <div>
            <div className="inline">
              <RoleIcon role="werewolf" />
              <h2>Das Rudel</h2>
            </div>
            <p>Genau so viele Wölfe. Sonderwölfe ersetzen normale.</p>
          </div>
          <Counter
            value={c.wolfCount}
            less="Weniger Wölfe"
            more="Mehr Wölfe"
            min={1}
            max={Math.floor((c.names.length - 1) / 2)}
            onChange={(wolfCount) => patch({ wolfCount })}
          />
        </section>
        <section className="panel wolf-config">
          <div>
            <div className="inline">
              <Shuffle size={20} />
              <h2>Zufällig weglassen</h2>
            </div>
            <p aria-live="polite">
              {plan.valid
                ? `${plan.playing} von ${plan.groups} Rollen spielen mit.`
                : `Höchstens ${plan.max} Rollen können wegfallen.`}{" "}
              {rules.omit > 0 &&
                "Mit der Stecknadel bleibt eine Rolle immer dabei."}
            </p>
          </div>
          <Counter
            value={rules.omit}
            less="Weniger Rollen weglassen"
            more="Mehr Rollen weglassen"
            min={0}
            max={plan.max}
            onChange={(omitCount) => patch({ omitCount })}
          />
        </section>
      </div>
      <div className="role-tools">
        <div className="role-filters" role="group" aria-label="Rollen filtern">
          {filters.map(([label], i) => (
            <button
              key={label}
              aria-pressed={filter === i}
              onClick={() => setFilter(i)}
            >
              {label}
              {label === "Gewählt" && ` (${c.specialRoles.length})`}
            </button>
          ))}
        </div>
        <button
          className="text-button"
          aria-pressed={texts}
          onClick={() => setTexts(!texts)}
        >
          {texts ? "Texte ausblenden" : "Rollentexte zeigen"}
        </button>
      </div>
      <div className={`role-grid ${texts ? "" : "compact"}`}>
        {shown.map((role) => {
          const info = roleInfo[role];
          const selected = c.specialRoles.includes(role);
          const pinned = rules.locked.includes(role);
          return (
            <div
              key={role}
              className={`role-option ${selected ? "selected" : ""}`}
            >
              <button
                className="role-toggle"
                aria-pressed={selected}
                onClick={() => toggle(role)}
              >
                <span className="role-top">
                  <span className="role-icon">
                    <RoleIcon role={role} size={texts ? undefined : 20} />
                  </span>
                  <span className="check-box">
                    {selected && <Check size={14} />}
                  </span>
                </span>
                <h3>{info.name}</h3>
                <span className="role-team">
                  {texts
                    ? `${info.team} · ${timing(role, c)}`
                    : `${info.team.split(/ · |,/)[0]} · ${wakes(c, role)}`}
                </span>
                {texts && <p>{roleCard(role, c).description}</p>}
              </button>
              {selected && role === "wolfCub" && (
                <div
                  className="segmented"
                  role="group"
                  aria-label="Anzahl Wolfsjunge"
                >
                  {[1, 2].map((n) => (
                    <button
                      key={n}
                      aria-pressed={rules.cubs === n}
                      onClick={() => patch({ wolfCubCount: n })}
                    >
                      {n === 1 ? "Ein Junges" : "Zwei Junge"}
                    </button>
                  ))}
                </div>
              )}
              {selected && (rules.omit > 0 || pinned) && (
                <button
                  className="pin"
                  aria-pressed={pinned}
                  aria-label={`${info.name} immer dabei`}
                  onClick={() =>
                    patch({
                      lockedRoles: pinned
                        ? rules.locked.filter((r) => r !== role)
                        : [...rules.locked, role],
                    })
                  }
                >
                  <Pin size={15} />
                  <span>Immer dabei</span>
                </button>
              )}
            </div>
          );
        })}
        {!shown.length && <p className="muted">Hier ist keine Rolle dabei.</p>}
      </div>
      <details className="panel draw-panel">
        <summary>
          <Dices size={18} /> Aus Favoriten auslosen
        </summary>
        <p aria-live="polite">
          {drawn
            ? `Aus ${favorites.length} Favoriten gezogen: ${names(c.specialRoles)}.`
            : "Markiert oben alle Rollen, die euch gefallen. Nachtrat zieht daraus eine Runde, die zusammenpasst."}
        </p>
        <div className="draw-row">
          <span>Rollen ziehen</span>
          <Counter
            value={prefs.size}
            less="Weniger Rollen ziehen"
            more="Mehr Rollen ziehen"
            min={1}
            max={specials.length}
            onChange={(size) => keep({ size })}
          />
        </div>
        <label className="toggle-row">
          <span>
            Aufrufe begrenzen
            <small>Hält jede Nacht ab Nacht 2 kurz.</small>
          </span>
          <input
            type="checkbox"
            checked={prefs.limit !== null}
            onChange={(e) => keep({ limit: e.target.checked ? 5 : null })}
          />
        </label>
        {prefs.limit !== null && (
          <div className="draw-row">
            <span>Höchstens so viele Aufrufe pro Nacht</span>
            <Counter
              value={prefs.limit}
              less="Weniger Aufrufe erlauben"
              more="Mehr Aufrufe erlauben"
              min={1}
              max={20}
              onChange={(limit) => keep({ limit })}
            />
          </div>
        )}
        {problem && (
          <div role="alert">
            <p className="error">{problem.reason}</p>
            {problem.fix && (
              <button
                className="secondary"
                onClick={() =>
                  "size" in problem.fix!
                    ? draw(problem.fix.size)
                    : draw(prefs.size, problem.fix!.limit)
                }
              >
                {"size" in problem.fix
                  ? `${problem.fix.size} ${problem.fix.size === 1 ? "Rolle" : "Rollen"} ziehen`
                  : `Bis zu ${problem.fix.limit} Aufrufe erlauben`}
              </button>
            )}
          </div>
        )}
        <div className="button-row">
          <button
            className="primary"
            disabled={!favorites.length}
            onClick={() => draw()}
          >
            <Dices size={18} />
            {drawn ? "Neu auslosen" : "Auslosen"}
          </button>
          {drawn && (
            <button
              className="text-button"
              onClick={() => patch({ specialRoles: favorites })}
            >
              Alle {favorites.length} Favoriten markieren
            </button>
          )}
        </div>
      </details>
      {thiefSteals(c) && c.specialRoles.includes("angel") && (
        <p className="small muted">
          Mit Engel und Dieb kommt der Diebstahl schon vor dem ersten Tag.
        </p>
      )}
    </>
  );
}
