import { useEffect, useState } from "react";
import App from "../App";
import { Brand, Eyebrow } from "./common";
import { newSeat, unlockSeat, seats, seatLabel } from "../seats";
export default function DeviceGate() {
  const [mode, setMode] = useState<"solo" | "pick" | "play">(() =>
    seats().length || sessionStorage.getItem("nachtrat-pick") ? "pick" : "solo",
  );
  const [id, setId] = useState(""),
    [name, setName] = useState(""),
    [pin, setPin] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = () => location.reload();
  useEffect(() => {
    if (mode !== "play") return;
    const hidden = () => {
      if (document.hidden) lock();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", hidden);
    };
  }, [mode]);
  if (mode === "solo")
    return (
      <App
        sharedAction={() => {
          sessionStorage.setItem("nachtrat-pick", "1");
          location.reload();
        }}
      />
    );
  if (mode === "play")
    return <App sharedAction={lock} sharedLabel={seatLabel()} />;
  const all = seats();
  return (
    <div className="online-shell">
      <header className="topbar">
        <Brand />
      </header>
      <main className="panel device-picker">
        <Eyebrow>Gemeinsames Handy</Eyebrow>
        <h1>Wer ist dran?</h1>
        <p>
          Jeder Platz hat eine eigene PIN, Rollenkarte und Stimme. Gib das Handy
          mit „Sperren & weitergeben“ an die nächste Person.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setErr("");
            try {
              const existing = all.find((s) => s.id === id);
              if (existing) await unlockSeat(existing, pin);
              else await newSeat(name, pin);
              setPin("");
              setMode("play");
            } catch (e) {
              setErr((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Platz
            <select
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setPin("");
              }}
            >
              <option value="">Neuen Platz anlegen</option>
              {all.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {!id && (
            <label>
              Platzname
              <input
                required
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label>
            {id ? "Persönliche PIN" : "Neue persönliche PIN (6 Ziffern)"}
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
            />
          </label>
          {err && <p role="alert">{err}</p>}
          <button className="primary full" disabled={busy}>
            {id ? "Platz entsperren" : "Platz anlegen"}
          </button>
        </form>
        <button className="text-button" onClick={() => setMode("solo")}>
          Zum Einzelzugang auf diesem Gerät
        </button>
      </main>
    </div>
  );
}
