import ToolsHubClient from "./ToolsHubClient";

export const metadata = {
  title: "Free Laser Cutting & CNC CAD Tools (SVG & AutoCAD DXF) | 0Machine",
  description:
    "Free browser-based laser cutting and CNC utilities: halftone generator, depth map & 3D relief converter, single-line jigsaw puzzle maker, family crossword generator, finger-joint box, 3D birdhouse, living hinge, true-shape nesting, test matrix, and job cost calculator.",
  alternates: {
    canonical: "https://www.0machine.com/tools",
  },
  openGraph: {
    title: "Free Laser Cutting & CNC CAD Tools (SVG & AutoCAD DXF) | 0Machine",
    description:
      "Instant parametric box, birdhouse, living hinge, nesting, calibration matrix, and vector conversion tools for LightBurn, xTool, Glowforge, and Ruida.",
    url: "https://www.0machine.com/tools",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp",
        width: 1200,
        height: 900,
        alt: "0Machine Free Laser Cutting & CNC CAD Tools Suite",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Laser Cutting & CNC CAD Tools | 0Machine",
    description:
      "Parametric SVG & AutoCAD R12 DXF generators, sheet nesting, calibration grids, and vector conversion tools.",
    images: ["https://www.0machine.com/assets/nanobanana/parametric-3d-cad.webp"],
  },
};

export default function ToolsPage() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": "https://www.0machine.com/tools#webpage",
        name: "0Machine Free Laser Cutting & CNC CAD Tools",
        url: "https://www.0machine.com/tools",
        description:
          "Suite of free browser-based parametric CAD generators, vector converters, calibration tools, and sheet nesting calculators for laser and CNC workshops.",
        isPartOf: { "@id": "https://www.0machine.com/#website" },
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
      <ToolsHubClient />
    </>
  );
}
