"use client";
import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { resolvePartGeometry } from "../lib/SnapCutParts";

const MATERIAL_PRESETS = {
  birch: {
    face: { color: 0xd9c2a3, roughness: 0.72, metalness: 0.02, transparent: false, opacity: 1 },
    edge: { color: 0x3b2210, roughness: 0.9, metalness: 0.02, transparent: false, opacity: 1 },
    line: 0x2a170a,
  },
  walnut: {
    face: { color: 0x6f4b32, roughness: 0.66, metalness: 0.04, transparent: false, opacity: 1 },
    edge: { color: 0x241308, roughness: 0.92, metalness: 0.02, transparent: false, opacity: 1 },
    line: 0x1a0e06,
  },
  acrylic_black: {
    face: { color: 0x18181b, roughness: 0.16, metalness: 0.18, transparent: false, opacity: 1 },
    edge: { color: 0x09090b, roughness: 0.25, metalness: 0.15, transparent: false, opacity: 1 },
    line: 0x52525b,
  },
  acrylic_clear: {
    face: { color: 0xcbd5e1, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.48 },
    edge: { color: 0x94a3b8, roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.75 },
    line: 0xe2e8f0,
  },
};

const DEG2RAD = Math.PI / 180;

function createPartGeometry(partId, settings) {
  const geoData = resolvePartGeometry(partId, settings);
  if (!geoData || geoData.outer.length < 3) return null;

  const shape = new THREE.Shape();
  geoData.outer.forEach((pt, idx) => {
    if (idx === 0) shape.moveTo(pt.x, pt.y);
    else shape.lineTo(pt.x, pt.y);
  });
  shape.closePath();

  for (const holePts of geoData.holes) {
    if (!holePts || holePts.length < 3) continue;
    const path = new THREE.Path();
    holePts.forEach((pt, idx) => {
      if (idx === 0) path.moveTo(pt.x, pt.y);
      else path.lineTo(pt.x, pt.y);
    });
    path.closePath();
    shape.holes.push(path);
  }

  const T = settings.thickness;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: T,
    bevelEnabled: false,
    curveSegments: 10,
  });
  // Center extrusion symmetrically on local Z so 90° interlocking slots align cleanly
  geom.translate(0, 0, -T / 2);
  geom.computeVertexNormals();
  return { geom, snapPoints: geoData.snapPoints || [{ x: 0, y: 0, z: 0 }] };
}

function getWorldSnapPoints(items, nodesMap, excludeId) {
  const pts = [];
  const tempVec = new THREE.Vector3();
  for (const item of items) {
    if (item.id === excludeId) continue;
    const node = nodesMap.get(item.id);
    if (!node || !node.holder.visible) continue;
    node.holder.updateMatrixWorld(true);
    for (const sp of node.snapPoints) {
      tempVec.set(sp.x, sp.y, sp.z || 0).applyMatrix4(node.holder.matrixWorld);
      pts.push({ x: tempVec.x, y: tempVec.y, z: tempVec.z });
    }
  }
  return pts;
}

