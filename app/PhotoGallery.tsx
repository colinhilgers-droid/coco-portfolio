
"use client";

import { useEffect, useState } from "react";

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
      <div className="photo-grid">
        {photos.map((photo, index) => (
          <article
            className={photo.className}
            key={photo.id}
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
