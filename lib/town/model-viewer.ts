import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { BUILDINGS, DECOR, SITES, YARDS } from "./data";
import {
  createBench,
  createBuilding,
  createCharacter,
  createDecorBuilding,
  createLamp,
  createMailbox,
  createPlanter,
  createStall,
  createTree,
  createYard,
} from "./build";
import {
  createBarrel,
  createBicycle,
  createBushes,
  createClothesline,
  createCrates,
  createFence,
  createFlowerPot,
  createSignpost,
  createTrashBin,
} from "./props";
import { disposeSharedMaterials } from "./materials";
import { createAnnex } from "./site";
import { createPaperTexture } from "./textures";
import { createWorkshopV2 } from "./workshop-v2";
import type { ModelCatalogItem, ModelDisplayMode } from "./model-catalog";

export type ModelViewerStats = {
  meshes: number;
  triangles: number;
  materials: number;
  width: number;
  height: number;
  depth: number;
};

export type ModelViewer = {
  setModel: (item: ModelCatalogItem) => void;
  setDisplayMode: (mode: ModelDisplayMode) => void;
  setSiteVisible: (visible: boolean) => void;
  setAutoRotate: (enabled: boolean) => void;
  setGridVisible: (visible: boolean) => void;
  resetCamera: () => void;
  capture: () => string;
  dispose: () => void;
};

type ViewerCallbacks = {
  onStats: (stats: ModelViewerStats) => void;
};

/** YARDS 是早期世界坐标数据；在数据正式相对化前，先明确记录它属于哪个地点。 */
const SITE_YARD_INDEX: Partial<Record<string, number>> = {
  workshop: 0,
  telegraph: 1,
  radio: 2,
  typewriter: 3,
  board: 4,
  observatory: 5,
  townhall: 7,
  gazette: 8,
  clocktower: 9,
};

function buildCompleteSite(item: ModelCatalogItem, building: THREE.Group): THREE.Group {
  const site = new THREE.Group();
  const buildingId = item.sourceId ?? item.id;
  const yardIndex = SITE_YARD_INDEX[buildingId];
  const yard = yardIndex === undefined ? undefined : YARDS[yardIndex];

  if (yard && yardIndex !== undefined) {
    site.add(createYard(yard.x, yard.z, yard.w + 1.2, yard.d + 0.8));

    const bushes: { x: number; z: number; s: number }[] = [];
    const halfW = (yard.w + 1.2) / 2 - 0.75;
    const halfD = (yard.d + 0.8) / 2 - 0.75;
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz], corner) => {
      if ((yardIndex + corner) % 3 === 0) return;
      bushes.push({
        x: yard.x + sx * halfW,
        z: yard.z + sz * halfD,
        s: 0.8 + ((yardIndex + corner) % 4) * 0.13,
      });
    });
    site.add(createBushes(bushes));
    if (yard.w >= 5.8 && yardIndex % 2 === 0) {
      site.add(createTree(yard.x + 0.8, yard.z + 0.3, 0.92));
    }
  }

  const siteDefinition = SITES.find((candidate) => candidate.id === buildingId);
  siteDefinition?.annexes.forEach((annex) => site.add(createAnnex(annex)));
  site.add(building);
  return site;
}

