import { Link } from 'react-router-dom';

export default function ApparelHero() {
    return (
        <section className="pf-hero pf-hero--featured" aria-labelledby="hero-title">
            <div className="pf-hero__frame" aria-hidden="true" />
            <div className="pf-container pf-hero__container">
                <div className="pf-hero__content">
                    <p className="pf-eyebrow pf-hero__eyebrow">PRINTFLOW STUDIO</p>
                    <h1 id="hero-title" className="pf-display pf-hero__title">Custom T-Shirt Printing &amp; DTF Transfers in Chattanooga, TN</h1>
                    <p className="pf-hero__subheadline">Custom apparel for your crew.</p>
                    <p className="pf-copy pf-hero__copy">From one custom tee to a full crew order, we print for Chattanooga businesses, churches and families. No minimums. Local pickup by arrangement and nationwide shipping.</p>
                    <div className="pf-hero__actions">
                        <Link className="pf-button pf-button--primary" to="/request-quote">Request a Quote</Link>
                        <Link className="pf-button pf-button--secondary" to="/shop">Shop Our Designs</Link>
                        <Link className="pf-button pf-button--secondary" to="/dtf-transfers">Shop DTF Transfers</Link>
                    </div>
                </div>
                <figure className="pf-hero__feature">
                    <img src="/portfolio/fix-a-flat-crew-shirts.svg" alt="Front and back mockup of black Fix-A-Flat Tire Co. crew shirts" width="900" height="414" fetchPriority="high" />
                    <figcaption>Fix-A-Flat Tire Co. <span>Custom crew shirts · Design mockup</span></figcaption>
                </figure>
            </div>
        </section>
    );
}
