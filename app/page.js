import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Pillars from "@/components/Pillars";
import Services from "@/components/Services";
import WhyChooseUs from "@/components/WhyChooseUs";
import Portfolio from "@/components/Portfolio";
import Testimonials from "@/components/Testimonials";
import Scripts from "@/components/Scripts";
import Pricing from "@/components/Pricing";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";

import { getSite } from "@/lib/site";

export default async function Home() {
  const site = await getSite();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: "Wyntek Technologies",
    description:
      "Websites, networking, and security solutions for businesses in Nigeria.",
    telephone: site.phone.replace(/\s/g, ""),
    email: site.email,
    url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    areaServed: { "@type": "Country", name: "Nigeria" },
    makesOffer: [
      "Business websites", "Crypto & Web3 websites", "Personal websites",
      "UI/UX design & prototyping", "Computer networking", "Network security & firewalls",
    ].map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
  };
  return (
    <main className="bg-paper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Nav />
      <Hero />
      <Pillars />
      <Services />
      <WhyChooseUs />
      <Testimonials />
      <Portfolio />
      <Scripts />
      <Pricing />
      <Contact site={site} />
      <Footer />
      <WhatsAppFloat />
    </main>
  );
}
