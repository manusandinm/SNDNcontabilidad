import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function PageHeader({
  title,
  highlight,
  subtitle,
  actions,
}: {
  title: string;
  highlight?: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
          {title}
          {highlight && (
            <>
              {" "}
              <span className="text-brand-strong">{highlight}</span>
            </>
          )}
        </h1>
        {subtitle && <p className="mt-2 max-w-2xl text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Etiqueta de sección con la línea amarilla, como "INCLUYE ———" de las propuestas. */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-center gap-4", className)}>
      <span className="text-sm font-bold uppercase tracking-wide">{children}</span>
      <span className="h-px flex-1 bg-brand" />
    </div>
  );
}

export function Card({
  children,
  className,
  tone = "white",
}: {
  children: ReactNode;
  className?: string;
  tone?: "white" | "cream" | "band" | "dark";
}) {
  const tones = {
    white: "bg-surface border border-line",
    cream: "bg-cream",
    band: "bg-brand-band",
    dark: "bg-ink text-white",
  };
  return <div className={cx("rounded-2xl p-5 sm:p-6", tones[tone], className)}>{children}</div>;
}

type ButtonVariant = "primary" | "dark" | "ghost" | "danger";
const buttonStyles: Record<ButtonVariant, string> = {
  primary: "bg-brand text-ink hover:bg-brand-strong shadow-[0_2px_0_rgba(0,0,0,0.08)]",
  dark: "bg-ink text-white hover:bg-ink-soft",
  ghost: "bg-surface text-ink border border-line hover:border-ink/30",
  danger: "bg-surface text-neg border border-line hover:border-neg/50",
};
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button className={cx(buttonBase, buttonStyles[variant], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={cx(buttonBase, buttonStyles[variant], className)} {...props} />;
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Pill({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "muted" | "pos" | "neg" | "dark" }) {
  const tones = {
    brand: "bg-brand text-ink",
    muted: "bg-[#f1ece4] text-ink-soft",
    pos: "bg-[#e3f3e9] text-pos",
    neg: "bg-[#fbe6e2] text-neg",
    dark: "bg-ink text-white",
  };
  return (
    <span className={cx("inline-flex items-center rounded-full px-3 py-1 text-xs font-bold", tones[tone])}>
      {children}
    </span>
  );
}

/** Bloque de cifra destacada. */
export function Stat({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: "pos" | "neg";
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted">
        {icon && <span className="text-brand-strong">{icon}</span>}
        {label}
      </div>
      <div
        className={cx(
          "num text-3xl font-extrabold tracking-tight",
          tone === "pos" && "text-pos",
          tone === "neg" && "text-neg",
        )}
      >
        {value}
      </div>
      {sub && <div className="text-sm text-muted">{sub}</div>}
    </Card>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <p className="text-lg font-bold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-muted">{text}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-2xl bg-[#f1ece4]", className)} />;
}

export function LoadingBlock() {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
