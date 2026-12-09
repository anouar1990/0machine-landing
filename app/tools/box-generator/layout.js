export const metadata = {
  title: "Free Laser Cut Box Generator with Kerf Compensation (SVG & DXF) | 0Machine",
  description:
    "Generate press-fit finger-joint laser cut boxes calibrated for exact sheet thickness and kerf offset. Export 1:1 LightBurn-ready SVG and AutoCAD R12 DXF cut files for free.",
  alternates: {
    canonical: "https://www.0machine.com/tools/box-generator",
  },
  openGraph: {
    title: "Free Laser Cut Box Generator with Kerf Compensation (SVG & DXF) | 0Machine",
    description:
      "Parametric finger-joint box CAD generator with exact kerf offset, material thickness calibration, and instant SVG/DXF export.",
    url: "https://www.0machine.com/tools/box-generator",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Parametric Finger-Joint Laser Cut Box Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Laser Cut Box Generator (SVG & DXF) | 0Machine",
    description:
      "Create press-fit finger-joint boxes with exact kerf compensation and download LightBurn-ready SVG & DXF files.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function BoxGeneratorLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Laser Cut Box Generator",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/box-generator",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free parametric finger-joint laser cut box generator with kerf compensation and instant SVG & AutoCAD R12 DXF export.",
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
            name: "Laser Cut Box Generator",
            item: "https://www.0machine.com/tools/box-generator",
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
