import Link from "next/link";

const linkClass =
  "text-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8 text-sm text-muted sm:mt-24">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 lg:px-8">
        <p className="max-w-2xl">
          Unofficial fan content. Card data and images from{" "}
          <a href="https://scryfall.com" target="_blank" rel="noopener noreferrer" className={linkClass}>
            Scryfall
          </a>{" "}
          and community tags from{" "}
          <a href="https://tagger.scryfall.com" target="_blank" rel="noopener noreferrer" className={linkClass}>
            Scryfall Tagger
          </a>
          . Not endorsed by Wizards of the Coast or Scryfall.
        </p>
        <nav aria-label="Footer" className="flex flex-shrink-0 gap-5">
          <Link href="/explain" className={linkClass}>
            Explain a query
          </Link>
          <Link href="/about" className={linkClass}>
            About
          </Link>
          <Link href="/privacy" className={linkClass}>
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
