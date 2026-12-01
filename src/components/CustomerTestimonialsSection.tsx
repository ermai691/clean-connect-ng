const SAMPLES = [
  {
    initial: "A",
    name: "Amaka N.",
    place: "Wuse II",
    quote:
      "Booked a deep clean in the evening and the team arrived the next morning. The flat was ready for guests.",
  },
  {
    initial: "E",
    name: "Emeka O.",
    place: "Gwarinpa",
    quote: "The professional was warm, careful and thorough. The kitchen was left properly clean.",
  },
  {
    initial: "N",
    name: "Nkechi I.",
    place: "Central Business District",
    quote: "We use CleanConnect for the office every week. The visits are discreet and on time.",
  },
];

export function CustomerTestimonialsSection() {
  return (
    <section className="home-band">
      <div className="container-x">
        <h2 className="section-title">What Customers Say</h2>
        <p className="section-sub">See what customers think about their CleanConnect experience.</p>
        <p className="home-note">
          Sample stories for the layout. They are not real reviews, so no star rating is shown.
        </p>
        <div className="home-quotes">
          {SAMPLES.map((item) => (
            <article className="home-card home-quote" key={item.name}>
              <i className="fas fa-quote-right home-quote-mark" aria-hidden />
              <span className="home-sample">Sample story</span>
              <p>“{item.quote}”</p>
              <div className="home-quote-person">
                <span className="home-avatar" aria-hidden>
                  {item.initial}
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <span>{item.place}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
