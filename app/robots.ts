import type { MetadataRoute } from "next";

// Search engines are welcome; robots that collect data for AI are refused
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [
          "GPTBot",
          "ClaudeBot",
          "anthropic-ai",
          "CCBot",
          "Google-Extended",
          "Applebot-Extended",
          "Meta-ExternalAgent",
          "FacebookBot",
          "Bytespider",
          "Amazonbot",
          "PerplexityBot",
          "cohere-ai",
          "Diffbot",
          "ImagesiftBot",
          "img2dataset",
          "Omgilibot",
        ],
        disallow: "/",
      },
      { userAgent: "*", allow: "/", disallow: "/admin" },
    ],
  };
}
