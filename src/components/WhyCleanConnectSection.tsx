const FEATURES = [
  {
    icon: "fa-calculator",
    title: "AI Cost Estimator",
    body: "Answer a few questions and get an instant fair-price estimate.",
  },
  {
    icon: "fa-wand-magic-sparkles",
    title: "Smart Recommendations",
    body: "The right package for your home — matched automatically.",
  },
  {
    icon: "fa-camera",
    title: "Before & After Photos",
    body: "Every job comes with visual proof of quality.",
  },
  {
    icon: "fa-leaf",
    title: "Eco-Friendly Option",
    body: "Choose green cleaning products safe for kids and pets.",
  },
  {
    icon: "fa-location-dot",
    title: "Female Professional Option",
    body: "Request a female professional when one is available.",
  },
  {
    icon: "fa-bolt",
    title: "Same-Day Emergency",
    body: "Express bookings for last-minute needs.",
  },
  {
    icon: "fa-rotate",
    title: "Subscription Plans",
    body: "Weekly, bi-weekly or monthly cleaning on a set schedule.",
  },
  {
    icon: "fa-gift",
    title: "Loyalty Rewards",
    body: "Earn points on every booking and redeem them for discounts.",
  },
  {
    icon: "fa-user-group",
    title: "Refer & Earn",
    body: "Invite friends and receive wallet credit when they book.",
  },
  {
    icon: "fa-route",
    title: "Live ETA & Tracking",
    body: "Watch your assigned professional on the way, in real time.",
  },
  {
    icon: "fa-file-lines",
    title: "Instant PDF Invoices",
    body: "Download receipts and invoices in one tap.",
  },
  {
    icon: "fa-qrcode",
    title: "QR Booking Verification",
    body: "Scan on arrival for a secure, verified check-in.",
  },
];

export function WhyCleanConnectSection() {
  return (
    <section id="about" className="home-band">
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
