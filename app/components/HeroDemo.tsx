"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowRightIcon, PauseIcon, PlayIcon } from "@heroicons/react/24/outline";
import { getTokenClassName, TOKEN_TEXT_CLASS } from "@/app/components/QueryTokenPreview";
import { tokenizeQuery, type TokenCategory } from "@/lib/query-tokens";

type Demo = {
  /** The user's words, each piece colored like the syntax it turns into. */
  phrase: Array<[text: string, category?: TokenCategory]>;
  syntax: string;
  cards: Array<{ name: string; image: string }>;
};

const image = (id: string) => `https://cards.scryfall.io/normal/front/${id[0]}/${id[1]}/${id}.jpg`;

/** Real translations and real results, copied from the app's own answers to these phrases. */
const DEMOS: Demo[] = [
  {
    phrase: [["red", "color"], ["dragons", "type"], ["under 5 mana", "number"]],
    syntax: "id:r t:dragon mv<5",
    cards: [
      { name: "Leyline Tyrant", image: image("0542d0d7-5b0f-4093-b74d-6a60f174aeb5") },
      { name: "Moonveil Regent", image: image("f9fc55fd-161a-4d77-82f0-27075210e7e7") },
      { name: "Lightning Dragon", image: image("342fc7bc-657f-43a3-9558-f516fa545a09") },
    ],
  },
  {
    phrase: [["lighthouse in the art", "tag"]],
    syntax: "art:lighthouse",
    cards: [
      { name: "Desolate Lighthouse", image: image("c155cc10-09f4-424b-b366-142adf9c1712") },
      { name: "Lighthouse Chronologist", image: image("3087f7e7-9163-45b5-907d-7667c1075a74") },
      { name: "Rishadan Port", image: image("477a1f53-5cdf-4b45-b584-2e36b31a3fdb") },
    ],
  },
  {
    phrase: [["creatures", "type"], ["with"], ["flying", "type"], ["and"], ["lifelink", "type"]],
    syntax: "t:creature kw:flying kw:lifelink",
    cards: [
      { name: "Archangel of Thune", image: image("15c34447-b0f4-4fcc-b557-23c92850b31b") },
      { name: "Baneslayer Angel", image: image("4bd3014b-94bb-4a9f-92cf-239a2dcc7e97") },
      { name: "Drogskol Reaver", image: image("c0a4450c-8dfd-4d05-adb9-e84ec6066c7d") },
    ],
  },
];

const ROTATE_MS = 6000;
const CARD_TILT = ["-rotate-3 translate-y-2", "", "rotate-3 translate-y-2"];

/** The home page's worked example: a phrase, the syntax it becomes, and the cards it finds. */
export default function HeroDemo({ onRun }: { onRun: (query: string) => void }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  /** Hover or focus holds the rotation without changing what the pause button says. */
  const [held, setHeld] = useState(false);
  const demo = DEMOS[index];

  // Read after mount: the server cannot know the motion preference.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only media query
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing || held) return;
    const next = (index + 1) % DEMOS.length;
    // Fetch the next cards ahead of time so they are dealt, not popped in.
    DEMOS[next].cards.forEach((card) => {
      new window.Image().src = card.image;
    });
    const timer = setTimeout(() => setIndex(next), ROTATE_MS);
    return () => clearTimeout(timer);
  }, [index, playing, held]);

  return (
    <section
      aria-label="Example searches"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div key={index}>
        <p className="flex min-h-[3.5rem] flex-wrap content-end items-baseline gap-x-[0.3em] text-xl font-medium sm:min-h-0 sm:text-2xl">
          {demo.phrase.map(([text, category], i) => (
            <span key={i} className={category ? TOKEN_TEXT_CLASS[category] : "text-muted"}>
              {text}
            </span>
          ))}
        </p>
        <p className="mt-3 flex min-h-[2rem] flex-wrap gap-2 font-mono text-sm">
          {tokenizeQuery(demo.syntax).map((token, i) => (
            <code
              key={i}
              className={`animate-deal px-2 py-1 leading-tight ${getTokenClassName(token)}`}
              style={{ animationDelay: `${200 + i * 90}ms` }}
            >
              {token.raw}
            </code>
          ))}
        </p>
        <ul className="mt-6 grid grid-cols-3 gap-2 px-2 sm:gap-4">
          {demo.cards.map((card, i) => (
            <li key={card.name} className={CARD_TILT[i]}>
              <div
                className="relative aspect-[488/680] animate-deal overflow-hidden rounded-[4.75%/3.5%] bg-surface-muted shadow-xl shadow-black/30"
                style={{ animationDelay: `${450 + i * 110}ms` }}
              >
                <Image src={card.image} alt={card.name} fill unoptimized sizes="(max-width: 1024px) 30vw, 190px" />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onRun(demo.phrase.map(([text]) => text).join(" "))}
          className="group inline-flex min-h-[44px] items-center gap-2 rounded-md text-sm font-semibold text-accent hover:text-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Run this search
          <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </button>
        <div className="flex items-center">
          {DEMOS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Example ${i + 1} of ${DEMOS.length}`}
              aria-current={i === index ? "true" : undefined}
              className="group flex h-11 w-8 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-6 bg-brand" : "w-1.5 bg-muted-soft group-hover:bg-foreground"
                }`}
              />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPlaying(!playing)}
            aria-label={playing ? "Pause the examples" : "Play the examples"}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {playing ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}
