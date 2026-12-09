import { useState, useEffect } from "react";
import {
  Copy,
  Share2,
  Check,
  ArrowUp,
  Trash2,
  Users,
  Play,
  Moon,
} from "lucide-react";
import type { View } from "../client";
import type { Settings } from "../../server/types";
import { roleInfo } from "../content/roles";
import type { SpecialRole } from "../game/types";
type Send = (type: string, payload?: Record<string, unknown>) => Promise<void>;
const roles: SpecialRole[] = [
  "seer",
  "witch",
  "hunter",
  "cupid",
  "thief",
  "bodyguard",
  "jester",
];
export function Lobby({
  v,
  send,
  busy,
}: {
  v: View;
  send: Send;
  busy: boolean;
}) {
  const pub = v.public;
  const [qr, setQr] = useState(""),
    [copied, setCopied] = useState(false),
    [editing, setEditing] = useState(false);
  const link = `${location.origin}/?join=${pub.code}`;
  useEffect(() => {
    let disposed = false;
    void import("qrcode")
      .then((QR) =>
        QR.toDataURL(link, {
          margin: 2,
          width: 220,
          color: { dark: "#101b29", light: "#eee9df" },
        }),
      )
      .then((value) => {
        if (!disposed) setQr(value);
      });
    return () => {
      disposed = true;
    };
  }, [link]);
  const ready = pub.members.find((x) => x.id === v.self.id)?.ready;
  const n = pub.members.filter((x) => x.id !== pub.moderatorId).length;
  return (
    <div className="room-grid">
      <section className="panel lobby-members">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Euer Dorf versammelt sich</p>
            <h1>Ein Platz am Feuer.</h1>
          </div>
          <span className="count">
            <Users size={18} />
            {n}/18
          </span>
        </div>
        <p className="muted">
          Jede Person braucht einen eigenen Platz im Raum. Ordnet die Namen so
          an, wie ihr am Tisch sitzt.
        </p>
        <ol className="member-list">
          {pub.members.map((m, i) => (
            <li key={m.id}>
              <span className="seat">{i + 1}</span>
              <div className="grow">
                <strong>
                  {m.name}
                  {m.id === v.self.id ? " · du" : ""}
                </strong>
                <span className="small muted">
                  {m.id === pub.moderatorId
                    ? "Spielleitung · spielt nicht mit"
                    : m.id === pub.hostId
                      ? "Organisation · spielt mit"
                      : "Mitspieler"}
                  {m.id === pub.deputyId ? " · Vertretung" : ""}
                </span>
              </div>
              <span
                className={`ready-dot ${m.ready ? "yes" : ""}`}
                aria-label={m.ready ? "Bereit" : "Noch nicht bereit"}
              >
                {m.ready ? <Check size={15} /> : <Moon size={15} />}
              </span>
              {v.self.organizer && (
                <div className="row-actions">
                  <button
                    className="icon-button"
                    aria-label={`${m.name} nach oben`}
                    disabled={busy || i === 0}
                    onClick={() => {
                      const ids = pub.members.map((x) => x.id);
                      [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
                      void send("REORDER", { ids });
                    }}
                  >
                    <ArrowUp size={17} />
                  </button>
                  {m.id !== pub.hostId && m.id !== pub.moderatorId && (
                    <button
                      className="icon-button"
                      aria-label={`${m.name} entfernen`}
                      disabled={busy}
                      onClick={() => void send("REMOVE", { memberId: m.id })}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
        <button
          className={ready ? "secondary full" : "primary full"}
          disabled={busy}
          onClick={() => void send("READY", { ready: !ready })}
        >
          <Check size={18} />
          {ready ? "Ich bin bereit · zurücknehmen" : "Ich bin bereit"}
        </button>
      </section>
      <aside className="stack">
        <section className="panel invite-panel">
          <p className="eyebrow">Die Einladung</p>
          <div className="room-code" aria-label="Raumcode">
            {pub.code}
          </div>
          {qr && (
            <img
              className="qr"
              src={qr}
              alt={`QR-Code zum Beitritt in Raum ${pub.code}`}
            />
          )}
          <div className="button-row">
            <button
              className="secondary"
              onClick={() =>
                void navigator.clipboard
                  .writeText(link)
                  .then(() => setCopied(true))
              }
            >
              <Copy size={16} />
              {copied ? "Kopiert" : "Link kopieren"}
            </button>
            {!!navigator.share && (
              <button
                className="secondary"
                onClick={() =>
                  void navigator
                    .share({ title: "Komm ins Dorf · Nachtrat", url: link })
                    .catch(() => {})
                }
              >
                <Share2 size={16} /> Teilen
              </button>
            )}
          </div>
          {v.self.organizer && (
            <button
              className="text-button"
              disabled={busy}
              onClick={() => void send("INVITE")}
            >
              Einladung erneuern
            </button>
          )}
        </section>
        <section className="panel">
          <p className="eyebrow">Eure Spielrunde</p>
          <h2>
            {pub.settings.mode === "auto"
              ? "Das Dorf führt euch."
              : "Mit eurer Spielleitung."}
          </h2>
          <p className="small muted">
            {pub.settings.wolfCount} Wölfe · {pub.settings.nightSeconds}{" "}
            Sekunden pro Nachtphase · {pub.settings.discussionSeconds / 60}{" "}
            Minuten Diskussion
          </p>
          <div className="chips">
            {pub.settings.specialRoles.map((r) => (
              <span key={r}>{roleInfo[r].name}</span>
            ))}
          </div>
          {pub.settings.omitOneSpecial && (
            <p className="small muted">
              Eine Spezialrolle bleibt zufällig außerhalb der Partie.
            </p>
          )}
          {v.self.organizer && (
            <button
              className="secondary full"
              disabled={busy}
              onClick={() => setEditing(!editing)}
            >
              Runde einstellen
            </button>
          )}
          {editing && (
            <SettingsForm
              key={JSON.stringify(pub.settings) + pub.moderatorId}
              v={v}
              busy={busy}
              onSave={async (settings, moderatorId, deputyId) => {
                await send("SETTINGS", { settings, moderatorId, deputyId });
                setEditing(false);
              }}
            />
          )}
          <details className="rules-note">
            <summary>Wenn jemand nicht rechtzeitig bestätigt</summary>
            <p>
              Die Partie pausiert neutral. Ihr könnt Zeit hinzufügen oder
              ausdrücklich mit Standardaktionen fortsetzen: fehlende Stimmen
              werden Enthaltungen, fehlende Rollenaktionen verfallen. Uneinige
              Wölfe greifen niemanden an. Amor verbindet einmal zufällig zwei
              Personen, falls keine Wahl bestätigt wurde. Bestätigte gültige
              Aktionen bleiben erhalten.
            </p>
          </details>
          {v.self.organizer && (
            <button
              className="primary full"
              disabled={
                busy || n < 5 || n > 18 || !pub.members.every((x) => x.ready)
              }
              onClick={() => void send("START")}
            >
              <Play size={18} /> Partie starten
            </button>
          )}
          <p className="small muted centered">
            {n < 5
              ? `Noch ${5 - n} Personen bis zur Mindestrunde.`
              : "Startet, wenn alle bereit sind."}
          </p>
        </section>
      </aside>
    </div>
  );
}
function SettingsForm({
  v,
  busy,
  onSave,
}: {
  v: View;
  busy: boolean;
  onSave: (s: Settings, m: string | null, d: string | null) => Promise<void>;
}) {
  const [s, setS] = useState(v.public.settings),
    [mod, setMod] = useState(v.public.moderatorId ?? v.self.id),
    [deputy, setDeputy] = useState(v.public.deputyId ?? "");
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setS({ ...s, [key]: value });
  return (
    <form
      className="settings-form"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(s, s.mode === "moderated" ? mod : null, deputy || null);
      }}
    >
      <label>
        Spielmodus
        <select
          value={s.mode}
          onChange={(e) => set("mode", e.target.value as Settings["mode"])}
        >
          <option value="auto">Automatisch · alle spielen mit</option>
          <option value="moderated">Menschliche Spielleitung</option>
        </select>
      </label>
      {s.mode === "moderated" && (
        <label>
          Spielleitung
          <select value={mod} onChange={(e) => setMod(e.target.value)}>
            {v.public.members.map((m) => (
              <option value={m.id} key={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Vertretung der Organisation
        <select value={deputy} onChange={(e) => setDeputy(e.target.value)}>
          <option value="">Keine Vertretung</option>
          {v.public.members
            .filter((m) => m.id !== v.public.hostId)
            .map((m) => (
              <option value={m.id} key={m.id}>
                {m.name}
              </option>
            ))}
        </select>
      </label>
      <div className="form-pair">
        <label>
          Wölfe
          <input
            type="number"
            min={1}
            max={8}
            value={s.wolfCount}
            onChange={(e) => set("wolfCount", +e.target.value)}
          />
        </label>
        <label>
          Nachtphase (Sek.)
          <input
            type="number"
            min={15}
            max={90}
            value={s.nightSeconds}
            onChange={(e) => set("nightSeconds", +e.target.value)}
          />
        </label>
      </div>
      <div className="form-pair">
        <label>
          Diskussion (Min.)
          <input
            type="number"
            min={1}
            max={10}
            value={s.discussionSeconds / 60}
            onChange={(e) => set("discussionSeconds", +e.target.value * 60)}
          />
        </label>
        <label>
          Wahlzeit (Sek.)
          <input
            type="number"
            min={30}
            max={180}
            value={s.voteSeconds}
            onChange={(e) => set("voteSeconds", +e.target.value)}
          />
        </label>
      </div>
      <fieldset>
        <legend>Spezialrollen</legend>
        {roles.map((r) => (
          <label className="check-line" key={r}>
            <input
              type="checkbox"
              checked={s.specialRoles.includes(r)}
              onChange={(e) =>
                set(
                  "specialRoles",
                  e.target.checked
                    ? [...s.specialRoles, r]
                    : s.specialRoles.filter((x) => x !== r),
                )
              }
            />
            {roleInfo[r].name}
          </label>
        ))}
      </fieldset>
      {(["omitOneSpecial", "mayorEnabled", "revealRoleOnDeath"] as const).map(
        (k, i) => (
          <label className="check-line" key={k}>
            <input
              type="checkbox"
              checked={s[k]}
              onChange={(e) => set(k, e.target.checked)}
            />
            {
              [
                "Eine Spezialrolle zufällig weglassen",
                "Bürgermeister wählen",
                "Rolle bei Tod aufdecken",
              ][i]
            }
          </label>
        ),
      )}
      <label>
        Seherin erfährt
        <select
          value={s.seerMode}
          onChange={(e) =>
            set("seerMode", e.target.value as Settings["seerMode"])
          }
        >
          <option value="exact">Die genaue Rolle</option>
          <option value="binary">Werwolf / kein Werwolf</option>
        </select>
      </label>
      <label>
        Liebespaar
        <select
          value={s.cupidMode}
          onChange={(e) =>
            set("cupidMode", e.target.value as Settings["cupidMode"])
          }
        >
          <option value="mixed">Gemischtes Paar wird eigenes Team</option>
          <option value="linked">Paar bleibt bei seinen Teams</option>
        </select>
      </label>
      <button className="primary full" disabled={busy}>
        Einstellungen übernehmen
      </button>
      <p className="small muted">
        Danach bestätigen alle ihre Bereitschaft erneut.
      </p>
    </form>
  );
}
