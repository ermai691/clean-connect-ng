const STEPS = [
  {
    n: "1",
    icon: "fa-broom",
    title: "Choose a Service",
    body: "Select the cleaning or laundry service you need.",
  },
  {
    n: "2",
    icon: "fa-calendar-day",
    title: "Choose a Time",
    body: "Choose your preferred date and time for the service.",
  },
  {
    n: "3",
    icon: "fa-user-check",
    title: "Get Matched with a Professional",
    body: "CleanConnect assigns a suitable, verified professional based on your service requirements and location.",
  },
  {
    n: "4",
    icon: "fa-sparkles",
    title: "Enjoy the Sparkle",
    body: "Relax while our team takes care of your space. Your satisfaction matters to us.",
  },
];

export function HowItWorksSection() {
  return (
    <section id="how" className="home-band">
      <div className="container-x">
        <h2 className="section-title">How It Works</h2>
        <p className="section-sub">Book in a few simple steps. We'll take care of the rest.</p>
        <div className="home-steps">
          {STEPS.map((step) => (
            <article className="home-card home-step" key={step.n}>
              <span className="home-step-no" aria-hidden>
                {step.n}
              </span>
              <span className="home-icon" aria-hidden>
                <i className={`fas ${step.icon}`} />
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
