import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Nav, Footer } from "@/components/Nav";
import { SERVICE_CATALOG, ngn, type CatalogService } from "@/lib/service-catalog";
import { SERVICE_IMAGES } from "@/lib/service-media";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { TrustedProfessionalsSection } from "@/components/TrustedProfessionalsSection";
import { WhyCleanConnectSection } from "@/components/WhyCleanConnectSection";
import { CustomerTestimonialsSection } from "@/components/CustomerTestimonialsSection";
import { HomepageCTASection } from "@/components/HomepageCTASection";

export const Route = createFileRoute("/")({
  component: Home,
});

type HomeService = CatalogService & { image: string };

const services: HomeService[] = SERVICE_CATALOG.map((service) => ({
  ...service,
  image: SERVICE_IMAGES[service.id] ?? SERVICE_IMAGES.house!,
}));

const categories = ["All", "Home Cleaning", "Commercial", "Laundry", "Specialty"];

function Home() {
  const [modalService, setModalService] = useState<HomeService | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const navigate = useNavigate();

  const filteredServices = services.filter((s) => {
    const matchesCategory = activeCategory === "All" || s.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.shortDesc.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".reveal");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = modalService ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [modalService]);

  const openLearnMore = (s: HomeService) => {
    setModalService(s);
  };

  const handleBook = (s: HomeService) => {
    if (s.pricingType === "quote") {
      setModalService(null);
      navigate({ to: "/quote", search: { service: s.id, resume: undefined } });
      return;
    }
    setModalService(null);
    navigate({ to: "/customer/book", search: { service: s.id } });
  };

  return (
    <>
      <Nav />
      <header className="hero">
        <div className="container-x hero-grid">
          <div>
            <span className="hero-pill">
              <i className="fas fa-shield-check" /> 4,000+ verified pros in Abuja
            </span>
            <h1>Cleaning made effortless. Trusted pros, on demand.</h1>
            <p className="lede">
              Book verified cleaners and laundry professionals across Abuja in minutes. Fixed
              prices, insured providers, and satisfaction guaranteed.
            </p>
            <div className="hero-actions">
              <a href="#services" className="btn btn-accent">
                <i className="fas fa-broom" /> Book a Cleaner
              </a>
              <a
                href="#how"
                className="btn btn-outline"
                style={{
                  background: "transparent",
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.4)",
                }}
              >
                How it works
              </a>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <strong>4,000+</strong>
                <span>Verified pros</span>
              </div>
              <div className="hero-stat">
                <strong>50k+</strong>
                <span>Cleanings done</span>
              </div>
              <div className="hero-stat">
                <strong>4.9★</strong>
                <span>Avg. rating</span>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-card">
              <img
                src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=70"
                alt="Professional cleaner at work"
              />
              <div className="hero-card-meta">
                <div>
                  <strong>Chidinma A.</strong>
                  <div style={{ color: "var(--muted-foreground)", fontSize: "0.85rem" }}>
                    House Cleaning · Wuse II
                  </div>
                </div>
                <div className="service-rating">
                  <i className="fas fa-star" /> 4.9
                </div>
              </div>
            </div>
            <div className="hero-badge b1">
              <i className="fas fa-shield-halved" /> Insured & Verified
            </div>
            <div className="hero-badge b2">
              <i className="fas fa-bolt" /> Same-day booking
            </div>
          </div>
        </div>
      </header>

      <section id="services">
        <div className="container-x">
          <h2 className="section-title reveal">Our Services</h2>
          <p className="section-sub reveal">
            Premium cleaning and laundry services delivered by vetted professionals across Abuja.
          </p>

          <div className="services-filter-bar reveal">
            <div className="services-search">
              <i className="fas fa-magnifying-glass" aria-hidden />
              <input
                type="text"
                placeholder="Search cleaning or laundry services..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search services"
              />
              {searchQuery && (
                <button
                  className="services-search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <i className="fas fa-xmark" />
                </button>
              )}
            </div>
            <div className="services-categories" role="group" aria-label="Filter by category">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`category-chip ${activeCategory === cat ? "active" : ""}`}
                  onClick={() => setActiveCategory(cat)}
                  aria-pressed={activeCategory === cat}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="services-results reveal">
            Showing {filteredServices.length} of {services.length} services
            {activeCategory !== "All" && (
              <span>
                {" "}
                in <strong>{activeCategory}</strong>
              </span>
            )}
            {searchQuery && (
              <span>
                {" "}
                matching "<strong>{searchQuery}</strong>"
              </span>
            )}
          </div>

          {filteredServices.length > 0 ? (
            <div className="services-grid">
              {filteredServices.map((s) => (
                <article className="service-card reveal" key={s.id}>
                  <div className="service-media">
                    <img src={s.image} alt={s.name} loading="lazy" />
                    <span className="service-icon" aria-hidden>
                      <i className={`fas ${s.icon}`} />
                    </span>
                    <span className="service-category-badge">{s.category}</span>
                  </div>
                  <div className="service-body">
                    <h3>{s.name}</h3>
                    <p className="desc">{s.shortDesc}</p>
                    <div className="service-meta">
                      {s.pricingType === "quote" ? (
                        <div className="service-price">Quotation required</div>
                      ) : (
                        <div className="service-price">
                          {ngn(s.price)} <span>from</span>
                        </div>
                      )}
                    </div>
                    {s.pricingType === "quote" && (
                      <p className="desc">Final price after CleanConnect reviews the job.</p>
                    )}
                    <div style={{ fontSize: "0.8rem", color: "var(--muted-foreground)" }}>
                      <i className="far fa-clock" /> {s.duration}
                    </div>
                  </div>
                  <div className="service-actions">
                    <button className="btn btn-outline" onClick={() => openLearnMore(s)}>
                      Learn More
                    </button>
                    <button className="btn btn-primary" onClick={() => handleBook(s)}>
                      {s.pricingType === "quote" ? "Request a Quote" : "Book Now"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="services-empty reveal">
              <p>No services found. Try a different search or category.</p>
            </div>
          )}
        </div>
      </section>

      <HowItWorksSection />
      <TrustedProfessionalsSection />
      <WhyCleanConnectSection />
      <CustomerTestimonialsSection />
      <HomepageCTASection
        onBook={() => {
          const house = services.find((service) => service.id === "house");
          if (house) handleBook(house);
        }}
      />

      {/* Modal */}
      <div
        className={`modal-overlay ${modalService ? "open" : ""}`}
        onClick={() => setModalService(null)}
      >
        {modalService && (
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalService(null)}>
              <i className="fas fa-xmark" />
            </button>
            <img src={modalService.image} alt={modalService.name} className="modal-hero" />
            <div className="modal-body">
              <div className="modal-icon">
                <i className={`fas ${modalService.icon}`} />
              </div>
              <h2>{modalService.name}</h2>
              <p className="modal-desc">{modalService.longDesc}</p>
              <h4>What's included</h4>
              <ul className="modal-includes">
                {modalService.included.map((i) => (
                  <li key={i}>
                    <i className="fas fa-check" /> {i}
                  </li>
                ))}
              </ul>
              <div className="modal-meta">
                <div>
                  <span>{modalService.pricingType === "quote" ? "Price" : "Starting price"}</span>
                  <span>
                    {modalService.pricingType === "quote"
                      ? "Quotation required"
                      : ngn(modalService.price)}
                  </span>
                </div>
                <div>
                  <span>Duration</span>
                  <span>{modalService.duration}</span>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const s = modalService;
                    if (s) handleBook(s);
                  }}
                >
                  <i
                    className={`fas ${modalService.pricingType === "quote" ? "fa-file-invoice" : "fa-calendar-check"}`}
                  />{" "}
                  {modalService.pricingType === "quote"
                    ? "Request a Quote"
                    : `Book Now — ${ngn(modalService.price)}`}
                </button>
                <a
                  href="https://wa.me/2349078870211"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-accent"
                >
                  <i className="fab fa-whatsapp" /> Chat Support
                </a>
                <button className="btn btn-outline" onClick={() => setModalService(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </>
  );
}
