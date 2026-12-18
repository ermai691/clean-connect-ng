import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { getUser, logout } from "@/lib/auth";
import { AdminQuotations } from "@/components/AdminQuotations";
import {
  AdminBookings,
  AdminCustomers,
  AdminOverview,
  AdminProviders,
} from "@/components/AdminRecords";
import { signOutAdmin } from "@/lib/admin-auth";
import logoMark from "@/assets/cleanconnect-mark.png.asset.json";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard — CleanConnect" },
      {
        name: "description",
        content:
          "Central control room for CleanConnect: manage customers, providers, bookings, payments and reviews across Abuja.",
      },
      { property: "og:title", content: "Admin Dashboard — CleanConnect" },
      {
        property: "og:description",
        content: "Manage customers, providers, bookings, payments and reviews on CleanConnect.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  ssr: false,
  component: () => (
    <RoleGuard role="admin">
      <AdminDashboard />
    </RoleGuard>
  ),
});

const NAV = [
  { icon: "fa-file-invoice", label: "Quotations" },
  { icon: "fa-calendar-check", label: "Bookings" },
  { icon: "fa-users", label: "Customers" },
  { icon: "fa-user-tie", label: "Providers" },
];

/* ---------------- page ---------------- */

function AdminDashboard() {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dashOpen, setDashOpen] = useState(true);
  const [active, setActive] = useState("Dashboard");
  const menuRef = useRef<HTMLDivElement>(null);
  const adminName = getUser()?.name?.split(" ")[0] ?? "Admin";

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const signOut = async () => {
    await signOutAdmin();
    logout();
    navigate({ to: "/auth/$role", params: { role: "admin" }, replace: true });
  };

  return (
    <div
      className={`pd-shell${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}
    >
      {/* Sidebar */}
      <aside className="pd-sidebar" aria-label="Admin navigation">
        <div className="pd-brand">
          <Link to="/" className="pd-brand-link" aria-label="CleanConnect home">
            <span className="pd-logo" aria-hidden="true">
              <img src={logoMark.url} alt="" />
            </span>
            <span className="pd-brand-text">
              <strong>
                Clean<span>Connect</span>
              </strong>
              <em>Admin Control Center</em>
            </span>
          </Link>
        </div>

        <nav className="pd-nav">
          <button
            type="button"
            className={`pd-nav-item${active === "Dashboard" ? " active" : ""}`}
            aria-expanded={dashOpen}
            onClick={() => {
              setActive("Dashboard");
              setDashOpen((o) => !o);
            }}
          >
            <i className="fas fa-gauge-high" aria-hidden="true" />
            <span>Dashboard</span>
            <i
              className={`fas fa-chevron-down cc-caret${dashOpen ? " open" : ""}`}
              aria-hidden="true"
            />
          </button>
          <div className={`cc-submenu${dashOpen ? " open" : ""}`}>
            <Link to="/admin" className="pd-nav-item pd-nav-sub">
              <i className="fas fa-shield-halved" aria-hidden="true" />
              <span>Admin Dashboard</span>
            </Link>
            <Link to="/customer" className="pd-nav-item pd-nav-sub">
              <i className="fas fa-user" aria-hidden="true" />
              <span>Customer Dashboard</span>
            </Link>
            <Link to="/provider" className="pd-nav-item pd-nav-sub">
              <i className="fas fa-user-tie" aria-hidden="true" />
              <span>Provider Dashboard</span>
            </Link>
          </div>

          {NAV.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`pd-nav-item${active === item.label ? " active" : ""}`}
              title={item.label}
              aria-current={active === item.label ? "page" : undefined}
              onClick={() => {
                setActive(item.label);
                setMobileOpen(false);
              }}
            >
              <i className={`fas ${item.icon}`} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}

          <button type="button" className="pd-nav-item pd-logout" onClick={signOut}>
            <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </nav>

        <div className="pd-side-card">
          <strong>Platform is live</strong>
          <p>Activity will appear here as customers and providers join CleanConnect.</p>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="pd-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main */}
      <div className="pd-main">
        <header className="pd-topbar">
          <button
            type="button"
            className="pd-icon-btn pd-burger"
            aria-label="Toggle navigation"
            onClick={() => {
              if (window.innerWidth <= 1024) setMobileOpen((v) => !v);
              else setCollapsed((v) => !v);
            }}
          >
            <i className="fas fa-bars" />
          </button>

          <div className="pd-top-right">
            <div className="pd-profile" ref={menuRef}>
              <button
                type="button"
                className="pd-profile-btn"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span className="pd-avatar" aria-hidden="true">
                  <i className="fas fa-user-shield" />
                </span>
                <span className="pd-profile-text">
                  <strong>Hello, {adminName}</strong>
                  <em>Administrator</em>
                </span>
                <i className="fas fa-chevron-down" aria-hidden="true" />
              </button>
              {menuOpen && (
                <div className="pd-menu" role="menu">
                  <button type="button" role="menuitem" className="pd-menu-item">
                    <i className="fas fa-id-card" /> My Profile
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="pd-menu-item"
                    onClick={() => setActive("Settings")}
                  >
                    <i className="fas fa-gear" /> Settings
                  </button>
                  <button type="button" role="menuitem" className="pd-menu-item" onClick={signOut}>
                    <i className="fas fa-arrow-right-from-bracket" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="pd-content">
          <section className="pd-welcome pd-animate">
            <div>
              <h1>Welcome back, {adminName}</h1>
              <p>These figures come from Supabase, not from this browser.</p>
            </div>
          </section>
          {active === "Quotations" ? (
            <AdminQuotations />
          ) : active === "Bookings" ? (
            <AdminBookings />
          ) : active === "Customers" ? (
            <AdminCustomers />
          ) : active === "Providers" ? (
            <AdminProviders />
          ) : (
            <AdminOverview />
          )}
        </main>
      </div>
    </div>
  );
}
