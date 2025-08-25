// Shared constants and types to reduce hardcoded strings

export const ROUTES = {
  home: "/",
  dashboard: "/dashboard",
  people: "/dashboard/people",
  groups: "/dashboard/groups",
  profile: "/dashboard/profile",
} as const;

export type RouteKey = keyof typeof ROUTES;

export const LABELS = {
  home: "Home",
  people: "People",
  groups: "Groups",
  profile: "Profile",
} as const;

export type TabKey = "home" | "people" | "groups" | "profile";
