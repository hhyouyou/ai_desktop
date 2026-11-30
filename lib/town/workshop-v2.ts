import * as THREE from "three";
import { beveledBox, flat, m, outline, spinY } from "./materials";
import { createSignTexture } from "./textures";

const COLORS = {
  plaster: 0xf1e5cd,
  plasterSide: 0xd8c8ab,
  wood: 0x70503a,
  woodLight: 0xa87948,
  woodDark: 0x4e382b,
  roof: 0xb85e3f,
  roofDark: 0x864432,
  brick: 0x96715a,
  mortar: 0xc5ac8d,
  metal: 0x355c5a,
  metalDark: 0x293d3d,
  glass: 0x7fa8ad,
  glassLight: 0xb8d0cd,
  gold: 0xd39a3c,
  recess: 0x2f332f,
};

function box(
  width: number,
  height: number,
  depth: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  radius = 0.025,
): THREE.Mesh {
  return m(beveledBox(width, height, depth, radius), color, x, y, z);
}

function beam2D(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  depth: number,
  color: number,
  z: number,
): THREE.Mesh {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const beam = box(length, thickness, depth, color, (x1 + x2) / 2, (y1 + y2) / 2, z, 0.012);
  beam.rotation.z = Math.atan2(y2 - y1, x2 - x1);
  return beam;
}

function windowUnit(width: number, height: number, industrial = false): THREE.Group {
  const group = new THREE.Group();
  const frame = industrial ? COLORS.metalDark : COLORS.wood;
  group.add(box(width + 0.18, height + 0.18, 0.13, frame));
  group.add(box(width, height, 0.08, COLORS.glass, 0, 0, 0.09, 0.012));
  group.add(box(0.045, height, 0.035, industrial ? COLORS.metal : COLORS.plaster, 0, 0, 0.15, 0.005));
  group.add(box(width, 0.045, 0.035, industrial ? COLORS.metal : COLORS.plaster, 0, 0, 0.15, 0.005));
  if (industrial) {
    group.add(box(0.035, height, 0.035, COLORS.metal, -width / 4, 0, 0.15, 0.005));
    group.add(box(0.035, height, 0.035, COLORS.metal, width / 4, 0, 0.15, 0.005));
  }
  group.add(box(width + 0.3, 0.09, 0.28, frame, 0, -height / 2 - 0.12, 0.045, 0.012));
  return group;
}

function doorPanel(width: number, height: number, direction: 1 | -1): THREE.Group {
  const group = new THREE.Group();
  group.add(box(width, height, 0.15, COLORS.woodLight, 0, height / 2, 0, 0.018));
  const planks = 5;
  for (let i = 1; i < planks; i += 1) {
    group.add(box(0.025, height - 0.08, 0.025, COLORS.woodDark, -width / 2 + (width / planks) * i, height / 2, 0.09, 0.004));
  }
  group.add(box(width - 0.12, 0.1, 0.07, COLORS.wood, 0, 0.22, 0.12, 0.008));
  group.add(box(width - 0.12, 0.1, 0.07, COLORS.wood, 0, height - 0.22, 0.12, 0.008));
  group.add(beam2D(-width * 0.38 * direction, 0.32, width * 0.38 * direction, height - 0.32, 0.1, 0.07, COLORS.wood, 0.12));
  group.add(box(0.07, 0.34, 0.08, COLORS.metalDark, width * 0.31 * direction, height * 0.52, 0.17, 0.01));
  return group;
}

function gearRotor(radius: number): THREE.Group {
  const gear = new THREE.Group();
  gear.add(m(new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 0.18, 16), COLORS.gold));
  gear.add(m(new THREE.CylinderGeometry(radius * 0.23, radius * 0.23, 0.24, 12), COLORS.metalDark));
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const tooth = box(radius * 0.22, 0.2, radius * 0.25, COLORS.gold);
    tooth.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    tooth.rotation.y = -angle;
    gear.add(tooth);
  }
  return gear;
}

