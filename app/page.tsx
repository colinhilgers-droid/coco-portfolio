import { supabase } from "../lib/supabase";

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
        <p className="eyebrow">PHOTOGRAPHY / PEOPLE / MOMENTS</p>
        <h1>Human<br /><em>moments.</em></h1>
        <div className="hero-bottom">
          <p>Photographs of people, places<br />and the moments in between.</p>
          <a href="#portfolio">DISCOVER THE WORK ↓</a>
        </div>
      </section>

      <section className="portfolio" id="portfolio">
        <div className="section-heading">
          <span>SELECTED WORK</span>
          <span>{String(photos.length).padStart(2, "0")} PHOTOS</span>
        </div>

        <div className="photo-grid">
          {photos.map((photo) => (
            <article className={photo.className} key={photo.id}>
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
