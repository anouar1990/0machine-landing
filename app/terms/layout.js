export const metadata = {
  title: "Terms of Service & Commercial Design License | 0Machine",
  description:
    "Review the 0Machine Terms of Service, subscription terms, acceptable use guidelines, and commercial physical-product resale license for Design Vault vector files.",
  alternates: {
    canonical: "https://www.0machine.com/terms",
  },
  openGraph: {
    title: "Terms of Service & Commercial Design License | 0Machine",
    description:
      "Subscription terms, user rights, and commercial physical-fabrication licensing rules for 0Machine.",
    url: "https://www.0machine.com/terms",
    siteName: "0Machine",
    type: "website",
    images: [
      {
        url: "https://www.0machine.com/assets/nanobanana/hero-laser-os.webp",
        width: 1440,
        height: 810,
        alt: "0Machine Terms of Service",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Service | 0Machine",
    description:
      "Terms of Service and commercial physical-product license details for 0Machine.",
    images: ["https://www.0machine.com/assets/nanobanana/hero-laser-os.webp"],
  },
};

export default function TermsLayout({ children }) {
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
        name: "Terms of Service",
        item: "https://www.0machine.com/terms",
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
