import { supabase } from "../lib/supabase";
import { ratioFromPath, smallPath } from "../lib/photoFiles";
import PhotoGallery from "./PhotoGallery";
import ThreadLine from "./ThreadLine";

// Read the photos from Supabase on every visit, so that a new order,
// a new photo or a publication change appears without a redeployment.
export const dynamic = "force-dynamic";

export default async function Home() {
  const { data: photographs, error } = await supabase
    .from("photos")
    .select("id, title, location, taken_at, storage_path, sort_order, created_at")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <main style={{ padding: "40px", color: "white", background: "#101010", minHeight: "100vh" }}>
        <h1>Supabase error</h1>
        <p>{error.message}</p>
      </main>
    );
  }

  const publicUrl = (path: string) =>
    supabase.storage.from("portfolio").getPublicUrl(path).data.publicUrl;

  const photos = (photographs || []).map((photo) => ({
    id: photo.id,
    title: photo.title,
    location: photo.location,
    image: publicUrl(photo.storage_path),
    thumbnail: publicUrl(smallPath(photo.storage_path)),
    ratio: ratioFromPath(photo.storage_path),
  }));

  return (
    <main className="page">
      <ThreadLine />
      <nav className="navigation">
        <a href="#" className="logo">
          {/* Animated head; a still picture for people who asked for less motion */}
          <picture>
            <source srcSet="/logo-head-still.webp" media="(prefers-reduced-motion: reduce)" />
            <img className="logo-head" src="/logo-head.webp" alt="" width={192} height={192} />
          </picture>
          {/* The name is written by the line (ThreadLine.tsx); this text is for screen readers */}
          <span className="logo-name">COCO.</span>
        </a>
        <div className="nav-links">
          <a href="#portfolio">Portfolio</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>
      </nav>

      <section className="hero">
        {/* Cover photo: always shown in full, never cropped or split */}
        <img
          className="hero-image"
          src="/cover.webp"
          srcSet="/cover-1440.webp 1440w, /cover.webp 2576w"
          sizes="100vw"
          width={2576}
          height={860}
          fetchPriority="high"
          alt="A boy in orange on a rooftop, first sitting alone, then flying a kite"
        />

        <div className="hero-text">
          <h1 lang="fr">Instants <em>volés.</em></h1>
          <div className="hero-intro">
            <p>
              I&apos;m always watching what goes on around me. I don&apos;t like
              shooting the same scene twenty times: I&apos;d rather take one picture,
              at the right moment, and live with it. These photos come from
              experiences here and there, and each moment happened only once.
            </p>
            <p>
              I only share portraits. There is so much online today that you can
              find a landscape almost anywhere. But the look in someone&apos;s eyes,
              held still in a photo, is immortal.
            </p>
          </div>
          <a href="#portfolio">DISCOVER THE WORK ↓</a>
        </div>
      </section>

      <section className="portfolio" id="portfolio">
        <PhotoGallery photos={photos} />

        {photos.length === 0 && (
          <p className="about-note">
            No photographs published yet.
          </p>
        )}
      </section>

      <section className="about" id="about">
        <p className="eyebrow">ABOUT ME</p>
        {/* Space for the signature and the heart, drawn by ThreadLine.tsx */}
        <h2 className="signature">Coco</h2>
        <p className="about-text">
          Photography isn&apos;t my job. It&apos;s what I do with my free time, and
          maybe that&apos;s why I enjoy it so much: nobody is waiting for these
          pictures. I carry a Sony a7 III with two lenses, a 24-105mm and a 20mm,
          and I see what the day brings.
        </p>
      </section>

      <footer id="contact">
        <p>© COCO. — ALL RIGHTS RESERVED</p>
        <a href="mailto:cocofotograph@gmail.com">GET IN TOUCH ↗</a>
      </footer>
    </main>
  );
}
