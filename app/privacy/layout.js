export const metadata = {
  title: "Privacy Policy & Data Protection | 0Machine",
  description:
    "Read how 0Machine (COOLDELO LABS LLC) protects your account credentials, proprietary CAD designs, workshop inventory records, and billing data.",
  alternates: {
    canonical: "https://www.0machine.com/privacy",
  },
  openGraph: {
    title: "Privacy Policy & Data Protection | 0Machine",
    description:
      "How 0Machine safeguards workshop data, CAD files, account privacy, and payment security.",
    url: "https://www.0machine.com/privacy",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "0Machine Privacy Policy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy | 0Machine",
    description:
      "Data privacy, security standards, and CAD file protection practices at 0Machine.",
    images: ["https://www.0machine.com/assets/nanobanana/hero-laser-os.webp"],
  },
};

export default function PrivacyLayout({ children }) {
  const schema = {
    "@context": "https://schema.org",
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
        name: "Privacy Policy",
        item: "https://www.0machine.com/privacy",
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
