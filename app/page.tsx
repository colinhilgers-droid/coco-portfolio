
const photographs = [
  {
    title: "The quiet ones",
    location: "Paris, France",
    date: "2026",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=85",
    className: "photo-large",
  },
  {
    title: "Between moments",
    location: "Berlin, Germany",
    date: "2026",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1000&q=85",
    className: "photo-small",
  },
  {
    title: "A passing look",
    location: "Somewhere in Europe",
    date: "2025",
    image:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=1000&q=85",
    className: "photo-small",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="navigation">
        <a href="/" className="logo">COCO<span>.</span></a>
        <div className="nav-links">
          <a href="#portfolio">Portfolio</a>
          <a href="#about">About</a>
          <a href="mailto:hello@coco.photo">Contact</a>
        </div>
      </nav>

      <section className="hero">
        <p className="eyebrow">PHOTOGRAPHY / PEOPLE / STORIES</p>
        <h1>Human<br /><em>moments.</em></h1>
        <div className="hero-bottom">
          <p>Observing people, light and<br />the moments in between.</p>
          <a href="#portfolio">DISCOVER THE WORK ↓</a>
        </div>
      </section>

      <section id="portfolio" className="portfolio">
        <div className="section-heading">
          <p>SELECTED WORK</p>
          <span>2025 — 2026</span>
        </div>

        <div className="photo-grid">
          {photographs.map((photo) => (
            <article className={photo.className} key={photo.title}>
              <img src={photo.image} alt={photo.title} />
              <div className="photo-caption">
                <div>
                  <h2>{photo.title}</h2>
                  <p>{photo.location}</p>
                </div>
                <span>{photo.date}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="about" className="about">
        <p className="eyebrow">A PERSONAL ARCHIVE</p>
        <h2>Photography is<br />about <em>being there.</em></h2>
        <p className="about-note">
          A collection of faces, encounters and moments.
        </p>
      </section>

      <footer>
        <a href="/" className="logo">COCO<span>.</span></a>
        <p>© 2026 — ALL RIGHTS RESERVED</p>
        <a href="mailto:hello@coco.photo">GET IN TOUCH ↗</a>
      </footer>
    </main>
  );
}
