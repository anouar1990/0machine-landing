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
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: VERIFIED_FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <HomeClient />
    </>
  );
}
