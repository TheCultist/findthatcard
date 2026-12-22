import Image from "next/image";
import Link from "next/link";
import ThemeToggle from "@/app/components/ThemeToggle";

const navLinkClass =
  "rounded-md px-2 py-2 text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-3";

/**
 * Shared top bar. With `search` it stays in view while scrolling; on phones the logo row scrolls
 * away and only the search row sticks.
 */
export default function SiteHeader({ search, busy = false }: { search?: React.ReactNode; busy?: boolean }) {
  return (
    <header
      className={
        search
          ? "sticky -top-14 z-50 border-b border-border bg-background/95 backdrop-blur sm:top-0"
          : "relative z-50"
      }
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-4 sm:h-16 sm:flex-nowrap sm:gap-x-6 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex h-14 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Image src="/brand/cardicon.svg" alt="" width={32} height={32} unoptimized className="h-8 w-8" priority />
          <span className="whitespace-nowrap font-display text-lg font-bold uppercase leading-none tracking-wide text-foreground">
            Find That Card
          </span>
        </Link>
        {search && <div className="order-last w-full pb-2.5 sm:order-none sm:w-auto sm:flex-1 sm:pb-0">{search}</div>}
        <nav aria-label="Main" className="ml-auto flex items-center">
          <Link href="/explain" className={navLinkClass}>
            Explain
          </Link>
          <Link href="/about" className={navLinkClass}>
            About
          </Link>
          <ThemeToggle />
        </nav>
      </div>
      {busy && (
        <div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 overflow-hidden">
          <div className="h-full w-1/3 animate-progress-bar bg-brand" />
        </div>
      )}
    </header>
  );
}
