import { ACCENT, BUILDINGS, DECOR } from "./data";

export const MODEL_CATEGORIES = ["全部", "功能建筑", "装饰建筑", "自然与角色", "街景道具"] as const;

export type ModelCategory = (typeof MODEL_CATEGORIES)[number];
export type ModelDisplayMode = "material" | "clay" | "wireframe";

export type ModelFactory =
  | "building"
  | "workshop-v2"
  | "decor"
  | "tree"
  | "character"
  | "lamp"
  | "bench"
  | "planter"
  | "stall"
  | "mailbox"
  | "bicycle"
  | "fence"
  | "clothesline"
  | "trashbin"
  | "crates"
  | "flowerpot"
  | "barrel"
  | "signpost";

export type ModelCatalogItem = {
  id: string;
  name: string;
  englishName: string;
  category: Exclude<ModelCategory, "全部">;
  description: string;
  accent: string;
  factory: ModelFactory;
  sourceId?: string;
  codeRef: string;
};

function colorHex(value: number): string {
  return `#${value.toString(16).padStart(6, "0")}`;
}

const buildingModels: ModelCatalogItem[] = BUILDINGS.map((building) => ({
  id: building.id,
  name: building.name,
  englishName: building.id.replace(/-/g, " ").toUpperCase(),
  category: "功能建筑",
  description: building.desc,
  accent: colorHex(ACCENT[building.accent].base),
  factory: "building",
  sourceId: building.id,
  codeRef: "build.ts + signature.ts",
}));

const workshopV2Model: ModelCatalogItem = {
  id: "workshop-v2",
  name: "工坊 V2",
  englishName: "TIMBER & MACHINE WORKSHOP",
  category: "功能建筑",
  description: "木构坡屋顶、宽双扇滑门与机械传动侧墙组成的下一代工坊样板。",
  accent: "#b85e3f",
  factory: "workshop-v2",
  codeRef: "workshop-v2.ts / createWorkshopV2",
};

const featuredBuildingModels = buildingModels.flatMap((model) =>
  model.id === "workshop" ? [model, workshopV2Model] : [model],
);

const decorNames: Record<string, { name: string; englishName: string }> = {
  "house-nw-1": { name: "西北住宅 01", englishName: "NORTHWEST HOUSE 01" },
  "house-nw-2": { name: "西北住宅 02", englishName: "NORTHWEST HOUSE 02" },
  "house-nw-3": { name: "西北住宅 03", englishName: "NORTHWEST HOUSE 03" },
  warehouse: { name: "仓库", englishName: "WAREHOUSE" },
  "house-se-1": { name: "东南住宅 01", englishName: "SOUTHEAST HOUSE 01" },
  "house-se-2": { name: "东南住宅 02", englishName: "SOUTHEAST HOUSE 02" },
  "house-se-3": { name: "东南住宅 03", englishName: "SOUTHEAST HOUSE 03" },
  watertower: { name: "水塔", englishName: "WATER TOWER" },
};

const decorModels: ModelCatalogItem[] = DECOR.map((decor) => ({
  id: `decor-${decor.id}`,
  name: decorNames[decor.id]?.name ?? decor.id,
  englishName: decorNames[decor.id]?.englishName ?? decor.id.toUpperCase(),
  category: "装饰建筑",
  description: "小镇中的非交互建筑，用于补足街区轮廓与生活气息。",
  accent: colorHex(ACCENT[decor.accent].base),
  factory: "decor",
  sourceId: decor.id,
  codeRef: "build.ts / createDecorBuilding",
}));

const natureModels: ModelCatalogItem[] = [
  {
    id: "nature-tree",
    name: "基础乔木",
    englishName: "LOW-POLY TREE",
    category: "自然与角色",
    description: "七边形树干与双层低面数树冠，适合作为后续四季植被改造的基线。",
    accent: "#6f9662",
    factory: "tree",
    codeRef: "build.ts / createTree",
  },
  {
    id: "nature-character",
    name: "小镇居民",
    englishName: "TOWN CHARACTER",
    category: "自然与角色",
    description: "由浅厚度盒体组成的小镇角色，在场景中带有基础行走摆动。",
    accent: "#d06f4c",
    factory: "character",
    codeRef: "build.ts / createCharacter",
  },
];

const propModels: ModelCatalogItem[] = [
  ["street-lamp", "路灯", "STREET LAMP", "lamp", "#d6a44b", "build.ts / createLamp"],
  ["street-bench", "长椅", "BENCH", "bench", "#9b7a56", "build.ts / createBench"],
  ["street-planter", "花坛", "PLANTER", "planter", "#c87567", "build.ts / createPlanter"],
  ["street-stall", "集市摊位", "MARKET STALL", "stall", "#4f9dc4", "build.ts / createStall"],
  ["street-mailbox", "邮筒", "MAILBOX", "mailbox", "#d9603c", "build.ts / createMailbox"],
  ["prop-bicycle", "自行车", "BICYCLE", "bicycle", "#4666c4", "props.ts / createBicycle"],
  ["prop-fence", "木栅栏", "WOODEN FENCE", "fence", "#a2825d", "props.ts / createFence"],
  ["prop-clothesline", "晾衣绳", "CLOTHESLINE", "clothesline", "#7b63c4", "props.ts / createClothesline"],
  ["prop-trashbin", "垃圾桶", "TRASH BIN", "trashbin", "#3d9e7d", "props.ts / createTrashBin"],
  ["prop-crates", "木箱组", "CRATES", "crates", "#b08b5d", "props.ts / createCrates"],
  ["prop-flowerpot", "花盆", "FLOWER POT", "flowerpot", "#d97fae", "props.ts / createFlowerPot"],
  ["prop-barrel", "木桶", "BARREL", "barrel", "#9b7a56", "props.ts / createBarrel"],
  ["prop-signpost", "路牌", "SIGNPOST", "signpost", "#e0a23a", "props.ts / createSignpost"],
].map(([id, name, englishName, factory, accent, codeRef]) => ({
  id,
  name,
  englishName,
  category: "街景道具" as const,
  description: "可独立检查的街景组件，适合持续补充材质、结构与使用痕迹。",
  accent,
  factory: factory as ModelFactory,
  codeRef,
}));

export const MODEL_CATALOG: ModelCatalogItem[] = [
  ...featuredBuildingModels,
  ...decorModels,
  ...natureModels,
  ...propModels,
];

export function getCatalogItem(id: string): ModelCatalogItem {
  return MODEL_CATALOG.find((item) => item.id === id) ?? MODEL_CATALOG[0];
}
