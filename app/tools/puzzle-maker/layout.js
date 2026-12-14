export const metadata = {
  title: "Free Laser Cut Jigsaw Puzzle Maker — Single-Line SVG & DXF | 0Machine",
  description:
    "Generate custom single-line jigsaw puzzle cut files up to 900 pieces (30×30) with kerf-friendly zero double-burn interior paths, rounded corners, tray frame & instant SVG/DXF download.",
  alternates: {
    canonical: "https://www.0machine.com/tools/puzzle-maker",
  },
  openGraph: {
    title: "Free Laser Cut Jigsaw Puzzle Generator (SVG & DXF) | 0Machine",
    description:
      "Create parametric laser-cut jigsaw puzzles up to 30×30 pieces with continuous single-pass cut lines and optional tray frame. Instant LightBurn SVG & AutoCAD DXF export.",
    url: "https://www.0machine.com/tools/puzzle-maker",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Free Laser Cut Jigsaw Puzzle Maker",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Laser Jigsaw Puzzle Maker (SVG & DXF) | 0Machine",
    description:
      "Single-line zero double-burn jigsaw puzzle cut generator up to 900 pieces. Instant LightBurn SVG & AutoCAD DXF.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function PuzzleMakerLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Free Laser Jigsaw Puzzle Maker",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/puzzle-maker",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free parametric laser-cut jigsaw puzzle generator with shared single-line interior cuts up to 900 pieces and instant LightBurn SVG & AutoCAD R12 DXF download.",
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
            name: "Jigsaw Puzzle Maker",
            item: "https://www.0machine.com/tools/puzzle-maker",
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