function buildCatalogModel(item: ModelCatalogItem, includeSite: boolean): THREE.Group {
  switch (item.factory) {
    case "building": {
      const definition = BUILDINGS.find((building) => building.id === item.sourceId);
      if (!definition) throw new Error(`Unknown building: ${item.sourceId}`);
      const building = createBuilding(definition, createPaperTexture()).group;
      return includeSite ? buildCompleteSite(item, building) : building;
    }
    case "workshop-v2":
      return createWorkshopV2();
    case "decor": {
      const definition = DECOR.find((decor) => decor.id === item.sourceId);
      if (!definition) throw new Error(`Unknown decor building: ${item.sourceId}`);
      return createDecorBuilding(definition);
    }
    case "tree":
      return createTree(0, 0, 1);
    case "character":
      return createCharacter();
    case "lamp":
      return createLamp(0, 0);
    case "bench":
      return createBench(0, 0, 0);
    case "planter":
      return createPlanter(0, 0);
    case "stall":
      return createStall(0, 0, "sky");
    case "mailbox":
      return createMailbox(0, 0);
    case "bicycle":
      return createBicycle(0, 0, 0);
    case "fence":
      return createFence(0, 0, 0, 2.6);
    case "clothesline":
      return createClothesline(0, 0, 0, 3.2);
    case "trashbin":
      return createTrashBin(0, 0);
    case "crates":
      return createCrates(0, 0, 0);
    case "flowerpot":
      return createFlowerPot(0, 0, "coral");
    case "barrel":
      return createBarrel(0, 0);
    case "signpost":
      return createSignpost(0, 0, 0);
  }
}

function collectStats(model: THREE.Object3D, size: THREE.Vector3): ModelViewerStats {
  let meshes = 0;
  let triangles = 0;
  const materials = new Set<THREE.Material>();

  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    meshes += 1;
    const geometry = object.geometry;
    const baseTriangles = (geometry.index?.count ?? geometry.attributes.position?.count ?? 0) / 3;
    triangles += baseTriangles * (object instanceof THREE.InstancedMesh ? object.count : 1);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    objectMaterials.forEach((material) => materials.add(material));
  });

  return {
    meshes,
    triangles: Math.round(triangles),
    materials: materials.size,
    width: Math.round(size.x * 100) / 100,
    height: Math.round(size.y * 100) / 100,
    depth: Math.round(size.z * 100) / 100,
  };
}

