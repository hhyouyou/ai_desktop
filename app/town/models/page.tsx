import type { Metadata } from "next";
import { ModelLab } from "@/components/town/model-lab";
import "./models.css";

export const metadata: Metadata = {
  title: "模型实验室 · 块集小镇",
  description: "逐个旋转、缩放和检查块集小镇的微缩建筑、角色与街景道具。",
};

export default function TownModelsPage() {
  return <ModelLab />;
}
