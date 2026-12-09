export const metadata = {
  title: "Free Laser Speed & Power Test Grid Generator (LightBurn Ready) | 0Machine",
  description:
    "Generate calibrated laser cut and engrave speed/power material test matrices for CO2, Diode, and Fiber lasers. Export color-mapped LightBurn SVG test grids in seconds.",
  alternates: {
    canonical: "https://www.0machine.com/tools/test-matrix",
  },
  openGraph: {
    title: "Free Laser Speed & Power Test Grid Generator (LightBurn Ready) | 0Machine",
    description:
      "Dial in exact cut and engraving settings for new wood, acrylic, leather, and metal sheets with a color-layered LightBurn test matrix.",
    url: "https://www.0machine.com/tools/test-matrix",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/workshop-os-bench.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Laser Speed & Power Test Matrix Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Laser Speed & Power Test Grid Generator | 0Machine",
    description:
      "Create LightBurn color-layered material calibration grids for CO2, Diode, and Fiber lasers.",
    images: ["https://www.0machine.com/assets/nanobanana/workshop-os-bench.webp"],
  },
};

export default function TestMatrixLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Laser Speed & Power Test Grid Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/test-matrix",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free color-mapped speed and power material calibration matrix generator for LightBurn and laser cutters.",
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
            name: "Speed & Power Test Matrix",
            item: "https://www.0machine.com/tools/test-matrix",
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
