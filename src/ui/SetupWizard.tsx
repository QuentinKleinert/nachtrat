import { useLayoutEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Minus,
  Plus,
  ChevronUp,
  ChevronDown,
  Shuffle,
  Users,
  Info,
  Pin,
} from "lucide-react";
import type { Config, SpecialRole } from "../game/types";
import {
  houseRules,
  laptopConfig,
  poolPlan,
  specials,
  startsWithDay,
  validateSetup,
} from "../game/setup";
import { roleCard, timing } from "../laptop/cards";
import { roleInfo, seerModes } from "../content/roles";
import { announcement, groupName } from "../laptop/announce";
import { Brand, Eyebrow, RoleIcon, Dialog } from "./common";
import { ReadAloud } from "./Cues";
import { SeatCircle, seatsMatter } from "./SeatCircle";
export function SetupWizard({
  initial,
  onStart,
  onCancel,
}: {
  initial?: Config;
  onStart: (c: Config) => void;
  onCancel: () => void;
}) {
  const [c, setC] = useState<Config>(() =>
    initial ? structuredClone(initial) : laptopConfig(),
  );
  const [step, setStep] = useState(0);
  const [custom, setCustom] = useState(!!initial);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  const [bulk, setBulk] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [suggest, setSuggest] = useState(false);
  // Der Haken am Sitzkreis gilt nur für genau diese Reihenfolge.
  const [seated, setSeated] = useState(false);
  const patch = (p: Partial<Config>) => {
    if (step >= 2) setCustom(true);
    if (p.names) setSeated(false);
    setC({ ...c, ...p });
  };
  const rules = houseRules(c);
  const plan = poolPlan(c);
  const askSeats = seatsMatter(c);
  /** Auch der Gaukler kann die Karte der Seherin bekommen. */
  const seerRule = ["seer", "actor"].some((r) =>
    c.specialRoles.includes(r as SpecialRole),
  );
  const toggle = (role: SpecialRole) => {
    const on = c.specialRoles.includes(role);
    patch({
      specialRoles: on
        ? c.specialRoles.filter((r) => r !== role)
        : [...c.specialRoles, role],
      lockedRoles: rules.locked.filter((r) => r !== role),
    });
  };
  const validation = validateSetup(c);
  const count = (n: number) => {
    if (n < 5 || n > 18) return;
    const defaults = custom ? c : laptopConfig(n);
    patch({
      ...defaults,
      wolfCount: Math.min(defaults.wolfCount, Math.floor((n - 1) / 2)),
      moderator: c.moderator,
      moderatorPin: c.moderatorPin,
      names: Array.from({ length: n }, (_, i) => c.names[i] ?? ""),
    });
  };
  const nameErrors = validation.errors.filter((x) => x.includes("Name"));
  const steps = [
    "Eure Runde",
    "Die Namen",
    "Die Rollen",
    "Hausregeln",
    "Bereit machen",
  ];
  function next() {
    if (step === 1 && nameErrors.length) return;
    setStep(step + 1);
  }
  return (
    <div className="setup-shell">
      <header className="topbar">
        <Brand />
        <button className="text-button" onClick={onCancel}>
          <ArrowLeft size={16} /> Zur Startseite
        </button>
      </header>
      <div className="setup-progress">
        {steps.map((name, i) => (
          <div
            key={name}
            className={i === step ? "current" : i < step ? "done" : ""}
          >
            <span>
              {i < step ? <Check size={14} /> : String(i + 1).padStart(2, "0")}
            </span>
            <b>{name}</b>
          </div>
        ))}
      </div>
      <main className="setup-main">
        <Eyebrow>Eine neue Geschichte · Schritt {step + 1} von 5</Eyebrow>
        <h1>
          {
            [
              "Wer sitzt heute am Feuer?",
              "Ein Dorf braucht Namen.",
              "Nicht alle sind, wer sie scheinen.",
              "Euer Dorf. Eure Regeln.",
              "Die Nacht kann kommen.",
            ][step]
          }
        </h1>
        <p className="lead">
          {
            [
              "Ein Gerät, ein Moderator und eine Runde voller guter Verdächtigungen.",
              "Tragt die Namen im Uhrzeigersinn in eurer Sitzreihenfolge ein.",
              "Stellt die Karten zusammen. Freie Plätze werden mit Dorfbewohnern gefüllt.",
              "Alles ist vor dem Start sichtbar. Danach bleiben die Regeln für diese Partie fest.",
              "Lest diese Zusammenfassung gemeinsam. Erst danach werden die Karten geheim gemischt.",
            ][step]
          }
        </p>
        {step === 0 && (
          <div className="setup-columns">
            <section className="panel">
              <h2>Aktive Spieler</h2>
              <p>Der Moderator spielt nicht mit und zählt separat.</p>
              {custom && (
                <p className="small muted">
                  Rollen und Hausregeln bleiben erhalten. Bei kleineren Runden
                  wird die Wolfszahl auf das erlaubte Maximum begrenzt.
                </p>
              )}
              <div className="counter">
                <button
                  aria-label="Weniger Spieler"
                  disabled={c.names.length <= 5}
                  onClick={() => count(c.names.length - 1)}
                >
                  <Minus />
                </button>
                <strong>{c.names.length}</strong>
                <button
                  aria-label="Mehr Spieler"
                  disabled={c.names.length >= 18}
                  onClick={() => count(c.names.length + 1)}
                >
                  <Plus />
                </button>
              </div>
              <div className="subtle-line">
                <Users size={16} />
                {c.names.length} Aktive + 1 Moderator = {c.names.length + 1}{" "}
                Personen
              </div>
            </section>
            <section className="panel">
              <h2>Durch die Nacht führen</h2>
              <label>
                Moderatorname <span>(optional)</span>
                <input
                  maxLength={24}
                  value={c.moderator}
                  onChange={(e) => patch({ moderator: e.target.value })}
                  placeholder="Zum Beispiel Quentin"
                />
              </label>
              <label>
                Moderator-PIN <span>(optional, 4–8 Ziffern)</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={8}
                  value={c.moderatorPin}
                  onChange={(e) =>
                    patch({ moderatorPin: e.target.value.replace(/\D/g, "") })
                  }
                  placeholder="Für private Ansichten"
                />
              </label>
              <p className="small muted">
                Schützt vor versehentlichem Aufdecken. Kein Schutz vor Zugriff
                über die Browser-Entwicklerwerkzeuge.
              </p>
            </section>
          </div>
        )}
        {step === 1 && (
          <section className="panel">
            <div className="section-heading">
              <h2>Rund ums Dorf</h2>
              <button
                className="text-button"
                onClick={() => {
                  setBulkText(c.names.join("\n"));
                  setBulk(true);
                }}
              >
                Namen gesammelt einfügen
              </button>
            </div>
            <div className="name-grid">
              {c.names.map((name, i) => (
                <div className="name-row" key={i}>
                  <span className="seat">{String(i + 1).padStart(2, "0")}</span>
                  <input
                    aria-label={`Name Spieler ${i + 1}`}
                    value={name}
                    maxLength={24}
                    placeholder={`Spieler ${i + 1}`}
                    onChange={(e) =>
                      patch({
                        names: c.names.map((n, j) =>
                          j === i ? e.target.value : n,
                        ),
                      })
                    }
                  />
                  <div className="reorder">
                    <button
                      aria-label={`Spieler ${i + 1} nach oben`}
                      disabled={i === 0}
                      onClick={() => {
                        const n = [...c.names];
                        [n[i - 1], n[i]] = [n[i], n[i - 1]];
                        patch({ names: n });
                      }}
                    >
                      <ChevronUp size={16} />
                    </button>
                    <button
                      aria-label={`Spieler ${i + 1} nach unten`}
                      disabled={i === c.names.length - 1}
                      onClick={() => {
                        const n = [...c.names];
                        [n[i + 1], n[i]] = [n[i], n[i + 1]];
                        patch({ names: n });
                      }}
                    >
                      <ChevronDown size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {nameErrors.map((e) => (
              <p className="error" key={e}>
                {e}
              </p>
            ))}
          </section>
        )}
        {step === 1 && (
          <details className="panel seat-panel">
            <summary>Sitzkreis ansehen und tauschen</summary>
            <SeatCircle
              names={c.names}
              onChange={(names) => patch({ names })}
            />
          </details>
        )}
        {step === 2 && (
          <>
            <section className="panel wolf-config">
              <div>
                <div className="inline">
                  <RoleIcon role="werewolf" />
                  <h2>Das Rudel</h2>
                </div>
                <p>
                  So viele Wölfe sind es genau. Sonderwölfe und Wolfsjunge
                  ersetzen normale Wölfe.
                </p>
              </div>
              <div className="counter small-counter">
                <button
                  aria-label="Weniger Wölfe"
                  disabled={c.wolfCount <= 1}
                  onClick={() => patch({ wolfCount: c.wolfCount - 1 })}
                >
                  <Minus size={18} />
                </button>
                <strong>{c.wolfCount}</strong>
                <button
                  aria-label="Mehr Wölfe"
                  disabled={c.wolfCount >= Math.floor((c.names.length - 1) / 2)}
                  onClick={() => patch({ wolfCount: c.wolfCount + 1 })}
                >
                  <Plus size={18} />
                </button>
              </div>
              {c.names.length >= 11 && (
                <button className="secondary" onClick={() => setSuggest(true)}>
                  3 Wölfe vorschlagen
                </button>
              )}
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
              <div className="counter small-counter">
                <button
                  aria-label="Weniger Rollen weglassen"
                  disabled={rules.omit <= 0}
                  onClick={() => patch({ omitCount: rules.omit - 1 })}
                >
                  <Minus size={18} />
                </button>
                <strong>{rules.omit}</strong>
                <button
                  aria-label="Mehr Rollen weglassen"
                  disabled={rules.omit >= plan.max}
                  onClick={() => patch({ omitCount: rules.omit + 1 })}
                >
                  <Plus size={18} />
                </button>
              </div>
            </section>
            <div className="role-grid">
              {specials.map((role) => {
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
                          <RoleIcon role={role} />
                        </span>
                        <span className="check-box">
                          {selected && <Check size={14} />}
                        </span>
                      </span>
                      <h3>{info.name}</h3>
                      <span className="role-team">
                        {info.team} · {timing(role, c)}
                      </span>
                      <p>{roleCard(role, c).description}</p>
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
                        Immer dabei
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
        {step === 3 && (
          <div className="setup-columns">
            <section className="panel">
              <h2>Sieg & Wissen</h2>
              {seerRule && (
                <>
                  <label>
                    Was erfährt die Seherin?
                    <select
                      value={c.seerMode}
                      onChange={(e) =>
                        patch({
                          seerMode: e.target.value as Config["seerMode"],
                        })
                      }
                    >
                      <option value="exact">Die genaue aktuelle Rolle</option>
                      <option value="alignment">Gut oder böse</option>
                      <option value="binary">Werwolf / kein Werwolf</option>
                    </select>
                  </label>
                  <p className="small muted">
                    {c.seerMode === "exact"
                      ? "Sie sieht zum Beispiel „Hexe“ oder „Werwolf“."
                      : c.seerMode === "alignment"
                        ? "Böse sind alle Wölfe und die Einzelgänger Jester und Flötenspieler. Alle anderen sind gut, auch der Engel."
                        : "Nur Wölfe werden erkannt. Der Jester ist für sie „kein Werwolf“."}
                  </p>
                </>
              )}
              {c.specialRoles.includes("cupid") && (
                <>
                  <label>
                    Das Liebespaar
                    <select
                      value={c.cupidMode}
                      onChange={(e) =>
                        patch({
                          cupidMode: e.target.value as Config["cupidMode"],
                        })
                      }
                    >
                      <option value="mixed">
                        Gemischtes Paar bildet ein eigenes Team
                      </option>
                      <option value="linked">
                        Nur verbunden – bisherige Siegziele behalten
                      </option>
                    </select>
                  </label>
                  <p className="small muted">
                    {c.cupidMode === "mixed"
                      ? "Unterschiedliche Grundteams gewinnen als Paar ausschließlich, wenn beide als Einzige leben. Auch ein Jester hat dann nur das Paarziel."
                      : "Ein Wolf und ein Dorfpartner können keinen gemeinsamen normalen Teamsieg erreichen. Bleiben nur die beiden übrig, endet die Partie unentschieden."}
                  </p>
                  <label className="toggle-row">
                    <span>
                      Amor darf sich selbst verlieben
                      <small>Offizielle Regel: erlaubt.</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={c.cupidSelf}
                      onChange={(e) => patch({ cupidSelf: e.target.checked })}
                    />
                  </label>
                </>
              )}
              <label>
                Wann gewinnen die Wölfe?
                <select
                  value={c.wolfWin}
                  onChange={(e) =>
                    patch({ wolfWin: e.target.value as Config["wolfWin"] })
                  }
                >
                  <option value="last">
                    Wenn nur noch Wölfe leben (offizielle Regel)
                  </option>
                  <option value="early">
                    Sobald das Dorf sie nicht mehr aufhalten kann
                  </option>
                </select>
              </label>
              <p className="small muted">
                {c.wolfWin === "last"
                  ? "Auch bei Gleichzahl wird weitergespielt, bis kein Dorfmitglied mehr lebt."
                  : "Die Wölfe gewinnen früher, wenn sie mindestens so viele Stimmen haben wie der Rest und weder der Bürgermeister noch eine Rolle wie Hexe, Jäger oder Ritter das noch drehen kann."}
              </p>
            </section>
            <section className="panel">
              <h2>Der Dorfrat</h2>
              <label className="toggle-row">
                <span>
                  Bürgermeister wählen
                  <small>
                    Ein Amt mit besonderer Stimme. Stirbt er, bestimmt er seinen
                    Nachfolger.
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={c.mayorEnabled}
                  onChange={(e) => patch({ mayorEnabled: e.target.checked })}
                />
              </label>
              {c.mayorEnabled && (
                <label>
                  Stimme des Bürgermeisters
                  <select
                    value={c.mayorVote}
                    onChange={(e) =>
                      patch({
                        mayorVote: e.target.value as Config["mayorVote"],
                      })
                    }
                  >
                    <option value="tiebreak">
                      Eine Stimme, entscheidet bei Gleichstand
                    </option>
                    <option value="double">
                      Zählt doppelt (offizielle Regel)
                    </option>
                  </select>
                </label>
              )}
              <label className="toggle-row">
                <span>
                  Startkarten offen zeigen
                  <small>
                    Einmal vor dem Austeilen: welche Karten im Spiel sind, ohne
                    Namen.
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={rules.openStart}
                  onChange={(e) => patch({ openStart: e.target.checked })}
                />
              </label>
              {rules.omit > 0 && (
                <label className="toggle-row">
                  <span>
                    Rudel kennt eine fehlende Rolle
                    <small>
                      Hilft den Wölfen beim Bluffen. Sie erfahren in Nacht 1
                      eine Dorfrolle, die heute niemand hat.
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    checked={rules.packHint}
                    onChange={(e) => patch({ packHint: e.target.checked })}
                  />
                </label>
              )}
              <label className="toggle-row">
                <span>Rollen beim Tod offenlegen</span>
                <input
                  type="checkbox"
                  checked={c.revealRoleOnDeath}
                  onChange={(e) =>
                    patch({ revealRoleOnDeath: e.target.checked })
                  }
                />
              </label>
              <label>
                Diskussionszeit
                <select
                  value={c.discussionSeconds}
                  onChange={(e) =>
                    patch({ discussionSeconds: Number(e.target.value) })
                  }
                >
                  <option value={0}>Ohne Timer</option>
                  {Array.from({ length: 10 }, (_, i) => (
                    <option key={i} value={(i + 1) * 60}>
                      {i + 1} {i ? "Minuten" : "Minute"}
                    </option>
                  ))}
                </select>
              </label>
              {c.specialRoles.includes("thief") && (
                <>
                  <label>
                    Was macht der Dieb?
                    <select
                      value={rules.thief}
                      onChange={(e) =>
                        patch({
                          thiefMode: e.target.value as Config["thiefMode"],
                        })
                      }
                    >
                      <option value="steal">Er bestiehlt eine Person</option>
                      <option value="reserve">
                        Er wählt aus zwei Reservekarten
                      </option>
                    </select>
                  </label>
                  <p className="small muted">
                    {rules.thief === "steal"
                      ? "Er übernimmt die Rolle der Person, sie wird Dorfbewohner. Alle ausgewählten Rollen sind verteilt."
                      : "Zwei Karten bleiben übrig. Dort kann auch eine ausgewählte Rolle liegen, die dann niemand hat."}
                  </p>
                </>
              )}
              {c.specialRoles.includes("piper") && (
                <>
                  <label>
                    Wie verzaubert der Flötenspieler?
                    <select
                      value={rules.piper}
                      onChange={(e) =>
                        patch({
                          piperMode: e.target.value as Config["piperMode"],
                        })
                      }
                    >
                      <option value="silent">
                        Still: eine Person, niemand erfährt es
                      </option>
                      <option value="classic">
                        Klassisch: zwei Personen, sie erkennen sich
                      </option>
                    </select>
                  </label>
                </>
              )}
              {c.specialRoles.includes("knight") && (
                <label>
                  Wen trifft die rostige Klinge?
                  <select
                    value={rules.knight}
                    onChange={(e) =>
                      patch({
                        knightMode: e.target.value as Config["knightMode"],
                      })
                    }
                  >
                    <option value="seat">
                      Den nächsten Wolf im Uhrzeigersinn
                    </option>
                    <option value="random">Einen ausgelosten Wolf</option>
                  </select>
                </label>
              )}
            </section>
          </div>
        )}
        {step === 4 && (
          <section className="panel summary-panel">
            <div className="summary-numbers">
              <div>
                <b>{c.names.length}</b>
                <span>aktive Spieler</span>
              </div>
              <div>
                <b>{c.wolfCount}</b>
                <span>Werwölfe</span>
              </div>
              <div>
                <b>{c.discussionSeconds ? c.discussionSeconds / 60 : "∞"}</b>
                <span>
                  {c.discussionSeconds
                    ? c.discussionSeconds === 60
                      ? "Minute Diskussion"
                      : "Minuten Diskussion"
                    : "Diskussion ohne Timer"}
                </span>
              </div>
            </div>
            <ReadAloud>
              {announcement(c).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </ReadAloud>
            <h2>
              {rules.omit
                ? "Diese Rollen sind möglich"
                : "Diese Rollen spielen"}
            </h2>
            <div className="chips">
              {c.specialRoles.map((r) => (
                <span key={r}>
                  <RoleIcon role={r} size={16} />
                  {groupName(r, c)}
                  {rules.omit > 0 && rules.locked.includes(r) && (
                    <Pin size={13} aria-label="immer dabei" />
                  )}
                </span>
              ))}
              {!c.specialRoles.length && <span>Keine Spezialrollen</span>}
              <span>
                <RoleIcon role="villager" size={16} />
                Dorfbewohner füllen auf
              </span>
            </div>
            <div className="summary-rules">
              {c.specialRoles.includes("seer") && (
                <span>Seherin: {seerModes[c.seerMode]}</span>
              )}
              {c.specialRoles.includes("cupid") && (
                <span>
                  Paar:{" "}
                  {c.cupidMode === "mixed"
                    ? "gemischt = eigenes Team"
                    : "nur verbunden"}
                </span>
              )}
              {startsWithDay(c) && (
                <span>Mit Engel: beginnt mit einem Tag</span>
              )}
              <span>
                Bürgermeister:{" "}
                {!c.mayorEnabled
                  ? "aus"
                  : c.mayorVote === "double"
                    ? "doppelte Stimme"
                    : "Stichentscheid"}
              </span>
              {c.specialRoles.includes("thief") && (
                <span>
                  Dieb:{" "}
                  {rules.thief === "steal"
                    ? "bestiehlt eine Person"
                    : "zwei Reservekarten"}
                </span>
              )}
              {c.specialRoles.includes("piper") && (
                <span>
                  Flötenspieler:{" "}
                  {rules.piper === "silent" ? "still" : "klassisch"}
                </span>
              )}
              {rules.packHint && rules.omit > 0 && (
                <span>Rudel kennt eine fehlende Rolle</span>
              )}
              {c.specialRoles.includes("cupid") && (
                <span>Amor selbst verliebt: {c.cupidSelf ? "ja" : "nein"}</span>
              )}
              <span>
                Rollen beim Tod: {c.revealRoleOnDeath ? "offen" : "verdeckt"}
              </span>
            </div>
            <p className="small muted">
              {c.wolfWin === "last"
                ? "Wölfe gewinnen erst, wenn ausschließlich ihr Team lebt. Gleichzahl allein beendet die Partie nicht."
                : "Wölfe gewinnen vorzeitig, sobald das Dorf sie weder per Abstimmung noch durch eine Rolle mehr aufhalten kann."}
            </p>
          </section>
        )}
        {step === 4 && askSeats && (
          <section className="panel seat-panel">
            <h2>Sitzt ihr so?</h2>
            <p>
              In dieser Runde zählt, wer neben wem sitzt. Der letzte Platz liegt
              wieder neben Platz 1.
            </p>
            <SeatCircle
              names={c.names}
              onChange={(names) => patch({ names })}
            />
            <label className="toggle-row">
              <span>Wir sitzen so</span>
              <input
                type="checkbox"
                checked={seated}
                onChange={(e) => setSeated(e.target.checked)}
              />
            </label>
          </section>
        )}
        {step >= 2 &&
          validation.warnings.map((w) => (
            <p key={w} className="notice">
              <Info size={17} />
              {w}
            </p>
          ))}
        {step >= 2 &&
          validation.errors
            .filter((e) => !e.includes("Name"))
            .map((e) => (
              <p key={e} className="error">
                {e}
              </p>
            ))}
        {step >= 2 && plan.suggestion !== null && (
          <button
            className="secondary"
            onClick={() => patch({ omitCount: plan.suggestion! })}
          >
            „Zufällig weglassen“ auf {plan.suggestion} stellen
          </button>
        )}
        <footer className="wizard-footer">
          <button
            className="text-button"
            onClick={() => (step ? setStep(step - 1) : onCancel())}
          >
            <ArrowLeft size={17} />
            {step ? "Zurück" : "Abbrechen"}
          </button>
          {step < 4 ? (
            <button
              className="primary"
              onClick={next}
              disabled={step === 1 && !!nameErrors.length}
            >
              Weiter <ArrowRight size={18} />
            </button>
          ) : (
            <button
              className="primary"
              disabled={!!validation.errors.length || (askSeats && !seated)}
              onClick={() => onStart(c)}
            >
              <Shuffle size={18} />
              Verbindlich mischen & starten
            </button>
          )}
        </footer>
      </main>
      {bulk && (
        <Dialog
          title="Namen zeilenweise einfügen"
          onClose={() => setBulk(false)}
        >
          <p>Genau {c.names.length} Namen, ein Name pro Zeile.</p>
          <textarea
            rows={10}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
          />
          <button
            className="primary"
            disabled={bulkText.trim().split("\n").length !== c.names.length}
            onClick={() => {
              patch({
                names: bulkText
                  .trim()
                  .split("\n")
                  .map((n) => n.trim()),
              });
              setBulk(false);
            }}
          >
            Namen übernehmen
          </button>
        </Dialog>
      )}
      {suggest && (
        <Dialog title="Vorschlag übernehmen?" onClose={() => setSuggest(false)}>
          <p>
            Für diese Runde werden 3 Wölfe vorgeschlagen. Das ist eine
            Empfehlung, keine garantierte Balance.
          </p>
          <button
            className="primary"
            onClick={() => {
              patch({ wolfCount: 3 });
              setSuggest(false);
            }}
          >
            3 Wölfe übernehmen
          </button>
        </Dialog>
      )}
    </div>
  );
}
