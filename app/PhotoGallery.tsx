"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

type Photo = {
  id: string;
  title: string | null;
  location: string | null;
  image: string;
  thumbnail: string;
  ratio: number | null;
};

type Block = { items: number[]; stacked: boolean };
type BlockOption = { shape: string; size: number; cost: number };

// "L" = landscape, "P" = portrait or square. The lower the cost, the more often
// the combination is used. A stacked block is one portrait next to two landscapes.
const DESKTOP_OPTIONS: BlockOption[] = [
  { shape: "PLL LPL LLP", size: 3, cost: 0.6 },
  { shape: "PL LP", size: 2, cost: 0.5 },
  { shape: "LL", size: 2, cost: 0.8 },
  { shape: "LLL", size: 3, cost: 1 },
  { shape: "PPL PLP LPP", size: 3, cost: 3 },
  { shape: "PPP", size: 3, cost: 3 },
  { shape: "PP", size: 2, cost: 4 },
  { shape: "L", size: 1, cost: 4 },
  { shape: "P", size: 1, cost: 8 },
];

const MOBILE_OPTIONS: BlockOption[] = [
  { shape: "L", size: 1, cost: 0 },
  { shape: "PP", size: 2, cost: 0 },
  { shape: "P", size: 1, cost: 1 },
];

const isLandscape = (ratio: number) => ratio > 1.1;

// When two portraits follow each other, bring the next landscape between them,
// so that each portrait gets a landscape beside it. The rest keeps its order.
function separatePortraits(ratios: number[]): number[] {
  const waiting = ratios.map((_, i) => i);
  const order: number[] = [];

  while (waiting.length > 0) {
    const last = order[order.length - 1];
    let next = 0;

    if (last !== undefined && !isLandscape(ratios[last]) && !isLandscape(ratios[waiting[0]])) {
      const nearby = waiting.slice(0, 4).findIndex((i) => isLandscape(ratios[i]));
      if (nearby > 0) next = nearby;
    }

    order.push(...waiting.splice(next, 1));
  }

  return order;
}

// Cut the ordered list of photos into the best sequence of blocks
function composeBlocks(ratios: number[], isMobile: boolean): Block[] {
  const options = isMobile ? MOBILE_OPTIONS : DESKTOP_OPTIONS;
  const order = isMobile ? ratios.map((_, i) => i) : separatePortraits(ratios);
  const kinds = order.map((i) => (isLandscape(ratios[i]) ? "L" : "P")).join("");

  type Plan = { cost: number; blocks: Block[] };
  // plans[i][k] = best way to place the first i photos, ending with option k
  const plans: Record<number, Plan>[] = ratios.map(() => ({}));
  plans.push({});
  plans[0][-1] = { cost: 0, blocks: [] };

  for (let start = 0; start < ratios.length; start++) {
    for (const [previous, plan] of Object.entries(plans[start])) {
      options.forEach((option, k) => {
        const end = start + option.size;
        const shape = kinds.slice(start, end);
        if (end > ratios.length || !option.shape.split(" ").includes(shape)) return;

        // Avoid using the same combination twice in a row
        const repeated = !isMobile && Number(previous) === k ? 1 : 0;
        const cost = plan.cost + option.cost + repeated;
        const current = plans[end][k];

        if (!current || cost < current.cost) {
          const items = order.slice(start, end);
          const stacked = !isMobile && option.shape.startsWith("PLL");
          plans[end][k] = { cost, blocks: [...plan.blocks, { items, stacked }] };
        }
      });
    }
  }

  const complete = Object.values(plans[ratios.length]);
  if (complete.length === 0) return [];
  return complete.reduce((a, b) => (b.cost < a.cost ? b : a)).blocks;
}

// Random order (Fisher-Yates), always different from the current one
function shuffle(photos: Photo[]): Photo[] {
  if (photos.length < 2) return photos;

  const mixed = [...photos];
  do {
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
    }
  } while (mixed.every((photo, i) => photo.id === photos[i].id));

  return mixed;
}

