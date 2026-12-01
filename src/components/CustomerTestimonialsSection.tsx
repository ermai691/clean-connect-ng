const SAMPLES = [
  {
    initial: "N",
    name: "Ngozi",
    place: "Wuse II, Abuja",
    quote: "The team arrived when they said they would and left the flat ready for guests.",
  },
  {
    initial: "S",
    name: "Seyi",
    place: "Gwarinpa, Abuja",
    quote: "I booked laundry from the site and could follow the job from my dashboard.",
  },
  {
    initial: "A",
    name: "Amina",
    place: "Maitama, Abuja",
    quote: "The quote explained the price before I agreed. I did not have to chase anyone.",
  },
];

export function CustomerTestimonialsSection() {
  return (
    <section className="home-band home-band-soft">
      <div className="container-x">
        <h2 className="section-title">What Customers Say</h2>
        <p className="section-sub">See what customers think about their CleanConnect experience.</p>
        <p className="home-note">
          Sample stories for the layout. Real customer reviews will replace these. No star rating is
          shown until a review comes from a completed booking.
        </p>
        <div className="home-quotes">
          {SAMPLES.map((item) => (
            <article className="home-card home-quote" key={item.name}>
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