function workshopSign(): THREE.Group {
  const group = new THREE.Group();
  const width = 3.5;
  const height = 0.72;
  group.add(box(width + 0.2, height + 0.18, 0.16, COLORS.woodDark));
  group.add(box(width + 0.08, height + 0.07, 0.08, COLORS.woodLight, 0, 0, 0.09));
  const texture = createSignTexture("工坊", COLORS.gold, COLORS.wood, "gear");
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  face.position.z = 0.145;
  group.add(face);
  [-1, 1].forEach((side) => {
    group.add(box(0.08, height + 0.25, 0.08, COLORS.metalDark, side * 1.48, 0, 0.15, 0.008));
    [-1, 1].forEach((vertical) => {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), flat(COLORS.gold));
      bolt.position.set(side * 1.48, vertical * 0.26, 0.21);
      group.add(bolt);
    });
  });
  return group;
}

function addFoundation(group: THREE.Group, width: number, depth: number): void {
  group.add(box(width + 0.36, 0.5, depth + 0.36, COLORS.brick, 0, 0.25, 0, 0.04));
  [0.1, 0.25, 0.4].forEach((y) => {
    group.add(box(width + 0.38, 0.025, 0.025, COLORS.mortar, 0, y, depth / 2 + 0.19, 0.003));
    group.add(box(0.025, 0.025, depth + 0.38, COLORS.mortar, width / 2 + 0.19, y, 0, 0.003));
  });
  for (let i = 0; i < 10; i += 1) {
    const x = -width / 2 + 0.45 + i * (width / 10);
    [0.17, 0.32].forEach((y, row) => {
      group.add(box(0.025, 0.12, 0.025, COLORS.mortar, x + (row ? 0.22 : 0), y, depth / 2 + 0.19, 0.003));
    });
  }
}

function addRoof(group: THREE.Group, width: number, depth: number, wallTop: number): void {
  const half = width / 2 + 0.48;
  const rise = 2.05;
  const angle = Math.atan2(rise, half);
  const slope = Math.hypot(half, rise);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-width / 2, 0);
  gableShape.lineTo(width / 2, 0);
  gableShape.lineTo(0, rise - 0.28);
  gableShape.closePath();
  const gableGeometry = new THREE.ExtrudeGeometry(gableShape, { depth: 0.12, bevelEnabled: false });
  const frontGable = m(gableGeometry, COLORS.plaster, 0, wallTop, depth / 2 - 0.02);
  group.add(frontGable);
  const backGable = m(gableGeometry.clone(), COLORS.plasterSide, 0, wallTop, -depth / 2 - 0.1);
  group.add(backGable);

  [-1, 1].forEach((side) => {
    const roof = box(slope, 0.18, depth + 0.95, COLORS.roof, side * half / 2, wallTop + rise / 2, 0, 0.025);
    roof.rotation.z = -side * angle;
    roof.add(outline(roof.geometry, COLORS.roofDark, 0.25));
    group.add(roof);

    for (let i = 1; i < 8; i += 1) {
      const t = i / 8;
      const seam = box(0.065, 0.065, depth + 1.0, COLORS.roofDark, side * half * t, wallTop + rise * (1 - t) + 0.11, 0, 0.008);
      seam.rotation.z = -side * angle;
      group.add(seam);
    }
    group.add(beam2D(0, wallTop + rise - 0.08, side * (width / 2), wallTop + 0.02, 0.16, 0.16, COLORS.wood, depth / 2 + 0.16));
  });

  group.add(box(0.22, 0.2, depth + 1.12, COLORS.roofDark, 0, wallTop + rise + 0.08, 0, 0.02));
  group.add(box(0.16, 1.45, 0.16, COLORS.wood, 0, wallTop + 0.68, depth / 2 + 0.15, 0.015));
  group.add(box(width + 0.25, 0.18, 0.18, COLORS.wood, 0, wallTop, depth / 2 + 0.15, 0.015));
}

