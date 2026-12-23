import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import prisma from "@/lib/db/prisma";
import { absoluteUrl } from "@/lib/seo/url";
import { getAllPosts } from "@/lib/blog/posts";
import { CACHE_TAGS } from "@/lib/cache/tags";

const getCachedJobs = unstable_cache(
  () =>
    prisma.jobDescription.findMany({
      where: { isPublic: true },
      select: { id: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
  ["sitemap-jobs"],
  { tags: [CACHE_TAGS.jobs], revalidate: 3600 },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Render at request time: the build must not need a database, and new jobs must show up without a redeploy.
  await connection();
  const jobs = await getCachedJobs();
  const posts = await getAllPosts();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/jobs"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/salaries"), changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/blog"), changeFrequency: "weekly", priority: 0.6 },
  ];
  const jobRoutes: MetadataRoute.Sitemap = jobs.map((j) => ({
    url: absoluteUrl(`/jobs/${j.id}`),
    lastModified: j.createdAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));
  const blogRoutes: MetadataRoute.Sitemap = posts.map((p) => ({
    url: absoluteUrl(`/blog/${p.slug}`),
    lastModified: p.date ? new Date(p.date) : undefined,
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  return [...staticRoutes, ...jobRoutes, ...blogRoutes];
}
