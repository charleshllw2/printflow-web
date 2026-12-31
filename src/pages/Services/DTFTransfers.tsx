import { Link } from 'react-router-dom';
import Layout from "../../components/Layout";
import SEO from "../../components/SEO";

export default function DTFTransfers() {
  const schema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Service",
    "serviceType": "Direct-to-Film (DTF) Transfers",
    "provider": {
      "@type": "LocalBusiness",
      "name": "PrintFlow Studio"
    },
    "description": "Ready-to-press custom DTF transfers for Chattanooga pickup by arrangement or nationwide shipping."
  });

  return (
    <Layout>
      <SEO
        title="Custom DTF Transfers Chattanooga | Ready-to-Press | PrintFlow Studio"
        description="Order custom ready-to-press DTF transfers and gang sheets in Chattanooga, TN. Send artwork, choose print sizes and quantities, and request a local pickup or shipping quote."
        canonicalUrl="https://www.printflowstudio.com/dtf-transfers-chattanooga"
        schema={schema}
      />
      <main className="seo-landing-page">
        <section className="seo-hero">
          <div className="container">
            <p className="hero-eyebrow">CUSTOM DTF TRANSFERS</p>
            <h1>Custom Ready-to-Press DTF Transfers in Chattanooga</h1>
            <p className="hero-support">Have your own commercial heat press? We print full-color Direct-to-Film transfers from your artwork for apparel decorators, creators and small businesses. Request individual transfers or a gang sheet for multiple designs, with Chattanooga-area pickup by arrangement or nationwide shipping.</p>
            <div className="hero-ctas mt-4" style={{ display: 'flex', gap: '15px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/request-quote?service=dtf-transfers" className="btn btn-primary">Order Custom Transfers</Link>
              <a href="/2027/custom-dtf" className="btn btn-outline">View Transfer Examples</a>
            </div>
          </div>
        </section>

        <section className="seo-faqs section bg-secondary">
          <div className="container">
            <h2>What to Include in Your DTF Transfer Quote</h2>
            <div className="faq-grid">
              <div className="faq-item"><h3>Individual ready-to-press transfers</h3><p>Tell us each design’s required print width, placement, intended garment and quantity. If you need a logo in two sizes, list the quantities separately.</p></div>
              <div className="faq-item"><h3>Gang sheets for multiple graphics</h3><p>Combine several designs or repeated logos on one sheet for cutting apart and pressing later. Use our <Link to="/blog/dtf-gang-sheet-planning-guide">DTF gang sheet planning guide</Link> to prepare dimensions and counts before you request a quote.</p></div>
              <div className="faq-item"><h3>Pickup in the Chattanooga area</h3><p>We serve Chattanooga, Hamilton County, Hixson and Cleveland. Choose local pickup by arrangement or nationwide shipping and include the date you need the transfers.</p></div>
              <div className="faq-item"><h3>Need finished shirts instead?</h3><p>If you don't have a heat press, let us print and press the garments for you. Explore <Link to="/custom-t-shirts-chattanooga">Chattanooga custom shirts</Link>, including single standard tees with no minimum order.</p></div>
            </div>
          </div>
        </section>

        <section className="seo-faqs section">
          <div className="container">
            <h2>Understanding DTF Transfers</h2>

            <div className="faq-grid">
              <div className="faq-item">
                <h3>What is a DTF transfer?</h3>
                <p>Direct-to-Film (DTF) prints your design in full CMYK color onto release film backed by white ink and cured adhesive powder. You apply the finished transfer to blank garments using a commercial heat press (no blank shirt is included with transfer-only orders).</p>
              </div>
              <div className="faq-item">
                <h3>What fabrics do they work on?</h3>
                <p>DTF transfers bond reliably to 100% cotton, 100% polyester, 50/50 cotton/poly blends, tri-blends, canvas totes, and heavyweight fleece hoodies on both light and dark garment colors.</p>
              </div>
              <div className="faq-item">
                <h3>How should I prepare my artwork?</h3>
                <p>Export a 300 DPI PNG with a transparent background or a vector file (.svg, .ai, .pdf) cropped tightly to your design edges. Read our <Link to="/blog/how-to-prepare-artwork-for-dtf-printing">DTF Artwork Prep Guide</Link> and <Link to="/blog/choosing-the-right-shirt-print-size">Print Size Guide</Link>.</p>
              </div>
              <div className="faq-item">
                <h3>What are the pressing instructions?</h3>
                <p>Use the temperature, dwell time, pressure and peel method supplied for your specific transfer film and garment. Test a spare transfer first, especially on blends or heat-sensitive blanks. Use a compatible heat press; household irons are not recommended. Ask us for the instructions for your order.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="seo-cta section" style={{ textAlign: 'center' }}>
          <div className="container">
            <h2>Helpful DTF Printing Resources</h2>
            <p style={{ margin: '20px auto', maxWidth: '680px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              Explore our guides on <Link to="/blog/how-to-prepare-artwork-for-dtf-printing">Preparing Artwork for DTF Printing</Link>, <Link to="/blog/choosing-the-right-shirt-print-size">Choosing a Print Size</Link>, <Link to="/blog/caring-for-dtf-printed-apparel">DTF Washing and Care Instructions</Link>, <Link to="/blog/dtf-gang-sheet-planning-guide">Planning a DTF Gang Sheet</Link>, and <Link to="/blog/dtf-transfers-vs-screen-printing">DTF Transfers vs. Screen Printing</Link>, or check our <Link to="/file-guidelines">Artwork &amp; File Guidelines</Link>.
            </p>
            <Link to="/request-quote?service=dtf-transfers" className="btn btn-primary">Request Custom Transfers</Link>
          </div>
        </section>
      </main>
    </Layout>
  );
}
