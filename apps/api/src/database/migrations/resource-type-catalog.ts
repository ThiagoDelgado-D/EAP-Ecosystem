export const RESOURCE_TYPE_CATALOG = [
  { code: "article", displayName: "Article" },
  { code: "video", displayName: "Video" },
  { code: "course", displayName: "Course" },
  { code: "book", displayName: "Book" },
  { code: "podcast", displayName: "Podcast" },
] as const;

export const RESOURCE_TYPE_CATALOG_CODES = RESOURCE_TYPE_CATALOG.map(
  (resourceType) => resourceType.code,
);
