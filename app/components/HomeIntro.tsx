import Link from "next/link";
import { getTokenClassName } from "@/app/components/QueryTokenPreview";
import { tokenizeQuery } from "@/lib/query-tokens";

/** English on the left, the syntax the app writes for it on the right (checked against the live app). */
const PHRASEBOOK: Array<{ title: string; entries: Array<[phrase: string, syntax: string]> }> = [
  {
    title: "What it does",
    entries: [
      ["creatures with flying", "kw:flying"],
      ["removal spells", "function:removal"],
      ["cards that draw cards", "function:draw-engine"],
    ],
  },
  {
    title: "What it looks like",
    entries: [
      ["goblin artwork", "art:goblin"],
      ["a black cat in the art", "art:black-cat"],
      ["art by Rebecca Guay", 'a:"Rebecca Guay"'],
    ],
  },
  {
    title: "Where it fits",
    entries: [
      ["Dimir colors", "id:ub"],
      ["legal in Pauper", "f:pauper"],
      ["3 mana or less", "mv<=3"],
    ],
  },
];

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
    {children}
  </code>
);

const FAQ: Array<{ q: string; a: React.ReactNode }> = [
  {
    q: "How do I find a Magic card I can't remember?",
    a: "Describe what you remember in plain English — a color, mechanic, artwork detail, or how it played. For example: \"blue instant that counters spells for 2 mana\", \"black creature with deathtouch and lifelink\", or \"art with a lighthouse\". The tool converts your description into a Scryfall query automatically.",
  },
  {
    q: "Can I search Commander, Modern, or Pauper cards?",
    a: "Yes. Include the format in your query and results are filtered by legality. For example: \"Commander legal ramp spells under 3 mana\", \"Modern removal instant\", or \"Pauper blue fliers\". Supported formats include Commander, Modern, Pauper, Standard, Pioneer, Legacy, Vintage, and more.",
  },
  {
    q: "Does it support Scryfall Tagger art and function tags?",
    a: (
      <>
        Yes — both in natural language and directly. Use <Code>art:</Code> for artwork subjects (e.g.{" "}
        <Code>art:dragon</Code>, <Code>art:lighthouse</Code>) and <Code>function:</Code> for card roles (e.g.{" "}
        <Code>function:removal</Code>, <Code>function:card-advantage</Code>). You can also just describe the art or role
        in plain language — <Code>cards with dragon artwork</Code> or <Code>removal spells</Code> both work.
      </>
    ),
  },
  {
    q: "Can I type Scryfall syntax directly?",
    a: (
      <>
        Yes. If your query looks like Scryfall syntax — e.g. <Code>t:creature c:r cmc&lt;=3</Code> or{" "}
        <Code>name:&quot;Sol Ring&quot; game:paper</Code> — it is passed directly to Scryfall without any conversion. You
        can also edit the generated query after a natural language search.
      </>
    ),
  },
  {
    q: "How do I search by color or color identity?",
    a: "Use color names, guild names, or shard/wedge names directly. For example: \"Dimir creatures\", \"Gruul aggro\", \"white and green ramp\", or \"Temur spells\". You can also specify \"exactly Rakdos\" vs \"including black and red\" if you need strict or inclusive color filtering.",
  },
];

const headingClass = "font-display text-2xl font-bold uppercase tracking-wide text-foreground sm:text-3xl";

/** The home page below the search: a phrasebook of runnable examples and the FAQ. */
export default function HomeIntro({ onRun }: { onRun: (query: string) => void }) {
  return (
    <>
      <section aria-labelledby="phrasebook-heading" className="border-t border-border py-12 sm:py-16">
        <h2 id="phrasebook-heading" className={headingClass}>
          A phrasebook for Scryfall
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          Say it your way and see how Scryfall says it. Pick any line to run it, then open a term in the results to learn
          what it does.
        </p>
        <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-3">
          {PHRASEBOOK.map(({ title, entries }) => (
            <div key={title}>
              <h3 className="font-semibold text-foreground">{title}</h3>
              <ul className="mt-2 divide-y divide-border border-y border-border">
                {entries.map(([phrase, syntax]) => (
                  <li key={phrase}>
                    <button
                      type="button"
                      onClick={() => onRun(phrase)}
                      className="group flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left transition-[padding,background-color] duration-200 hover:bg-surface hover:px-3 focus-visible:bg-surface focus-visible:px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                    >
                      <span className="text-muted transition-colors group-hover:text-foreground">{phrase}</span>
                      <code
                        className={`shrink-0 px-2 py-1 font-mono text-xs leading-tight ${getTokenClassName(tokenizeQuery(syntax)[0])}`}
                      >
                        {syntax}
                      </code>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="faq-heading"
        className="grid gap-x-10 gap-y-6 border-t border-border py-12 sm:py-16 lg:grid-cols-3"
      >
        <div>
          <h2 id="faq-heading" className={headingClass}>
            How it works
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted">
            Results come live from Scryfall. A project by{" "}
            <Link href="/about" className="text-accent underline-offset-2 hover:underline">
              Cardboard Cultist
            </Link>
            , still evolving: if a search misses, use “Report this search” above the results.
          </p>
        </div>
        <div className="divide-y divide-border border-y border-border lg:col-span-2">
          {FAQ.map(({ q, a }, index) => (
            // A shared name makes the browser keep one answer open at a time.
            <details key={q} name="faq" open={index === 0} className="faq-item group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
                {q}
                <span
                  aria-hidden="true"
                  className="text-2xl font-light leading-none text-muted transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <div className="max-w-2xl pb-5 leading-relaxed text-muted">{a}</div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
