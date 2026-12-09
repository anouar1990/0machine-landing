export const metadata = {
  title: "About 0Machine — Operating System for Laser & CNC Workshops",
  description:
    "Learn how COOLDELO LABS LLC built 0Machine to unify AI vector generation, parametric 3D CAD, true-shape sheet nesting, and workshop cost management in one workspace.",
  alternates: {
    canonical: "https://www.0machine.com/about",
  },
  openGraph: {
    title: "About 0Machine — Operating System for Laser & CNC Workshops",
    description:
      "Built by fabrication engineers at COOLDELO LABS LLC to connect CAD design, sheet nesting, inventory, and profitable workshop production.",
    url: "https://www.0machine.com/about",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "About 0Machine Laser & CNC Workshop Operating System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About 0Machine — Laser & CNC Workshop OS",
    description:
      "How 0Machine unifies laser design, parametric 3D CAD, sheet nesting, and workshop operations.",
    images: ["https://www.0machine.com/assets/nanobanana/hero-laser-os.webp"],
  },
};

export default function AboutLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": "https://www.0machine.com/about#webpage",
        name: "About 0Machine",
        url: "https://www.0machine.com/about",
        isPartOf: { "@id": "https://www.0machine.com/#website" },
        about: { "@id": "https://www.0machine.com/#organization" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: "https://www.0machine.com",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "About",
            item: "https://www.0machine.com/about",
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      {children}
    </>
  );
}