export default function PhotoGallery({ photos: savedPhotos }: { photos: Photo[] }) {
  // Starts with the order saved in the admin; the button only changes the display
  const [photos, setPhotos] = useState(savedPhotos);
  const [isMixing, setIsMixing] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [ratios, setRatios] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      savedPhotos.flatMap((photo) => (photo.ratio ? [[photo.id, photo.ratio]] : []))
    )
  );
  const gridRef = useRef<HTMLDivElement>(null);

  // Older photos only: read the real proportions as soon as the browser knows them,
  // so that every photo is displayed in full, without cropping.
  useEffect(() => {
    const readRatios = () => {
      const images = Array.from(
        gridRef.current?.querySelectorAll<HTMLImageElement>("img[data-measure]") ?? []
      );
      const found: Record<string, number> = {};
      let pending = false;

      images.forEach((img) => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          found[img.dataset.id!] = img.naturalWidth / img.naturalHeight;
        } else if (!img.complete) {
          pending = true;
        }
      });

      setRatios((current) =>
        Object.keys(found).some((id) => current[id] !== found[id])
          ? { ...current, ...found }
          : current
      );

      return pending;
    };

    if (!readRatios()) return;

    const timer = window.setInterval(() => {
      if (!readRatios()) window.clearInterval(timer);
    }, 150);

    return () => window.clearInterval(timer);
  }, [photos]);

  // Wait until all proportions are known (3 seconds at most) before showing
  // the gallery, so that the photos do not move around while loading.
  const allRatiosKnown = photos.every((photo) => ratios[photo.id]);
  const [waitedEnough, setWaitedEnough] = useState(false);
  const isReady = allRatiosKnown || waitedEnough;

  useEffect(() => {
    const timer = window.setTimeout(() => setWaitedEnough(true), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  // Mosaic: at most three photos per row, never cropped, in the chosen order
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !isReady) return;

    const elements = Array.from(grid.children) as HTMLElement[];
    const values = photos.map((photo) => ratios[photo.id] ?? 0.8);

    const placePhotos = () => {
      const total = grid.clientWidth;
      const isMobile = total < 600;
      const style = getComputedStyle(grid);
      const columnGap = parseFloat(style.columnGap) || 0;
      const rowGap = parseFloat(style.rowGap) || 0;

      const widths = values.map(() => total);
      const applyWidths = (items: number[]) =>
        items.forEach((i) => {
          elements[i].style.width = `${widths[i]}px`;
        });
      const place = (i: number, left: number, top: number) => {
        elements[i].style.left = `${left}px`;
        elements[i].style.top = `${top}px`;
      };
      const heightOf = (i: number) => elements[i].getBoundingClientRect().height;
      const captionOf = (i: number) => heightOf(i) - widths[i] / values[i];

      grid.classList.add("is-placed");
      let top = 0;

      composeBlocks(values, isMobile).forEach(({ items, stacked }) => {
        if (stacked) {
          // One portrait next to two landscapes, both sides with the same height
          const portrait = items.find((i) => !isLandscape(values[i]))!;
          const [first, second] = items.filter((i) => i !== portrait);
          const available = total - columnGap;
          const slope = 1 / values[first] + 1 / values[second];
          widths[portrait] = widths[first] = widths[second] = available / 2;
          applyWidths(items);

          // Captions can wrap differently at another width: adjust a few times
          for (let pass = 0; pass < 3; pass++) {
            const extra =
              captionOf(first) + captionOf(second) + rowGap - captionOf(portrait);
            const side =
              (available / values[portrait] - extra) / (slope + 1 / values[portrait]);
            widths[first] = widths[second] = side;
            widths[portrait] = available - side;
            applyWidths(items);
          }

          const portraitFirst = portrait === items[0];
          const sideLeft = portraitFirst ? widths[portrait] + columnGap : 0;
          const secondTop = top + heightOf(first) + rowGap;
          place(portrait, portraitFirst ? 0 : widths[first] + columnGap, top);
          place(first, sideLeft, top);
          place(second, sideLeft, secondTop);
          top = Math.max(top + heightOf(portrait), secondTop + heightOf(second)) + rowGap;
          return;
        }

        // Simple row: all photos have the same height
        const gaps = columnGap * (items.length - 1);
        const sum = items.reduce((result, i) => result + values[i], 0);
        const maxHeight = isMobile ? Infinity : total * 0.75;
        const height = Math.min((total - gaps) / sum, maxHeight);
        let left = (total - gaps - height * sum) / 2;

        items.forEach((i) => {
          widths[i] = height * values[i];
        });
        applyWidths(items);
        items.forEach((i) => {
          place(i, left, top);
          left += widths[i] + columnGap;
        });
        top += Math.max(...items.map(heightOf)) + rowGap;
      });

      grid.style.height = `${Math.max(0, top - rowGap)}px`;
    };

    placePhotos();

    // Place the photos again when the window or a caption changes size
    const observer = new ResizeObserver(placePhotos);
    observer.observe(grid);
    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [photos, ratios, isReady]);

  // Fade the gallery out, mix the photos, then fade it back in
  const mixPhotos = () => {
    if (isMixing) return;
    setIsMixing(true);
    window.setTimeout(() => {
      setPhotos((current) => shuffle(current));
      setIsMixing(false);
    }, 350);
  };

  const closePhoto = () => setSelectedIndex(null);

  const previousPhoto = () => {
    if (selectedIndex === null) return;
    setSelectedIndex((selectedIndex - 1 + photos.length) % photos.length);
  };

  const nextPhoto = () => {
    if (selectedIndex === null) return;
    setSelectedIndex((selectedIndex + 1) % photos.length);
  };

  useEffect(() => {
    if (selectedIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePhoto();
      if (event.key === "ArrowLeft") previousPhoto();
      if (event.key === "ArrowRight") nextPhoto();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedIndex, photos.length]);

  return (
    <>
      <div className="section-heading">
        <span>SELECTED WORK</span>
        <span>{String(photos.length).padStart(2, "0")} PHOTOS</span>
        {photos.length > 1 && (
          <button
            type="button"
            className="shuffle-button"
            onClick={mixPhotos}
            aria-label="Shuffle the photos"
          >
            SHUFFLE ↻
          </button>
        )}
      </div>

      <div className={isMixing ? "photo-mix is-mixing" : "photo-mix"}>
      <div className="photo-grid" ref={gridRef}>
        {photos.map((photo, index) => (
          <article
            key={photo.id}
            style={{ "--ratio": ratios[photo.id] ?? 0.8 } as CSSProperties}
            onClick={() => setSelectedIndex(index)}
            tabIndex={0}
            role="button"
            aria-label={`Open ${photo.title || "photograph"}`}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setSelectedIndex(index);
              }
            }}
          >
            <img
              data-id={photo.id}
              data-measure={photo.ratio ? undefined : ""}
              loading={photo.ratio ? "lazy" : "eager"}
              src={photo.thumbnail}
              alt={photo.title || "COCO photography"}
            />
            <div className="photo-caption">
              <div>
                <h2>{photo.title || "Untitled"}</h2>
                <span>{photo.location || ""}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
      </div>

      {selectedIndex !== null && (
        <div className="lightbox" onClick={closePhoto}>
          <button
            className="lightbox-close"
            onClick={closePhoto}
            aria-label="Close"
          >
            ×
          </button>

          <button
            className="lightbox-arrow lightbox-previous"
            onClick={(event) => {
              event.stopPropagation();
              previousPhoto();
            }}
            aria-label="Previous photo"
          >
            ‹
          </button>

          <div
            className="lightbox-content"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={photos[selectedIndex].image}
              alt={photos[selectedIndex].title || "COCO photography"}
            />
            <div className="lightbox-caption">
              <span>{photos[selectedIndex].title || "Untitled"}</span>
              <span>{photos[selectedIndex].location || ""}</span>
            </div>
          </div>

          <button
            className="lightbox-arrow lightbox-next"
            onClick={(event) => {
              event.stopPropagation();
              nextPhoto();
            }}
            aria-label="Next photo"
          >
            ›
          </button>
        </div>
      )}
    </>
  );
}
