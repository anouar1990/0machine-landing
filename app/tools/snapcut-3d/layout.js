export const metadata = {
  title: "SnapCut 3D — Modular Laser-Cut Kit Builder (SVG & DXF) | 0Machine",
  description:
    "Assemble custom 3D wooden toys, race cars, biplanes, sailboats, and desk caddies from 52 universal 10mm parametric laser-cut parts. Build free in 3D with automatic kerf compensation and export LightBurn SVG & AutoCAD R12 DXF.",
  alternates: {
    canonical: "https://www.0machine.com/tools/snapcut-3d",
  },
  openGraph: {
    title: "SnapCut 3D — Modular Laser-Cut Kit Builder | 0Machine",
    description:
      "LEGO-style 3D laser-cut builder with 52 shared parametric parts, live thickness & kerf adaptation, exploded assembly guide, and 1:1 SVG/DXF export.",
    url: "https://www.0machine.com/tools/snapcut-3d",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine SnapCut 3D Modular Laser-Cut Kit Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SnapCut 3D — Modular Laser-Cut Kit Builder | 0Machine",
    description:
      "Build cars, planes, boats & organizers in 3D from 52 shared laser-cut parts. Auto kerf compensation & 1:1 SVG/DXF export.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function SnapCut3DLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine SnapCut 3D Modular Laser Kit Builder",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/snapcut-3d",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Browser-based 3D modular laser-cut builder with 52 universal 10mm parametric parts, live thickness & kerf calibration, and LightBurn-ready SVG/DXF export.",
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
            name: "SnapCut 3D",
            item: "https://www.0machine.com/tools/snapcut-3d",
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
