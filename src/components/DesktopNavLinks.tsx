import Link from "next/link";
import { cn } from "@/lib/cn";
import { isActive, NAV_ITEMS } from "./nav-items";

/** Links da navbar (desktop). Sem `pathname` nenhum item aparece como ativo (fallback do Suspense). */
export function DesktopNavLinks({ pathname = "" }: { pathname?: string }) {
  return (
    <nav aria-label="Principal" className="ml-2 hidden items-center gap-1 md:flex lg:ml-4">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item, pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors lg:px-4",
              active ? "bg-primary-soft text-primary" : "text-text-muted hover:bg-primary-faint hover:text-primary",
            )}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {/* Com 4 itens, entre 768 e 1023 px só cabem os rótulos curtos. */}
            <span className="lg:hidden">{item.shortLabel}</span>
            <span className="max-lg:hidden">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