export default function ThreeSnapCutStudio({
  items,
  settings,
  materialId = "birch",
  selectedId = null,
  explodedPercent = 0,
  assemblyStep = null,
  snapStep = 5,
  showGrid = true,
  cameraPreset = null,
  onSelectItem,
  onMoveItem,
  onSnapNotice,
}) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rootGroupRef = useRef(null);
  const gridRef = useRef(null);
  const snapRingRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const rendererRef = useRef(null);
  const animFrameRef = useRef(null);

  const nodesMapRef = useRef(new Map());
  const materialsRef = useRef(null);
  const selectedMatsRef = useRef(null);
  const stepHighlightMatsRef = useRef(null);
  const dragStateRef = useRef(null);

  // Latest callbacks & state refs for pointer handlers
  const latestRef = useRef({
    items,
    selectedId,
    snapStep,
    explodedPercent,
    assemblyStep,
    onSelectItem,
    onMoveItem,
    onSnapNotice,
  });
  useEffect(() => {
    latestRef.current = {
      items,
      selectedId,
      snapStep,
      explodedPercent,
      assemblyStep,
      onSelectItem,
      onMoveItem,
      onSnapNotice,
    };
  }, [
    items,
    selectedId,
    snapStep,
    explodedPercent,
    assemblyStep,
    onSelectItem,
    onMoveItem,
    onSnapNotice,
  ]);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f0f10);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, width / height, 1, 2500);
    camera.position.set(145, 118, 175);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    rendererRef.current = renderer;

    container.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 20, 0);
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 40;
    controls.maxDistance = 680;
    controlsRef.current = controls;

    // Industrial studio lighting
    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ed, 1.45);
    key.position.set(140, 210, 130);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.camera.near = 20;
    key.shadow.camera.far = 620;
    const sd = 170;
    key.shadow.camera.left = -sd;
    key.shadow.camera.right = sd;
    key.shadow.camera.top = sd;
    key.shadow.camera.bottom = -sd;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.48);
    rim.position.set(-140, 95, -130);
    scene.add(rim);

    // Shadow-receiving workbench floor at Y = 0
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 760),
      new THREE.ShadowMaterial({ opacity: 0.36 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Universal 10mm grid helper
    const grid = new THREE.GridHelper(320, 32, 0x2e2e32, 0x1c1c1f);
    grid.position.y = 0.05;
    scene.add(grid);
    gridRef.current = grid;

    // Semantic positive magnetic snap indicator ring
    const snapRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 6.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0x4cc38a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      })
    );
    snapRing.rotation.x = -Math.PI / 2;
    snapRing.visible = false;
    snapRing.renderOrder = 10;
    scene.add(snapRing);
    snapRingRef.current = snapRing;

    const rootGroup = new THREE.Group();
    rootGroup.name = "SNAPCUT_ASSEMBLY_ROOT";
    scene.add(rootGroup);
    rootGroupRef.current = rootGroup;

    // Shared highlight material sets
    selectedMatsRef.current = [
      new THREE.MeshStandardMaterial({
        color: 0xfe7733,
        roughness: 0.45,
        metalness: 0.08,
        emissive: 0x451a03,
        emissiveIntensity: 0.35,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x9a3412,
        roughness: 0.72,
        metalness: 0.04,
      }),
    ];
    stepHighlightMatsRef.current = [
      new THREE.MeshStandardMaterial({
        color: 0x4cc38a,
        roughness: 0.45,
        metalness: 0.05,
        emissive: 0x102a1f,
        emissiveIntensity: 0.3,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x21573f,
        roughness: 0.72,
        metalness: 0.04,
      }),
    ];

    // Raycast selection & drag on horizontal plane at active part Y
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const planeHit = new THREE.Vector3();

    const updatePointer = (ev) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getPickableMeshes = () => {
      const list = [];
      for (const node of nodesMapRef.current.values()) {
        if (node.holder.visible) list.push(node.mesh);
      }
      return list;
    };

    const onPointerDown = (ev) => {
      if (ev.button !== 0) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(getPickableMeshes(), false);

      if (hits.length === 0) {
        latestRef.current.onSelectItem?.(null);
        return;
      }

      const itemId = hits[0].object.userData?.snapcutItemId;
      if (!itemId) return;
      latestRef.current.onSelectItem?.(itemId);

      // Disable orbit and allow dragging immediately when clicking a part
      const item = latestRef.current.items.find((it) => it.id === itemId);
      if (!item) return;

      hitPlane.set(new THREE.Vector3(0, 1, 0), -item.pos[1]);
      if (!raycaster.ray.intersectPlane(hitPlane, planeHit)) return;

      controls.enabled = false;
      const targets = getWorldSnapPoints(latestRef.current.items, nodesMapRef.current, itemId);
      dragStateRef.current = {
        id: itemId,
        offsetX: item.pos[0] - planeHit.x,
        offsetZ: item.pos[2] - planeHit.z,
        y: item.pos[1],
        lastPos: [...item.pos],
        moved: false,
        snapTargets: targets,
      };
    };

    const onPointerMove = (ev) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      if (!raycaster.ray.intersectPlane(hitPlane, planeHit)) return;

      const step = Math.max(1, latestRef.current.snapStep || 5);
      let nx = Math.round((planeHit.x + drag.offsetX) / step) * step;
      let nz = Math.round((planeHit.z + drag.offsetZ) / step) * step;

      // Magnetic snap to nearby part snapPoints within 12mm in XZ
      let snapped = null;
      let bestDist = 12;
      for (const tp of drag.snapTargets) {
        const d = Math.hypot(nx - tp.x, nz - tp.z);
        if (d < bestDist && Math.abs(drag.y - tp.y) <= 28) {
          bestDist = d;
          snapped = tp;
        }
      }

      if (snapped) {
        nx = Number(snapped.x.toFixed(1));
        nz = Number(snapped.z.toFixed(1));
        snapRing.position.set(snapped.x, drag.y, snapped.z);
        snapRing.visible = true;
      } else {
        snapRing.visible = false;
      }

      if (nx !== drag.lastPos[0] || nz !== drag.lastPos[2]) {
        drag.moved = true;
        drag.lastPos = [nx, drag.y, nz];
        latestRef.current.onMoveItem?.(drag.id, [nx, drag.y, nz], { commit: false });
      }
    };

    const onPointerUp = () => {
      const drag = dragStateRef.current;
      if (!drag) return;
      dragStateRef.current = null;
      controls.enabled = true;
      snapRing.visible = false;
      if (drag.moved) {
        latestRef.current.onMoveItem?.(drag.id, drag.lastPos, { commit: true });
        if (latestRef.current.onSnapNotice) {
          latestRef.current.onSnapNotice(`Moved to X:${drag.lastPos[0]} Z:${drag.lastPos[2]} mm`);
        }
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const nodesMap = nodesMapRef.current;
    return () => {
      cancelAnimationFrame(animFrameRef.current);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      for (const node of nodesMap.values()) {
        node.mesh.geometry?.dispose();
        node.edgeLine.geometry?.dispose();
        node.edgeLine.material?.dispose();
      }
      nodesMap.clear();
      if (materialsRef.current) {
        materialsRef.current.mats.forEach((m) => m.dispose());
        materialsRef.current.lineMat.dispose();
      }
      selectedMatsRef.current?.forEach((m) => m.dispose());
      stepHighlightMatsRef.current?.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  // Toggle workbench grid visibility
  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [showGrid]);

  // Camera preset transitions
  useEffect(() => {
    if (!cameraPreset || !cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    const mode = cameraPreset.mode;
    ctrl.target.set(0, 22, 0);
    if (mode === "front") cam.position.set(220, 42, 0);
    else if (mode === "side") cam.position.set(0, 42, 220);
    else if (mode === "top") cam.position.set(0, 250, 12);
    else cam.position.set(145, 118, 175); // iso / reset
    cam.updateProjectionMatrix();
    ctrl.update();
  }, [cameraPreset]);

  // Update base material preset cleanly
  useEffect(() => {
    const preset = MATERIAL_PRESETS[materialId] || MATERIAL_PRESETS.birch;
    if (materialsRef.current) {
      materialsRef.current.mats.forEach((m) => m.dispose());
      materialsRef.current.lineMat.dispose();
    }
    materialsRef.current = {
      mats: [
        new THREE.MeshStandardMaterial({ ...preset.face, side: THREE.DoubleSide }),
        new THREE.MeshStandardMaterial({ ...preset.edge, side: THREE.DoubleSide }),
      ],
      lineMat: new THREE.LineBasicMaterial({
        color: preset.line,
        transparent: true,
        opacity: materialId === "acrylic_black" ? 0.55 : 0.42,
      }),
    };

    // Reapply to live meshes
    for (const node of nodesMapRef.current.values()) {
      node.edgeLine.material = materialsRef.current.lineMat;
    }
  }, [materialId]);

  // Reconcile placed parts (reuses unchanged ExtrudeGeometry for smooth 60fps drag)
  useEffect(() => {
    const root = rootGroupRef.current;
    const baseMats = materialsRef.current;
    if (!root || !baseMats) return;

    const nodesMap = nodesMapRef.current;
    const activeIds = new Set(items.map((it) => it.id));

    // Dispose removed items
    for (const [id, node] of nodesMap.entries()) {
      if (!activeIds.has(id)) {
        root.remove(node.holder);
        node.mesh.geometry?.dispose();
        node.edgeLine.geometry?.dispose();
        nodesMap.delete(id);
      }
    }

    // Compute assembly centroid for exploded view push direction
    let cx = 0;
    let cy = 0;
    let cz = 0;
    if (items.length > 0) {
      for (const it of items) {
        cx += it.pos[0];
        cy += it.pos[1];
        cz += it.pos[2];
      }
      cx /= items.length;
      cy /= items.length;
      cz /= items.length;
    }

    const explodeScale = Math.max(0, Math.min(100, explodedPercent)) / 100;
    const geoSignature = `${settings.thickness}|${settings.kerf}`;

    items.forEach((item, idx) => {
      let node = nodesMap.get(item.id);
      const neededKey = `${item.partId}|${geoSignature}`;

      if (!node || node.geoKey !== neededKey) {
        if (node) {
          root.remove(node.holder);
          node.mesh.geometry?.dispose();
          node.edgeLine.geometry?.dispose();
        }
        const built = createPartGeometry(item.partId, settings);
        if (!built) return;

        const mesh = new THREE.Mesh(built.geom, baseMats.mats);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { snapcutItemId: item.id };

        const edgeGeo = new THREE.EdgesGeometry(built.geom, 26);
        const edgeLine = new THREE.LineSegments(edgeGeo, baseMats.lineMat);
        mesh.add(edgeLine);

        const holder = new THREE.Group();
        holder.rotation.order = "YXZ";
        holder.add(mesh);
        root.add(holder);

        node = {
          holder,
          mesh,
          edgeLine,
          partId: item.partId,
          geoKey: neededKey,
          snapPoints: built.snapPoints,
        };
        nodesMap.set(item.id, node);
      }

      // Apply base position + explode offset
      const dx = item.pos[0] - cx;
      const dy = item.pos[1] - cy;
      const dz = item.pos[2] - cz;
      node.holder.position.set(
        item.pos[0] + dx * explodeScale * 1.15,
        Math.max(0.5, item.pos[1] + dy * explodeScale * 1.15),
        item.pos[2] + dz * explodeScale * 1.15
      );
      node.holder.rotation.set(
        (item.rot[0] || 0) * DEG2RAD,
        (item.rot[1] || 0) * DEG2RAD,
        (item.rot[2] || 0) * DEG2RAD
      );

      // Assembly step visibility & highlighting
      const inStepMode = assemblyStep !== null && assemblyStep >= 0;
      const isVisible = !inStepMode || idx <= assemblyStep;
      node.holder.visible = isVisible;

      if (item.id === selectedId) {
        node.mesh.material = selectedMatsRef.current;
      } else if (inStepMode && idx === assemblyStep) {
        node.mesh.material = stepHighlightMatsRef.current;
      } else {
        node.mesh.material = baseMats.mats;
      }
      node.edgeLine.material = baseMats.lineMat;
    });
  }, [items, settings, materialId, selectedId, explodedPercent, assemblyStep]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full min-h-[460px] lg:min-h-[600px] cursor-grab active:cursor-grabbing select-none"
      aria-label="Interactive 3D SnapCut modular laser builder canvas"
    />
  );
}
