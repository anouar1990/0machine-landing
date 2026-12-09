export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/success"],
      },
    ],
    sitemap: "https://www.0machine.com/sitemap.xml",
    host: "https://www.0machine.com",
  };
}
