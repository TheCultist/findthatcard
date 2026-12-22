"use client";

import React, { useState, FormEvent, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  XMarkIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
} from "@heroicons/react/24/outline";
import { SearchResponse, ErrorResponse } from "@/types/scryfall";
import { getRandomExamples } from "@/lib/example-queries";
import { getRandomProTip } from "@/lib/pro-tips";
import { fetchSymbolData } from "@/lib/scryfall/symbols";
import CardCard from "@/app/components/CardCard";
import QueryTokenPreview from "@/app/components/QueryTokenPreview";
import { getColorSemanticSelectors } from "@/lib/query-tokens";
import { applyPrefer, DEFAULT_PREFER, PREFER_OPTIONS, preferFromParams } from "@/lib/search-prefer";
import { formatErrorMessage } from "@/lib/utils/errors";
import CardDetailPanel from "@/app/components/CardDetailPanel";
import HeroDemo from "@/app/components/HeroDemo";
import HomeIntro from "@/app/components/HomeIntro";
import SiteFooter from "@/app/components/SiteFooter";
import SiteHeader from "@/app/components/SiteHeader";
import BugReportButton from "@/app/components/BugReportButton";
import { getQueryFromSlug } from "@/lib/search-slug";
import { buildSearchUrl, parsePage, searchFromUrl } from "@/lib/search-url";
import {
  canRunEdited,
  editStash,
  provenanceForEditedRun,
  provenanceForFreshRun,
  queryChanged as provenanceQueryChanged,
  recallRun,
  rememberRun,
  resultsUrlQuery,
  type EditStash,
  type Provenance,
} from "@/lib/search-provenance";
import {
  SORT_KEYS,
  SORT_LABELS,
  normalizeSort,
  sortFromParams,
  sortKeyOf,
  type SearchSort,
  type SortDir,
  type SortKey,
} from "@/lib/search-sort";
import {
  RECENT_SEARCHES_KEY,
  addRecentSearch,
  getBrowserStorage,
  loadRecentSearches,
  removeRecentSearch,
  saveRecentSearches,
} from "@/lib/recent-searches";

type SearchOptions = {
  updateUrl?: boolean;
  /**
   * Set for pagination, which re-runs the same query rather than starting a new
   * one. Without it, landing back on page 1 would blank the grid, reset the
   * edited Scryfall query, and tear down an open card detail panel.
   */
  keepResults?: boolean;
  /**
   * Query to put in the URL when it differs from the one sent to the API:
   * pagination re-sends the generated Scryfall query but keeps the user's words.
   */
  urlQuery?: string;
  /**
   * Where this run's results come from. Set when running the edited chip row (or restoring one),
   * which keeps the natural-language source; a fresh top-box run owns the provenance itself.
   */
  provenance?: Provenance;
  /** Chip edits this run replaces, so the offer to restore them survives a change of route. */
  restorable?: EditStash | null;
};

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

const secondaryButton = `inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:border-accent hover:bg-accent-muted disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[40px] ${focusRing}`;

const primaryButton = `inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg bg-brand font-semibold text-on-brand transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${focusRing}`;

const GRID_CLASS =
  "grid grid-flow-row-dense grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4 xl:grid-cols-5";

/** One swipeable row on phones, wrapping from tablets up. The padding keeps focus rings from being cut. */
const SCROLL_ROW_CLASS =
  "-mx-4 overflow-x-auto px-4 py-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0";

/** A select with its label inside the same control. */
function ToolbarSelect({
  label,
  className = "",
  children,
  ...select
}: { label: string } & React.ComponentProps<"select">) {
  return (
    <label
      className={`flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-lg border border-border bg-surface pl-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-accent hover:border-accent sm:min-h-[40px] ${className}`}
    >
      <span className="shrink-0 text-muted">{label}</span>
      <select
        {...select}
        className="min-w-0 flex-1 cursor-pointer self-stretch truncate rounded-r-lg bg-surface pr-1 font-medium text-foreground focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        {children}
      </select>
    </label>
  );
}

function cavernHoldBanner(key: string) {
  return (
    <div key={key} className="col-span-full my-4">
      <p className="mb-1 text-[10px] text-muted">Advertisement</p>
      <a
        href="https://cavernhold.pxf.io/yZ2rMG"
        target="_blank"
        rel="noopener noreferrer sponsored"
        className="block w-full cursor-pointer"
      >
        <Image
          src="/brand/ch_ad_banner_horizontal.png"
          alt="CavernHold – Now that you found your cards, carry them in style."
          width={1200}
          height={200}
          className="w-full rounded-xl"
          priority={false}
        />
      </a>
    </div>
  );
}

type SearchPageProps = {
  /** Page-1 results rendered on the server (pre-built SEO pages): no client search on load. */
  initial?: { query: string; result: SearchResponse };
};

