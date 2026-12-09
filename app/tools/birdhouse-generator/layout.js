export const metadata = {
  title: "Laser Cut Birdhouse Ornament Generator (3D SVG & DXF) | 0Machine",
  description:
    "Create custom wooden laser-cut birdhouse ornaments with a live 3D preview, 36 decorative hanger, roof, entrance & base styles, press-fit bumps, kerf compensation, and 1:1 SVG & AutoCAD DXF export.",
  alternates: {
    canonical: "https://www.0machine.com/tools/birdhouse-generator",
  },
  openGraph: {
    title: "Laser Cut Birdhouse Ornament Generator (3D SVG & DXF) | 0Machine",
    description:
      "Design press-fit wooden birdhouse ornaments in 3D with kerf compensation and instant 1:1 SVG & AutoCAD R12 DXF export.",
    url: "https://www.0machine.com/tools/birdhouse-generator",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine 3D Laser Cut Birdhouse Ornament Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Laser Cut Birdhouse Ornament Generator (3D SVG & DXF) | 0Machine",
    description:
      "Live 3D parametric birdhouse generator with kerf compensation and 1:1 SVG & DXF export.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function BirdhouseGeneratorLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine 3D Laser Cut Birdhouse Ornament Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/birdhouse-generator",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free parametric 3D birdhouse ornament CAD generator for laser cutting with kerf compensation and SVG/DXF export.",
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
            name: "Birdhouse Ornament Generator",
            item: "https://www.0machine.com/tools/birdhouse-generator",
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
