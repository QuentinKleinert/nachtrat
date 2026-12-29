import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";

export function PrivateLabel({
  children = "Nur für dich",
}: {
  children?: ReactNode;
}) {
  return (
    <span className="private-label">
      <LockKeyhole size={13} /> {children}
    </span>
  );
}

/** Blau heißt: laut vorlesen. Alles andere ist nur für den Moderator. */
export function ReadAloud({
  children,
  label = "Vorlesen",
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <section className="read-aloud">
      <span className="cue-label">{label}</span>
      <div className="cue-text">{children}</div>
    </section>
  );
}
