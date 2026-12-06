"use client";
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  RotateCcw,
  Compass,
  Layers,
  Sparkles,
  Home,
  CircleDot,
  Square,
  Crown,
} from "lucide-react";
import {
  UPPER_STYLES,
  ROOF_EDGE_STYLES,
  ENTRANCE_STYLES,
  BASE_STYLES,
} from "../lib/BirdhouseGeometryEngine";

function GizmoSvgIcon({ type }) {
  if (type === "horizontal") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M2.2 8H13.8M2.2 8L5.2 5.2M2.2 8L5.2 10.8M13.8 8L10.8 5.2M13.8 8L10.8 10.8"
          stroke="#0A1405"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === "vertical") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 2.2V13.8M8 2.2L5.2 5.2M8 2.2L10.8 5.2M8 13.8L5.2 10.8M8 13.8L10.8 10.8"
          stroke="#0A1405"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (type === "move") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 1.8V14.2M1.8 8H14.2M8 1.8L6 3.8M8 1.8L10 3.8M8 14.2L6 12.2M8 14.2L10 12.2M1.8 8L3.8 6M1.8 8L3.8 10M14.2 8L12.2 6M14.2 8L12.2 10"
          stroke="#0A1405"
          strokeWidth="1.95"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.6" stroke="#0A1405" strokeWidth="1.8" />
      <circle cx="8" cy="8" r="2.2" fill="#0A1405" />
    </svg>
  );
}

