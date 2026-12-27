import { supabase } from "../lib/supabase";
import PhotoGallery from "./PhotoGallery";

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

  const photos = (photographs || []).map((photo, index) => ({
    ...photo,
    image: supabase.storage
      .from("portfolio")
      .getPublicUrl(photo.storage_path).data.publicUrl,
    className: index % 2 === 0 ? "photo-large" : "photo-small",
  }));

  return (
    <main>
      <nav className="navigation">
        <a href="#" className="logo">COCO<span>.</span></a>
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
          <div>
            <p className="eyebrow">PHOTOGRAPHY / PEOPLE / MOMENTS</p>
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
          </div>
          <a href="#portfolio">DISCOVER THE WORK ↓</a>
        </div>
      </section>

      <section className="portfolio" id="portfolio">
        <div className="section-heading">
          <span>SELECTED WORK</span>
          <span>{String(photos.length).padStart(2, "0")} PHOTOS</span>
        </div>

        <PhotoGallery photos={photos} />

        {photos.length === 0 && (
          <p className="about-note">
            No photographs published yet.
          </p>
        )}
      </section>

      <section className="about" id="about">
        <p className="eyebrow">A LITTLE ABOUT THE WORK</p>
        <h2>Photography is<br />about <em>people.</em></h2>
        <p className="about-note">
          A personal collection of encounters, faces and fleeting moments.
        </p>
      </section>

      <footer id="contact">
        <p>© COCO. — PHOTOGRAPHY</p>
        <a href="mailto:hello@coco.photo">GET IN TOUCH ↗</a>
      </footer>
    </main>
  );
}
