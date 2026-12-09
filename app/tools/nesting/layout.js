export const metadata = {
  title: "Free SVG & DXF True-Shape Sheet Nesting Tool for Laser & CNC | 0Machine",
  description:
    "Automatically pack irregular SVG and DXF parts onto plywood, acrylic, or sheet metal beds. Reduce scrap waste with part spacing, rotation controls, and instant nested layout export.",
  alternates: {
    canonical: "https://www.0machine.com/tools/nesting",
  },
  openGraph: {
    title: "Free SVG & DXF True-Shape Sheet Nesting Tool for Laser & CNC | 0Machine",
    description:
      "Browser-based true-shape NFP sheet nesting optimizer for laser cutters, plasma tables, and CNC routers.",
    url: "https://www.0machine.com/tools/nesting",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/smart-nesting-sheet.webp",
        width: 1200,
        height: 900,
        alt: "0Machine True-Shape SVG & DXF Sheet Nesting Optimizer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free SVG & DXF Sheet Nesting Optimizer | 0Machine",
    description:
      "Pack laser and CNC vector parts tightly onto sheets to maximize material yield and minimize offcut waste.",
    images: ["https://www.0machine.com/assets/nanobanana/smart-nesting-sheet.webp"],
  },
};

export default function NestingToolLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine True-Shape SVG & DXF Sheet Nesting Optimizer",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/nesting",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free browser-based true-shape SVG and DXF sheet nesting tool for laser cutting and CNC fabrication.",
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
            name: "SVG & DXF Sheet Nesting",
            item: "https://www.0machine.com/tools/nesting",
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
