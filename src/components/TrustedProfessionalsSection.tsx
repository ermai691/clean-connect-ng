const SAMPLES = [
  { initial: "A", name: "Adaeze", role: "Home cleaning" },
  { initial: "C", name: "Chinedu", role: "Laundry" },
  { initial: "I", name: "Ifeoma", role: "Office cleaning" },
  { initial: "T", name: "Tunde", role: "Deep cleaning" },
];

export function TrustedProfessionalsSection() {
  return (
    <section id="providers" className="home-band home-band-soft">
      <div className="container-x">
        <h2 className="section-title">Meet Our Trusted Professionals</h2>
        <p className="section-sub">
          Every CleanConnect professional goes through our verification and onboarding process.
        </p>
        <p className="home-note">
          Sample cards only. CleanConnect assigns your professional after you book. You cannot
          choose, call, or message a person from this page.
        </p>
        <div className="home-pros">
          {SAMPLES.map((person) => (
            <article className="home-card home-pro" key={person.name}>
              <span className="home-avatar" aria-hidden>
                {person.initial}
              </span>
              <h3>{person.name}</h3>
              <p>{person.role}</p>
              <span className="home-sample">Sample profile</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
