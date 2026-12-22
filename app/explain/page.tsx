import type { Metadata } from "next";
import QueryExplainer from "@/app/components/QueryExplainer";
import SiteFooter from "@/app/components/SiteFooter";
import SiteHeader from "@/app/components/SiteHeader";

const MAX_QUERY_LENGTH = 2_000;

export const metadata: Metadata = {
  title: "Explain a Scryfall Query",
  description:
    "Paste a Scryfall query to see what each part does, read it in plain English, and catch broken syntax before you search.",
  alternates: { canonical: "https://www.findthatcard.net/explain" },
  openGraph: {
    title: "Explain a Scryfall Query | Find That Card",
    description: "See what each part of a Scryfall query does, in plain English.",
    url: "https://www.findthatcard.net/explain",
  },
};

type ExplainPageProps = {
  searchParams?: Promise<{ q?: string | string[] }>;
};

export default async function ExplainPage({ searchParams }: ExplainPageProps) {
  const rawQuery = (await searchParams)?.q;
  const query = (Array.isArray(rawQuery) ? rawQuery[0] ?? "" : rawQuery ?? "").slice(0, MAX_QUERY_LENGTH);

  return (
    <main className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
        <div className="mb-8">
          <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-foreground sm:text-5xl">
            Explain a query
          </h1>
          <p className="mt-2 text-lg text-muted">
            Paste a Scryfall query to see what each part does and learn the syntax as you go.
          </p>
        </div>
        <QueryExplainer initialQuery={query} maxLength={MAX_QUERY_LENGTH} />
      </div>
      <SiteFooter />
    </main>
  );
}
