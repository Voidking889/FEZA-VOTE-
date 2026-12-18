import Link from "next/link";

const campuses = [
  { number: "01", name: "Feza Boys", detail: "Student elections for Feza Boys campus." },
  { number: "02", name: "Feza Girls", detail: "Student elections for Feza Girls campus." },
  { number: "03", name: "Feza Primary", detail: "Student elections for Feza Primary campus." }
];

export default function HomePage() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Feza Vote home">
          <span className="brand-mark">F</span>
          <span>FEZA<span style={{ color: "#f47b20" }}>VOTE</span></span>
        </Link>
        <span className="nav-note">A voice for every student.</span>
      </header>

      <section className="hero">
        <div>
          <span className="eyebrow">Student elections, reimagined</span>
          <h1>Your voice.<br /><span>Your choice.</span><br />Your Feza.</h1>
          <p className="hero-copy">
            A simple, modern voting experience built for the Feza School community.
            Choose your campus and take part in shaping your student leadership.
          </p>
          <a className="primary-link" href="#campuses">Choose your campus <span aria-hidden="true">→</span></a>
        </div>

        <div className="hero-art" aria-label="Animated ballot papers dropping into a ballot box" role="img">
          <div className="art-glow" />
          <div className="paper paper-two" aria-hidden="true">
            <div className="paper-line" /><div className="paper-line short" />
            <div className="paper-line" /><div className="paper-check" />
            <div className="paper-line short" /><div className="paper-line" />
          </div>
          <div className="paper paper-three" aria-hidden="true">
            <div className="paper-line" /><div className="paper-line short" />
            <div className="paper-line" /><div className="paper-check" />
            <div className="paper-line short" /><div className="paper-line" />
          </div>
          <div className="paper" aria-hidden="true">
            <div className="paper-line" /><div className="paper-line short" />
            <div className="paper-line" /><div className="paper-check" />
            <div className="paper-line short" /><div className="paper-line" />
          </div>
          <div className="ballot-box"><div className="ballot-slot" /></div>
          <span className="art-caption">Every vote counts</span>
        </div>
      </section>

      <section className="campus-section" id="campuses">
        <div className="section-inner">
          <div className="section-heading">
            <span className="eyebrow">One school community</span>
            <h2>Select your campus</h2>
            <p>Choose the campus where you are registered to vote.</p>
          </div>
          <div className="campus-grid">
            {campuses.map((campus) => (
              <Link className="campus-card" href={`/campus/${campus.name.toLowerCase().replaceAll(" ", "-")}`} key={campus.number}>
                <span className="campus-number">CAMPUS {campus.number}</span>
                <span className="card-arrow" aria-hidden="true">↗</span>
                <h3>{campus.name}</h3>
                <p>{campus.detail}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer className="footer">
        <span>© {new Date().getFullYear()} Feza Vote</span>
        <span>Designed for the Feza School community</span>
      </footer>
    </main>
  );
}
