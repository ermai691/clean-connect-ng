const FEATURES = [
  {
    icon: "fa-calculator",
    title: "AI Cost Estimator",
    body: "A guided price estimate before you book.",
  },
  {
    icon: "fa-wand-magic-sparkles",
    title: "Smart Recommendations",
    body: "Service suggestions based on your home and past bookings.",
  },
  {
    icon: "fa-images",
    title: "Before & After Photos",
    body: "See the result of a completed clean in your booking.",
  },
  { icon: "fa-leaf", title: "Eco-Friendly Option", body: "Choose gentler products when you book." },
  {
    icon: "fa-person-dress",
    title: "Female Professional Option",
    body: "Request a female professional for your visit.",
  },
  {
    icon: "fa-bolt",
    title: "Same-Day Emergency",
    body: "Request a cleaner for later the same day.",
  },
  {
    icon: "fa-rotate",
    title: "Subscription Plans",
    body: "Set a repeating clean and keep the same schedule.",
  },
  {
    icon: "fa-gift",
    title: "Loyalty Rewards",
    body: "Earn points you can use on a future booking.",
  },
  {
    icon: "fa-user-group",
    title: "Refer & Earn",
    body: "Share CleanConnect and receive a reward when a friend books.",
  },
  {
    icon: "fa-location-dot",
    title: "Live ETA & Tracking",
    body: "See when your professional is on the way.",
  },
  {
    icon: "fa-file-pdf",
    title: "Instant PDF Invoices",
    body: "Download a receipt as soon as a job is paid.",
  },
  {
    icon: "fa-qrcode",
    title: "QR Booking Verification",
    body: "Confirm the assigned professional with a booking code.",
  },
];

export function WhyCleanConnectSection() {
  return (
    <section id="about">
      <div className="container-x">
        <h2 className="section-title">Why CleanConnect?</h2>
        <p className="section-sub">
          Reliable cleaning services, trusted professionals and a better experience from start to
          finish.
        </p>
        <div className="home-features">
          {FEATURES.map((feature) => (
            <article className="home-card home-feature" key={feature.title}>
              <span className="home-icon" aria-hidden>
                <i className={`fas ${feature.icon}`} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
              <span className="home-soon">Coming soon</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