function addFrontFacade(group: THREE.Group, width: number, depth: number): void {
  const front = depth / 2;
  const base = 0.5;
  const doorWidth = 3.45;
  const doorHeight = 2.65;
  const doorX = -0.7;

  [-4.43, -2.55, 1.18, 2.42, 4.43].forEach((x) => {
    group.add(box(0.17, 4.22, 0.19, COLORS.wood, x, 2.62, front + 0.11, 0.015));
  });
  [0.55, 3.42, 4.68].forEach((y) => {
    group.add(box(width + 0.08, 0.16, 0.18, COLORS.wood, 0, y, front + 0.11, 0.015));
  });
  group.add(beam2D(-4.3, 3.55, -3.45, 4.55, 0.12, 0.14, COLORS.wood, front + 0.13));
  group.add(beam2D(4.3, 3.55, 3.45, 4.55, 0.12, 0.14, COLORS.wood, front + 0.13));

  const leftWindow = windowUnit(1.05, 1.45);
  leftWindow.position.set(-3.48, 2.15, front + 0.18);
  group.add(leftWindow);
  const rightWindow = windowUnit(0.72, 1.35, true);
  rightWindow.position.set(1.83, 2.18, front + 0.18);
  group.add(rightWindow);

  group.add(box(doorWidth + 0.22, doorHeight + 0.15, 0.16, COLORS.recess, doorX, base + doorHeight / 2, front + 0.13));
  const leftDoor = doorPanel(doorWidth / 2 - 0.04, doorHeight, 1);
  leftDoor.position.set(doorX - doorWidth / 4, base, front + 0.26);
  group.add(leftDoor);
  const rightDoor = doorPanel(doorWidth / 2 - 0.04, doorHeight, -1);
  rightDoor.position.set(doorX + doorWidth / 4, base, front + 0.26);
  group.add(rightDoor);
  group.add(box(doorWidth + 0.48, 0.11, 0.12, COLORS.metalDark, doorX, base + doorHeight + 0.18, front + 0.31, 0.012));
  [-1, 1].forEach((side) => {
    group.add(m(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10), COLORS.metal, doorX + side * 1.2, base + doorHeight + 0.1, front + 0.34));
  });

  const sign = workshopSign();
  sign.position.set(doorX, 3.91, front + 0.2);
  group.add(sign);

  const pedestrianX = 3.43;
  group.add(box(1.2, 2.3, 0.14, COLORS.woodDark, pedestrianX, 1.65, front + 0.14));
  group.add(box(0.98, 2.14, 0.12, COLORS.woodLight, pedestrianX, 1.61, front + 0.24));
  const doorGlass = windowUnit(0.65, 0.7);
  doorGlass.position.set(pedestrianX, 2.12, front + 0.33);
  group.add(doorGlass);
  group.add(box(0.07, 0.28, 0.08, COLORS.metalDark, pedestrianX - 0.31, 1.35, front + 0.34, 0.008));
  const awning = box(1.55, 0.12, 0.85, COLORS.roof, pedestrianX, 3.12, front + 0.46, 0.018);
  awning.rotation.x = -0.14;
  group.add(awning);
  group.add(box(1.35, 0.13, 0.65, COLORS.brick, pedestrianX, 0.13, front + 0.48, 0.02));

  [-1.25, 0, 1.25].forEach((x) => {
    const highWindow = windowUnit(0.78, 0.65, true);
    highWindow.position.set(x, 5.37, front + 0.17);
    group.add(highWindow);
  });
}

