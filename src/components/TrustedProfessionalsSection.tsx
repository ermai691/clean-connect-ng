const SAMPLES = [
  {
    initial: "P",
    name: "Philomena",
    role: "Home cleaning · Wuse",
    photo: "/philomena.jpg",
  },
  { initial: "C", name: "Chinedu", role: "Deep cleaning · Maitama" },
  { initial: "I", name: "Ifeoma", role: "Laundry · Garki" },
  { initial: "T", name: "Tunde", role: "Office cleaning · Jabi" },
];

export function TrustedProfessionalsSection() {
  return (
    <section id="providers" className="home-band">
      <div className="container-x">
        <h2 className="section-title">Meet Our Trusted Professionals</h2>
        <p className="section-sub">
          Every CleanConnect professional goes through our verification and onboarding process.
        </p>
        <p className="home-note">
          Sample cards only. CleanConnect assigns your professional after you book. There is no
          profile to open, and you cannot contact a person from this page.
        </p>
        <div className="home-pros">
          {SAMPLES.map((person) => (
            <article className="home-card home-pro" key={person.name}>
              {person.photo ? (
                <img className="home-avatar home-photo" src={person.photo} alt={person.name} />
              ) : (
                <span className="home-avatar" aria-hidden>
                  {person.initial}
                </span>
              )}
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
