import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { BottomNav, BottomNavLinks, SideNav, SideNavLinks } from "@/components/Nav";
import { logout } from "@/app/actions/auth";
import { authRequired } from "@/lib/auth";
import { currentUser } from "@/lib/session";

function Logo({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-sndn.svg" alt="SNDN Works" className={className} />;
}

async function UserBox() {
  const user = await currentUser();
  if (!user) return null;
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-brand">
          {user[0]}
        </span>
        <span className="text-sm font-semibold">{user}</span>
      </div>
      {authRequired() && (
        <form action={logout}>
          <button className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-ink" title="Cerrar sesión">
            <LogOut size={17} />
          </button>
        </form>
      )}
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="no-print sticky top-0 hidden h-screen flex-col justify-between border-r border-line bg-surface px-4 py-6 lg:flex">
        <div>
          <div className="mb-8 px-2">
            <Logo className="h-9 w-auto" />
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted">Contabilidad</p>
          </div>
          <Suspense fallback={<SideNavLinks />}>
            <SideNav />
          </Suspense>
        </div>
        <Suspense fallback={<div className="h-12 rounded-xl bg-cream" />}>
          <UserBox />
        </Suspense>
      </aside>

      <header className="no-print flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <Logo className="h-7 w-auto" />
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Contabilidad</span>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-8 sm:pt-10 lg:pb-12">{children}</main>
      <Suspense fallback={<BottomNavLinks />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
