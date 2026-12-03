import { describe, expect, it } from "vitest";
import { getAllBlogPosts, getBlogPostBySlug } from "../blog";

describe("MDX blog loader", () => {
  it("loads published blog posts from content/blog", () => {
    const posts = getAllBlogPosts();
    expect(posts.length).toBeGreaterThan(0);
    expect(posts[0]?.slug).toBe("introducing-launchkit");
  });

  it("loads a valid post by slug and rejects path traversal", () => {
    const post = getBlogPostBySlug("introducing-launchkit");
    expect(post).not.toBeNull();
    expect(post?.content).toContain("Server-Verified Organization Scope");

    expect(getBlogPostBySlug("../package.json")).toBeNull();
    expect(getBlogPostBySlug("non-existent-slug")).toBeNull();
  });
});
