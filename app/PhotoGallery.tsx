"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

type Photo = {
  id: string;
  title: string | null;
  location: string | null;
  taken_at: string | null;
  image: string;
  className: string;
};

export default function PhotoGallery({ photos }: { photos: Photo[] }) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const gridRef = useRef<HTMLDivElement>(null);

  // Read the real proportions of each photo as soon as the browser knows them,
  // so that every photo is displayed in full, without cropping.
  useEffect(() => {
    const readRatios = () => {
      const images = Array.from(
        gridRef.current?.querySelectorAll<HTMLImageElement>("img[data-id]") ?? []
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

  // Mosaic: place each photo, in order, in the column that is the least filled.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const items = Array.from(grid.children) as HTMLElement[];

    const placePhotos = () => {
      const style = getComputedStyle(grid);
      const columns = parseInt(style.getPropertyValue("--columns"), 10) || 1;
      const columnGap = parseFloat(style.columnGap) || 0;
      const rowGap = parseFloat(style.rowGap) || 0;
      const width = (grid.clientWidth - columnGap * (columns - 1)) / columns;
      const heights = new Array<number>(columns).fill(0);

      grid.classList.add("is-placed");
      items.forEach((item) => {
        item.style.width = `${width}px`;
      });

      const itemHeights = items.map((item) => item.offsetHeight);

      items.forEach((item, index) => {
        const column = heights.indexOf(Math.min(...heights));
        item.style.left = `${column * (width + columnGap)}px`;
        item.style.top = `${heights[column]}px`;
        heights[column] += itemHeights[index] + rowGap;
      });

      grid.style.height = `${Math.max(0, Math.max(...heights) - rowGap)}px`;
    };

    placePhotos();

    // Place the photos again when the window or a photo changes size
    const observer = new ResizeObserver(placePhotos);
    observer.observe(grid);
    items.forEach((item) => observer.observe(item));

    return () => observer.disconnect();
  }, [photos]);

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
              src={photo.image}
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
