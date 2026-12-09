import ReactDOM from "react-dom";
import HomeClient from "./HomeClient";
import { VERIFIED_FAQ_ITEMS } from "./content/faqItems";

export const metadata = {
  title: "0Machine — Your Entire Laser Workshop. One Operating System.",
  description:
    "Manage and grow your laser workshop from one connected workspace. Create AI vectors, generate parametric 3D CAD, optimize sheet nesting, and track production, inventory, quotes, and profit.",
  alternates: {
    canonical: "https://www.0machine.com",
  },
  openGraph: {
    title: "0Machine — Your Entire Laser Workshop. One Operating System.",
    description:
      "Design, generate, nest, produce, and manage your laser business — all in one connected workspace.",
    url: "https://www.0machine.com",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "0Machine Laser Workshop Operating System — AI Vector, 3D CAD & Nesting",
      },
    ],
  },
};

export default function Page() {
  // Invisible <head> LCP resource hints for the existing Nano Banana Hero WebP pair
  ReactDOM.preload("/assets/nanobanana/hero-laser-os-sm.webp", {
    as: "image",
    type: "image/webp",
    media: "(max-width: 640px)",
    fetchPriority: "high",
  });
  ReactDOM.preload("/assets/nanobanana/hero-laser-os.webp", {
    as: "image",
    type: "image/webp",
    media: "(min-width: 641px)",
    fetchPriority: "high",
  });

  const homeSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": "https://www.0machine.com/#software",
        name: "0Machine",
        operatingSystem: "Web, iOS, Android, macOS, Windows",
        applicationCategory: "DesignApplication, BusinessApplication",
        description:
          "Connected operating system for laser and CNC workshops combining project, inventory, preset, costing, quote, and production management with AI vector generation, parametric 3D CAD, sheet nesting, and a commercial design library.",
        url: "https://www.0machine.com",
        publisher: {
          "@id": "https://www.0machine.com/#organization",
        },
        offers: [
          {
            "@type": "Offer",
            name: "Free Forever",
            price: "0.00",
            priceCurrency: "USD",
          },
          {
            "@type": "Offer",
            name: "Starter (Monthly)",
            price: "9.00",
            priceCurrency: "USD",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: "9.00",
              priceCurrency: "USD",
              unitText: "MONTH",
            },
          },
          {
            "@type": "Offer",
            name: "Starter (Annual)",
            price: "79.00",
            priceCurrency: "USD",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: "79.00",
              priceCurrency: "USD",
              unitText: "YEAR",
            },
          },
          {
            "@type": "Offer",
            name: "Workshop Pro (Monthly)",
            price: "19.00",
            priceCurrency: "USD",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: "19.00",
              priceCurrency: "USD",
              unitText: "MONTH",
            },
          },
          {
            "@type": "Offer",
            name: "Workshop Pro (Annual)",
            price: "149.00",
            priceCurrency: "USD",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: "149.00",
              priceCurrency: "USD",
              unitText: "YEAR",
            },
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": "https://www.0machine.com/#faq",
        mainEntity: VERIFIED_FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeSchema) }}
      />
      <HomeClient />
    </>
  );
}