export default function ThreeBirdhouseViewer({
  calcResult,
  explodedPercent = 0,
  onExplodedChange,
  onModifierChange,
  upperStyle,
  onUpperStyleChange,
  roofStyle,
  onRoofStyleChange,
  entranceStyle,
  onEntranceStyleChange,
  baseStyle,
  onBaseStyleChange,
  formatDim,
}) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const animFrameRef = useRef(null);
  const partNodesRef = useRef([]);
  const handlesDataRef = useRef([]);
  const handleElsRef = useRef({});
  const dragRef = useRef(null);

  const [autoRotate, setAutoRotate] = useState(false);
  const [showHandles, setShowHandles] = useState(true);
  const [hoveredHandleId, setHoveredHandleId] = useState(null);
  const [draggingHandleId, setDraggingHandleId] = useState(null);
  const [openMenu, setOpenMenu] = useState(null); // 'upper' | 'roof' | 'entrance' | 'base' | null

  handlesDataRef.current = calcResult?.handles3D || [];

  // Initialize WebGL Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 700;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1016);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 1, 3000);
    camera.position.set(-68, 56, 98);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    rendererRef.current = renderer;

    container.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.minDistance = 30;
    controls.maxDistance = 800;
    controlsRef.current = controls;

    // Warm studio lighting matching birch plywood + dark laser char
    const hemiLight = new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    keyLight.position.set(120, 180, 140);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 650;
    const d = 180;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-130, 90, -120);
    scene.add(rimLight);

    // Subtle studio floor shadow catcher
    const floorGeo = new THREE.PlaneGeometry(700, 700);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.28 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -18;
    floorMesh.receiveShadow = true;
    floorMesh.name = "STUDIO_SHADOW_FLOOR";
    scene.add(floorMesh);

    const projVec = new THREE.Vector3();
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);

      // Project 6 3D handle anchors onto 2D screen coordinates at 60fps
      const cw = container.clientWidth || 700;
      const ch = container.clientHeight || 560;
      const list = handlesDataRef.current;
      for (let i = 0; i < list.length; i++) {
        const h = list[i];
        const el = handleElsRef.current[h.id];
        if (!el) continue;
        projVec.set(h.worldPos[0], h.worldPos[1], h.worldPos[2]).project(camera);
        if (projVec.z > 1) {
          el.style.visibility = "hidden";
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        el.style.visibility = "visible";
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth || 700;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      resizeObserver.disconnect();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
      controlsRef.current.autoRotateSpeed = 1.6;
    }
  }, [autoRotate]);

  // Rebuild 9 extruded plywood parts whenever calcResult changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !calcResult) return;

    const prevGroup = scene.getObjectByName("BIRDHOUSE_ROOT");
    if (prevGroup) {
      prevGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      });
      scene.remove(prevGroup);
    }

    const { params, parts, sheet } = calcResult;
    const { T } = params;

    // Realistic light plywood face + dark laser-charred edge
    const plywoodFaceMat = new THREE.MeshStandardMaterial({
      color: 0xd8d5ce,
      roughness: 0.68,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });
    const laserCharEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x2b1708,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const materials = [plywoodFaceMat, laserCharEdgeMat];

    const root = new THREE.Group();
    root.name = "BIRDHOUSE_ROOT";
    scene.add(root);

    // Flat 1:1 layout quaternion: maps local XY onto horizontal XZ plane, extruding 0..T upward (+Y)
    const flatBasis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 1, 0)
    );
    const flatQuat = new THREE.Quaternion().setFromRotationMatrix(flatBasis);

    const nodes = parts.map((part) => {
      const shape = new THREE.Shape();
      part.outer.forEach((pt, idx) => {
        if (idx === 0) shape.moveTo(pt.x, pt.y);
        else shape.lineTo(pt.x, pt.y);
      });
      shape.closePath();

      part.holes.forEach((holePts) => {
        if (!holePts || holePts.length < 3) return;
        const path = new THREE.Path();
        holePts.forEach((pt, idx) => {
          if (idx === 0) path.moveTo(pt.x, pt.y);
          else path.lineTo(pt.x, pt.y);
        });
        path.closePath();
        shape.holes.push(path);
      });

      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: T,
        bevelEnabled: false,
        curveSegments: 12,
      });

      const mesh = new THREE.Mesh(geom, materials);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Subtle dark crisp edge outline so interlocking tabs pop cleanly
      const edgesGeo = new THREE.EdgesGeometry(geom, 28);
      const edgesMat = new THREE.LineBasicMaterial({
        color: 0x1c1008,
        transparent: true,
        opacity: 0.45,
      });
      mesh.add(new THREE.LineSegments(edgesGeo, edgesMat));

      const holder = new THREE.Group();
      holder.add(mesh);
      root.add(holder);

      const [bx, by, bz] = part.assembled.basis;
      const asmMat = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(...bx),
        new THREE.Vector3(...by),
        new THREE.Vector3(...bz)
      );
      const asmQuat = new THREE.Quaternion().setFromRotationMatrix(asmMat);
      const asmPos = new THREE.Vector3(...part.assembled.pos);
      const explodeVec = new THREE.Vector3(...part.assembled.explodeDir);

      // Flat position & per-part 2D net rotation centered around origin on XZ plane
      const rot = part.flatRotRad || 0;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      const partFlatBasis = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(cr, 0, -sr),
        new THREE.Vector3(-sr, 0, -cr),
        new THREE.Vector3(0, 1, 0)
      );
      const partFlatQuat = new THREE.Quaternion().setFromRotationMatrix(partFlatBasis);
      const flatX = part.sheetOffset.x - sheet.width * 0.5;
      const flatZ = -(part.sheetOffset.y - sheet.height * 0.5);
      const flatPos = new THREE.Vector3(flatX, 0, flatZ);

      return {
        holder,
        asmPos,
        asmQuat,
        explodeVec,
        flatPos,
        flatQuat: partFlatQuat,
      };
    });

    partNodesRef.current = nodes;

    const floor = scene.getObjectByName("STUDIO_SHADOW_FLOOR");
    if (floor) {
      floor.position.y = -T - 4;
    }
  }, [calcResult]);

  // Apply smooth Assembled (0%) -> Exploded (1-65%) -> 1:1 Flat Layout (100%) kinematics
  useEffect(() => {
    const nodes = partNodesRef.current;
    if (!nodes.length || !calcResult) return;

    const p = Math.max(0, Math.min(100, explodedPercent)) / 100;
    const explodeScale = Math.max(22, calcResult.params.modelSize * 0.52);

    nodes.forEach((node) => {
      if (p <= 0.6) {
        // Phase 1 (0..60%): pure 3D radial exploded assembly
        const t = p / 0.6;
        const ease = t * (2 - t);
        node.holder.position
          .copy(node.asmPos)
          .addScaledVector(node.explodeVec, ease * explodeScale);
        node.holder.quaternion.copy(node.asmQuat);
      } else {
        // Phase 2 (60..100%): smoothly rotate & settle onto 1:1 horizontal cut sheet
        const t = (p - 0.6) / 0.4;
        const smooth = t * t * (3 - 2 * t);
        const explodedPos = node.asmPos
          .clone()
          .addScaledVector(node.explodeVec, explodeScale);
        node.holder.position.lerpVectors(explodedPos, node.flatPos, smooth);
        node.holder.quaternion.slerpQuaternions(node.asmQuat, node.flatQuat, smooth);
      }
    });

    if (controlsRef.current && cameraRef.current) {
      const targetY = p > 0.6 ? (1 - (p - 0.6) / 0.4) * (calcResult.params.bodyHeight * 0.48) : calcResult.params.bodyHeight * 0.48;
      controlsRef.current.target.set(0, targetY, 0);
    }
  }, [explodedPercent, calcResult]);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current || !calcResult) return;
    const s = Math.max(45, calcResult.params.modelSize);
    if (explodedPercent >= 85) {
      const span = Math.max(calcResult.sheet.width, calcResult.sheet.height, 120);
      cameraRef.current.position.set(0, span * 1.15, span * 0.65);
      controlsRef.current.target.set(0, 0, 0);
    } else {
      cameraRef.current.position.set(-s * 1.6, s * 1.32, s * 2.3);
      controlsRef.current.target.set(0, calcResult.params.bodyHeight * 0.48, 0);
    }
    controlsRef.current.update();
  };

  const fmtGizmoDim = (mmVal) => {
    if (calcResult?.params?.unit === "in") {
      return `${(mmVal / 25.4).toFixed(3)} in`;
    }
    return `${Number(mmVal).toFixed(1)} mm`;
  };

  const getHandleReadout = (handleId) => {
    const p = calcResult.params;
    switch (handleId) {
      case "side_angle":
        return `Side angle: horizontal / vertical: horizontal ${fmtGizmoDim(
          p.sideHorizontal
        )} · vertical ${fmtGizmoDim(p.wallShoulderY)}`;
      case "roof_extension":
        return `Roof extension: overhang ${fmtGizmoDim(p.roofExtension)}`;
      case "body_width":
        return `Body width: width ${fmtGizmoDim(p.bodyWidth)}`;
      case "upper_slot_height":
        return `Upper slot height: height ${fmtGizmoDim(p.upperSlotHeight)}`;
      case "model_depth":
        return `Model depth: depth ${fmtGizmoDim(p.modelDepth)}`;
      case "entrance":
        return `Entrance: ←/→ size · ↑/↓ height: diameter ${fmtGizmoDim(
          p.entranceDia
        )} · height ${fmtGizmoDim(p.entranceY)}`;
      default:
        return "";
    }
  };

  const applyHandleDelta = (handleId, baseVals, dxMm, dyMm) => {
    if (!onModifierChange) return;
    switch (handleId) {
      case "body_width":
        onModifierChange({ bodyWidthMm: baseVals.bodyWidth + dxMm * 1.4 });
        break;
      case "model_depth":
        onModifierChange({ modelDepthMm: baseVals.modelDepth + dxMm * 1.4 });
        break;
      case "roof_extension":
        onModifierChange({
          roofExtensionMm: Math.max(0, baseVals.roofExtension - dyMm * 1.05),
        });
        break;
      case "upper_slot_height":
        onModifierChange({
          upperSlotHeightMm: baseVals.upperSlotHeight + dyMm * 1.1,
        });
        break;
      case "side_angle":
        onModifierChange({
          sideHorizontalMm: baseVals.sideHorizontal + dxMm,
          wallShoulderYMm: baseVals.wallShoulderY + dyMm,
        });
        break;
      case "entrance":
        onModifierChange({
          entranceDiaMm: baseVals.entranceDia + dxMm * 1.1,
          entranceYMm: baseVals.entranceY + dyMm,
        });
        break;
      default:
        break;
    }
  };

  const handleGizmoPointerDown = (e, handleId) => {
    if (!onModifierChange) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (controlsRef.current) {
      controlsRef.current.enabled = false;
    }
    setAutoRotate(false);
    setDraggingHandleId(handleId);

    const containerH = mountRef.current?.clientHeight || 600;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    const dist = cam && ctrl ? cam.position.distanceTo(ctrl.target) : 130;
    const fovRad = ((cam?.fov || 40) * Math.PI) / 180;
    const mmPerPx = (2 * dist * Math.tan(fovRad * 0.5)) / containerH;

    const p = calcResult.params;
    dragRef.current = {
      id: handleId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      mmPerPx,
      initial: {
        bodyWidth: p.bodyWidth,
        modelDepth: p.modelDepth,
        roofExtension: p.roofExtension,
        upperSlotHeight: p.upperSlotHeight,
        sideHorizontal: p.sideHorizontal,
        wallShoulderY: p.wallShoulderY,
        entranceDia: p.entranceDia,
        entranceY: p.entranceY,
      },
    };
  };

  const handleGizmoPointerMove = (e, handleId) => {
    const st = dragRef.current;
    if (!st || st.id !== handleId) return;
    e.stopPropagation();
    const dxMm = (e.clientX - st.startX) * st.mmPerPx;
    const dyMm = (st.startY - e.clientY) * st.mmPerPx;
    applyHandleDelta(handleId, st.initial, dxMm, dyMm);
  };

  const handleGizmoPointerUp = (e, handleId) => {
    const st = dragRef.current;
    if (st && st.id === handleId) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      dragRef.current = null;
      setDraggingHandleId(null);
      if (controlsRef.current) {
        controlsRef.current.enabled = true;
      }
    }
  };

  const handleGizmoKeyDown = (e, handleId) => {
    const step = e.shiftKey ? 1.0 : 0.3;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowUp") dy = step;
    else if (e.key === "ArrowDown") dy = -step;
    else return;

    e.preventDefault();
    setHoveredHandleId(handleId);
    const p = calcResult.params;
    applyHandleDelta(
      handleId,
      {
        bodyWidth: p.bodyWidth,
        modelDepth: p.modelDepth,
        roofExtension: p.roofExtension,
        upperSlotHeight: p.upperSlotHeight,
        sideHorizontal: p.sideHorizontal,
        wallShoulderY: p.wallShoulderY,
        entranceDia: p.entranceDia,
        entranceY: p.entranceY,
      },
      dx,
      dy
    );
  };

  const styleMenus = [
    {
      key: "upper",
      title: "Upper hanger design",
      icon: Crown,
      value: upperStyle,
      onChange: onUpperStyleChange,
      options: UPPER_STYLES,
    },
    {
      key: "roof",
      title: "Roof eave edge",
      icon: Home,
      value: roofStyle,
      onChange: onRoofStyleChange,
      options: ROOF_EDGE_STYLES,
    },
    {
      key: "entrance",
      title: "Entrance cutout & ring",
      icon: CircleDot,
      value: entranceStyle,
      onChange: onEntranceStyleChange,
      options: ENTRANCE_STYLES,
    },
    {
      key: "base",
      title: "Base plate design",
      icon: Square,
      value: baseStyle,
      onChange: onBaseStyleChange,
      options: BASE_STYLES,
    },
  ];

  const { params } = calcResult;

  return (
    <div className="relative w-full h-full min-h-[460px] lg:min-h-0 rounded-2xl overflow-hidden border border-white/10 bg-[#0D1016] select-none">
      {/* Three.js Canvas Mount */}
      <div ref={mountRef} className="w-full h-full min-h-[460px] lg:min-h-0 cursor-grab active:cursor-grabbing" />

      {/* 6 Interactive On-Model 3D Spatial Modifier Gizmos (Visible when Assembled) */}
      {explodedPercent === 0 && showHandles && calcResult.handles3D && (
        <div className="absolute inset-0 z-15 pointer-events-none overflow-hidden">
          {calcResult.handles3D.map((handle) => {
            const activeId = draggingHandleId || hoveredHandleId;
            const isActive = activeId === handle.id;
            const isDimmed = Boolean(activeId && activeId !== handle.id);
            const cursorClass =
              handle.icon === "horizontal"
                ? "cursor-ew-resize"
                : handle.icon === "vertical"
                ? "cursor-ns-resize"
                : "cursor-move";

            return (
              <div
                key={handle.id}
                ref={(el) => {
                  if (el) handleElsRef.current[handle.id] = el;
                  else delete handleElsRef.current[handle.id];
                }}
                style={{ left: 0, top: 0, willChange: "transform" }}
                className={`absolute pointer-events-auto transition-opacity duration-150 ${
                  isActive ? "z-30 opacity-100" : isDimmed ? "z-10 opacity-35" : "z-20 opacity-95"
                }`}
              >
                {/* Live Dark Floating Readout Pill */}
                {isActive && (
                  <div
                    role="status"
                    className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-3.5 px-4 py-2 rounded-xl bg-[#0D130B]/95 backdrop-blur-md border border-[#B1FA63]/45 text-[13px] font-bold text-white whitespace-nowrap shadow-[0_10px_30px_rgba(0,0,0,0.65)]"
                  >
                    {getHandleReadout(handle.id)}
                  </div>
                )}

                {/* Sky-Blue Circular Handle + Dashed Outer Halo */}
                <button
                  type="button"
                  data-gizmo-id={handle.id}
                  aria-label={getHandleReadout(handle.id)}
                  onMouseEnter={() => setHoveredHandleId(handle.id)}
                  onMouseLeave={() => {
                    if (!draggingHandleId) setHoveredHandleId(null);
                  }}
                  onFocus={() => setHoveredHandleId(handle.id)}
                  onBlur={() => {
                    if (!draggingHandleId) setHoveredHandleId(null);
                  }}
                  onPointerDown={(e) => handleGizmoPointerDown(e, handle.id)}
                  onPointerMove={(e) => handleGizmoPointerMove(e, handle.id)}
                  onPointerUp={(e) => handleGizmoPointerUp(e, handle.id)}
                  onPointerCancel={(e) => handleGizmoPointerUp(e, handle.id)}
                  onKeyDown={(e) => handleGizmoKeyDown(e, handle.id)}
                  className={`relative w-11 h-11 flex items-center justify-center rounded-full touch-none focus:outline-none group ${cursorClass}`}
                >
                  {/* Dashed Outer Ring */}
                  <span
                    className={`absolute inset-0 rounded-full border-[1.5px] border-dashed transition-transform duration-150 ${
                      isActive
                        ? "border-[#B1FA63] scale-110"
                        : "border-[#B1FA63]/60 group-hover:scale-105"
                    }`}
                  />
                  {/* Inner Neon-Green Circle with Solid White Ring */}
                  <span
                    style={{
                      background:
                        "linear-gradient(180deg, #CBFF8C 0%, #B1FA63 55%, #8BE32E 100%)",
                      boxShadow: isActive
                        ? "0 0 22px rgba(177, 250, 99, 0.85), 0 4px 10px rgba(0,0,0,0.5)"
                        : "0 0 14px rgba(177, 250, 99, 0.5), 0 3px 8px rgba(0,0,0,0.45)",
                    }}
                    className={`w-[30px] h-[30px] rounded-full border-[2.5px] border-white flex items-center justify-center transition-transform duration-150 ${
                      isActive ? "scale-105" : ""
                    }`}
                  >
                    <GizmoSvgIcon type={handle.icon} />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Top-Left Floating Decorative Style Menus (36 Profiles) */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-2">
        {styleMenus.map((menu) => {
          const Icon = menu.icon;
          const isOpen = openMenu === menu.key;
          const currentLabel =
            menu.options.find((o) => o.id === menu.value)?.label || menu.value;

          return (
            <div key={menu.key} className="relative flex items-start gap-2">
              <button
                type="button"
                aria-label={menu.title}
                title={`${menu.title}: ${currentLabel}`}
                onClick={() => setOpenMenu(isOpen ? null : menu.key)}
                className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-all shadow-lg backdrop-blur-md ${
                  isOpen
                    ? "bg-[#FE7733] border-[#FE7733] text-white"
                    : "bg-[#171B24]/90 border-white/15 text-gray-200 hover:border-[#FE7733]/60 hover:text-white"
                }`}
              >
                <Icon size={19} />
              </button>

              {isOpen && (
                <div className="bg-[#171B24]/95 backdrop-blur-xl border border-white/15 rounded-xl p-3 shadow-2xl w-60 max-h-80 overflow-y-auto">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#B1FA63] mb-2 px-1">
                    {menu.title}
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {menu.options.map((opt) => {
                      const active = opt.id === menu.value;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            menu.onChange(opt.id);
                            setOpenMenu(null);
                          }}
                          className={`text-left px-2.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                            active
                              ? "bg-[#FE7733]/20 text-[#FE7733] border border-[#FE7733]/40"
                              : "text-gray-300 hover:bg-white/5"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#FE7733]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Top-Right Telemetry Readout Card */}
      <div className="hidden sm:block absolute top-4 right-4 z-10 w-64 bg-[#141821]/90 backdrop-blur-md border border-white/10 rounded-xl p-4 shadow-xl">
        <div className="flex items-center gap-2 text-xs font-bold text-[#B1FA63] mb-3">
          <Sparkles size={13} />
          <span>Model parameters</span>
        </div>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between text-gray-400">
            <span>Units</span>
            <span className="font-semibold text-white">
              {params.unit === "in" ? "inches" : "millimetres"}
            </span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>Material thickness</span>
            <span className="font-semibold text-white">{formatDim(params.T)}</span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>Model height</span>
            <span className="font-semibold text-white">
              {formatDim(params.totalHeightMm)}
            </span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>Model width</span>
            <span className="font-semibold text-white">
              {formatDim(params.totalWidthMm)}
            </span>
          </div>
          <div className="flex justify-between text-gray-400">
            <span>Model depth</span>
            <span className="font-semibold text-white">
              {formatDim(params.totalDepthMm)}
            </span>
          </div>
          <div className="pt-2 border-t border-white/10 flex justify-between text-gray-400">
            <span>Cut sheet (9 parts)</span>
            <span className="font-mono text-[11px] text-[#FE7733]">
              {Math.round(calcResult.sheet.width)}×{Math.round(calcResult.sheet.height)} mm
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Viewport Toolbar & Quick View Pills */}
      <div className="absolute bottom-4 inset-x-4 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#141821]/90 backdrop-blur-md border border-white/10 rounded-full px-2 py-1.5">
          <button
            type="button"
            onClick={() => onExplodedChange?.(0)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
              explodedPercent === 0
                ? "bg-[#FE7733] text-white"
                : "text-gray-300 hover:text-white"
            }`}
          >
            3D Assembled
          </button>
          <button
            type="button"
            onClick={() => onExplodedChange?.(50)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
              explodedPercent > 0 && explodedPercent < 100
                ? "bg-[#FE7733] text-white"
                : "text-gray-300 hover:text-white"
            }`}
          >
            Exploded
          </button>
          <button
            type="button"
            onClick={() => onExplodedChange?.(100)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors flex items-center gap-1 ${
              explodedPercent === 100
                ? "bg-[#B1FA63] text-[#111317]"
                : "text-gray-300 hover:text-white"
            }`}
          >
            <Layers size={11} />
            <span>1:1 Cut Sheet</span>
          </button>
        </div>

        <div className="hidden md:flex items-center gap-2 bg-[#141821]/85 backdrop-blur-md border border-white/10 rounded-full px-3.5 py-1.5 text-[11px] text-gray-400">
          <span>Rotate: left drag · Zoom: wheel · Pan: right drag</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {explodedPercent === 0 && (
            <button
              type="button"
              onClick={() => setShowHandles((v) => !v)}
              aria-label="Toggle 3D modifier handles"
              title="Show or hide interactive 3D modifier handles"
              className={`h-9 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md transition-colors ${
                showHandles
                  ? "bg-[#B1FA63]/20 border-[#B1FA63]/60 text-[#B1FA63]"
                  : "bg-[#141821]/90 border-white/10 text-gray-400 hover:text-white"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#B1FA63]" />
              <span className="hidden sm:inline">Modifiers</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            aria-label="Toggle auto-rotate"
            title="Auto-rotate 3D preview"
            className={`h-9 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md transition-colors ${
              autoRotate
                ? "bg-[#FE7733]/20 border-[#FE7733] text-[#FE7733]"
                : "bg-[#141821]/90 border-white/10 text-gray-300 hover:text-white"
            }`}
          >
            <Compass size={13} />
            <span className="hidden sm:inline">Orbit</span>
          </button>
          <button
            type="button"
            onClick={resetCamera}
            aria-label="Reset camera view"
            title="Reset camera view"
            className="h-9 px-3 rounded-full bg-[#141821]/90 backdrop-blur-md border border-white/10 text-gray-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
