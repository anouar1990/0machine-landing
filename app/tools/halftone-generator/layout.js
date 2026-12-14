export const metadata = {
  title: "Free Laser Halftone Generator — Dots, Lines & Crosshatch SVG & BMP | 0Machine",
  description:
    "Convert any photo into crisp laser-ready halftone SVG vectors, PNGs, and 8-bit grayscale BMPs for wood, anodized metal, and slate engraving. 100% browser-based & free.",
  alternates: {
    canonical: "https://www.0machine.com/tools/halftone-generator",
  },
  openGraph: {
    title: "Free Laser Halftone Generator (SVG, PNG & BMP) | 0Machine",
    description:
      "Generate rotated halftone dots, squares, diamonds, lines, and crosshatch laser engraving patterns in your browser. Free LightBurn SVG & BMP download.",
    url: "https://www.0machine.com/tools/halftone-generator",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/demos/lion-source.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Free Laser Halftone Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Laser Halftone Generator (SVG & BMP) | 0Machine",
    description:
      "Turn photos into cut-ready halftone dots, lines, and crosshatch laser engraving patterns free in your browser.",
    images: ["https://www.0machine.com/assets/demos/lion-source.webp"],
  },
};

export default function HalftoneGeneratorLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Free Laser Halftone Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/halftone-generator",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free browser-based laser halftone generator converting photos into dots, squares, diamonds, lines, and crosshatch SVGs, PNGs, and 8-bit BMPs.",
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
            name: "Halftone Generator",
            item: "https://www.0machine.com/tools/halftone-generator",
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
