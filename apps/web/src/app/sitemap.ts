import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    {
      url: "https://www.frienly.xyz/",
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: "https://www.frienly.xyz/privacy",
      lastModified,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: "https://www.frienly.xyz/safety",
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: "https://www.frienly.xyz/auth",
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];
}
