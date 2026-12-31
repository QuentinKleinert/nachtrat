import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import {
  Moon,
  Sun,
  Shield,
  Eye,
  FlaskConical,
  Crosshair,
  Heart,
  KeyRound,
  House,
  VenetianMask,
  Dog,
  Users,
  Crown,
  Sparkles,
  X,
  Hourglass,
  Laugh,
  PawPrint,
  Bird,
  Biohazard,
  Skull,
  Snowflake,
  Sprout,
  UsersRound,
  ScanSearch,
  Scale,
  Music,
  Sword,
  Bone,
  Drama,
  Gavel,
  Flower2,
  Feather,
  Baby,
  DoorOpen,
  Shovel,
} from "lucide-react";
import type { Role } from "../game/types";
export function RoleIcon({ role, size = 26 }: { role: Role; size?: number }) {
  const C = {
    werewolf: Dog,
    villager: House,
    seer: Eye,
    witch: FlaskConical,
    hunter: Crosshair,
    cupid: Heart,
    thief: KeyRound,
    bodyguard: Shield,
    jester: VenetianMask,
    elder: Hourglass,
    idiot: Laugh,
    bearTamer: PawPrint,
    raven: Bird,
    urwolf: Biohazard,
    bigBadWolf: Skull,
    whiteWolf: Snowflake,
    wildChild: Sprout,
    sister: UsersRound,
    fox: ScanSearch,
    scapegoat: Scale,
    piper: Music,
    knight: Sword,
    wolfHound: Bone,
    actor: Drama,
    judge: Gavel,
    girl: Flower2,
    angel: Feather,
    wolfCub: Baby,
    guest: DoorOpen,
    gravedigger: Shovel,
  }[role];
  return <C size={size} strokeWidth={1.5} />;
}
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-symbol">
        <Moon size={23} />
        <Sparkles size={11} />
      </span>
      <span>NACHTRAT</span>
    </div>
  );
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}
export function Dialog({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    const before = document.activeElement as HTMLElement | null;
    el?.showModal();
    return () => {
      el?.close();
      before?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "dialog wide" : "dialog"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label="Schließen"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Landscape({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      className={compact ? "landscape compact" : "landscape"}
      viewBox="0 0 640 620"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="moonGlow">
          <stop stopColor="#c6b38a" stopOpacity=".18" />
          <stop offset="1" stopColor="#c6b38a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hill" x2="0" y2="1">
          <stop stopColor="#21394a" />
          <stop offset="1" stopColor="#132332" />
        </linearGradient>
        <pattern
          id="stars"
          width="107"
          height="96"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="21" cy="15" r="1" fill="#d5c5a2" opacity=".35" />
          <circle cx="87" cy="61" r=".7" fill="#d5c5a2" opacity=".6" />
        </pattern>
      </defs>
      <circle cx="320" cy="250" r="241" fill="url(#moonGlow)" />
      <circle
        cx="320"
        cy="263"
        r="216"
        fill="none"
        stroke="#cdb580"
        opacity=".15"
      />
      <circle
        cx="320"
        cy="263"
        r="205"
        fill="none"
        stroke="#cdb580"
        opacity=".08"
      />
      <rect x="80" y="30" width="480" height="390" fill="url(#stars)" />
      <circle cx="334" cy="190" r="74" fill="#ded2ae" />
      <circle cx="308" cy="166" r="12" fill="#b6a681" opacity=".18" />
      <circle cx="357" cy="220" r="18" fill="#b6a681" opacity=".13" />
      <path
        d="m94 394 91-103 59 67 58-80 122 140 57-79 99 112Z"
        fill="#213445"
      />
      <path d="M47 473q140-167 263-60t285 37v118H47Z" fill="url(#hill)" />
      <path d="M90 513q154-97 279-42t211 25v92H90Z" fill="#101e2b" />
      <g fill="#0b1823">
        {[60, 100, 144, 483, 531, 572].map((x, i) => (
          <g key={x} transform={`translate(${x} ${330 + (i % 3) * 36})`}>
            <path d="M0-80-23-28h13L-34 15h20L-43 61h86L14 15h20L10-28h13Z" />
            <rect x="-4" y="52" width="8" height="57" />
          </g>
        ))}
      </g>
      <g stroke="#45505a" strokeWidth="1">
        <path d="M201 434h82v72h-82Z" fill="#253440" />
        <path d="m190 436 52-49 52 49Z" fill="#18232f" />
        <path d="M298 409h63v95h-63Z" fill="#2c3943" />
        <path d="m285 412 43-67 46 67Z" fill="#162431" />
        <path d="M378 449h66v58h-66Z" fill="#23323e" />
        <path d="m368 452 42-43 43 43Z" fill="#14222e" />
        <path d="M315 352v-47h26v47" fill="#243440" />
        <path d="m309 307 18-33 20 33Z" fill="#14232f" />
      </g>
      <g fill="#d2a367">
        <path d="M220 457h12v16h-12ZM253 457h12v16h-12ZM316 433h11v16h-11ZM335 433h11v16h-11ZM395 470h12v15h-12Z" />
        <path d="M321 321h12v16h-12Z" />
      </g>
      <path
        d="M320 489q-12 39 37 61t-15 38"
        fill="none"
        stroke="#625a48"
        opacity=".42"
        strokeWidth="16"
      />
      <path
        d="M55 558q158-32 263 15t271-20"
        fill="none"
        stroke="#8b7c5f"
        strokeWidth="1"
        opacity=".2"
      />
      <g fill="#cdb580">
        <path d="m466 163 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" />
        <circle cx="164" cy="207" r="2" />
      </g>
    </svg>
  );
}
export const DecorativeIcons = { Moon, Sun, Users, Crown };
