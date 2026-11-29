"use client";
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  RotateCcw,
  Eye,
  Maximize2,
  Play,
  Pause,
  Box as BoxIcon,
  Layers,
  Compass,
} from "lucide-react";

/**
 * ThreeBoxViewer
 * Interactive Three.js 3D viewport for parametric laser cut box
 * Features:
 * - Extruded 3D panels with laser-burnt edge procedural materials
 * - Real-time folding kinematics linked to foldPercent (0% = 2D flat sheet -> 100% = 3D assembled)
 * - OrbitControls with smooth damping
 * - Camera angle presets & auto-rotation
 */
export default function ThreeBoxViewer({
  calcResult,
  foldPercent = 100,
  onFoldChange,
  isAutoPlaying = false,
  onToggleAutoPlay,
}) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const animFrameRef = useRef(null);
  const pivotsRef = useRef({});
  const [autoRotate, setAutoRotate] = useState(false);

  // Initialize Three.js Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight || 450;

    // 1. Scene & Background
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111317);
    scene.fog = new THREE.FogExp2(0x111317, 0.0015);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 1, 3000);
    camera.position.set(220, 180, 260);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    rendererRef.current = renderer;

    container.replaceChildren(renderer.domElement);

    // 4. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.1; // Don't go below floor
    controls.minDistance = 60;
    controls.maxDistance = 1200;
    controlsRef.current = controls;

    // 5. Lighting
    // Ambient fill
    const ambientLight = new THREE.AmbientLight(0xfff7ed, 0.75);
    scene.add(ambientLight);

    // Key directional light with soft shadow
    const keyLight = new THREE.DirectionalLight(0xffedd5, 1.4);
    keyLight.position.set(200, 350, 220);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 50;
    keyLight.shadow.camera.far = 1000;
    const d = 250;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Subtle blue fill light
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.4);
    fillLight.position.set(-200, 150, -200);
    scene.add(fillLight);

    // Floor Grid Helper with 0Machine Neon Accent
    const grid = new THREE.GridHelper(600, 30, 0xfe7733, 0x22262f);
    grid.position.y = -0.5;
    scene.add(grid);

    // Shadow receiver floor plane
    const shadowFloorGeo = new THREE.PlaneGeometry(800, 800);
    const shadowFloorMat = new THREE.ShadowMaterial({ opacity: 0.25 });
    const shadowFloor = new THREE.Mesh(shadowFloorGeo, shadowFloorMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = -0.6;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    // Animation Loop
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container || !renderer || !camera) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight || 450;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      resizeObserver.disconnect();
      renderer.dispose();
    };
  }, []);

  // Update 3D Geometry and Meshes when calcResult changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !calcResult) return;

    // Clean existing box groups
    const oldRoot = scene.getObjectByName("BOX_ROOT_GROUP");
    if (oldRoot) scene.remove(oldRoot);

    const { params, panels } = calcResult;
    const { W, H, D, T } = params;

    // Materials:
    // Plywood face (amber-tan birch)
    const woodFaceMat = new THREE.MeshStandardMaterial({
      color: 0xd4a373,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    // Charred laser-cut edge
    const charredEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x3d2412,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const panelMaterials = [woodFaceMat, charredEdgeMat];

    const boxRoot = new THREE.Group();
    boxRoot.name = "BOX_ROOT_GROUP";
    scene.add(boxRoot);

    // Helper: Build THREE.ExtrudeGeometry from panel 2D points
    const createPanelMesh = (panel) => {
      const shape = new THREE.Shape();
      const pts = panel.points;
      pts.forEach((pt, idx) => {
        if (idx === 0) shape.moveTo(pt.x, pt.y);
        else shape.lineTo(pt.x, pt.y);
      });
      shape.closePath();

      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: T,
        bevelEnabled: false,
      });
      // Center geometry around its own 2D center so rotations align cleanly
      geom.center();

      const mesh = new THREE.Mesh(geom, panelMaterials);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    const panelMap = {};
    panels.forEach((p) => {
      panelMap[p.id] = p;
    });

    const pivots = {};

    // 1. BOTTOM PANEL: Center anchor resting flat on the ground plane (Y = 0)
    if (panelMap.bottom) {
      const bottomMesh = createPanelMesh(panelMap.bottom);
      // Panel in XY plane -> rotate to XZ plane
      bottomMesh.rotation.x = -Math.PI / 2;
      bottomMesh.position.set(0, T / 2, 0);
      boxRoot.add(bottomMesh);
    }

    // 2. FRONT PANEL: Pivot at bottom-front edge (Z = +D/2, Y = 0)
    if (panelMap.front) {
      const frontPivot = new THREE.Group();
      frontPivot.position.set(0, 0, D / 2);
      boxRoot.add(frontPivot);

      const frontMesh = createPanelMesh(panelMap.front);
      frontMesh.position.set(0, H / 2, 0); // Position relative to bottom edge
      frontPivot.add(frontMesh);
      pivots.front = frontPivot;
    }

    // 3. BACK PANEL: Pivot at bottom-back edge (Z = -D/2, Y = 0)
    if (panelMap.back) {
      const backPivot = new THREE.Group();
      backPivot.position.set(0, 0, -D / 2);
      boxRoot.add(backPivot);

      const backMesh = createPanelMesh(panelMap.back);
      backMesh.position.set(0, H / 2, 0);
      backPivot.add(backMesh);
      pivots.back = backPivot;

      // 4. LID PANEL: Attached to top of back panel (hinges/folds onto top)
      if (panelMap.lid) {
        const lidPivot = new THREE.Group();
        // Pivot at top edge of back panel (Y = H)
        lidPivot.position.set(0, H, 0);
        backPivot.add(lidPivot);

        const lidMesh = createPanelMesh(panelMap.lid);
        // Lies along D dimension
        lidMesh.position.set(0, D / 2, 0);
        lidPivot.add(lidMesh);
        pivots.lid = lidPivot;
      }
    }

    // 5. LEFT PANEL: Pivot at bottom-left edge (X = -W/2, Y = 0)
    if (panelMap.left) {
      const leftPivot = new THREE.Group();
      leftPivot.position.set(-W / 2, 0, 0);
      boxRoot.add(leftPivot);

      const leftMesh = createPanelMesh(panelMap.left);
      leftMesh.position.set(0, H / 2, 0);
      // Orient towards side
      leftMesh.rotation.y = Math.PI / 2;
      leftPivot.add(leftMesh);
      pivots.left = leftPivot;
    }

    // 6. RIGHT PANEL: Pivot at bottom-right edge (X = +W/2, Y = 0)
    if (panelMap.right) {
      const rightPivot = new THREE.Group();
      rightPivot.position.set(W / 2, 0, 0);
      boxRoot.add(rightPivot);

      const rightMesh = createPanelMesh(panelMap.right);
      rightMesh.position.set(0, H / 2, 0);
      rightMesh.rotation.y = -Math.PI / 2;
      rightPivot.add(rightMesh);
      pivots.right = rightPivot;
    }

    pivotsRef.current = pivots;

    // Adjust camera target & distance to fit box
    const maxDim = Math.max(W, H, D, 100);
    if (cameraRef.current && controlsRef.current) {
      controlsRef.current.target.set(0, H / 2, 0);
      cameraRef.current.position.set(maxDim * 1.5, maxDim * 1.3, maxDim * 1.6);
      controlsRef.current.update();
    }
  }, [calcResult]);

  // Update Fold Kinematics when foldPercent changes
  useEffect(() => {
    const pivots = pivotsRef.current;
    if (!pivots) return;

    // theta: 0 (completely flat) -> Math.PI / 2 (90 deg upright)
    const factor = Math.max(0, Math.min(100, foldPercent)) / 100;
    const theta = (Math.PI / 2) * factor;
    const flatOffsetAngle = Math.PI / 2; // When flat, panel lies horizontal

    // Front: rotates around local X from horizontal (flat) to vertical (upright)
    if (pivots.front) {
      pivots.front.rotation.x = flatOffsetAngle - theta;
    }

    // Back: rotates opposite direction around X
    if (pivots.back) {
      pivots.back.rotation.x = -(flatOffsetAngle - theta);
    }

    // Left: rotates around Z towards center
    if (pivots.left) {
      pivots.left.rotation.z = -(flatOffsetAngle - theta);
    }

    // Right: rotates around Z towards center
    if (pivots.right) {
      pivots.right.rotation.z = flatOffsetAngle - theta;
    }

    // Lid: folds from 180 deg flat behind back panel to 90 deg closed on top
    if (pivots.lid) {
      pivots.lid.rotation.x = -theta;
    }
  }, [foldPercent]);

  // Auto-Rotate toggle handler
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
      controlsRef.current.autoRotateSpeed = 2.0;
    }
  }, [autoRotate]);

  // Camera Preset Angles
  const setCameraView = (type) => {
    if (!cameraRef.current || !controlsRef.current || !calcResult) return;
    const { W, H, D } = calcResult.params;
    const maxDim = Math.max(W, H, D, 100);
    const targetY = H / 2;
    controlsRef.current.target.set(0, targetY, 0);

    if (type === "perspective") {
      cameraRef.current.position.set(maxDim * 1.5, maxDim * 1.3, maxDim * 1.6);
    } else if (type === "top") {
      cameraRef.current.position.set(0, maxDim * 2.8, 0.01);
    } else if (type === "front") {
      cameraRef.current.position.set(0, targetY, maxDim * 2.4);
    } else if (type === "side") {
      cameraRef.current.position.set(maxDim * 2.4, targetY, 0);
    }
    controlsRef.current.update();
  };

  return (
    <div className="relative w-full h-full min-h-[460px] bg-[#111317] rounded-2xl overflow-hidden border border-[#23262f] shadow-2xl flex flex-col">
      {/* 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full flex-1 cursor-grab active:cursor-grabbing" />

      {/* Top Floating Viewport Overlay: Title, Presets & Status */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
        {/* Title & Live Status */}
        <div className="flex items-center gap-2.5 bg-[#16191f]/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/10 pointer-events-auto">
          <div className="w-2.5 h-2.5 rounded-full bg-[#b1fa63] animate-pulse" />
          <span className="text-xs font-mono font-bold tracking-wider text-white uppercase">
            3D WebGL Studio
          </span>
          <span className="text-[10px] bg-[#fe7733]/20 text-[#fe7733] font-bold px-2 py-0.5 rounded-md border border-[#fe7733]/30">
            {foldPercent >= 99 ? "ASSEMBLED" : foldPercent <= 1 ? "FLAT PATTERN" : `FOLD ${foldPercent}%`}
          </span>
        </div>

        {/* Camera Preset Controls */}
        <div className="flex items-center gap-1.5 bg-[#16191f]/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 pointer-events-auto">
          <button
            onClick={() => setCameraView("perspective")}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 text-xs font-mono transition-colors"
            title="Isometric 3D"
          >
            <Compass size={15} />
          </button>
          <button
            onClick={() => setCameraView("top")}
            className="px-2 py-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 text-xs font-mono transition-colors"
            title="Top Down"
          >
            Top
          </button>
          <button
            onClick={() => setCameraView("front")}
            className="px-2 py-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 text-xs font-mono transition-colors"
            title="Front View"
          >
            Front
          </button>
          <button
            onClick={() => setCameraView("side")}
            className="px-2 py-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 text-xs font-mono transition-colors"
            title="Side View"
          >
            Side
          </button>
          <div className="w-[1px] h-4 bg-white/10 mx-0.5" />
          <button
            onClick={() => setAutoRotate(!autoRotate)}
            className={`p-1.5 rounded-lg text-xs font-mono transition-colors ${
              autoRotate ? "text-[#b1fa63] bg-[#b1fa63]/15" : "text-neutral-400 hover:text-white hover:bg-white/10"
            }`}
            title="Toggle Auto Rotation"
          >
            <RotateCcw size={14} className={autoRotate ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Bottom Floating Control Bar: Fold Slider & Animation Playback */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-4 pointer-events-none">
        <div className="flex-1 max-w-md bg-[#16191f]/95 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 pointer-events-auto flex items-center gap-4 shadow-xl">
          {/* Play/Pause Fold Animation */}
          <button
            onClick={onToggleAutoPlay}
            className="w-9 h-9 rounded-xl bg-[#fe7733] hover:bg-[#ff894d] text-white flex items-center justify-center transition-transform active:scale-95 shadow-md shadow-[#fe7733]/30"
            title={isAutoPlaying ? "Pause Animation" : "Auto Fold/Unfold"}
          >
            {isAutoPlaying ? <Pause size={16} fill="white" /> : <Play size={16} fill="white" className="ml-0.5" />}
          </button>

          {/* Interactive Fold Percentage Slider */}
          <div className="flex-1 flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-neutral-400">2D Flat</span>
              <span className="font-bold text-[#fe7733]">{foldPercent}% Fold</span>
              <span className="text-neutral-400">3D Box</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={foldPercent}
              onChange={(e) => onFoldChange(Number(e.target.value))}
              className="w-full h-1.5 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-[#fe7733]"
            />
          </div>

          {/* 1-Click Quick Toggles */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => onFoldChange(0)}
              className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold transition-colors ${
                foldPercent === 0 ? "bg-[#fe7733] text-white" : "text-neutral-400 hover:bg-white/10"
              }`}
            >
              0%
            </button>
            <button
              onClick={() => onFoldChange(100)}
              className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold transition-colors ${
                foldPercent === 100 ? "bg-[#fe7733] text-white" : "text-neutral-400 hover:bg-white/10"
              }`}
            >
              100%
            </button>
          </div>
        </div>

        {/* Orbit Helper Tip */}
        <div className="hidden sm:flex items-center gap-2 bg-[#16191f]/80 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/10 text-neutral-400 text-xs font-mono pointer-events-auto">
          <span>Drag to orbit</span>
          <span className="text-neutral-600">·</span>
          <span>Scroll to zoom</span>
        </div>
      </div>
    </div>
  );
}
