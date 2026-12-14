export const metadata = {
  title: "Free Family Crossword Laser Tile Generator — SVG & DXF | 0Machine",
  description:
    "Create personalized Scrabble-style family name crossword wall signs with auto-intersecting grids, point values, inner bevel score lines, and instant LightBurn SVG & AutoCAD DXF export.",
  alternates: {
    canonical: "https://www.0machine.com/tools/family-crossword",
  },
  openGraph: {
    title: "Free Family Crossword Laser Wall Art Generator (SVG & DXF) | 0Machine",
    description:
      "Turn family names into intersecting Scrabble-style wooden tile layouts ready for laser cutting & engraving. 100% free browser-based SVG & DXF export.",
    url: "https://www.0machine.com/tools/family-crossword",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Free Family Crossword Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Family Crossword Laser Generator (SVG & DXF) | 0Machine",
    description:
      "Auto-solve intersecting family name tile grids with instant LightBurn SVG & AutoCAD DXF files.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function FamilyCrosswordLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Free Family Crossword Tile Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/family-crossword",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free browser-based family name crossword wall art generator producing 1:1 mm LightBurn SVG and AutoCAD R12 DXF cut & engrave files.",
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
            name: "Free Laser Tools",
            item: "https://www.0machine.com/tools",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Family Crossword Generator",
            item: "https://www.0machine.com/tools/family-crossword",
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
