// THE single list of all tools in the hub. See HUB_PLAN.md for the entry format.
// Home page, routes and settings lookup are all generated from this list.
// import { lazy } from "react";

export const tools = [
  // {
  //   code: "MGT",                       // module code, 3–4 uppercase letters, unique, permanent
  //   slug: "mini-gt-case",              // URL: /tool/mini-gt-case
  //   name: "MINI GT Display Case",
  //   type: "embed",                     // "embed" | "react"
  //   file: "tools/mini-gt-case.html",   // for embed (relative to public/)
  //   // component: lazy(() => import("./tools/MiniGtCase")), // for react
  //   tags: ["1/64", "display case", "3d print"],
  //   description: "Display case for Mini GT 1/64 diecast + box",
  //   added: "2026-12",
  // },
];

export const findTool = (slug) => tools.find((t) => t.slug === slug);
export const findToolByCode = (code) => tools.find((t) => t.code === code);
