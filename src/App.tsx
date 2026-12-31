import { Helmet } from "react-helmet-async";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";

import FileGuidelines from "./pages/FileGuidelines";
const OrderDesk = lazy(() => import("./pages/OrderDesk"));
const OrderTracker = lazy(() => import("./pages/OrderTracker"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";

// New SEO Services Pages
import CustomTShirts from "./pages/Services/CustomTShirts";
import DTFTransfers from "./pages/Services/DTFTransfers";
import BusinessApparel from "./pages/Services/BusinessApparel";
import ChurchShirts from "./pages/Services/ChurchShirts";
import SportsTeamShirts from "./pages/Services/SportsTeamShirts";
import EventShirts from "./pages/Services/EventShirts";
import NoMinimumShirts from "./pages/Services/NoMinimumShirts";
import CustomApparel from "./pages/Services/CustomApparel";

import Services from "./pages/Services";



import Quote from "./pages/Quote";
import FAQ from "./pages/FAQ";
import About from "./pages/About";

// Policies
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import ShippingPickup from "./pages/ShippingPickup";
import Returns from "./pages/Returns";
import ArtworkPolicy from "./pages/ArtworkPolicy";

// 404
import NotFound from "./pages/NotFound";

import "./styles/App.css";


const NEWSLETTER_FORM = "https://docs.google.com/forms/d/e/1FAIpQLSfQU9r2at5jnXtWRpleMJoUsHcke44rOBg0C0h1d8diHmBkqA/viewform";
const NEWSLETTER_SESSION_KEY = "pf-newsletter-shown-v1";

function PrintFlowNewsletterPopup() {
  const [open, setOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const shown = useRef(false);
  const dismiss = () => setOpen(false);

  useEffect(() => {
    if (shown.current) return;
    try { if (sessionStorage.getItem(NEWSLETTER_SESSION_KEY)) return; } catch { /* storage is optional */ }
    const timer = window.setTimeout(() => {
      shown.current = true;
      try { sessionStorage.setItem(NEWSLETTER_SESSION_KEY, "1"); } catch { /* storage is optional */ }
      setOpen(true);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  if (!open) return null;
  return (
    <aside aria-labelledby="pf-newsletter-heading" className="pf-newsletter">
      <style>{`
        .pf-newsletter{position:fixed;box-sizing:border-box;z-index:60;right:clamp(12px,3vw,30px);bottom:clamp(12px,3vw,30px);width:min(440px,calc(100% - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:24px;background:#21172a;color:#fff;border:1px solid #775c85;border-top:3px solid #d6b0ef;border-radius:18px;box-shadow:0 12px 64px #0009;font:16px/1.45 system-ui,sans-serif}
        .pf-newsletter h2{margin:8px 28px 10px 0;color:#fff;font:800 clamp(24px,5vw,34px)/1.08 system-ui,sans-serif;letter-spacing:-.03em}
        .pf-newsletter p{margin:0 0 14px;color:#f0e5f4}
        .pf-newsletter a:not(.pf-newsletter-cta){color:#edccff;text-decoration:underline}
        .pf-newsletter .pf-newsletter-kicker{font-size:11px;font-weight:800;letter-spacing:.15em;color:#e6bbff}
        .pf-newsletter .pf-newsletter-small{font-size:13px;margin:12px 0 0}
        .pf-newsletter button{font:inherit;cursor:pointer}
        .pf-newsletter-close{position:absolute;top:5px;right:7px;width:44px;height:44px;background:none;color:#fff;border:0;font-size:27px!important}
        .pf-newsletter-cta{display:block;width:100%;padding:12px;color:#21172a;background:#deb9f6;border:0;border-radius:8px;font-weight:800!important}
        .pf-newsletter iframe{display:block;width:100%;height:min(375px,49dvh);min-height:210px;border:0;background:#fff;border-radius:8px}
        .pf-newsletter :is(button,a):focus-visible{outline:3px solid #fff;outline-offset:3px}
      `}</style>
      <button type="button" className="pf-newsletter-close" onClick={dismiss} aria-label="Close newsletter signup">×</button>
      <div className="pf-newsletter-kicker">THE PRINTFLOW STUDIO NEWSLETTER</div>
      <h2 id="pf-newsletter-heading">Take 10% off your first order</h2>
      {!showForm ? (
        <>
          <p>On your first qualifying quote order of $10 or more, including ready-to-press DTF transfers.</p>
          <button className="pf-newsletter-cta" type="button" onClick={() => setShowForm(true)}>Sign up for the newsletter</button>
          <p className="pf-newsletter-small">Newsletter and marketing emails via Google Forms. Unsubscribe anytime. <a href="/privacy-policy">Privacy Policy</a></p>
        </>
      ) : (
        <>
          <iframe src={NEWSLETTER_FORM + "?embedded=true"} title="PrintFlow Studio newsletter and marketing opt-in" referrerPolicy="strict-origin-when-cross-origin" />
          <p className="pf-newsletter-small">Form not displaying? <a href={NEWSLETTER_FORM} target="_blank" rel="noopener noreferrer">Open the signup form</a>.</p>
        </>
      )}
    </aside>
  );
}

function LaunchRedirect({ to }: {to: string}) {
  useEffect(() => { window.location.replace(to); }, [to]);
  return <main><h1>PrintFlow Studio</h1><a href={to}>Continue to PrintFlow Studio</a></main>;
}
export function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <>
      {["/admin", "/login"].includes(pathname) && <Helmet><meta name="robots" content="noindex,nofollow" /></Helmet>}
      {["/", "/shop", "/dtf-transfers"].includes(pathname) && <PrintFlowNewsletterPopup />}
      <Suspense fallback={<div role="status" style={{ padding: "120px 24px" }}>Loading…</div>}>
        <Routes>
          <Route path="/" element={<LaunchRedirect to="/2027/home" />} />
          <Route path="/about" element={<About />} />
          <Route path="/file-guidelines" element={<FileGuidelines />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:id" element={<BlogPost />} />
          <Route path="/login" element={<AdminLogin />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/orders" element={<OrderDesk />} />
          <Route path="/track/:token" element={<OrderTracker />} />

          {/* Legacy Redirects */}
          <Route path="/business-apparel-chattanooga" element={<Navigate to="/business-shirts-chattanooga" replace />} />
          <Route path="/custom-tshirts-chattanooga" element={<Navigate to="/custom-t-shirts-chattanooga" replace />} />

          {/* Service Pages */}
          <Route path="/services" element={<Services />} />
          <Route path="/custom-t-shirts-chattanooga" element={<CustomTShirts />} />
          <Route path="/business-shirts-chattanooga" element={<BusinessApparel />} />
          <Route path="/dtf-transfers-chattanooga" element={<DTFTransfers />} />
          <Route path="/church-shirts-chattanooga" element={<ChurchShirts />} />
          <Route path="/team-shirts-chattanooga" element={<SportsTeamShirts />} />
          <Route path="/event-shirts-chattanooga" element={<EventShirts />} />
          <Route path="/custom-shirts-no-minimum-chattanooga" element={<NoMinimumShirts />} />
          <Route path="/custom-apparel-chattanooga" element={<CustomApparel />} />

          {/* Core Pages */}
          <Route path="/our-work" element={<Navigate to="/" replace />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/request-quote" element={<Quote />} />

          {/* Policy Pages */}
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/shipping-pickup" element={<ShippingPickup />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/artwork-policy" element={<ArtworkPolicy />} />

          {/* Shop Routes */}
          <Route path="/2027/collections" element={<LaunchRedirect to="/2027/collections.html" />} />
          <Route path="/shop" element={<LaunchRedirect to="/2027/collections" />} />
          <Route path="/shop/:slug" element={<LaunchRedirect to="/2027/collections" />} />
          <Route path="/dtf-transfers" element={<LaunchRedirect to="/2027/collections" />} />

          {/* Catch-all 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
