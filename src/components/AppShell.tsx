import { Link } from "@tanstack/react-router";
import { BarChart3, BookOpen, CircleAlert, Layers, UserRound } from "lucide-react";
import type { ReactNode } from "react";

const NAV = [
  { to: "/", label: "复习", icon: Layers },
  { to: "/words", label: "词库", icon: BookOpen },
  { to: "/mistakes", label: "错题", icon: CircleAlert },
  { to: "/stats", label: "统计", icon: BarChart3 },
  { to: "/settings", label: "我的", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col bg-background">
      <main className="safe-top flex-1 px-4 pb-28">{children}</main>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur" aria-label="主导航">
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                activeOptions={{ exact: to === "/" }}
                className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground data-[status=active]:font-semibold data-[status=active]:text-primary"
              >
                <Icon className="size-6" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pb-4 pt-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </header>
  );
}
