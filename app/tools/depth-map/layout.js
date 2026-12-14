export const metadata = {
  title: "Free Depth Map & 3D Relief Converter — Grayscale BMP & PNG | 0Machine",
  description:
    "Convert photos into smooth 2.5D grayscale heightmaps with interactive 3D relief preview, edge enhancement, and bevel feathering. Instant PNG & 8-bit laser BMP download.",
  alternates: {
    canonical: "https://www.0machine.com/tools/depth-map",
  },
  openGraph: {
    title: "Free Depth Map & 3D Relief Heightmap Converter | 0Machine",
    description:
      "Turn images into smooth grayscale heightmaps for 2.5D fiber laser coin engraving, wood relief, and CNC carving. 100% browser-based with 3D preview.",
    url: "https://www.0machine.com/tools/depth-map",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/demos/lion-source.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Depth Map and 3D Relief Converter",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Depth Map & 3D Relief Converter (BMP & PNG) | 0Machine",
    description:
      "Browser-based luminance heightmap & 3D relief previewer for LightBurn, EzCad, and CNC carving.",
    images: ["https://www.0machine.com/assets/demos/lion-source.webp"],
  },
};

export default function DepthMapLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "0Machine Free Depth Map & 3D Relief Converter",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        url: "https://www.0machine.com/tools/depth-map",
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
        },
        description:
          "Free client-side luminance depth map and 2.5D relief heightmap converter with live Three.js 3D preview and PNG/8-bit BMP downloads.",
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
            name: "Depth Map Converter",
            item: "https://www.0machine.com/tools/depth-map",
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
