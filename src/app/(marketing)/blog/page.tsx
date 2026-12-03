import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "@/components/marketing-shell";
import { getAllBlogPosts } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Blog",
  description: "Engineering notes and updates from LaunchKit.",
};

export default function BlogIndexPage() {
  const posts = getAllBlogPosts();

  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Blog</h1>
        <p className="text-muted-foreground mt-2">
          Architecture notes and product updates.
        </p>

        <div className="mt-8 space-y-6">
          {posts.map((post) => (
            <article
              key={post.slug}
              className="border-border bg-card rounded-lg border p-6"
            >
              <p className="text-muted-foreground text-xs">
                {post.publishedAt} · {post.author}
              </p>
              <h2 className="mt-1 text-xl font-semibold">
                <Link
                  href={`/blog/${post.slug}`}
                  className="underline-offset-4 hover:underline"
                >
                  {post.title}
                </Link>
              </h2>
              <p className="text-muted-foreground mt-2 text-sm">
                {post.description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
