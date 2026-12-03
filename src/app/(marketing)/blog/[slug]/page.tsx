import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { MarketingShell } from "@/components/marketing-shell";
import { getAllBlogPosts, getBlogPostBySlug } from "@/lib/blog";

export function generateStaticParams() {
  return getAllBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) {
    return { title: "Post not found" };
  }
  return {
    title: post.title,
    description: post.description,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <Link
          href="/blog"
          className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4"
        >
          ← Back to blog
        </Link>
        <p className="text-muted-foreground mt-6 text-xs">
          {post.publishedAt} · {post.author}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {post.title}
        </h1>
        <div className="text-foreground/90 mt-8 space-y-4 text-sm leading-7 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold">
          <MDXRemote source={post.content} />
        </div>
      </article>
    </MarketingShell>
  );
}
