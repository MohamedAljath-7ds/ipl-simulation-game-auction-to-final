"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect } from "react";
import { X } from "lucide-react";
import type { PlayerDef } from "@/lib/data/types";
import { cn, initials, ROLE_COLOR, ROLE_LABEL } from "@/lib/shared";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      className={cn(
        "btn",
        variant === "primary" && "btn-primary",
        variant === "secondary" && "btn-secondary",
        variant === "ghost" && "btn-ghost",
        variant === "danger" && "btn-danger",
        size === "sm" && "btn-sm",
        size === "lg" && "px-5 py-3 text-sm",
        className,
      )}
      {...props}
    />
  );
}

export function Panel({
  children,
  className,
  hover,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div className={cn("panel", hover && "panel-hover", className)}>{children}</div>
  );
}

export function Chip({
  children,
  tone,
  className,
}: {
  children: ReactNode;
  tone?: "lime" | "gold" | "danger" | "default";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "chip",
        tone === "lime" && "chip-lime",
        tone === "gold" && "chip-gold",
        tone === "danger" && "chip-danger",
        className,
      )}
    >
      {children}
    </span>
  );
}

function textColorFor(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#ffffff";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#0a1206" : "#ffffff";
}

export function TeamBadge({
  short,
  color,
  accent,
  size = "md",
  className,
}: {
  short: string;
  color: string;
  accent: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const dims =
    size === "xs"
      ? "h-6 w-6 text-[9px] rounded-lg"
      : size === "sm"
        ? "h-8 w-8 text-[10px] rounded-lg"
        : size === "lg"
          ? "h-14 w-14 text-sm rounded-2xl"
          : size === "xl"
            ? "h-20 w-20 text-lg rounded-3xl"
            : "h-10 w-10 text-[11px] rounded-xl";
  return (
    <div
      className={cn(
        "font-display font-extrabold flex items-center justify-center tracking-wide shrink-0",
        dims,
        className,
      )}
      style={{
        background: `linear-gradient(135deg, ${color}, ${accent})`,
        color: textColorFor(color),
        border: `1px solid ${accent}66`,
        boxShadow: `0 6px 20px ${color}33`,
      }}
    >
      {short}
    </div>
  );
}

export function PlayerAvatar({
  player,
  size = "md",
  className,
}: {
  player: Pick<PlayerDef, "name" | "role">;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const role = player.role;
  const color = ROLE_COLOR[role];
  const dims = size === "sm" ? "h-8 w-8 text-[10px]" : size === "lg" ? "h-14 w-14 text-base" : "h-11 w-11 text-xs";
  return (
    <div
      className={cn(
        "rounded-2xl font-display font-bold flex items-center justify-center shrink-0",
        dims,
        className,
      )}
      style={{
        background: `linear-gradient(150deg, ${color}26, ${color}0a)`,
        border: `1px solid ${color}55`,
        color,
      }}
      title={ROLE_LABEL[role]}
    >
      {initials(player.name)}
    </div>
  );
}

export function StatBar({
  label,
  value,
  tone = "default",
  compact,
}: {
  label: string;
  value: number;
  tone?: "default" | "warm" | "cool";
  compact?: boolean;
}) {
  return (
    <div className={compact ? "" : "mb-2.5"}>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--muted)]">{label}</span>
        <span className="font-semibold text-slate-200">{Math.round(value)}</span>
      </div>
      <div className="stat-track mt-1">
        <div
          className={cn(
            "stat-fill",
            tone === "warm" && "stat-fill-warm",
            tone === "cool" && "stat-fill-cool",
          )}
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export function SectionHead({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--lime)]">
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
          {title}
        </h2>
        {subtitle && <p className="mt-1 max-w-2xl text-xs text-[var(--muted)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "default" | "lime" | "gold";
}) {
  return (
    <div className="panel-soft px-3.5 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
        {label}
      </p>
      <p
        className={cn(
          "font-display mt-1 text-2xl font-bold leading-none text-white",
          tone === "lime" && "text-[var(--lime)]",
          tone === "gold" && "text-[var(--gold)]",
        )}
      >
        {value}
      </p>
      {sub && <div className="mt-1 text-[11px] text-[var(--muted)]">{sub}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        className={cn(
          "panel relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-b-none sm:rounded-b-[20px]",
          wide ? "sm:max-w-4xl" : "sm:max-w-2xl",
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[#0b1622]/95 px-5 py-3.5 backdrop-blur">
          <h3 className="font-display text-xl font-bold text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--muted)] transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ProgressRing({
  value,
  size = 64,
  stroke = 5,
  color = "#c8f542",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(148,163,184,0.16)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          style={{ transition: "stroke-dashoffset 300ms linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] px-6 py-10 text-center">
      {icon && <div className="text-[var(--muted)]">{icon}</div>}
      <p className="font-display text-lg font-bold text-white">{title}</p>
      {text && <p className="max-w-sm text-xs text-[var(--muted)]">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("divider", className)} />;
}

export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative flex h-2 w-2", className)}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--lime)] opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--lime)]" />
    </span>
  );
}
