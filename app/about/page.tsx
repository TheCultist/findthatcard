import type { Metadata } from "next";
import Image from "next/image";
import SiteFooter from "@/app/components/SiteFooter";
import SiteHeader from "@/app/components/SiteHeader";

export const metadata: Metadata = {
  title: "Cardboard Cultist — MTG Creator",
  description:
    "Meet Cardboard Cultist, creator of Find That Card — the free MTG card search that turns natural language into Scryfall queries. Commander, art tags, and more.",
  openGraph: {
    title: "About | Find That Card - MTG Card Search",
    description:
      "Meet Cardboard Cultist, creator of Find That Card — the free MTG card search that turns natural language into Scryfall queries.",
    url: "https://www.findthatcard.net/about",
  },
};

const socialLinkClass =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-surface px-5 text-sm font-medium text-foreground transition-colors hover:border-accent hover:bg-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
        <div className="mb-8">
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-foreground sm:text-5xl">About</h1>
          <p className="mt-2 text-lg text-muted">
            Meet the creator behind Find That Card.
          </p>
        </div>

        <section className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-10">
          <Image
            src="/brand/Cardboard Cultist Profile Pic.png"
            alt="Cardboard Cultist logo"
            width={180}
            height={180}
            className="h-32 w-32 shrink-0 rounded-full object-cover sm:h-44 sm:w-44"
            priority
          />
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-foreground">Cardboard Cultist</h2>
            <p className="mt-1 text-accent">MTG content creator</p>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              Find That Card is a personal project by Cardboard Cultist, an MTG content creator focused on Commander, card
              discovery, and MTG memes. The goal is to make it fast and fun to find the perfect card by describing what you
              remember or want to build.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href="https://www.instagram.com/card_cultist/"
                target="_blank"
                rel="noopener noreferrer"
                className={socialLinkClass}
              >
                Instagram
              </a>
              <a
                href="https://www.tiktok.com/@cardboardcultist"
                target="_blank"
                rel="noopener noreferrer"
                className={socialLinkClass}
              >
                TikTok
              </a>
              <a
                href="https://www.youtube.com/@card_cultist"
                target="_blank"
                rel="noopener noreferrer"
                className={socialLinkClass}
              >
                YouTube
              </a>
            </div>
          </div>
        </section>

        <section className="mt-14 border-t border-border pt-10">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-foreground">Other projects</h2>
          <a
            href="https://stormcount.gg"
            target="_blank"
            rel="noopener noreferrer"
            className="group mt-4 block rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <h3 className="text-lg font-semibold text-foreground">Storm Count</h3>
            <p className="mt-1 leading-relaxed text-muted">
              MTG higher-or-lower: guess whether each card&apos;s mana value beats the last, chain correct calls to climb
              your storm count. Daily leaderboard runs and endless survival mode.
            </p>
            <span className="mt-3 inline-block font-medium text-accent group-hover:underline">stormcount.gg</span>
          </a>
        </section>
      </div>
      <SiteFooter />
    </main>
  );
}
