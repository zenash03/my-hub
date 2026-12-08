// THE single list of all tools in the hub. See HUB_PLAN.md for the entry format.
// Home page, routes and settings lookup are all generated from this list.
import { lazy } from "react";

export const tools = [
  {
    code: "CAB",                         // module code, 3–4 uppercase letters, unique, permanent
    slug: "cabinet-generator",           // URL: /tool/cabinet-generator
    name: "Miniature Cabinet Generator",
    type: "react",                       // "embed" | "react"
    component: lazy(() => import("./tools/Cabinet/index.jsx")),
    original: "tools/originals/drawer-custom.html", // untouched backup of the source HTML
    tags: ["1/64", "furniture", "drawers", "3d print", "stl"],
    description: "Real-size cabinet with drawers, scaled down and exported as printable STL parts (.zip).",
    added: "2026-12",
  },
  {
    code: "FONT",
    slug: "font-to-stl",
    name: "Font to STL Generator",
    type: "react",
    component: lazy(() => import("./tools/FontStl/index.jsx")),
    original: "tools/originals/font-to-stl-generator.html",
    tags: ["lettering", "signage", "3d print", "stl"],
    description: "Turn a TTF/OTF/WOFF font into printable letters, numbers, symbols and wrapped text.",
    added: "2026-12",
  },
  {
    code: "RAIL",
    slug: "rail-generator",
    name: "Rail Generator",
    type: "react",
    component: lazy(() => import("./tools/Rail/index.jsx")),
    original: "tools/originals/rail-generator.html",
    tags: ["1/64", "diorama", "girder", "3d print", "stl"],
    description: "Parallel rails with lattice cross bracing and presets, exported as one STL.",
    added: "2026-12",
  },
  {
    code: "TIRE",
    slug: "tire-stack-generator",
    name: "Miniature Tire Stack Generator",
    type: "react",
    component: lazy(() => import("./tools/TireStack/index.jsx")),
    original: "tools/originals/tire-stack-generator.html",
    tags: ["1/64", "diorama", "garage", "3d print", "stl"],
    description: "Wobbly stack of treaded tires with per-tire colours, exported as STL files (.zip).",
    added: "2026-12",
  },
];

export const findTool = (slug) => tools.find((t) => t.slug === slug);
export const findToolByCode = (code) => tools.find((t) => t.code === code);
