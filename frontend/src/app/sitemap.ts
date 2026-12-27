import type { MetadataRoute } from "next";

const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/how-it-works",
  "/features",
  "/for-students",
  "/for-companies",
  "/for-colleges",
  "/demo",
  "/partnerships",
  "/pilot",
  "/pricing",
  "/contact",
  "/login",
  "/register",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://careerecosystem.in").replace(/\/$/, "");
  const now = new Date();
  return PUBLIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "/" || route === "/pricing" ? "weekly" : "monthly",
    priority: route === "/" ? 1 : route === "/pricing" ? 0.9 : 0.7,
  }));
}
