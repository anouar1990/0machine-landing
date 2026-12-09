export const metadata = {
  title: "Free Living Hinge Generator for Laser Cut Bending Wood (SVG & DXF) | 0Machine",
  description:
    "Create flexible kerf-bending living hinge patterns for plywood, MDF, and acrylic. Customize slit spacing, torsional links, and bend radius with instant SVG & DXF download.",
  alternates: {
    canonical: "https://www.0machine.com/tools/living-hinge",
  },
  openGraph: {
    title: "Free Living Hinge Generator for Laser Cut Bending Wood | 0Machine",
    description:
      "Generate kerf-bending living hinge lattice vectors for curved wooden boxes and enclosures with instant SVG & DXF export.",
    url: "https://www.0machine.com/tools/living-hinge",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Living Hinge Laser Cut Pattern Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Living Hinge Generator (SVG & DXF) | 0Machine",
    description:
      "Parametric kerf-bending living hinge generator for laser-cut plywood, MDF, and acrylic.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function LivingHingeLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Living Hinge Pattern Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/living-hinge",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free parametric living hinge kerf-bending pattern generator for laser cutting wood, MDF, and acrylic.",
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
            name: "Living Hinge Generator",
            item: "https://www.0machine.com/tools/living-hinge",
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