export default function SearchPage({ initial }: SearchPageProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams<{ slug?: string | string[] }>();
  const getQueryFromUrl = useCallback(() => {
    const paramQuery = searchParams.get("q");
    if (paramQuery) {
      return paramQuery;
    }
    if (params?.slug) {
      const slugValue = params.slug;
      if (Array.isArray(slugValue) && slugValue.length === 0) {
        return "";
      }
      return getQueryFromSlug(slugValue);
    }
    return "";
  }, [params?.slug, searchParams]);
  /** The query/page/sort/printings the URL effect last handled (or that we pushed and ran ourselves). */
  const lastUrlSearchRef = useRef({
    query: initial?.query ?? "",
    page: 1,
    sort: initial ? "" : sortKeyOf(sortFromParams(searchParams)),
    prefer: initial ? DEFAULT_PREFER : preferFromParams(searchParams),
  });
  /**
   * The sort every search uses. Read through a ref inside handleSearch: making it a dependency would
   * change handleSearch on every sort change and re-run the URL effect before router.push had updated
   * the URL, firing a duplicate unsorted search.
   */
  const sortRef = useRef<SearchSort | null>(initial ? null : sortFromParams(searchParams));
  /** The Printings choice every search uses; a ref for the same reason as sortRef. */
  const preferRef = useRef<string>(initial ? DEFAULT_PREFER : preferFromParams(searchParams));
  const recentRowRef = useRef<HTMLDivElement | null>(null);
  const recentSearchesRef = useRef<string[]>([]);
  /** False once a write failed (e.g. some private modes): the list then lives in memory for this page view. */
  const storageWorksRef = useRef(true);
  /** Monotonic id of the most recent /api/search call; older responses are dropped. */
  const searchSeqRef = useRef(0);
  /** Aborts the in-flight /api/search request when a newer search starts. */
  const searchAbortRef = useRef<AbortController | null>(null);
  const editableInputRef = useRef<HTMLTextAreaElement | null>(null);
  /** Set when a page fetch was triggered by stepping past the edge of the panel. */
  const pendingPanelEdgeRef = useRef<{ page: number; edge: "first" | "last" } | null>(null);
  const panelOpenRef = useRef(false);

  const [query, setQuery] = useState(initial?.query ?? "");
  const [editableQuery, setEditableQuery] = useState(initial?.result.scryfallQuery ?? "");
  const [results, setResults] = useState<SearchResponse | null>(initial?.result ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [exampleQueries, setExampleQueries] = useState<string[]>([]);
  const [proTip, setProTip] = useState("");
  const [provenance, setProvenance] = useState<Provenance>(
    () => recallRun(getQueryFromUrl())?.provenance ?? provenanceForFreshRun(initial?.query ?? "")
  );
  /** Chip edits a top-box search replaced; "Restore my edited query" brings them back. */
  const [restorable, setRestorable] = useState<EditStash | null>(
    () => recallRun(getQueryFromUrl())?.restorable ?? null
  );
  const [isEditingQuery, setIsEditingQuery] = useState(false);
  /**
   * The Scryfall query text of the last search that actually ran, and whether it failed. The
   * "Run query" button compares the edited text against it: same text and no failure means nothing to run.
   */
  const [lastRun, setLastRun] = useState<{ query: string; failed: boolean }>({
    query: initial?.result.scryfallQuery ?? "",
    failed: false,
  });
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [sort, setSort] = useState<SearchSort | null>(sortRef.current);
  const [prefer, setPrefer] = useState(preferRef.current);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  /** Applies a change to the stored list. Reads storage first so two open tabs don't overwrite each other. */
  const updateRecentSearches = useCallback((change: (list: string[]) => string[]) => {
    const storage = getBrowserStorage();
    const base = storageWorksRef.current && storage ? loadRecentSearches(storage) : recentSearchesRef.current;
    const next = change(base);
    storageWorksRef.current = saveRecentSearches(storage, next);
    recentSearchesRef.current = next;
    setRecentSearches(next);
  }, []);

  const handleSearch = useCallback(
    async (searchQuery: string, page: number = 1, options: SearchOptions = {}) => {
      if (!searchQuery.trim()) {
        return;
      }

      // Only the latest request may touch state; a slower, older response must not
      // overwrite a newer one (e.g. the Printings selector picked while a search was in flight).
      const seq = ++searchSeqRef.current;
      const isStale = () => seq !== searchSeqRef.current;
      // The older request is now irrelevant; its AbortError lands in a stale catch below.
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      try {
        const sort = sortRef.current;
        const prefer = preferRef.current;
        /** The push lands on another route, which mounts a new page: its URL effect runs this search. */
        let runsOnNextPage = false;
        if (options.updateUrl ?? true) {
          const nextUrl = buildSearchUrl(options.urlQuery ?? searchQuery, page, sort, prefer);
          const parsed = searchFromUrl(nextUrl);
          const next = { query: parsed.query, page: parsed.page, sort: sortKeyOf(parsed.sort), prefer: parsed.prefer };
          if (!options.keepResults) {
            // The push may land on another route (/search/<slug> or /search?q=), which remounts this page.
            rememberRun(next.query, {
              provenance: options.provenance ?? provenanceForFreshRun(searchQuery),
              restorable: options.restorable ?? null,
            });
          }
          const current = {
            query: getQueryFromUrl().trim(),
            page: parsePage(searchParams.get("page")),
            sort: sortKeyOf(sortFromParams(searchParams)),
            prefer: preferFromParams(searchParams),
          };
          if (
            next.query !== current.query ||
            next.page !== current.page ||
            next.sort !== current.sort ||
            next.prefer !== current.prefer
          ) {
            runsOnNextPage = nextUrl.split("?")[0] !== window.location.pathname;
            // Otherwise we run this search ourselves; stop the URL effect from firing a duplicate.
            if (!runsOnNextPage) lastUrlSearchRef.current = next;
            await Promise.resolve(router.push(nextUrl, { scroll: false })).catch((e) => {
              console.warn("[Search] router.push failed:", e);
            });
            if (isStale()) return;
          }
        }

        const isNewQuery = !options.keepResults;

        setLoading(true);
        setError(null);
        if (isNewQuery) {
          setResults(null);
          setEditableQuery("");
          setProvenance(options.provenance ?? provenanceForFreshRun(searchQuery));
        }
        // Stay in the loading state until the new page takes over.
        if (runsOnNextPage) return;

        try {
          const response = await fetch("/api/search", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              naturalQuery: searchQuery,
              page,
              ...(sort && { sort }),
              ...(prefer !== DEFAULT_PREFER && { prefer }),
            }),
            signal: controller.signal,
          });

          const data = await response.json();
          if (isStale()) return;

          if (!response.ok) {
            const errorData = data as ErrorResponse;
            setError(formatErrorMessage(errorData.error ?? "An error occurred"));
            if (errorData.scryfallQuery && isNewQuery) {
              setEditableQuery(errorData.scryfallQuery);
            }
            setLastRun((prev) => ({ query: isNewQuery ? errorData.scryfallQuery ?? "" : prev.query, failed: true }));
            return;
          }

          setResults(data as SearchResponse);
          setCurrentPage(data.page);
          setPageInput(String(data.page));
          setLastRun((prev) => ({ query: isNewQuery ? data.scryfallQuery : prev.query, failed: false }));
          if (isNewQuery) {
            setEditableQuery(data.scryfallQuery);
            // Only searches that ran: failures returned above, paging and re-sorting keep results.
            const typed = (options.urlQuery ?? searchQuery).trim();
            updateRecentSearches((list) => addRecentSearch(list, typed));
          }
        } catch (err) {
          if (isStale()) return;
          const message =
            err instanceof TypeError
              ? "Failed to connect to the server. Please try again."
              : formatErrorMessage(err);
          setError(message);
          setLastRun((prev) => ({ ...prev, failed: true }));
          console.error("Search error:", err);
        } finally {
          if (!isStale()) setLoading(false);
        }
      } catch (err) {
        if (isStale()) return;
        console.error("[Search] handleSearch failed:", err);
        setError(formatErrorMessage(err));
        setLoading(false);
      }
    },
    [getQueryFromUrl, router, searchParams, updateRecentSearches]
  );

  useEffect(() => {
    setExampleQueries(getRandomExamples(4));
  }, []);

  // Read after mount (the server has no localStorage, so rendering it eagerly would mismatch on
  // hydration) and follow changes made in other tabs.
  useEffect(() => {
    const load = () => {
      const list = loadRecentSearches(getBrowserStorage());
      recentSearchesRef.current = list;
      setRecentSearches(list);
    };
    load();
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === RECENT_SEARCHES_KEY) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // A search that lands on a pre-built SEO page never calls the API there, so record it here.
  useEffect(() => {
    if (initial && recallRun(initial.query)) {
      updateRecentSearches((list) => addRecentSearch(list, initial.query));
    }
  }, [initial, updateRecentSearches]);

  useEffect(() => {
    fetchSymbolData();
  }, []);

  // "/" jumps to the search box from anywhere on the page, as on most search sites.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest("input, textarea, select, dialog")) return;
      e.preventDefault();
      const input = document.getElementById("search-query") as HTMLInputElement | null;
      input?.focus();
      input?.select();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const urlQuery = getQueryFromUrl().trim();
    const urlPage = parsePage(searchParams.get("page"));
    const urlSort = sortFromParams(searchParams);
    const urlSortKey = sortKeyOf(urlSort);
    const urlPrefer = preferFromParams(searchParams);
    const last = lastUrlSearchRef.current;
    if (
      !urlQuery ||
      (urlQuery === last.query && urlPage === last.page && urlSortKey === last.sort && urlPrefer === last.prefer)
    ) {
      return;
    }
    // Same query, different page, order or printings (back/forward): keep the grid
    // and the query bar instead of starting over.
    const pageOnly = urlQuery === last.query;
    lastUrlSearchRef.current = { query: urlQuery, page: urlPage, sort: urlSortKey, prefer: urlPrefer };
    sortRef.current = urlSort;
    setSort(urlSort);
    preferRef.current = urlPrefer;
    setPrefer(urlPrefer);
    setQuery(urlQuery);
    setCurrentPage(urlPage);
    setPageInput(String(urlPage));
    void handleSearch(urlQuery, urlPage, {
      updateUrl: false,
      keepResults: pageOnly,
      provenance: recallRun(urlQuery)?.provenance,
    }).catch((err) => {
      console.error("[Search] URL-driven search failed:", err);
      setError(formatErrorMessage(err));
      setLoading(false);
    });
  }, [getQueryFromUrl, handleSearch, searchParams]);

  useEffect(() => {
    if (loading) {
      setProTip(getRandomProTip());
    }
  }, [loading]);

  // Auto-resize the textarea to fit its content whenever the query or editing state changes
  useEffect(() => {
    if (isEditingQuery && editableInputRef.current) {
      const el = editableInputRef.current;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [editableQuery, isEditingQuery]);

  /** True while the edited query differs from the one whose results are on screen. */
  const queryChanged = provenanceQueryChanged(editableQuery, lastRun.query);
  /** The "Run query" button and Enter run only something new, or a retry after a failure. */
  const canRunEditableQuery = !loading && canRunEdited(editableQuery, lastRun);

  const handleEditableQuerySearch = () => {
    if (!canRunEditableQuery) {
      return;
    }
    setRestorable(null);
    setCurrentPage(1);
    setPageInput("1");
    // A normal search of the edited Scryfall string: it lands in the URL (raw
    // Scryfall syntax skips the AI), so refresh/share reproduce it. The natural-language
    // source survives as provenance, shown as "Refined from".
    handleSearch(editableQuery, 1, { provenance: provenanceForEditedRun(provenance, editableQuery) });
  };

  /** Brings back the chip edits the last top-box search replaced, and runs them again. */
  const handleRestoreEditedQuery = () => {
    if (!restorable || loading) return;
    setRestorable(null);
    setEditableQuery(restorable.editableQuery);
    setCurrentPage(1);
    setPageInput("1");
    handleSearch(restorable.editableQuery, 1, { provenance: restorable.provenance });
  };

  const handleEditableQueryFocus = () => {
    setIsEditingQuery(true);
  };

  const handleEditableQueryBlur = () => {
    setIsEditingQuery(false);
  };

  /** The small Edit button: shows the raw query text and puts the cursor in it. */
  const handleEditQueryClick = () => {
    setIsEditingQuery(true);
    requestAnimationFrame(() => {
      const el = editableInputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  /** A variant picked from a chip's menu only edits the text; "Run query" or Enter runs it. */
  const handleChipVariantPick = (nextQuery: string) => {
    setEditableQuery(nextQuery);
  };

  /** Returns whether the page change was actually started. */
  const handlePageChange = (newPage: number): boolean => {
    if (!results || newPage < 1 || (newPage > currentPage && !results.has_more)) {
      return false;
    }
    // Page with the query that produced the grid: pending chip edits must not run by paging.
    const searchQuery = lastRun.query || editableQuery || query;
    if (!searchQuery) {
      return false;
    }
    handleSearch(searchQuery, newPage, { keepResults: true, urlQuery: resultsUrlQuery(provenance, lastRun, query) });
    return true;
  };

  const handleJumpToPage = () => {
    if (!results) {
      return;
    }
    const parsedPage = Number.parseInt(pageInput, 10);
    if (Number.isNaN(parsedPage)) {
      setPageInput(String(results.page));
      return;
    }
    const maxPage = Math.max(1, Math.ceil(results.total / results.per_page));
    const clampedPage = Math.min(Math.max(parsedPage, 1), maxPage);
    setPageInput(String(clampedPage));
    if (clampedPage !== results.page) {
      handlePageChange(clampedPage);
    }
  };


  useEffect(() => {
    if (results && !loading) {
      // Small delay to ensure DOM is updated before scrolling
      setTimeout(() => {
        // A page fetched by stepping through the detail panel must not yank the
        // page behind it around; the user is looking at the panel, not the grid.
        if (panelOpenRef.current) return;
        const queryElement = document.getElementById("query-display");
        if (queryElement) {
          queryElement.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          const resultsElement = document.getElementById("results-section");
          if (resultsElement) {
            resultsElement.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }
      }, 100);
    }
  }, [results, loading]);

  // A new result set normally invalidates the open card's position and closes the
  // panel — unless the page was fetched by stepping past the edge of the previous
  // one, in which case we land on the card that continues the sequence.
  useEffect(() => {
    const pending = pendingPanelEdgeRef.current;
    pendingPanelEdgeRef.current = null;

    if (!results || results.cards.length === 0) {
      setSelectedIndex(null);
      return;
    }
    if (pending && pending.page === (results.from_page ?? results.page)) {
      setSelectedIndex(pending.edge === "first" ? 0 : results.cards.length - 1);
      return;
    }
    setSelectedIndex(null);
  }, [results]);

  const resultCards = results?.cards;
  const selectedCard =
    selectedIndex !== null ? resultCards?.[selectedIndex] ?? null : null;

  panelOpenRef.current = selectedCard !== null;

  // Not `page - 1` when empty pages were skipped: asking for one of those lands back here.
  const previousPage = results ? (results.from_page ?? results.page) - 1 : 0;

  const canStepBack =
    selectedIndex !== null && !!results && (selectedIndex > 0 || previousPage >= 1);
  const canStepForward =
    selectedIndex !== null && !!results && !!resultCards &&
    (selectedIndex < resultCards.length - 1 || results.has_more);

  /** Move one card forward/back, crossing into the adjacent page when needed. */
  const stepCard = (direction: -1 | 1) => {
    if (selectedIndex === null || !results || !resultCards || loading) {
      return;
    }
    const target = selectedIndex + direction;
    if (target >= 0 && target < resultCards.length) {
      setSelectedIndex(target);
      return;
    }
    // Past the edge of the loaded page: pull the adjacent one and land on the
    // card that continues the sequence.
    const nextPage = direction === 1 ? results.page + 1 : previousPage;
    if (direction === 1 ? !results.has_more : nextPage < 1) {
      return;
    }
    pendingPanelEdgeRef.current = {
      page: nextPage,
      edge: direction === 1 ? "first" : "last",
    };
    if (!handlePageChange(nextPage)) {
      pendingPanelEdgeRef.current = null;
    }
  };

  const closePanel = () => {
    pendingPanelEdgeRef.current = null;
    setSelectedIndex(null);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!query.trim()) return;
    (document.activeElement as HTMLElement | null)?.blur();
    // A fresh AI translation is about to replace the chip row; keep the edits restorable.
    const stash = editStash(editableQuery, lastRun, provenance);
    setRestorable(stash);
    setCurrentPage(1);
    setPageInput("1");
    handleSearch(query, 1, { restorable: stash });
  };

  const handleChipClick = (chipQuery: string) => {
    // Closes the recent-searches list in the header, which is open while focus is inside it.
    (document.activeElement as HTMLElement | null)?.blur();
    const stash = editStash(editableQuery, lastRun, provenance);
    setRestorable(stash);
    setQuery(chipQuery);
    setCurrentPage(1);
    setPageInput("1");
    handleSearch(chipQuery, 1, { restorable: stash });
  };

  /** Re-runs the current search in a new order, from page 1. The sort then sticks for new searches. */
  const handleSortChange = (by: SortKey, dir: SortDir) => {
    const next = normalizeSort({ by, dir });
    if (sortKeyOf(next) === sortKeyOf(sortRef.current)) return;
    sortRef.current = next;
    setSort(next);
    const searchQuery = lastRun.query || editableQuery || query;
    if (!searchQuery.trim()) return;
    setCurrentPage(1);
    setPageInput("1");
    handleSearch(searchQuery, 1, { keepResults: true, urlQuery: resultsUrlQuery(provenance, lastRun, query) });
  };

  /** Re-runs the current search with other printings, from page 1. The choice then sticks for new searches. */
  const handlePreferChange = (next: string) => {
    if (next === preferRef.current) return;
    preferRef.current = next;
    setPrefer(next);
    const searchQuery = lastRun.query || editableQuery || query;
    if (!searchQuery.trim()) return;
    setCurrentPage(1);
    setPageInput("1");
    handleSearch(searchQuery, 1, { keepResults: true, urlQuery: resultsUrlQuery(provenance, lastRun, query) });
  };

  /** The enabled buttons of the Recent row, in visual order. */
  const recentControls = () =>
    Array.from(recentRowRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);

  /** Puts focus back somewhere sensible after a control in the Recent row disappears. */
  const focusRecentControl = (index: number) => {
    requestAnimationFrame(() => {
      const controls = recentControls();
      const target = controls.length ? controls[Math.min(Math.max(index, 0), controls.length - 1)] : null;
      (target ?? document.getElementById("search-query"))?.focus();
    });
  };

  const forgetSearch = (recent: string, removeButton: HTMLButtonElement) => {
    // The next chip's text button takes this × button's place once the chip is gone.
    const index = recentControls().indexOf(removeButton) - 1;
    updateRecentSearches((list) => removeRecentSearch(list, recent));
    if (document.activeElement === removeButton) focusRecentControl(index);
  };

  const clearRecentSearches = () => {
    updateRecentSearches(() => []);
    requestAnimationFrame(() => document.getElementById("search-query")?.focus());
  };

  /** Arrow keys move between the row's controls (wrapping); Home/End jump to the ends. Tab works as usual. */
  const handleRecentKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const controls = recentControls();
    const current = controls.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1 || controls.length === 0) return;
    e.preventDefault();
    const target =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? controls.length - 1
          : (current + (e.key === "ArrowRight" ? 1 : -1) + controls.length) % controls.length;
    controls[target].focus();
    controls[target].scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  // A URL that carries a search is a results page from the first render, so the home never flashes.
  const isHome = !loading && !results && !editableQuery && !error && !getQueryFromUrl();
  /** A new search is on its way and there is nothing to show yet. */
  const awaitingResults = !isHome && !results && !error;
  const totalPages = results ? Math.max(1, Math.ceil(results.total / results.per_page)) : 1;

  const recentRow = recentSearches.length > 0 && (
    <div
      ref={recentRowRef}
      onKeyDown={handleRecentKeyDown}
      role="toolbar"
      aria-orientation="horizontal"
      aria-label="Recent searches"
      className={`flex items-center gap-2 ${isHome ? SCROLL_ROW_CLASS : "flex-wrap"}`}
    >
      <span className="text-sm text-muted">Recent</span>
      {recentSearches.map((recent) => (
        <span
          key={recent}
          className="flex min-h-[44px] shrink-0 items-center rounded-lg border border-border bg-surface pl-3 text-sm transition-colors hover:border-accent sm:min-h-0"
        >
          <button
            type="button"
            onClick={() => handleChipClick(recent)}
            disabled={loading}
            title={recent}
            className={`max-w-[14rem] cursor-pointer truncate rounded py-2 text-left text-foreground disabled:cursor-not-allowed disabled:opacity-50 sm:max-w-[18rem] sm:py-1.5 ${focusRing}`}
          >
            {recent}
          </button>
          <button
            type="button"
            onClick={(e) => forgetSearch(recent, e.currentTarget)}
            disabled={loading}
            aria-label={`Remove "${recent}" from recent searches`}
            title="Remove"
            className={`flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-soft transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:min-h-0 sm:w-8 sm:min-w-0 ${focusRing}`}
          >
            <XMarkIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={clearRecentSearches}
        disabled={loading}
        className={`min-h-[44px] shrink-0 cursor-pointer rounded px-2 text-sm text-muted underline-offset-2 transition-colors hover:text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:py-1.5 ${focusRing}`}
      >
        Clear all
      </button>
    </div>
  );

  /** One search box: large in the home hero, compact in the header once there are results. */
  const searchForm = (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={`flex items-center rounded-xl border border-border bg-surface transition-shadow focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/40 ${
        isHome ? "p-1.5 shadow-lg shadow-black/5" : "p-1"
      }`}
    >
      <MagnifyingGlassIcon className="ml-2.5 h-5 w-5 shrink-0 text-muted-soft" aria-hidden="true" />
      <label htmlFor="search-query" className="sr-only">
        Search Magic: The Gathering cards
      </label>
      <input
        id="search-query"
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        placeholder="Describe a card…"
        // 16px at least: iOS zooms the page in on smaller inputs.
        className={`min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground placeholder:text-muted-soft focus:outline-none ${
          isHome ? "min-h-[48px] sm:text-lg" : "min-h-[44px] sm:min-h-[36px]"
        }`}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
      <kbd
        aria-hidden="true"
        title="Press / to search"
        className="mr-2 hidden rounded border border-border px-1.5 font-mono text-xs text-muted-soft lg:block"
      >
        /
      </kbd>
      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className={`${primaryButton} ${isHome ? "min-h-[48px] px-5 sm:px-7" : "px-4 sm:min-h-[36px]"}`}
      >
        {loading ? "Searching…" : "Search"}
      </button>
    </form>
  );

  return (
    <main className="min-h-screen bg-background">
      {isHome ? (
        <SiteHeader />
      ) : (
        <SiteHeader
          busy={loading}
          search={
            // tabIndex: Safari does not focus a clicked button, so the list itself keeps focus inside.
            <div tabIndex={-1} className="group/search relative outline-none">
              {searchForm}
              {recentRow && (
                <div className="absolute inset-x-0 top-full z-10 mt-2 hidden max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-background p-3 shadow-2xl group-focus-within/search:block">
                  {recentRow}
                </div>
              )}
            </div>
          }
        />
      )}

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {isHome && (
          <>
            <div className="grid grid-cols-1 items-center gap-x-16 gap-y-12 pb-14 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pb-20 lg:pt-16">
              <div>
                <h1 className="font-display text-[clamp(2.6rem,11vw,4.5rem)] font-bold uppercase leading-[1.05] tracking-tight text-foreground">
                  Describe the card.{" "}
                  <span className="block text-accent">Learn the syntax.</span>
                </h1>
                <p className="mt-5 max-w-xl text-lg text-muted">
                  Search Magic: The Gathering cards in plain English. Find That Card writes the Scryfall query for you and
                  explains every part of it.
                </p>
                <div className="mt-8">{searchForm}</div>
                {/* Filled in after mount; the reserved height keeps the page from jumping. */}
                <div className={`mt-3 flex min-h-[3.25rem] content-start gap-2 sm:min-h-[5rem] ${SCROLL_ROW_CLASS}`}>
                  {exampleQueries.slice(0, 3).map((example, index) => (
                    <button
                      key={`${example}-${index}`}
                      type="button"
                      onClick={() => handleChipClick(example)}
                      className={`min-h-[44px] shrink-0 cursor-pointer rounded-lg border border-border px-3 text-left text-sm text-muted transition-colors hover:border-accent hover:bg-surface hover:text-foreground sm:min-h-[36px] ${focusRing}`}
                    >
                      {example}
                    </button>
                  ))}
                </div>
                {recentRow && <div className="mt-2">{recentRow}</div>}
              </div>
              <HeroDemo onRun={handleChipClick} />
            </div>
            <HomeIntro onRun={handleChipClick} />
          </>
        )}

        {awaitingResults && (
          <div className="pt-5">
            <div role="status" className="max-w-3xl">
              <p className="font-display text-2xl font-bold uppercase tracking-wide text-foreground">
                Writing your query…
              </p>
              {proTip && (
                <p className="mt-2 min-h-[3rem] text-sm text-muted">
                  <span className="font-semibold text-accent">Tip: </span>
                  {proTip}
                </p>
              )}
            </div>
            <div aria-hidden="true" className={`mt-8 ${GRID_CLASS}`}>
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className="animate-pulse" style={{ animationDelay: `${i * 80}ms` }}>
                  <div className="aspect-[488/680] rounded-[4.75%/3.5%] bg-surface-muted" />
                  <div className="mt-3 h-4 w-3/4 rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          </div>
        )}

        {!isHome && !awaitingResults && (
          <div id="query-display" className="relative z-40 scroll-mt-20 pt-5">
            {restorable && !loading && (
              <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="text-muted">This search replaced your edited query.</span>
                <button
                  type="button"
                  onClick={handleRestoreEditedQuery}
                  className={`rounded font-medium text-accent underline underline-offset-2 hover:text-accent-hover ${focusRing}`}
                >
                  Restore my edited query
                </button>
              </div>
            )}
            {!restorable && results && provenance.refinedFrom && (
              <p className="mb-3 text-sm text-muted">
                Refined from: <span className="italic">“{provenance.refinedFrom}”</span> — the query below is what actually
                ran.
              </p>
            )}

            <div className="flex flex-col gap-2 lg:flex-row lg:items-start">
              {/* z-10: chip popups open over the buttons that follow. */}
              <div className="relative z-10 flex min-w-0 flex-1 items-start gap-2 rounded-xl border border-border bg-surface p-2 focus-within:border-accent">
                <div className="relative min-w-0 flex-1">
                  <textarea
                    ref={editableInputRef}
                    value={editableQuery}
                    rows={1}
                    onChange={(e) => {
                      setEditableQuery(e.target.value);
                      e.target.style.height = "auto";
                      e.target.style.height = `${e.target.scrollHeight}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleEditableQuerySearch();
                      }
                    }}
                    onFocus={handleEditableQueryFocus}
                    onBlur={handleEditableQueryBlur}
                    aria-label="Scryfall query"
                    className={`w-full resize-none overflow-hidden bg-transparent px-1 font-mono text-base leading-relaxed text-foreground focus:outline-none ${
                      isEditingQuery
                        ? "relative z-10 opacity-100"
                        : "pointer-events-none absolute inset-0 h-full opacity-0"
                    }`}
                    disabled={loading}
                    placeholder="Edit Scryfall query..."
                  />
                  {!isEditingQuery && (
                    <QueryTokenPreview
                      scryfallQuery={editableQuery}
                      sourceQuery={provenance.sourceQuery || query}
                      variant="inline"
                      onQueryChange={handleChipVariantPick}
                    />
                  )}
                </div>
                {!isEditingQuery && (
                  <button
                    type="button"
                    onClick={handleEditQueryClick}
                    disabled={loading}
                    aria-label="Edit the query as text"
                    title="Edit the query as text"
                    className={`-m-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                  >
                    <PencilSquareIcon className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleEditableQuerySearch}
                  disabled={!canRunEditableQuery}
                  title={
                    canRunEditableQuery
                      ? "Run this query"
                      : editableQuery.trim()
                        ? "These results already match this query"
                        : "Enter a query first"
                  }
                  className={`flex-1 whitespace-nowrap px-4 text-sm lg:flex-none ${primaryButton}`}
                >
                  Run query
                </button>
                <Link
                  href={`/explain?q=${encodeURIComponent(editableQuery)}`}
                  className={`flex-1 !min-h-[44px] ${secondaryButton}`}
                >
                  Explain
                </Link>
                <a
                  href={`https://scryfall.com/search?q=${encodeURIComponent(applyPrefer(editableQuery, prefer))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex-1 !min-h-[44px] whitespace-nowrap ${secondaryButton}`}
                >
                  <span className="hidden sm:inline">Open on&nbsp;</span>Scryfall
                </a>
              </div>
            </div>
            {queryChanged && results && !loading && (
              <p role="status" className="mt-2 text-sm text-accent">
                The results below are from the previous query. Press Run query or Enter to run this one.
              </p>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-700/40 bg-red-600/10 p-4 text-red-800 dark:border-red-400/40 dark:text-red-300"
          >
            <p className="font-semibold">The search didn&apos;t go through</p>
            <p>{error}</p>
          </div>
        )}

        {!isHome && !awaitingResults && (
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            {results && (
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-foreground sm:text-3xl">
                  {results.total.toLocaleString("en")} card{results.total !== 1 ? "s" : ""}
                  <span className="sr-only"> for {provenance.sourceQuery}</span>
                </h1>
                <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                  {results.total > 0 && (
                    <span>
                      Page {results.page} of {totalPages}, {results.cards.length} shown
                      {results.excluded > 0 && `, ${results.excluded} digital-only hidden`}
                    </span>
                  )}
                  <BugReportButton userQuery={provenance.sourceQuery} scryfallQuery={editableQuery} />
                </div>
              </div>
            )}
            <div className={`flex gap-2 ${SCROLL_ROW_CLASS}`}>
              {results && results.total > 0 && (
                <div className="flex shrink-0 gap-2">
                  <ToolbarSelect
                    label="Sort"
                    id="sort-select"
                    value={sort?.by ?? "name"}
                    disabled={loading}
                    onChange={(e) => handleSortChange(e.target.value as SortKey, sort?.dir ?? "asc")}
                  >
                    {SORT_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {SORT_LABELS[key]}
                      </option>
                    ))}
                  </ToolbarSelect>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSortChange(sort?.by ?? "name", sort?.dir === "desc" ? "asc" : "desc")}
                    aria-label={
                      sort?.dir === "desc"
                        ? "Descending order (switch to ascending)"
                        : "Ascending order (switch to descending)"
                    }
                    title={sort?.dir === "desc" ? "Descending" : "Ascending"}
                    className={`w-11 shrink-0 !px-0 sm:w-10 ${secondaryButton}`}
                  >
                    {sort?.dir === "desc" ? (
                      <ArrowDownIcon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ArrowUpIcon className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
              <ToolbarSelect
                label="Printings"
                id="prefer-select"
                className="max-w-[17rem] shrink-0"
                value={prefer}
                disabled={loading}
                onChange={(e) => handlePreferChange(e.target.value)}
              >
                {[...new Set(PREFER_OPTIONS.map((o) => o.group))].map((group) => (
                  <optgroup key={group} label={group}>
                    {PREFER_OPTIONS.filter((o) => o.group === group).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </ToolbarSelect>
              {getColorSemanticSelectors(editableQuery).map((selector) => (
                <ToolbarSelect
                  key={selector.field}
                  label={selector.field === "id" ? "Identity" : "Colors"}
                  className="max-w-[16rem] shrink-0"
                  disabled={loading}
                  value={selector.options.find((option) => option.current)?.clause ?? ""}
                  onChange={(e) => {
                    const picked = selector.options.find((option) => option.clause === e.target.value);
                    if (picked) handleChipVariantPick(picked.query);
                  }}
                >
                  {!selector.options.some((option) => option.current) && (
                    <option value="" disabled>
                      Choose…
                    </option>
                  )}
                  {selector.options.map((option) => (
                    <option key={option.clause} value={option.clause}>
                      {option.label}
                    </option>
                  ))}
                </ToolbarSelect>
              ))}
            </div>
          </div>
        )}

        {results && (
          <div id="results-section" className="mt-6">
            {results.incomplete && (
              <div
                role="status"
                className="mb-6 rounded-xl border border-brand/60 bg-accent-muted px-4 py-3 text-sm text-foreground"
              >
                Scryfall stopped answering partway, so this page may be missing cards or show digital printings. Try again
                in a minute.
              </div>
            )}

            {results.cards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-6 py-16 text-center">
                <p className="text-lg font-medium text-foreground">
                  {results.excluded > 0 ? "The cards here only exist digitally, so they're hidden." : "No cards match this query."}
                </p>
                {results.excluded === 0 && (
                  <p className="mt-1 text-muted">
                    Remove one of the terms above and run it again, or describe the card another way.
                  </p>
                )}
              </div>
            ) : (
              <div
                aria-busy={loading}
                className={`${GRID_CLASS} transition-opacity duration-200 ${loading ? "pointer-events-none opacity-40" : ""}`}
              >
                {results.cards.flatMap((card, index) => {
                  const tile = (
                    <CardCard key={card.id} card={card} index={index} onCardClick={() => setSelectedIndex(index)} />
                  );
                  // CavernHold ad after the 20th card with 30+ results, and after the 40th with 50+.
                  const adAfter =
                    (index === 19 && results.cards.length >= 30) || (index === 39 && results.cards.length >= 50);
                  return adAfter ? [tile, cavernHoldBanner(`ad-${index + 1}`)] : [tile];
                })}
              </div>
            )}

            {(results.has_more || results.page > 1) && (
              <nav
                aria-label="Results pages"
                className="mt-12 flex flex-wrap items-center justify-center gap-x-2 gap-y-3"
              >
                <button
                  type="button"
                  onClick={() => handlePageChange(previousPage)}
                  disabled={loading || previousPage < 1}
                  className={secondaryButton}
                >
                  Previous
                </button>
                <span className="px-2 text-sm tabular-nums text-muted sm:hidden">
                  {results.page} / {totalPages}
                </span>
                <div className="hidden items-center gap-1 sm:flex">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .slice(Math.max(0, results.page - 4), results.page + 3)
                    .map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handlePageChange(page)}
                        disabled={loading || page === results.page}
                        aria-label={`Page ${page}`}
                        aria-current={page === results.page ? "page" : undefined}
                        className={`min-h-[40px] min-w-[40px] rounded-lg px-2 text-sm font-medium tabular-nums transition-colors ${focusRing} ${
                          page === results.page
                            ? "bg-brand text-on-brand"
                            : "text-foreground hover:bg-surface-muted disabled:opacity-50"
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                </div>
                <button
                  type="button"
                  onClick={() => handlePageChange(results.page + 1)}
                  disabled={loading || !results.has_more}
                  className={secondaryButton}
                >
                  Next
                </button>
                {totalPages >= 5 && (
                  <div className="flex items-center gap-2 text-sm sm:ml-4">
                    <label htmlFor="page-jump" className="text-muted">
                      Go to page
                    </label>
                    <input
                      id="page-jump"
                      type="number"
                      min={1}
                      max={totalPages}
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleJumpToPage();
                        }
                      }}
                      className="min-h-[44px] w-16 rounded-lg border border-border bg-surface px-2 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40 sm:min-h-[40px]"
                      disabled={loading}
                      inputMode="numeric"
                    />
                    <button type="button" onClick={handleJumpToPage} disabled={loading} className={secondaryButton}>
                      Go
                    </button>
                  </div>
                )}
              </nav>
            )}
          </div>
        )}
      </div>

      <SiteFooter />

      {selectedCard && selectedIndex !== null && resultCards && results && (
        <CardDetailPanel
          card={selectedCard}
          position={(results.page - 1) * results.per_page + selectedIndex + 1}
          total={results.total}
          hasPrev={canStepBack}
          hasNext={canStepForward}
          onClose={closePanel}
          onPrev={() => stepCard(-1)}
          onNext={() => stepCard(1)}
          prevCardId={resultCards[selectedIndex - 1]?.id ?? null}
          nextCardId={resultCards[selectedIndex + 1]?.id ?? null}
          isNavigating={loading}
        />
      )}
    </main>
  );
}
