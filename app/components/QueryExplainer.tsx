"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CatalogValuePicker,
  getTokenClassName,
  isSetToken,
  QueryVariantMenu,
  useSetNames,
} from "@/app/components/QueryTokenPreview";
import { explainQuery, type ExplainWarning } from "@/lib/query-explain";
import { catalogKindOf, getTokenVariants } from "@/lib/query-variants";

const EXAMPLES = [
  't:creature (o:"draw a card" or kw:flying) -c:r',
  "o:/(?<!this )creature[^.]*die[^.]*gain[^.]*life/ t:creature",
  `name:'Henzie "Toolbox" Torre' t:creature`,
  "f:modern mv<=2",
  "t:creature (kw:flying or",
];

const linkClass =
  "inline-flex min-h-[44px] items-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:border-accent hover:bg-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

const WARNING_STYLES: Record<ExplainWarning["severity"], { label: string; className: string }> = {
  error: { label: "Error", className: "text-red-700 dark:text-red-300" },
  warning: { label: "Warning", className: "text-amber-800 dark:text-amber-300" },
};

/** Deep groups stop indenting so a phone keeps room for the text. */
const MAX_INDENT = 4;

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

type QueryExplainerProps = {
  initialQuery: string;
  maxLength: number;
};

export default function QueryExplainer({ initialQuery, maxLength }: QueryExplainerProps) {
  const [query, setQuery] = useState(initialQuery);
  const { summary, parts, warnings } = useMemo(() => explainQuery(query), [query]);
  const setNameOf = useSetNames(parts);
  const trimmed = query.trim();
  const errors = warnings.filter((warning) => warning.severity === "error").length;
  const problemCount = [
    errors > 0 && countOf(errors, "error"),
    warnings.length > errors && countOf(warnings.length - errors, "warning"),
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="explain-query" className="text-sm font-medium text-foreground">
          Scryfall query
        </label>
        <textarea
          id="explain-query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={maxLength}
          rows={3}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder='t:creature o:"draw a card"'
          className="mt-2 w-full rounded-xl border border-border bg-surface px-4 py-3 font-mono text-sm text-foreground placeholder:text-muted-soft focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
        <div className="mt-3">
          <div className="text-sm text-muted">Try an example</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setQuery(example)}
                className="max-w-full truncate min-h-[40px] rounded-lg border border-border px-3 font-mono text-xs text-muted transition-colors hover:border-accent hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      {trimmed && (
        <>
          {(summary || warnings.length > 0) && (
            <section aria-label="Summary" className="rounded-xl bg-accent-muted px-5 py-4">
              <h2 className="text-sm font-semibold text-accent">In plain English</h2>
              {summary && <p className="mt-1 text-lg leading-snug text-foreground">{summary}</p>}
              <p aria-live="polite" className="mt-2 text-sm text-muted">
                {problemCount.length > 0 && `${problemCount.join(" and ")} marked below.`}
              </p>
            </section>
          )}

          <section aria-label="Part by part">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-foreground">Part by part</h2>
            <ol className="mt-1 divide-y divide-border">
              {parts.map((part, index) => (
                <li
                  key={`${part.start}-${index}`}
                  style={{ paddingLeft: `${Math.min(part.depth, MAX_INDENT) * 0.75}rem` }}
                  className="py-3 sm:grid sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-4"
                >
                  <div>
                    <code
                      className={`inline-block max-w-full break-all px-1.5 py-1 font-mono text-xs leading-tight sm:px-2 sm:text-sm ${getTokenClassName(part)}`}
                    >
                      {part.raw}
                    </code>
                  </div>
                  <div className="mt-2 text-sm sm:mt-0">
                    <div className="font-semibold text-foreground">{part.title}</div>
                    {part.firstMention && <p className="mt-1 text-muted">{part.description}</p>}
                    {isSetToken(part) && <p className="mt-1 text-muted">Set name: {setNameOf(part)}</p>}
                    {part.firstMention && part.tip && <p className="mt-1 text-muted-soft">Tip: {part.tip}</p>}
                    {part.warnings.map((warning) => (
                      <p key={warning.message} className={`mt-1 ${WARNING_STYLES[warning.severity].className}`}>
                        <span className="font-semibold">{WARNING_STYLES[warning.severity].label}: </span>
                        {warning.message}
                      </p>
                    ))}
                    {(() => {
                      const groups = getTokenVariants(part, query);
                      const catalogKind = catalogKindOf(part);
                      if (groups.length === 0 && !catalogKind) return null;
                      const count = groups.reduce((n, g) => n + g.variants.length, 0);
                      return (
                        <details className="mt-2 rounded-lg border border-border bg-surface-muted/60 px-3 py-2">
                          <summary className="cursor-pointer text-sm text-accent">
                            Other ways to write this{count > 0 ? ` (${count})` : ""}
                          </summary>
                          {groups.length > 0 && <QueryVariantMenu groups={groups} onPick={setQuery} className="mt-2" />}
                          {catalogKind && (
                            <div className="mt-2">
                              <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted-soft">
                                Values from the catalog
                              </div>
                              <div className="mt-1">
                                <CatalogValuePicker key={query} token={part} query={query} onPick={setQuery} />
                              </div>
                            </div>
                          )}
                        </details>
                      );
                    })()}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/search?q=${encodeURIComponent(trimmed)}`}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Search this query
            </Link>
            <a
              href={`https://scryfall.com/search?q=${encodeURIComponent(trimmed)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              View on Scryfall
            </a>
          </div>
        </>
      )}
    </div>
  );
}
