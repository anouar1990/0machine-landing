import { createClient } from "@supabase/supabase-js";
import localBlogs from "./content/blogs.json";

const BASE_URL = "https://www.0machine.com";
const STATIC_LAST_MOD = "2026-12-14T00:00:00.000Z";

export default async function sitemap() {
  const staticRoutes = [
    { url: BASE_URL, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE_URL}/calculator`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/snapcut-3d`, lastModified: "2026-12-30T00:00:00.000Z", changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/birdhouse-generator`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/box-generator`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/test-matrix`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/living-hinge`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/nesting`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/photo-to-svg`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/image-to-dxf`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/halftone-generator`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/depth-map`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/puzzle-maker`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/tools/family-crossword`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/compare/sendcutsend-alternative`, lastModified: STATIC_LAST_MOD, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE_URL}/designs`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.95 },
    { url: `${BASE_URL}/designs/dxf-files-laser-cutting`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/designs/svg-files-laser-cutting`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/designs/free-laser-cut-files`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/designs/layered-svg-files`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/blog`, lastModified: STATIC_LAST_MOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${BASE_URL}/about`, lastModified: STATIC_LAST_MOD, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/contact`, lastModified: STATIC_LAST_MOD, changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/privacy`, lastModified: STATIC_LAST_MOD, changeFrequency: "yearly", priority: 0.4 },
    { url: `${BASE_URL}/terms`, lastModified: STATIC_LAST_MOD, changeFrequency: "yearly", priority: 0.4 },
  ];

  const blogMap = new Map();
  for (const post of localBlogs) {
    if (!post?.slug) continue;
    blogMap.set(post.slug, {
      url: `${BASE_URL}/blog/${post.slug}`,
      lastModified: post.updated_at || post.published_at || "2026-11-08T00:00:00.000Z",
      changeFrequency: "monthly",
      priority: 0.85,
    });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseAnonKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data } = await supabase
        .from("blogs")
        .select("slug, published_at, updated_at");
      if (Array.isArray(data)) {
        for (const row of data) {
          if (!row?.slug) continue;
          blogMap.set(row.slug, {
            url: `${BASE_URL}/blog/${row.slug}`,
            lastModified:
              row.updated_at ||
              row.published_at ||
              blogMap.get(row.slug)?.lastModified ||
              STATIC_LAST_MOD,
            changeFrequency: "monthly",
            priority: 0.85,
          });
        }
      }
    } catch {
      // Fallback cleanly to localBlogs if offline during build
    }
  }

  return [...staticRoutes, ...blogMap.values()];
}
