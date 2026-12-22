"use client";

import { CardResult } from "@/types/scryfall";
import { getStoreOffers, prefersTcgPlayer, STORE_BUTTON_CLASS } from "@/lib/prices";
import ManaCost from "@/app/components/ManaCost";
import Image from "next/image";
import { track } from "@vercel/analytics";
import { useState, useEffect } from "react";

interface CardCardProps {
  card: CardResult;
  /** Place in the grid, for the staggered entrance. */
  index?: number;
  onCardClick?: (card: CardResult) => void;
}

export default function CardCard({ card, index = 0, onCardClick }: CardCardProps) {
  const [activeFaceIndex, setActiveFaceIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [isFlipping, setIsFlipping] = useState(false);
  // Results arrive from a client fetch, so this never runs during SSR.
  const [tcgFirst] = useState(prefersTcgPlayer);
  
  const hasFaces = card.card_faces && card.card_faces.length > 1;
  
  const getImageSrc = () => {
    if (hasFaces && card.card_faces![activeFaceIndex].image_uris) {
      const faceImage = card.card_faces![activeFaceIndex].image_uris;
      return faceImage!.normal || faceImage!.small || "";
    }
    return card.image_uris.normal || card.image_uris.small || "";
  };
  
  const [imageSrc, setImageSrc] = useState(() => getImageSrc());

  useEffect(() => {
    const newSrc = getImageSrc();
    setImageSrc(newSrc);
    setImageFailed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFaceIndex]);

  const handleClick = () => {
    track("card_open", { card: card.name });
    if (onCardClick) {
      onCardClick(card);
    } else {
      window.open(card.scryfall_uri, "_blank", "noopener,noreferrer");
    }
  };
  
  const handleFlipClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasFaces && !isFlipping) {
      setIsFlipping(true);
      setTimeout(() => {
        setActiveFaceIndex((prev) => (prev + 1) % card.card_faces!.length);
      }, 150);
      setTimeout(() => {
        setIsFlipping(false);
      }, 300);
    }
  };

  // Each price is itself the buy link: one click from the grid to the store.
  const offers = getStoreOffers(card, tcgFirst).filter((o) => o.price);

  // The whole tile is a mouse target; the name button is the keyboard/screen-reader
  // target (a real <button> can't wrap the nested flip button and buy links).
  return (
    <div
      onClick={handleClick}
      className="group flex animate-deal cursor-pointer flex-col"
      // The first rows are dealt one card after the other; the rest arrive together.
      style={{ animationDelay: `${Math.min(index, 14) * 35}ms` }}
    >
      {/* Scryfall asks for whole, unaltered card images: lift the card, never zoom or crop it. */}
      {imageSrc && !imageFailed ? (
        <div className="relative aspect-[488/680] overflow-hidden rounded-[4.75%/3.5%] bg-surface-muted shadow-md shadow-black/20 transition duration-300 ease-out group-focus-within:-translate-y-1.5 group-focus-within:shadow-xl group-focus-within:shadow-black/40 group-hover:-translate-y-1.5 group-hover:shadow-xl group-hover:shadow-black/40">
          <div className={`relative h-full w-full transition-all duration-300 ${isFlipping ? "scale-x-0 opacity-0" : "scale-x-100 opacity-100"}`}>
            <Image
              src={imageSrc}
              alt={card.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
              unoptimized
              className="object-contain"
              onError={() => {
                if (card.image_uris.small && imageSrc !== card.image_uris.small) {
                  setImageSrc(card.image_uris.small);
                } else {
                  setImageFailed(true);
                }
              }}
            />
          </div>
          {hasFaces && (
            <button
              onClick={handleFlipClick}
              className="absolute right-2 top-[12%] z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white shadow-lg transition-colors after:absolute after:-inset-1 after:content-[''] hover:bg-black focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              aria-label="Flip card"
              title="Flip card"
              disabled={isFlipping}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className={`h-4 w-4 transition-transform duration-300 ${isFlipping ? 'rotate-180' : ''}`}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                />
              </svg>
            </button>
          )}
        </div>
      ) : (
        <div className="flex aspect-[488/680] items-center justify-center rounded-[4.75%/3.5%] border border-border bg-surface text-sm text-muted">
          No image
        </div>
      )}

      <div className="mt-3 flex flex-1 items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-accent">
          {/* Its click bubbles to the tile's onClick, so no handler of its own. */}
          <button
            type="button"
            className="block w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className="line-clamp-2">{card.name}</span>
          </button>
        </h3>
        <div className="mt-0.5 hidden flex-shrink-0 items-center sm:flex">
          {card.mana_cost && <ManaCost manaCost={card.mana_cost} />}
        </div>
      </div>

      {offers.length > 0 && (
        <div className="mt-2 flex gap-1.5">
          {offers.map((o) => (
            <a
              key={o.id}
              href={o.href ?? "#"}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Buy on ${o.name} from ${o.price}`}
              aria-disabled={!o.href}
              onClick={(e) => {
                e.stopPropagation();
                if (!o.href) {
                  e.preventDefault();
                  return;
                }
                track("buy_click", { store: o.id, surface: "grid", card: card.name });
              }}
              className={`${STORE_BUTTON_CLASS} flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-2 py-1.5 ${
                o.href ? "" : "cursor-not-allowed opacity-50"
              }`}
            >
              <span className="text-sm font-semibold tabular-nums text-white">{o.price}</span>
              <Image
                src={o.logo}
                alt={o.name}
                width={100}
                height={20}
                unoptimized
                className="h-3 w-auto max-w-full object-contain opacity-90"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