export function createModelViewer(
  container: HTMLElement,
  initialModel: ModelCatalogItem,
  callbacks: ViewerCallbacks,
): ModelViewer {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "可旋转、缩放的微缩模型 3D 预览");
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9ede7);

  const camera = new THREE.PerspectiveCamera(
    34,
    container.clientWidth / Math.max(container.clientHeight, 1),
    0.05,
    1000,
  );
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.7;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.025;
  controls.autoRotateSpeed = 1.25;
  controls.screenSpacePanning = true;

  const hemisphere = new THREE.HemisphereLight(0xf8fbff, 0x78806c, 1.25);
  scene.add(hemisphere);

  const keyLight = new THREE.DirectionalLight(0xfff3df, 2.5);
  keyLight.position.set(10, 18, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -20;
  keyLight.shadow.camera.right = 20;
  keyLight.shadow.camera.top = 20;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 70;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xc9dcf4, 0.65);
  fillLight.position.set(-10, 8, -8);
  scene.add(fillLight);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: 0xe9ede7, roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.025;
  ground.receiveShadow = true;
  scene.add(ground);

  const modelRoot = new THREE.Group();
  scene.add(modelRoot);

  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xc9c4b8,
    roughness: 0.86,
    metalness: 0,
  });
  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  let grid: THREE.GridHelper | null = null;
  let displayMode: ModelDisplayMode = "material";
  let currentItem = initialModel;
  let siteVisible = true;
  let frame = 0;
  let running = true;
  let fitDistance = 10;
  let fitRadius = 3;
  const fitTarget = new THREE.Vector3(0, 1, 0);
  const viewDirection = new THREE.Vector3(1, 0.72, 1).normalize();

  function applyDisplayMode(): void {
    modelRoot.traverse((object) => {
      if (object instanceof THREE.LineSegments) {
        object.visible = displayMode === "material";
        return;
      }
      if (!(object instanceof THREE.Mesh)) return;

      const original = originalMaterials.get(object) ?? object.material;
      if (!originalMaterials.has(object)) originalMaterials.set(object, original);

      if (displayMode === "clay") {
        object.material = clayMaterial;
        return;
      }

      object.material = original;
      const materials = Array.isArray(original) ? original : [original];
      materials.forEach((material) => {
        if ("wireframe" in material) {
          (material as THREE.Material & { wireframe: boolean }).wireframe = displayMode === "wireframe";
        }
      });
    });
  }

  function disposeModel(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    modelRoot.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
      geometries.add(object.geometry);
      const original = object instanceof THREE.Mesh ? originalMaterials.get(object) : undefined;
      const objectMaterials = original ?? object.material;
      (Array.isArray(objectMaterials) ? objectMaterials : [objectMaterials]).forEach((material) => {
        materials.add(material);
      });
    });

    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => {
      if (
        material instanceof THREE.MeshBasicMaterial ||
        material instanceof THREE.MeshToonMaterial ||
        material instanceof THREE.MeshStandardMaterial
      ) {
        material.map?.dispose();
      }
      material.dispose();
    });
    modelRoot.clear();
    originalMaterials.clear();
    disposeSharedMaterials();
  }

  function resetCamera(): void {
    controls.target.copy(fitTarget);
    camera.position.copy(fitTarget).addScaledVector(viewDirection, fitDistance);
    camera.near = Math.max(0.02, fitDistance / 150);
    camera.far = Math.max(150, fitDistance * 30);
    camera.updateProjectionMatrix();
    controls.minDistance = Math.max(0.2, fitRadius * 0.32);
    controls.maxDistance = Math.max(30, fitDistance * 4);
    controls.update();
  }

  function setModel(item: ModelCatalogItem): void {
    currentItem = item;
    disposeModel();
    const model = buildCatalogModel(item, siteVisible);
    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= bounds.min.y;
    modelRoot.add(model);
    modelRoot.updateMatrixWorld(true);

    const centeredBounds = new THREE.Box3().setFromObject(model);
    const sphere = centeredBounds.getBoundingSphere(new THREE.Sphere());
    fitRadius = Math.max(sphere.radius, 0.6);
    fitTarget.set(0, Math.max(0.25, size.y * 0.43), 0);

    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const aspectCompensation = camera.aspect < 1 ? 1 / camera.aspect : 1;
    fitDistance = (fitRadius / Math.sin(verticalFov / 2)) * 1.0 * aspectCompensation;

    if (grid) {
      scene.remove(grid);
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
    }
    const gridSize = Math.max(4, Math.ceil((Math.max(size.x, size.z) + 3) / 2) * 2);
    grid = new THREE.GridHelper(gridSize, Math.min(20, gridSize * 2), 0x9ca99e, 0xc8d0c8);
    grid.position.y = 0.006;
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMaterials.forEach((material) => {
      material.transparent = true;
      material.opacity = 0.46;
    });
    scene.add(grid);

    originalMaterials.clear();
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) originalMaterials.set(object, object.material);
    });
    applyDisplayMode();
    resetCamera();
    callbacks.onStats(collectStats(model, size));
  }

  function resize(): void {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function tick(): void {
    if (!running) return;
    controls.update();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  }

  function handleVisibility(): void {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(frame);
    } else if (!running) {
      running = true;
      frame = requestAnimationFrame(tick);
    }
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  document.addEventListener("visibilitychange", handleVisibility);

  setModel(initialModel);
  frame = requestAnimationFrame(tick);

  return {
    setModel,
    setDisplayMode(mode) {
      displayMode = mode;
      applyDisplayMode();
    },
    setSiteVisible(visible) {
      if (siteVisible === visible) return;
      siteVisible = visible;
      setModel(currentItem);
    },
    setAutoRotate(enabled) {
      controls.autoRotate = enabled;
    },
    setGridVisible(visible) {
      if (grid) grid.visible = visible;
    },
    resetCamera,
    capture() {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL("image/png");
    },
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      controls.dispose();
      disposeModel();
      if (grid) {
        grid.geometry.dispose();
        (grid.material as THREE.Material).dispose();
      }
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      clayMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
