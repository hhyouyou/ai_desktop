"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getCatalogItem,
  MODEL_CATALOG,
  MODEL_CATEGORIES,
  type ModelCategory,
  type ModelDisplayMode,
} from "@/lib/town/model-catalog";
import type { ModelViewer, ModelViewerStats } from "@/lib/town/model-viewer";

const DISPLAY_MODES: { id: ModelDisplayMode; label: string }[] = [
  { id: "material", label: "材质" },
  { id: "clay", label: "白模" },
  { id: "wireframe", label: "线框" },
];

export function ModelLab() {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ModelViewer | null>(null);
  const [selectedId, setSelectedId] = useState(MODEL_CATALOG[0].id);
  const selected = getCatalogItem(selectedId);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const [category, setCategory] = useState<ModelCategory>("全部");
  const [query, setQuery] = useState("");
  const [displayMode, setDisplayMode] = useState<ModelDisplayMode>("material");
  const [showSite, setShowSite] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [gridVisible, setGridVisible] = useState(true);
  const [stats, setStats] = useState<ModelViewerStats | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const settingsRef = useRef({ displayMode, showSite, autoRotate, gridVisible });
  settingsRef.current = { displayMode, showSite, autoRotate, gridVisible };

  const visibleModels = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase();
    return MODEL_CATALOG.filter((item) => {
      if (category !== "全部" && item.category !== category) return false;
      if (!keyword) return true;
      return `${item.name} ${item.englishName} ${item.id} ${item.description}`
        .toLocaleLowerCase()
        .includes(keyword);
    });
  }, [category, query]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;

    const boot = async () => {
      try {
        const requestedId = new URLSearchParams(window.location.search).get("id");
        const initial = requestedId ? getCatalogItem(requestedId) : selectedRef.current;
        selectedRef.current = initial;
        setSelectedId(initial.id);

        const mod = await import("@/lib/town/model-viewer");
        if (cancelled) return;
        const viewer = mod.createModelViewer(host, selectedRef.current, { onStats: setStats });
        viewerRef.current = viewer;
        viewer.setDisplayMode(settingsRef.current.displayMode);
        viewer.setSiteVisible(settingsRef.current.showSite);
        viewer.setAutoRotate(settingsRef.current.autoRotate);
        viewer.setGridVisible(settingsRef.current.gridVisible);
        setReady(true);
      } catch (error) {
        if (cancelled) return;
        console.error("[model-lab] 检视器初始化失败", error);
        setFailed(true);
      }
    };

    void boot();
    return () => {
      cancelled = true;
      viewerRef.current?.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    selectedRef.current = selected;
    setStats(null);
    viewerRef.current?.setModel(selected);
  }, [selected]);

  useEffect(() => {
    viewerRef.current?.setDisplayMode(displayMode);
  }, [displayMode]);

  useEffect(() => {
    viewerRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    viewerRef.current?.setSiteVisible(showSite);
  }, [showSite]);

  useEffect(() => {
    viewerRef.current?.setGridVisible(gridVisible);
  }, [gridVisible]);

  const selectModel = useCallback((id: string) => {
    setSelectedId(id);
    window.history.replaceState(null, "", `/town/models?id=${encodeURIComponent(id)}`);
  }, []);

  const stepModel = useCallback(
    (direction: number) => {
      if (!visibleModels.length) return;
      const currentIndex = visibleModels.findIndex((item) => item.id === selectedId);
      const base = currentIndex < 0 ? 0 : currentIndex;
      const next = (base + direction + visibleModels.length) % visibleModels.length;
      selectModel(visibleModels[next].id);
    },
    [selectModel, selectedId, visibleModels],
  );

  const saveImage = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const link = document.createElement("a");
    link.href = viewer.capture();
    link.download = `blockset-${selected.id}-${displayMode}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [displayMode, selected.id]);

  const selectedIndex = MODEL_CATALOG.findIndex((item) => item.id === selected.id);

  return (
    <main className="model-lab-page">
      <header className="model-lab-header">
        <div className="model-lab-brand">
          <span className="model-lab-brand-mark" aria-hidden="true">
            <span />
          </span>
          <div>
            <strong>块集模型实验室</strong>
            <span>BLOCKSET MODEL LAB</span>
          </div>
        </div>
        <div className="model-lab-header-meta">
          <span className="model-lab-count">{MODEL_CATALOG.length} 个可检视模型</span>
          <Link href="/town" className="model-lab-back">
            返回小镇
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <div className="model-lab-main">
        <aside className="model-sidebar" aria-label="模型目录">
          <div className="model-sidebar-intro">
            <p className="model-eyebrow">ASSET LIBRARY</p>
            <h2>微缩模型目录</h2>
            <p>逐个检查结构、材质与几何成本。</p>
          </div>

          <label className="model-search">
            <span className="sr-only">搜索模型</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setQuery("");
              }}
              placeholder="搜索建筑或道具…"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} aria-label="清空搜索">
                ×
              </button>
            ) : null}
          </label>

          <div className="model-filters" aria-label="模型分类">
            {MODEL_CATEGORIES.map((item) => (
              <button
                type="button"
                key={item}
                className={category === item ? "is-active" : ""}
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="model-list-meta">
            <span>{visibleModels.length} 个结果</span>
            <span>选择以载入预览</span>
          </div>

          <div className="model-list" role="list">
            {visibleModels.map((item) => {
              const active = item.id === selected.id;
              return (
                <button
                  type="button"
                  role="listitem"
                  key={item.id}
                  className={`model-list-item${active ? " is-active" : ""}`}
                  onClick={() => selectModel(item.id)}
                  aria-pressed={active}
                >
                  <span
                    className="model-list-swatch"
                    style={{ "--model-accent": item.accent } as React.CSSProperties}
                    aria-hidden="true"
                  >
                    <span />
                  </span>
                  <span className="model-list-copy">
                    <strong>{item.name}</strong>
                    <small>{item.englishName}</small>
                  </span>
                  <span className="model-list-arrow" aria-hidden="true">
                    →
                  </span>
                </button>
              );
            })}
            {!visibleModels.length ? (
              <div className="model-list-empty">
                <strong>没有匹配的模型</strong>
                <span>试试其他名称或分类。</span>
              </div>
            ) : null}
          </div>
        </aside>

        <section className="model-workspace" aria-label="模型检视工作区">
          <div className="model-workspace-head">
            <div className="model-heading">
              <div className="model-heading-index">
                {String(selectedIndex + 1).padStart(2, "0")} / {String(MODEL_CATALOG.length).padStart(2, "0")}
              </div>
              <div>
                <p>{selected.englishName}</p>
                <h1>{selected.name}</h1>
                <span>{selected.description}</span>
              </div>
            </div>
            <div className="model-stepper">
              <button type="button" onClick={() => stepModel(-1)} aria-label="上一个模型">
                ←
              </button>
              <button type="button" onClick={() => stepModel(1)} aria-label="下一个模型">
                →
              </button>
            </div>
          </div>

          <div className="model-toolbar">
            <div className="model-display-modes" aria-label="显示模式">
              {DISPLAY_MODES.map((mode) => (
                <button
                  type="button"
                  key={mode.id}
                  className={displayMode === mode.id ? "is-active" : ""}
                  onClick={() => setDisplayMode(mode.id)}
                  aria-pressed={displayMode === mode.id}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <div className="model-toolbar-actions">
              {selected.factory === "building" ? (
                <button
                  type="button"
                  className={showSite ? "is-active" : ""}
                  onClick={() => setShowSite((value) => !value)}
                  aria-pressed={showSite}
                  title="显示或隐藏该地点的草坪、院落设施、灌木和树木"
                >
                  院落环境
                </button>
              ) : null}
              <button
                type="button"
                className={autoRotate ? "is-active" : ""}
                onClick={() => setAutoRotate((value) => !value)}
                aria-pressed={autoRotate}
              >
                <span className="model-action-dot" aria-hidden="true" />
                自动旋转
              </button>
              <button
                type="button"
                className={gridVisible ? "is-active" : ""}
                onClick={() => setGridVisible((value) => !value)}
                aria-pressed={gridVisible}
              >
                网格
              </button>
              <button type="button" className="model-reset-view" onClick={() => viewerRef.current?.resetCamera()}>
                复位视角
              </button>
              <button type="button" className="model-save" onClick={saveImage} disabled={!ready || failed}>
                保存 PNG
              </button>
            </div>
          </div>

          <div className="model-stage">
            <div ref={hostRef} className="model-canvas-host" />
            {!ready && !failed ? (
              <div className="model-stage-message" role="status">
                <span className="model-loading-mark" />
                <strong>正在装配模型检视器</strong>
                <small>首次载入需要初始化 Three.js</small>
              </div>
            ) : null}
            {failed ? (
              <div className="model-stage-message" role="alert">
                <strong>当前设备无法初始化 3D 预览</strong>
                <small>请确认浏览器已启用 WebGL 或硬件加速。</small>
              </div>
            ) : null}

            <div className="model-stage-badge">
              <span style={{ background: selected.accent }} />
              {selected.category}
              {selected.factory === "building" ? (showSite ? " · 完整地点" : " · 建筑单体") : ""}
            </div>
            <div className="model-stage-help">
              <span>左键旋转</span>
              <span>右键平移</span>
              <span>滚轮缩放</span>
            </div>
          </div>

          <footer className="model-inspector">
            <div className="model-code-ref">
              <span>构造器</span>
              <code>{selected.codeRef}</code>
            </div>
            <dl>
              <div>
                <dt>Mesh</dt>
                <dd>{stats?.meshes ?? "—"}</dd>
              </div>
              <div>
                <dt>三角面</dt>
                <dd>{stats?.triangles.toLocaleString() ?? "—"}</dd>
              </div>
              <div>
                <dt>材质</dt>
                <dd>{stats?.materials ?? "—"}</dd>
              </div>
              <div>
                <dt>尺寸 W / H / D</dt>
                <dd>{stats ? `${stats.width} / ${stats.height} / ${stats.depth} m` : "—"}</dd>
              </div>
            </dl>
          </footer>
        </section>
      </div>
    </main>
  );
}
