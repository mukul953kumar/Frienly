import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/privacy", "/safety", "/auth"],
        disallow: ["/admin", "/chats", "/matches", "/profile", "/api/"],
      },
    ],
    sitemap: [
      "https://www.frienly.xyz/sitemap-pages.xml",
      "https://www.frienly.xyz/sitemap.xml",
    ],
  };
}