function addSideFacadeAndMachine(group: THREE.Group, width: number, depth: number): void {
  const side = width / 2;
  [-3.08, 0, 3.08].forEach((z) => {
    group.add(box(0.18, 4.15, 0.17, COLORS.wood, side + 0.1, 2.62, z, 0.015));
  });
  [0.55, 4.68].forEach((y) => {
    group.add(box(0.18, 0.16, depth + 0.05, COLORS.wood, side + 0.1, y, 0, 0.015));
  });

  const frontWindow = windowUnit(1.45, 1.45, true);
  frontWindow.rotation.y = Math.PI / 2;
  frontWindow.position.set(side + 0.17, 3.15, 1.62);
  group.add(frontWindow);
  const rearWindow = windowUnit(1.1, 1.15, true);
  rearWindow.rotation.y = Math.PI / 2;
  rearWindow.position.set(side + 0.17, 3.5, -2.15);
  group.add(rearWindow);

  const machineZ = -0.62;
  group.add(box(0.85, 0.55, 1.35, COLORS.metal, side + 0.53, 0.78, machineZ, 0.04));
  group.add(box(0.95, 0.12, 1.45, COLORS.metalDark, side + 0.53, 1.09, machineZ, 0.02));
  group.add(box(0.55, 0.12, 0.12, COLORS.metalDark, side + 0.27, 2.67, machineZ, 0.012));

  const upperMount = new THREE.Group();
  upperMount.position.set(side + 0.58, 2.68, machineZ);
  upperMount.rotation.z = Math.PI / 2;
  const upperGear = gearRotor(0.78);
  spinY(upperGear, 0.42);
  upperMount.add(upperGear);
  group.add(upperMount);

  const lowerMount = new THREE.Group();
  lowerMount.position.set(side + 0.61, 1.43, machineZ);
  lowerMount.rotation.z = Math.PI / 2;
  const lowerGear = gearRotor(0.4);
  spinY(lowerGear, -0.82);
  lowerMount.add(lowerGear);
  group.add(lowerMount);

  [-0.52, 0.52].forEach((offset) => {
    group.add(box(0.055, 1.12, 0.065, COLORS.woodDark, side + 0.64, 2.02, machineZ + offset, 0.006));
  });
}

function addOpenLumberWing(group: THREE.Group, width: number): void {
  const centerX = -width / 2 - 1.15;
  const centerZ = -0.35;
  [-1.95, 1.35].forEach((z) => {
    group.add(box(0.16, 2.55, 0.16, COLORS.wood, centerX - 0.95, 1.28, z, 0.015));
    group.add(beam2D(centerX - 0.95, 2.0, centerX - 0.35, 2.65, 0.11, 0.12, COLORS.wood, z));
  });
  const roof = box(2.75, 0.16, 4.25, COLORS.roof, centerX, 2.85, centerZ, 0.025);
  roof.rotation.z = -0.13;
  group.add(roof);
  [-1.5, -0.35, 0.8].forEach((z) => {
    group.add(box(2.55, 0.12, 0.12, COLORS.wood, centerX, 2.69, z, 0.012));
  });
  for (let i = 0; i < 5; i += 1) {
    const lumber = box(1.8, 0.16, 0.28, i % 2 ? COLORS.woodLight : COLORS.wood, centerX, 0.35 + i * 0.17, -0.85 + (i % 2) * 0.12, 0.012);
    lumber.rotation.y = 0.04 * (i % 2 ? 1 : -1);
    group.add(lumber);
  }
  group.add(box(0.75, 0.65, 0.75, COLORS.woodLight, centerX - 0.3, 0.34, 0.75, 0.025));
  group.add(box(0.7, 0.07, 0.7, COLORS.woodDark, centerX - 0.3, 0.7, 0.75, 0.012));
}

export function createWorkshopV2(): THREE.Group {
  const group = new THREE.Group();
  const width = 9.2;
  const depth = 6.4;
  const wallTop = 4.9;

  addFoundation(group, width, depth);
  group.add(box(width, 4.4, depth, COLORS.plaster, 0, 2.7, 0, 0.055));
  group.add(box(width + 0.08, 0.18, depth + 0.08, COLORS.woodDark, 0, 0.57, 0, 0.018));
  addRoof(group, width, depth, wallTop);
  addFrontFacade(group, width, depth);
  addSideFacadeAndMachine(group, width, depth);
  addOpenLumberWing(group, width);

  const chimney = box(0.58, 1.55, 0.58, COLORS.brick, -2.95, 6.08, -1.65, 0.025);
  group.add(chimney);
  group.add(box(0.74, 0.16, 0.74, COLORS.woodDark, -2.95, 6.89, -1.65, 0.018));
  [5.65, 5.95, 6.25, 6.55].forEach((y) => {
    group.add(box(0.61, 0.035, 0.61, COLORS.mortar, -2.95, y, -1.65, 0.005));
  });

  group.name = "workshop-v2";
  return group;
}
