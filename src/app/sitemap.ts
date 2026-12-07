import type { MetadataRoute } from "next";
import { getAllBlogPosts } from "@/lib/blog";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getEnv().NEXT_PUBLIC_APP_URL;

  const staticRoutes = [
    "",
    "/features",
    "/pricing",
    "/faq",
    "/contact",
    "/changelog",
    "/blog",
    "/legal/terms",
    "/legal/privacy",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
  }));

  const blogRoutes = getAllBlogPosts().map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.publishedAt),
  }));

  return [...staticRoutes, ...blogRoutes];
}
