
const photographs = [
  {
    title: "Human connection",
    location: "Portrait",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1400&q=85",
    className: "photo-large",
  },
  {
    title: "A quiet moment",
    location: "Portrait",
    image:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=85",
    className: "photo-small",
  },
  {
    title: "Between moments",
    location: "People",
    image:
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1400&q=85",
    className: "photo-large",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="navigation">
        <a href="#" className="logo">
          COCO<span>.</span>
        </a>

        <div className="nav-links">
          <a href="#portfolio">Portfolio</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>
      </nav>

      <section className="hero">
        <p className="eyebrow">PHOTOGRAPHY / PEOPLE / MOMENTS</p>

        <h1>
          Human
          <br />
          <em>moments.</em>
        </h1>

        <div className="hero-bottom">
          <p>
            Photographs of people, places
            <br />
            and the moments in between.
          </p>

          <a href="#portfolio">DISCOVER THE WORK ↓</a>
        </div>
      </section>

      <section className="portfolio" id="portfolio">
        <div className="section-heading">
          <span>SELECTED WORK</span>
          <span>01 — 03</span>
        </div>

        <div className="photo-grid">
          {photographs.map((photo, index) => (
            <article className={photo.className} key={index}>
              <img src={photo.image} alt={photo.title} />

              <div className="photo-caption">
                <div>
                  <h2>{photo.title}</h2>
                  <span>{photo.location}</span>
                </div>
                <span>0{index + 1}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="about" id="about">
        <p className="eyebrow">A LITTLE ABOUT THE WORK</p>

        <h2>
          Photography is
          <br />
          about <em>people.</em>
        </h2>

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
