"use client";

import React, {
  Component,
  ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  Html,
  OrbitControls,
} from "@react-three/drei";
import * as THREE from "three";
import {
  AlertTriangle,
  Boxes,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { StockItem, formatInr } from "@/data/mockData";

export interface ControlTowerBay {
  bayNumber: string;
  occupied: boolean;
  plate?: string;
  vehicleName?: string;
  stageId?: string;
  stageLabel?: string;
  technician?: string;
  elapsedMinutes?: number;
  isBottleneck?: boolean;
  faceIdVerified?: boolean;
}

export interface FactoryControlTowerProps {
  bays: ControlTowerBay[];
  stock: StockItem[];
  queueCount?: number;
  avgWaitMinutes?: number;
  demoActive?: boolean;
  demoPhaseIndex?: number;
  demoPhaseLabel?: string;
}

type LightingShiftMode = "night" | "day";

type CameraPresetId =
  | "overview"
  | "top"
  | "entry"
  | "bays"
  | "stockroom";

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "overview",
    label: "Overview",
    position: [12.8, 10.6, 15.2],
    target: [-0.4, 1.1, -0.8],
  },
  {
    id: "top",
    label: "Top View",
    position: [0.01, 24.5, 2.2],
    target: [0, 0, 0.8],
  },
  {
    id: "entry",
    label: "Entry Gate",
    position: [-12.2, 4.4, 13.8],
    target: [-4.5, 1.6, 5.2],
  },
  {
    id: "bays",
    label: "Wash Bays",
    position: [-0.8, 4.8, 5.2],
    target: [-0.8, 1.6, -2.6],
  },
  {
    id: "stockroom",
    label: "Stockroom",
    position: [15.4, 4.8, 4.8],
    target: [10.4, 1.3, -1.0],
  },
];

const BAY_X_POSITIONS: Record<string, number> = {
  "BAY 01": -8.2,
  "BAY 02": -3.2,
  "BAY 03": 1.8,
  "BAY 04": 6.8,
};

const BAY_SHORT_NUMBERS: Record<string, string> = {
  "BAY 01": "01",
  "BAY 02": "02",
  "BAY 03": "03",
  "BAY 04": "04",
};

const INDIAN_CAR_PAINTS: Record<string, string> = {
  "BAY 01": "#EEF2F7", // Pearl White
  "BAY 02": "#1D3B6E", // Deep Blue
  "BAY 03": "#3B4252", // Charcoal Grey
  "BAY 04": "#94A3B8", // Metallic Silver
};

// Interior bumper-to-bumper safety gap & vehicle dimensions
const CAR_LENGTH = 3.9;
const SAFE_GAP = 1.6;
const MIN_CENTER_SPACING = CAR_LENGTH + SAFE_GAP; // 5.5 units center-to-center

const WASH_MIST_OFFSETS: [number, number, number, number][] = [
  [-0.95, 0.72, -1.1, 0.0],
  [0.95, 0.86, -0.6, 0.9],
  [-0.88, 1.05, 0.35, 1.8],
  [0.9, 0.7, 0.95, 2.7],
  [0.0, 1.45, -0.35, 0.5],
  [-0.45, 1.32, 0.75, 1.4],
  [0.5, 1.25, -0.9, 2.3],
  [0.0, 0.92, 1.35, 3.2],
];

const EXTERIOR_BUILDINGS: {
  pos: [number, number, number];
  size: [number, number, number];
  color: string;
}[] = [
  { pos: [-18.5, 3.2, 19.2], size: [6.0, 6.4, 4.4], color: "#1B2332" },
  { pos: [-10.0, 2.4, 19.5], size: [5.5, 4.8, 4.2], color: "#171F2C" },
  { pos: [-1.5, 2.8, 19.6], size: [6.4, 5.6, 4.0], color: "#1E2738" },
  { pos: [7.2, 2.3, 19.4], size: [5.8, 4.6, 4.2], color: "#161E2B" },
  { pos: [17.8, 3.5, 19.2], size: [6.8, 7.0, 4.5], color: "#1B2332" },
  { pos: [-19.2, 4.2, -3.2], size: [5.2, 8.4, 6.5], color: "#18202E" },
  { pos: [-19.2, 3.1, 3.8], size: [5.0, 6.2, 5.4], color: "#1D2636" },
  { pos: [17.6, 4.6, -4.0], size: [5.4, 9.2, 6.8], color: "#18202E" },
  { pos: [17.6, 3.4, 3.2], size: [5.0, 6.8, 5.6], color: "#1C2534" },
];

class EnvironmentErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function getStageShortLabel(stageId?: string): string {
  switch (stageId) {
    case "washing_completed":
      return "WASHING";
    case "polishing":
      return "DETAILING";
    case "qc":
      return "QC CHECK";
    case "ready":
      return "READY";
    default:
      return "AI SCAN";
  }
}

function getStageColorHex(bay: ControlTowerBay): string {
  if (!bay.occupied) return "#64748B";
  if (bay.isBottleneck) return "#F59E0B";
  switch (bay.stageId) {
    case "washing_completed":
      return "#38BDF8";
    case "polishing":
    case "qc":
      return "#C8A97E";
    case "ready":
      return "#10B981";
    default:
      return "#38BDF8";
  }
}

/**
 * Guaranteed-Visible 3D CanvasTexture Signboard Mounted on the Top Roofline
 * Renders crisp "Z3 WASH FACTORY" text directly on a dark navy metallic board with sky-blue border trim.
 */
function RooftopBrandSign({
  position,
  isDay,
}: {
  position: [number, number, number];
  isDay: boolean;
}) {
  const brandTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle top & bottom sky-blue inner hairline
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.fillRect(40, 18, canvas.width - 80, 3);
      ctx.fillRect(40, canvas.height - 21, canvas.width - 80, 3);

      // Bold headline "Z3 WASH FACTORY"
      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 124px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Z3 WASH FACTORY", canvas.width / 2, canvas.height / 2 + 4);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, []);

  useEffect(() => {
    return () => {
      brandTexture.dispose();
    };
  }, [brandTexture]);

  return (
    <group position={position} rotation={[0, 0, 0]}>
      {/* Dark Navy Metallic Backing Board */}
      <mesh castShadow>
        <boxGeometry args={[13.8, 1.62, 0.26]} />
        <meshStandardMaterial
          color="#0f172a"
          metalness={0.7}
          roughness={0.28}
        />
      </mesh>

      {/* Subtle Glowing Sky-Blue Perimeter Border Trim */}
      <mesh position={[0, 0.81, 0.1]}>
        <boxGeometry args={[13.9, 0.08, 0.1]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={isDay ? 0.45 : 1.05}
        />
      </mesh>
      <mesh position={[0, -0.81, 0.1]}>
        <boxGeometry args={[13.9, 0.08, 0.1]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={isDay ? 0.45 : 1.05}
        />
      </mesh>
      <mesh position={[-6.91, 0, 0.1]}>
        <boxGeometry args={[0.08, 1.68, 0.1]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={isDay ? 0.45 : 1.05}
        />
      </mesh>
      <mesh position={[6.91, 0, 0.1]}>
        <boxGeometry args={[0.08, 1.68, 0.1]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={isDay ? 0.45 : 1.05}
        />
      </mesh>

      {/* Crisp Front-Facing Text Mesh Plane (Zero Z-Fighting) */}
      <mesh position={[0, 0, 0.15]}>
        <planeGeometry args={[13.2, 1.44]} />
        <meshStandardMaterial
          map={brandTexture}
          emissive="#ffffff"
          emissiveMap={brandTexture}
          emissiveIntensity={isDay ? 0.35 : 0.85}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Clean Architectural Bay Header Board Mounted Horizontally Along Upper Back-Wall Fascia
 * Displays: Bold Bay Number, Color-Coded Stage Badge, and Live Car Plate • Elapsed Time.
 */
function BackWallBayHeaderBoard({
  bay,
  position,
  isSelected,
  isHovered,
  isDay,
  onSelect,
  onHoverChange,
}: {
  bay: ControlTowerBay;
  position: [number, number, number];
  isSelected: boolean;
  isHovered: boolean;
  isDay: boolean;
  onSelect: () => void;
  onHoverChange: (hovered: boolean) => void;
}) {
  const accentHex = getStageColorHex(bay);
  const stageText = bay.occupied ? getStageShortLabel(bay.stageId) : "OPEN";
  const plateLine = bay.occupied
    ? `${bay.plate ?? "ASSIGNED"} • ${bay.elapsedMinutes ?? 1}m`
    : "BAY AVAILABLE";

  const boardTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 280;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Dark navy board surface
      ctx.fillStyle = isSelected ? "#162238" : "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle inner frame
      ctx.strokeStyle =
        isSelected || isHovered ? "#c8a97e" : "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

      // Top row left: Bold Bay Number
      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 78px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(bay.bayNumber, 46, 92);

      // Top row right: Color-coded Stage Badge
      const badgeW = 340;
      const badgeH = 74;
      const badgeX = canvas.width - badgeW - 42;
      const badgeY = 55;
      ctx.fillStyle = accentHex;
      ctx.fillRect(badgeX, badgeY, badgeW, badgeH);

      ctx.fillStyle = "#0b0d10";
      ctx.font = "800 40px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(stageText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 2);

      // Divider rule
      ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
      ctx.fillRect(46, 158, canvas.width - 92, 3);

      // Bottom row: Live Car Plate & Elapsed Time
      ctx.fillStyle = bay.occupied ? "#e2e8f0" : "#94a3b8";
      ctx.font = "700 50px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(plateLine, 46, 214);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, [
    bay.bayNumber,
    bay.occupied,
    accentHex,
    stageText,
    plateLine,
    isSelected,
    isHovered,
  ]);

  useEffect(() => {
    return () => {
      boardTexture.dispose();
    };
  }, [boardTexture]);

  const trimColor = isSelected || isHovered ? "#c8a97e" : accentHex;

  return (
    <group
      position={position}
      rotation={[0, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHoverChange(true);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
        onHoverChange(false);
      }}
    >
      {/* Solid Dark Backing Panel */}
      <mesh castShadow>
        <boxGeometry args={[4.15, 1.15, 0.2]} />
        <meshStandardMaterial
          color="#0f172a"
          metalness={0.65}
          roughness={0.32}
        />
      </mesh>

      {/* Subtle Color-Coded Accent Strip */}
      <mesh position={[0, 0.59, 0.06]}>
        <boxGeometry args={[4.18, 0.055, 0.1]} />
        <meshStandardMaterial
          color={trimColor}
          emissive={trimColor}
          emissiveIntensity={isDay ? 0.45 : 0.95}
        />
      </mesh>

      {/* High-Contrast Front Face */}
      <mesh position={[0, 0, 0.12]}>
        <planeGeometry args={[3.95, 1.04]} />
        <meshStandardMaterial
          map={boardTexture}
          emissive="#ffffff"
          emissiveMap={boardTexture}
          emissiveIntensity={isDay ? 0.35 : 0.8}
          roughness={0.28}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function SculptedVehicle({
  position = [0, 0, 0],
  rotationY = 0,
  paintColor,
  stageId,
  lightingMode = "night",
  braking = false,
  brakeStateRef,
}: {
  position?: [number, number, number];
  rotationY?: number;
  paintColor: string;
  stageId?: string;
  lightingMode?: LightingShiftMode;
  braking?: boolean;
  brakeStateRef?: React.MutableRefObject<boolean>;
}) {
  const headlightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const leftBrakeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightBrakeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const centerBrakeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (headlightMatRef.current) {
      const baseIntensity = lightingMode === "day" ? 0.35 : 0.95;
      headlightMatRef.current.emissiveIntensity =
        stageId === "ready"
          ? baseIntensity + 0.3 + Math.sin(state.clock.elapsedTime * 2.6) * 0.4
          : baseIntensity;
    }

    const isBraking = braking || Boolean(brakeStateRef?.current);
    const brakeIntensity = isBraking ? 2.2 : lightingMode === "day" ? 0.35 : 0.8;
    const centerIntensity = isBraking ? 2.2 : lightingMode === "day" ? 0.2 : 0.45;

    if (leftBrakeMatRef.current) {
      leftBrakeMatRef.current.emissiveIntensity = brakeIntensity;
    }
    if (rightBrakeMatRef.current) {
      rightBrakeMatRef.current.emissiveIntensity = brakeIntensity;
    }
    if (centerBrakeMatRef.current) {
      centerBrakeMatRef.current.emissiveIntensity = centerIntensity;
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main Chassis */}
      <mesh position={[0, 0.44, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[1.82, 0.44, 3.86]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.55}
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Sloped Hood */}
      <mesh
        position={[0, 0.62, -1.25]}
        rotation={[0.13, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1.72, 0.16, 1.25]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.55}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Rear Deck */}
      <mesh
        position={[0, 0.66, 1.52]}
        rotation={[-0.08, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1.7, 0.14, 0.78]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.55}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Cabin Roof */}
      <mesh position={[0, 1.06, 0.12]} castShadow>
        <boxGeometry args={[1.44, 0.12, 1.55]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.6}
          roughness={0.16}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Smoked Cabin Core */}
      <mesh position={[0, 0.85, 0.12]} castShadow>
        <boxGeometry args={[1.48, 0.36, 1.75]} />
        <meshPhysicalMaterial
          color="#090D16"
          metalness={0.35}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>

      {/* Sloped Front & Rear Windshields */}
      <mesh position={[0, 0.86, -0.82]} rotation={[-0.64, 0, 0]} castShadow>
        <boxGeometry args={[1.42, 0.04, 0.78]} />
        <meshPhysicalMaterial
          color="#0B1322"
          metalness={0.45}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>
      <mesh position={[0, 0.86, 1.08]} rotation={[0.58, 0, 0]} castShadow>
        <boxGeometry args={[1.42, 0.04, 0.76]} />
        <meshPhysicalMaterial
          color="#0B1322"
          metalness={0.45}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>

      {/* Grille */}
      <mesh position={[0, 0.34, -1.91]}>
        <boxGeometry args={[1.3, 0.2, 0.06]} />
        <meshStandardMaterial color="#090B10" roughness={0.6} metalness={0.4} />
      </mesh>

      {/* Side Mirrors */}
      {[-0.96, 0.96].map((mx, i) => (
        <mesh key={i} position={[mx, 0.73, -0.62]}>
          <boxGeometry args={[0.16, 0.09, 0.14]} />
          <meshPhysicalMaterial
            color={paintColor}
            clearcoat={1}
            clearcoatRoughness={0.12}
          />
        </mesh>
      ))}

      {/* Dual LED Headlights */}
      {[-0.64, 0.64].map((hx, i) => (
        <mesh key={i} position={[hx, 0.48, -1.9]}>
          <boxGeometry args={[0.36, 0.08, 0.05]} />
          <meshStandardMaterial
            ref={i === 0 ? headlightMatRef : undefined}
            color="#F8FAFC"
            emissive="#FEF3C7"
            emissiveIntensity={lightingMode === "day" ? 0.35 : 0.95}
          />
        </mesh>
      ))}

      {/* Dual Glowing Red Brake / Tail Lights + High-Mount Brake Strip */}
      <mesh position={[-0.64, 0.52, 1.98]}>
        <boxGeometry args={[0.42, 0.1, 0.045]} />
        <meshStandardMaterial
          ref={leftBrakeMatRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.8}
        />
      </mesh>
      <mesh position={[0.64, 0.52, 1.98]}>
        <boxGeometry args={[0.42, 0.1, 0.045]} />
        <meshStandardMaterial
          ref={rightBrakeMatRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.8}
        />
      </mesh>
      <mesh position={[0, 0.52, 1.98]}>
        <boxGeometry args={[0.8, 0.045, 0.035]} />
        <meshStandardMaterial
          ref={centerBrakeMatRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Wheel Arches, Tires & Metallic Alloy Rims */}
      {[
        [-0.91, 0.28, -1.24, -1],
        [0.91, 0.28, -1.24, 1],
        [-0.91, 0.28, 1.24, -1],
        [0.91, 0.28, 1.24, 1],
      ].map(([wx, wy, wz, side], idx) => (
        <group key={idx} position={[wx, wy, wz]}>
          <mesh
            position={[-side * 0.04, 0.09, 0]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry
              args={[0.35, 0.35, 0.12, 18, 1, false, 0, Math.PI]}
            />
            <meshStandardMaterial color="#090B10" roughness={0.85} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.22, 18]} />
            <meshStandardMaterial
              color="#0B0D10"
              roughness={0.85}
              metalness={0.15}
            />
          </mesh>
          <mesh
            position={[side * 0.08, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.17, 0.17, 0.08, 14]} />
            <meshStandardMaterial
              color="#CBD5E1"
              metalness={0.9}
              roughness={0.18}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Stylized Articulated Human Figure (Male / Female)
 * Features speed-matched walking gait + 2-second inspection pauses at bay/stockroom waypoints.
 */
function ArticulatedHuman({
  gender = "male",
  uniformColor = "#1E3A8A",
  vestColor = "#D97706",
  skinColor = "#D6B49A",
  hairColor = "#1C1917",
  mode = "idle",
  initialPos = [0, 0, 0],
  waypoints,
  walkSpeed = 1.4,
  phaseOffset = 0,
  facingAngle = 0,
  heldTool = "none",
}: {
  gender?: "male" | "female";
  uniformColor?: string;
  vestColor?: string | null;
  skinColor?: string;
  hairColor?: string;
  mode?: "walk" | "polish" | "hose" | "idle";
  initialPos?: [number, number, number];
  waypoints?: [number, number][];
  walkSpeed?: number;
  phaseOffset?: number;
  facingAngle?: number;
  heldTool?: "none" | "buffer" | "spray" | "hose";
}) {
  const rootRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const wpIndexRef = useRef<number>(1);
  const pauseTimerRef = useRef<number>(0);
  const stridePhaseRef = useRef<number>(phaseOffset);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime + phaseOffset;

    if (mode === "walk" && rootRef.current && waypoints && waypoints.length >= 2) {
      if (pauseTimerRef.current > 0) {
        pauseTimerRef.current = Math.max(0, pauseTimerRef.current - delta);
        if (leftLegRef.current)
          leftLegRef.current.rotation.x = THREE.MathUtils.damp(
            leftLegRef.current.rotation.x,
            0,
            8,
            delta
          );
        if (rightLegRef.current)
          rightLegRef.current.rotation.x = THREE.MathUtils.damp(
            rightLegRef.current.rotation.x,
            0,
            8,
            delta
          );
        if (leftArmRef.current)
          leftArmRef.current.rotation.x = THREE.MathUtils.damp(
            leftArmRef.current.rotation.x,
            -0.18,
            6,
            delta
          );
        if (rightArmRef.current)
          rightArmRef.current.rotation.x = THREE.MathUtils.damp(
            rightArmRef.current.rotation.x,
            -0.75 + Math.sin(t * 2.8) * 0.12,
            6,
            delta
          );
        if (torsoRef.current) {
          torsoRef.current.position.y = THREE.MathUtils.damp(
            torsoRef.current.position.y,
            0,
            8,
            delta
          );
          torsoRef.current.rotation.y = Math.sin(t * 1.9) * 0.25;
        }
        return;
      }

      const targetPt = waypoints[wpIndexRef.current % waypoints.length];
      const dx = targetPt[0] - rootRef.current.position.x;
      const dz = targetPt[1] - rootRef.current.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.16) {
        wpIndexRef.current = (wpIndexRef.current + 1) % waypoints.length;
        pauseTimerRef.current = 2.0;
      } else {
        const step = Math.min(dist, walkSpeed * delta);
        const actualSpeed = delta > 0 ? step / delta : walkSpeed;
        rootRef.current.position.x += (dx / dist) * step;
        rootRef.current.position.z += (dz / dist) * step;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - rootRef.current.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rootRef.current.rotation.y += diff * Math.min(1, delta * 7);

        stridePhaseRef.current += actualSpeed * delta * 4.2;
        const swing = Math.sin(stridePhaseRef.current) * 0.52;
        if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.72;
        if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.72;
        if (torsoRef.current) {
          torsoRef.current.rotation.y = THREE.MathUtils.damp(
            torsoRef.current.rotation.y,
            0,
            6,
            delta
          );
          torsoRef.current.position.y =
            Math.abs(Math.sin(stridePhaseRef.current)) * 0.028;
        }
      }
    } else if (mode === "polish") {
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = -0.85 + Math.sin(t * 3.8) * 0.25;
        rightArmRef.current.rotation.z = Math.cos(t * 3.8) * 0.22;
      }
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x = -0.45 + Math.cos(t * 2.5) * 0.12;
      }
      if (torsoRef.current) {
        torsoRef.current.rotation.y = Math.sin(t * 1.9) * 0.18;
      }
    } else if (mode === "hose") {
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = -0.95 + Math.sin(t * 2.2) * 0.16;
        rightArmRef.current.rotation.y = Math.sin(t * 1.5) * 0.25;
      }
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x = -0.65;
      }
      if (torsoRef.current) {
        torsoRef.current.rotation.y = Math.sin(t * 1.4) * 0.22;
      }
    } else if (torsoRef.current) {
      torsoRef.current.position.y = Math.sin(t * 1.8) * 0.015;
    }
  });

  const shoulderWidth = gender === "female" ? 0.34 : 0.4;
  const torsoWidth = gender === "female" ? 0.32 : 0.38;

  return (
    <group
      ref={rootRef}
      position={initialPos}
      rotation={[0, facingAngle, 0]}
    >
      <group ref={leftLegRef} position={[-0.09, 0.7, 0]}>
        <mesh position={[0, -0.35, 0]} castShadow>
          <boxGeometry args={[0.13, 0.7, 0.14]} />
          <meshStandardMaterial color="#172554" roughness={0.75} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.09, 0.7, 0]}>
        <mesh position={[0, -0.35, 0]} castShadow>
          <boxGeometry args={[0.13, 0.7, 0.14]} />
          <meshStandardMaterial color="#172554" roughness={0.75} />
        </mesh>
      </group>

      <group ref={torsoRef}>
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[torsoWidth, 0.54, 0.22]} />
          <meshStandardMaterial color={uniformColor} roughness={0.65} />
        </mesh>
        {vestColor && (
          <mesh position={[0, 1.0, 0]}>
            <boxGeometry args={[torsoWidth + 0.02, 0.35, 0.24]} />
            <meshStandardMaterial
              color={vestColor}
              emissive={vestColor}
              emissiveIntensity={0.14}
              roughness={0.5}
            />
          </mesh>
        )}

        <group ref={leftArmRef} position={[-shoulderWidth * 0.58, 1.22, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.1, 0.44, 0.11]} />
            <meshStandardMaterial color={uniformColor} roughness={0.7} />
          </mesh>
        </group>

        <group ref={rightArmRef} position={[shoulderWidth * 0.58, 1.22, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.1, 0.44, 0.11]} />
            <meshStandardMaterial color={uniformColor} roughness={0.7} />
          </mesh>
          {heldTool === "buffer" && (
            <group position={[0, -0.44, 0.14]}>
              <mesh>
                <boxGeometry args={[0.12, 0.1, 0.22]} />
                <meshStandardMaterial color="#C8A97E" metalness={0.5} />
              </mesh>
              <mesh
                position={[0, -0.02, 0.14]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.11, 0.11, 0.05, 12]} />
                <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
              </mesh>
            </group>
          )}
          {heldTool === "spray" && (
            <mesh position={[0, -0.42, 0.1]}>
              <cylinderGeometry args={[0.04, 0.05, 0.16, 10]} />
              <meshStandardMaterial color="#38BDF8" roughness={0.35} />
            </mesh>
          )}
          {heldTool === "hose" && (
            <mesh position={[0, -0.42, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.36, 8]} />
              <meshStandardMaterial color="#DC2626" metalness={0.5} />
            </mesh>
          )}
        </group>

        <mesh position={[0, 1.43, 0]} castShadow>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshStandardMaterial color={skinColor} roughness={0.65} />
        </mesh>
        {gender === "female" ? (
          <>
            <mesh position={[0, 1.5, -0.03]}>
              <sphereGeometry args={[0.145, 12, 12]} />
              <meshStandardMaterial color={hairColor} roughness={0.75} />
            </mesh>
            <mesh position={[0, 1.42, -0.15]}>
              <sphereGeometry args={[0.08, 10, 10]} />
              <meshStandardMaterial color={hairColor} roughness={0.75} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 1.52, 0]}>
            <cylinderGeometry args={[0.145, 0.145, 0.07, 14]} />
            <meshStandardMaterial color="#0F172A" roughness={0.5} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/**
 * Exterior Street, Sidewalks, Streetlights, City Buildings, Yielding Traffic & Pedestrians
 * STRICTLY OUTSIDE the factory perimeter walls (Z > +6.0 or outside X: [-12.5, +12.5]).
 */
function ExteriorEnvironment({
  lightingMode,
  entryTurnBlockingRef,
}: {
  lightingMode: LightingShiftMode;
  entryTurnBlockingRef: React.MutableRefObject<boolean>;
}) {
  const car1Ref = useRef<THREE.Group>(null);
  const car2Ref = useRef<THREE.Group>(null);
  const car3Ref = useRef<THREE.Group>(null);

  const car1SpeedRef = useRef<number>(5.0);
  const car2SpeedRef = useRef<number>(5.6);
  const car3SpeedRef = useRef<number>(4.8);

  const car1BrakeRef = useRef<boolean>(false);
  const car2BrakeRef = useRef<boolean>(false);
  const car3BrakeRef = useRef<boolean>(false);

  const LANE_WRAP = 52;
  const HALF_LANE = 26;
  const EXTERIOR_SAFE_GAP = 7.4;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const gateBusy = entryTurnBlockingRef.current;

    // Inner lane (Z = 10.0) drives right-to-left (-X) past Entry Gate (X = -6.5)
    if (car1Ref.current && car3Ref.current) {
      const x1 = car1Ref.current.position.x;
      const x3 = car3Ref.current.position.x;

      // Wrapped distance ahead along -X direction
      const dist1To3 = (x1 - x3 + LANE_WRAP) % LANE_WRAP;
      const dist3To1 = (x3 - x1 + LANE_WRAP) % LANE_WRAP;

      const yieldGate1 = gateBusy && x1 > -4.2 && x1 < 1.8;
      const yieldGate3 = gateBusy && x3 > -4.2 && x3 < 1.8;

      const mustStop1 =
        yieldGate1 || (dist1To3 > 0.1 && dist1To3 < EXTERIOR_SAFE_GAP);
      const mustStop3 =
        yieldGate3 || (dist3To1 > 0.1 && dist3To1 < EXTERIOR_SAFE_GAP);

      car1SpeedRef.current = THREE.MathUtils.damp(
        car1SpeedRef.current,
        mustStop1 ? 0 : 5.0,
        5.5,
        dt
      );
      car3SpeedRef.current = THREE.MathUtils.damp(
        car3SpeedRef.current,
        mustStop3 ? 0 : 4.8,
        5.5,
        dt
      );

      car1BrakeRef.current = mustStop1 || car1SpeedRef.current < 1.2;
      car3BrakeRef.current = mustStop3 || car3SpeedRef.current < 1.2;

      car1Ref.current.position.x -= car1SpeedRef.current * dt;
      if (car1Ref.current.position.x < -HALF_LANE)
        car1Ref.current.position.x = HALF_LANE;

      car3Ref.current.position.x -= car3SpeedRef.current * dt;
      if (car3Ref.current.position.x < -HALF_LANE)
        car3Ref.current.position.x = HALF_LANE;
    }

    // Outer lane (Z = 13.1) drives left-to-right (+X) and yields safely if turn-in blocks lane
    if (car2Ref.current) {
      const x2 = car2Ref.current.position.x;
      const yieldGate2 = gateBusy && x2 < -8.5 && x2 > -14.2;
      car2SpeedRef.current = THREE.MathUtils.damp(
        car2SpeedRef.current,
        yieldGate2 ? 0 : 5.6,
        5.5,
        dt
      );
      car2BrakeRef.current = yieldGate2 || car2SpeedRef.current < 1.2;
      car2Ref.current.position.x += car2SpeedRef.current * dt;
      if (car2Ref.current.position.x > HALF_LANE)
        car2Ref.current.position.x = -HALF_LANE;
    }
  });

  const isDay = lightingMode === "day";

  return (
    <group>
      {/* Exterior Ground Apron */}
      <mesh position={[0, -0.2, 13.5]} receiveShadow>
        <boxGeometry args={[56, 0.36, 18]} />
        <meshStandardMaterial
          color={isDay ? "#334155" : "#111622"}
          roughness={0.85}
        />
      </mesh>

      {/* Exterior Sidewalk Outside Front Fence */}
      <mesh position={[0, 0.04, 7.2]} receiveShadow>
        <boxGeometry args={[52, 0.08, 2.4]} />
        <meshStandardMaterial
          color={isDay ? "#64748B" : "#273040"}
          roughness={0.82}
        />
      </mesh>
      <mesh position={[0, 0.05, 8.38]}>
        <boxGeometry args={[52, 0.1, 0.12]} />
        <meshStandardMaterial color="#475569" roughness={0.75} />
      </mesh>

      {/* Exterior Asphalt Road (Strictly Outside) */}
      <mesh position={[0, 0.01, 11.6]} receiveShadow>
        <boxGeometry args={[52, 0.02, 6.4]} />
        <meshStandardMaterial
          color={isDay ? "#1E293B" : "#141820"}
          roughness={0.88}
        />
      </mesh>
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh key={i} position={[-22.5 + i * 3.5, 0.024, 11.6]}>
          <boxGeometry args={[1.6, 0.008, 0.12]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 0.024, 8.6]}>
        <boxGeometry args={[52, 0.008, 0.1]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.024, 14.6]}>
        <boxGeometry args={[52, 0.008, 0.1]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
      </mesh>

      {/* Driveway Apron Connecting Road to Entry Gate */}
      <mesh position={[-6.5, 0.045, 7.2]} receiveShadow>
        <boxGeometry args={[4.4, 0.07, 2.5]} />
        <meshStandardMaterial color="#1D2432" roughness={0.6} />
      </mesh>

      {/* Streetlights */}
      {[-16.0, -1.5, 8.0, 17.0].map((lx, idx) => (
        <group key={idx} position={[lx, 0.08, 7.9]}>
          <mesh position={[0, 2.3, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 4.6, 10]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.75}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 4.55, 0.55]}>
            <boxGeometry args={[0.14, 0.1, 1.2]} />
            <meshStandardMaterial color="#334155" metalness={0.75} />
          </mesh>
          <mesh position={[0, 4.48, 0.95]}>
            <boxGeometry args={[0.24, 0.06, 0.36]} />
            <meshStandardMaterial
              color="#FEF3C7"
              emissive="#FDE68A"
              emissiveIntensity={isDay ? 0.2 : 1.5}
            />
          </mesh>
        </group>
      ))}

      {/* Surrounding Low-Poly City Buildings (Strictly Outside) */}
      {EXTERIOR_BUILDINGS.map((b, i) => (
        <group key={i} position={b.pos}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial
              color={isDay ? "#475569" : b.color}
              roughness={0.78}
            />
          </mesh>
          {[0.3, 0.65].map((ratio, wIdx) => (
            <mesh
              key={wIdx}
              position={[0, b.size[1] * (ratio - 0.5), -b.size[2] / 2 - 0.02]}
            >
              <boxGeometry args={[b.size[0] * 0.72, 0.28, 0.04]} />
              <meshStandardMaterial
                color={wIdx === 0 ? "#FDE68A" : "#93C5FD"}
                emissive={wIdx === 0 ? "#F59E0B" : "#3B82F6"}
                emissiveIntensity={isDay ? 0.1 : 0.45}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3 Passing Exterior Cars with Yielding & Brake Light Logic */}
      <group ref={car1Ref} position={[12, 0.02, 10.0]}>
        <SculptedVehicle
          rotationY={Math.PI / 2}
          paintColor="#1D3B6E"
          lightingMode={lightingMode}
          brakeStateRef={car1BrakeRef}
        />
      </group>
      <group ref={car2Ref} position={[-16, 0.02, 13.1]}>
        <SculptedVehicle
          rotationY={-Math.PI / 2}
          paintColor="#94A3B8"
          lightingMode={lightingMode}
          brakeStateRef={car2BrakeRef}
        />
      </group>
      <group ref={car3Ref} position={[22, 0.02, 10.0]}>
        <SculptedVehicle
          rotationY={Math.PI / 2}
          paintColor="#EEF2F7"
          lightingMode={lightingMode}
          brakeStateRef={car3BrakeRef}
        />
      </group>

      {/* 4 Exterior Sidewalk Pedestrians */}
      <ArticulatedHuman
        gender="female"
        uniformColor="#334155"
        vestColor={null}
        hairColor="#27272A"
        mode="walk"
        initialPos={[-18, 0.08, 7.2]}
        waypoints={[
          [-18, 7.2],
          [-10.2, 7.2],
        ]}
        walkSpeed={1.15}
        phaseOffset={0}
      />
      <ArticulatedHuman
        gender="male"
        uniformColor="#1E293B"
        vestColor={null}
        mode="walk"
        initialPos={[-2, 0.08, 7.4]}
        waypoints={[
          [-3.2, 7.4],
          [14, 7.4],
        ]}
        walkSpeed={1.3}
        phaseOffset={1.2}
      />
      <ArticulatedHuman
        gender="female"
        uniformColor="#0F766E"
        vestColor={null}
        hairColor="#3F2E21"
        mode="walk"
        initialPos={[15, 0.08, 7.1]}
        waypoints={[
          [16, 7.1],
          [-2, 7.1],
        ]}
        walkSpeed={1.05}
        phaseOffset={2.4}
      />
      <ArticulatedHuman
        gender="male"
        uniformColor="#374151"
        vestColor={null}
        mode="walk"
        initialPos={[-12, 0.08, 7.5]}
        waypoints={[
          [-12, 7.5],
          [-21, 7.5],
        ]}
        walkSpeed={1.1}
        phaseOffset={0.6}
      />
    </group>
  );
}

/**
 * Factory Perimeter Walls & Security Fence Separating Compound From Exterior Road
 */
function FactoryPerimeter() {
  return (
    <group>
      <mesh position={[-12.5, 0.45, -1.25]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.9, 14.5]} />
        <meshStandardMaterial color="#1E2532" roughness={0.65} />
      </mesh>
      <mesh position={[-12.5, 1.45, -1.25]}>
        <boxGeometry args={[0.08, 1.1, 14.5]} />
        <meshStandardMaterial
          color="#334155"
          transparent
          opacity={0.45}
          metalness={0.7}
        />
      </mesh>

      <mesh position={[12.5, 0.45, -1.25]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.9, 14.5]} />
        <meshStandardMaterial color="#1E2532" roughness={0.65} />
      </mesh>
      <mesh position={[12.5, 1.45, -1.25]}>
        <boxGeometry args={[0.08, 1.1, 14.5]} />
        <meshStandardMaterial
          color="#334155"
          transparent
          opacity={0.45}
          metalness={0.7}
        />
      </mesh>

      <mesh position={[-10.65, 0.45, 6.0]} castShadow receiveShadow>
        <boxGeometry args={[3.7, 0.9, 0.28]} />
        <meshStandardMaterial color="#1E2532" roughness={0.65} />
      </mesh>
      <mesh position={[-10.65, 1.35, 6.0]}>
        <boxGeometry args={[3.7, 0.9, 0.08]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.4} />
      </mesh>

      <mesh position={[4.15, 0.45, 6.0]} castShadow receiveShadow>
        <boxGeometry args={[16.7, 0.9, 0.28]} />
        <meshStandardMaterial color="#1E2532" roughness={0.65} />
      </mesh>
      {[-3.5, -1.0, 1.5, 4.0, 6.5, 9.0, 11.5].map((px, i) => (
        <mesh key={i} position={[px, 1.35, 6.0]} castShadow>
          <boxGeometry args={[0.12, 0.95, 0.14]} />
          <meshStandardMaterial color="#475569" metalness={0.8} />
        </mesh>
      ))}
      <mesh position={[4.15, 1.78, 6.0]}>
        <boxGeometry args={[16.7, 0.08, 0.1]} />
        <meshStandardMaterial color="#C8A97E" metalness={0.85} roughness={0.25} />
      </mesh>
    </group>
  );
}

/**
 * Entry Gate + Interior Queue Controller
 * Enforces SAFE_GAP = 1.6 units against Bay 01 wash car and illuminates red brake lights at HOLD/WAIT line.
 */
function EntryGateSystem({
  demoActive,
  demoPhaseIndex,
  queueCount,
  avgWaitMinutes,
  lightingMode,
  isHovered,
  onHoverChange,
  onSelectEntryGate,
  bay1Occupied,
  bay1WorldZRef,
  entryTurnBlockingRef,
}: {
  demoActive?: boolean;
  demoPhaseIndex?: number;
  queueCount: number;
  avgWaitMinutes: number;
  lightingMode: LightingShiftMode;
  isHovered: boolean;
  onHoverChange: (hovered: boolean) => void;
  onSelectEntryGate: () => void;
  bay1Occupied: boolean;
  bay1WorldZRef: React.MutableRefObject<number>;
  entryTurnBlockingRef: React.MutableRefObject<boolean>;
}) {
  const approachCarRef = useRef<THREE.Group>(null);
  const barrierArmRef = useRef<THREE.Group>(null);
  const scanPulseMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const badgeRef = useRef<THREE.Group>(null);
  const entryBrakeRef = useRef<boolean>(false);

  const carWorldXRef = useRef<number>(-6.5);
  const carWorldZRef = useRef<number>(9.2);
  const phaseTimerRef = useRef<number>(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    phaseTimerRef.current = (phaseTimerRef.current + dt) % 14;

    const holdLineZ = 2.4; // Right at painted STOP / WAIT HERE line before Bay 01
    const bay1Z = bay1WorldZRef.current;

    // Determine desired target Z & X for the incoming queue car
    let targetX = -6.5;
    let targetZ = 9.2;

    if (demoActive && demoPhaseIndex === 1) {
      targetX = -6.5;
      targetZ = 6.9;
    } else if (phaseTimerRef.current < 2.2) {
      // Approach Entry Gate from exterior turn-in
      targetX = -6.5;
      targetZ = 7.2;
    } else if (phaseTimerRef.current < 4.5) {
      // Hold at ANPR scanner & wait for boom barrier
      targetX = -6.5;
      targetZ = 7.0;
    } else if (phaseTimerRef.current < 10.8) {
      // Drive inside compound toward Bay 01 approach HOLD / WAIT line
      targetX = -8.2;
      // Strict interior collision check: maintain SAFE_GAP (MIN_CENTER_SPACING = 5.5) behind Bay 01 car
      const bay1Blocking =
        bay1Occupied && bay1Z > holdLineZ - MIN_CENTER_SPACING;
      targetZ = bay1Blocking ? holdLineZ : 1.0;
    } else {
      // Cycle next incoming car from exterior turn-in lane
      carWorldXRef.current = -6.5;
      carWorldZRef.current = 9.6;
      targetX = -6.5;
      targetZ = 9.6;
    }

    const prevZ = carWorldZRef.current;
    // Clamp Z so bumper-to-bumper gap with Bay 01 never drops below SAFE_GAP = 1.6
    const safeMinZ = bay1Occupied ? bay1Z + MIN_CENTER_SPACING : -1.0;
    const clampedTargetZ = Math.max(targetZ, safeMinZ);

    carWorldZRef.current = THREE.MathUtils.damp(
      carWorldZRef.current,
      clampedTargetZ,
      3.8,
      dt
    );
    carWorldXRef.current = THREE.MathUtils.damp(
      carWorldXRef.current,
      carWorldZRef.current < 5.2 ? targetX : -6.5,
      3.6,
      dt
    );

    const speedZ = Math.abs(carWorldZRef.current - prevZ) / Math.max(dt, 0.001);
    const isStoppedOrWaiting = speedZ < 0.45;
    entryBrakeRef.current = isStoppedOrWaiting;

    // Signal exterior traffic when this car is turning in / waiting at the gate
    entryTurnBlockingRef.current =
      carWorldZRef.current > 5.3 && carWorldZRef.current < 10.6;

    if (approachCarRef.current) {
      approachCarRef.current.position.x = carWorldXRef.current;
      approachCarRef.current.position.z = carWorldZRef.current;
      // Subtle steering yaw while shifting from gate X=-6.5 to Bay 01 lane X=-8.2
      const dxToLane = targetX - carWorldXRef.current;
      const steerYaw =
        carWorldZRef.current < 5.2 && Math.abs(dxToLane) > 0.1
          ? THREE.MathUtils.clamp(-dxToLane * 0.25, -0.35, 0.35)
          : 0;
      approachCarRef.current.rotation.y = THREE.MathUtils.damp(
        approachCarRef.current.rotation.y,
        steerYaw,
        6,
        dt
      );
    }

    const carNearGate =
      carWorldZRef.current < 7.6 && carWorldZRef.current > 4.2;
    if (barrierArmRef.current) {
      const desiredAngle = carNearGate ? 1.18 : 0;
      barrierArmRef.current.rotation.z = THREE.MathUtils.damp(
        barrierArmRef.current.rotation.z,
        desiredAngle,
        5.5,
        dt
      );
    }

    if (scanPulseMatRef.current) {
      const pulse = carNearGate
        ? 0.25 + Math.abs(Math.sin(t * 5.0)) * 0.35
        : 0.08;
      scanPulseMatRef.current.opacity = pulse;
      scanPulseMatRef.current.emissiveIntensity = carNearGate ? 1.5 : 0.5;
    }

    if (badgeRef.current) {
      badgeRef.current.position.y = 4.45 + Math.sin(t * 2.2) * 0.06;
    }
  });

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelectEntryGate();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHoverChange(true);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
        onHoverChange(false);
      }}
    >
      {/* Security Guard Booth */}
      <group position={[-9.5, 0, 5.45]}>
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 2.3, 1.6]} />
          <meshStandardMaterial color="#1E2532" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 2.35, 0]}>
          <boxGeometry args={[1.7, 0.14, 1.8]} />
          <meshStandardMaterial color="#C8A97E" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0.45, 1.45, 0.35]}>
          <boxGeometry args={[0.68, 0.85, 0.95]} />
          <meshPhysicalMaterial color="#0F172A" clearcoat={1} roughness={0.1} />
        </mesh>
        <pointLight position={[0, 1.7, 0]} intensity={0.6} distance={4} color="#FDE68A" />
      </group>

      {/* Boom Barrier Pedestal & Arm */}
      <group position={[-8.35, 0, 5.35]}>
        <mesh position={[0, 0.52, 0]} castShadow>
          <boxGeometry args={[0.38, 1.04, 0.38]} />
          <meshStandardMaterial color="#D4A72C" roughness={0.45} metalness={0.3} />
        </mesh>
        <group ref={barrierArmRef} position={[0.1, 0.88, 0]}>
          {[0, 1, 2, 3, 4, 5].map((seg) => (
            <mesh key={seg} position={[0.35 + seg * 0.55, 0, 0]} castShadow>
              <boxGeometry args={[0.52, 0.08, 0.08]} />
              <meshStandardMaterial
                color={seg % 2 === 0 ? "#DC2626" : "#F8FAFC"}
                roughness={0.4}
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* ANPR License-Plate Scanner Arch */}
      <group position={[-6.5, 0, 6.0]}>
        <mesh position={[-2.05, 1.9, 0]} castShadow>
          <boxGeometry args={[0.26, 3.8, 0.26]} />
          <meshStandardMaterial color="#1E2532" metalness={0.8} roughness={0.38} />
        </mesh>
        <mesh position={[2.05, 1.9, 0]} castShadow>
          <boxGeometry args={[0.26, 3.8, 0.26]} />
          <meshStandardMaterial color="#1E2532" metalness={0.8} roughness={0.38} />
        </mesh>
        <mesh position={[0, 3.82, 0]} castShadow>
          <boxGeometry args={[4.4, 0.36, 0.4]} />
          <meshStandardMaterial color="#151B26" metalness={0.8} roughness={0.38} />
        </mesh>

        {/* Gate Hover Rim Outline */}
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[4.2, 0.015, 0.14]} />
          <meshStandardMaterial
            color={isHovered ? "#38BDF8" : "#1E293B"}
            emissive={isHovered ? "#38BDF8" : "#000000"}
            emissiveIntensity={isHovered ? 1.2 : 0}
          />
        </mesh>

        {/* Glowing ANPR Camera Lens */}
        <mesh position={[0, 3.55, 0.22]}>
          <boxGeometry args={[0.52, 0.22, 0.32]} />
          <meshStandardMaterial color="#090D16" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 3.55, 0.39]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.05, 16]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={1.8}
          />
        </mesh>

        {/* ANPR Scan Sheet */}
        <mesh position={[0, 1.85, 0]}>
          <boxGeometry args={[3.6, 3.3, 0.04]} />
          <meshStandardMaterial
            ref={scanPulseMatRef}
            color="#38BDF8"
            emissive="#0EA5E9"
            emissiveIntensity={0.8}
            transparent
            opacity={0.14}
            depthWrite={false}
          />
        </mesh>

        {/* Live Queue & Wait Readout Pill Above ANPR Gate */}
        <group ref={badgeRef} position={[0, 4.45, 0]}>
          <Html center distanceFactor={16}>
            <div
              className={`pointer-events-none inline-flex items-center gap-2 whitespace-nowrap border px-2.5 py-0.5 font-mono text-[8px] font-bold tracking-wider uppercase backdrop-blur-md transition-colors ${
                isHovered
                  ? "border-cyan-300 bg-[#0B0D10]/95 text-cyan-200"
                  : "border-cyan-400/50 bg-[#0B0D10]/85 text-cyan-300"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <span>
                ANPR GATE • QUEUE: {queueCount} • AVG WAIT: {avgWaitMinutes}m
              </span>
            </div>
          </Html>
        </group>
      </group>

      {/* Incoming Queued Vehicle (Strictly Enforcing SAFE_GAP & Brake Lights) */}
      <group ref={approachCarRef} position={[-6.5, 0, 9.2]}>
        <SculptedVehicle
          paintColor="#EEF2F7"
          stageId="checked_in"
          lightingMode={lightingMode}
          brakeStateRef={entryBrakeRef}
        />
      </group>
    </group>
  );
}

/**
 * BAY 01: Yellow & Blue Automatic Gantry Car Wash Machine
 * Top-Mounted Bay Header + Wet Sheen + Puddle Ripples + Proximity-Triggered Brushes & Sprays
 */
function AutomaticCarWashBay({
  bay,
  bx,
  isSelected,
  isHovered,
  lightingMode,
  onHoverChange,
  onSelectBay,
  bay1WorldZRef,
}: {
  bay: ControlTowerBay;
  bx: number;
  isSelected: boolean;
  isHovered: boolean;
  lightingMode: LightingShiftMode;
  onHoverChange: (hovered: boolean) => void;
  onSelectBay: (bayNumber: string) => void;
  bay1WorldZRef: React.MutableRefObject<number>;
}) {
  const carRef = useRef<THREE.Group>(null);
  const leftBrushRef = useRef<THREE.Mesh>(null);
  const rightBrushRef = useRef<THREE.Mesh>(null);
  const topBrushRef = useRef<THREE.Mesh>(null);
  const mistGroupRef = useRef<THREE.Group>(null);
  const rippleGroupRef = useRef<THREE.Group>(null);
  const ripple1Ref = useRef<THREE.Mesh>(null);
  const ripple2Ref = useRef<THREE.Mesh>(null);
  const brushSpeedRef = useRef<number>(0);
  const bay1BrakeRef = useRef<boolean>(false);

  const gantryLocalZ = -0.35;
  const bayOriginZ = -2.6;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    let carLocalZ = -999;
    let isBraking = false;

    if (bay.occupied && carRef.current) {
      const cycle = t % 12;
      if (cycle < 2.0) {
        carLocalZ = 1.75; // Staged neatly at bay front before gantry
        isBraking = true;
      } else if (cycle < 4.5) {
        carLocalZ = THREE.MathUtils.lerp(1.75, -0.35, (cycle - 2.0) / 2.5);
      } else if (cycle < 8.0) {
        carLocalZ = -0.35; // Centered inside automatic wash tunnel
        isBraking = true;
      } else if (cycle < 10.2) {
        carLocalZ = THREE.MathUtils.lerp(-0.35, -2.5, (cycle - 8.0) / 2.2);
      } else {
        carLocalZ = -2.5; // Cleared wash zone inside bay rear
        isBraking = true;
      }
      carRef.current.position.z = carLocalZ;
      bay1WorldZRef.current = bayOriginZ + carLocalZ;
    } else {
      bay1WorldZRef.current = -999;
    }

    bay1BrakeRef.current = isBraking;

    const inWashZone =
      bay.occupied && Math.abs(carLocalZ - gantryLocalZ) < 1.85;

    brushSpeedRef.current = THREE.MathUtils.damp(
      brushSpeedRef.current,
      inWashZone ? 7.5 : 0,
      4.5,
      delta
    );

    if (leftBrushRef.current) {
      leftBrushRef.current.rotation.y += brushSpeedRef.current * delta;
    }
    if (rightBrushRef.current) {
      rightBrushRef.current.rotation.y -= brushSpeedRef.current * delta;
    }
    if (topBrushRef.current) {
      topBrushRef.current.rotation.x += brushSpeedRef.current * delta;
    }

    const sprayActive = brushSpeedRef.current > 0.6;

    if (mistGroupRef.current) {
      mistGroupRef.current.visible = sprayActive;
      if (sprayActive) {
        mistGroupRef.current.children.forEach((child, idx) => {
          const [, baseY, , phase] = WASH_MIST_OFFSETS[idx];
          child.position.y = baseY + Math.sin(t * 3.0 + phase) * 0.16;
        });
      }
    }

    if (rippleGroupRef.current) {
      rippleGroupRef.current.visible = sprayActive;
      if (sprayActive) {
        const r1 = (t * 0.85) % 1;
        const r2 = (t * 0.85 + 0.5) % 1;
        if (ripple1Ref.current) {
          const s1 = 0.4 + r1 * 1.35;
          ripple1Ref.current.scale.set(s1, s1, 1);
          const m1 = ripple1Ref.current.material as THREE.MeshBasicMaterial;
          m1.opacity = (1 - r1) * 0.36;
        }
        if (ripple2Ref.current) {
          const s2 = 0.4 + r2 * 1.35;
          ripple2Ref.current.scale.set(s2, s2, 1);
          const m2 = ripple2Ref.current.material as THREE.MeshBasicMaterial;
          m2.opacity = (1 - r2) * 0.36;
        }
      }
    }
  });

  const borderColor = isSelected
    ? "#C8A97E"
    : isHovered
      ? "#7DD3FC"
      : "#38BDF8";

  return (
    <group
      position={[bx, 0, bayOriginZ]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBay(bay.bayNumber);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHoverChange(true);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
        onHoverChange(false);
      }}
    >
      {/* Wet Blue-Slate Epoxy Pad */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.024, 6.8]} />
        <meshStandardMaterial
          color={isSelected ? "#1C2E45" : isHovered ? "#16263A" : "#111c2b"}
          roughness={0.12}
          metalness={0.42}
        />
      </mesh>
      <mesh position={[-2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.016, 6.8]} />
        <meshStandardMaterial
          color={borderColor}
          emissive={isHovered || isSelected ? borderColor : "#000000"}
          emissiveIntensity={isHovered || isSelected ? 0.9 : 0}
        />
      </mesh>
      <mesh position={[2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.016, 6.8]} />
        <meshStandardMaterial
          color={borderColor}
          emissive={isHovered || isSelected ? borderColor : "#000000"}
          emissiveIntensity={isHovered || isSelected ? 0.9 : 0}
        />
      </mesh>

      {/* Painted Yellow "STOP / WAIT HERE" Line Right Before Wash Tunnel */}
      <mesh position={[0, 0.026, 3.85]}>
        <boxGeometry args={[3.9, 0.012, 0.16]} />
        <meshStandardMaterial color="#EAB308" roughness={0.45} />
      </mesh>
      <Html
        position={[0, 0.032, 4.18]}
        transform
        rotation={[-Math.PI / 2, 0, 0]}
        distanceFactor={12}
      >
        <div className="pointer-events-none select-none whitespace-nowrap font-mono text-[8px] font-bold tracking-[0.2em] text-amber-400/90 uppercase">
          STOP / WAIT HERE
        </div>
      </Html>

      {/* Animated Translucent Puddle Ripples */}
      <group
        ref={rippleGroupRef}
        position={[0, 0.028, gantryLocalZ]}
        visible={false}
      >
        <mesh ref={ripple1Ref} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 0.98, 28]} />
          <meshBasicMaterial
            color="#BAE6FD"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={ripple2Ref} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 0.98, 28]} />
          <meshBasicMaterial
            color="#7DD3FC"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Painted Floor Number */}
      <Html
        position={[0, 0.03, 2.95]}
        transform
        rotation={[-Math.PI / 2, 0, 0]}
        distanceFactor={12}
      >
        <div className="pointer-events-none select-none font-display text-2xl font-extrabold tracking-widest text-[#38BDF8]/65">
          {BAY_SHORT_NUMBERS[bay.bayNumber]}
        </div>
      </Html>

      {/* Yellow & Blue Automatic Gantry Car Wash Machine */}
      <group position={[0, 0, gantryLocalZ]}>
        {[-1.78, 1.78].map((px, i) => (
          <group key={i} position={[px, 0, 0]}>
            <mesh position={[0, 1.55, 0]} castShadow>
              <boxGeometry args={[0.42, 3.1, 1.15]} />
              <meshStandardMaterial
                color="#EAB308"
                roughness={0.35}
                metalness={0.45}
              />
            </mesh>
            <mesh position={[i === 0 ? -0.22 : 0.22, 1.55, 0]}>
              <boxGeometry args={[0.06, 2.4, 0.85]} />
              <meshStandardMaterial
                color="#1D4ED8"
                roughness={0.32}
                metalness={0.5}
              />
            </mesh>
          </group>
        ))}

        <mesh position={[0, 3.12, 0]} castShadow>
          <boxGeometry args={[4.05, 0.48, 1.2]} />
          <meshStandardMaterial
            color="#1D4ED8"
            roughness={0.35}
            metalness={0.55}
          />
        </mesh>
        <mesh position={[0, 3.38, 0.52]}>
          <boxGeometry args={[3.9, 0.16, 0.22]} />
          <meshStandardMaterial color="#EAB308" roughness={0.35} />
        </mesh>

        {[-0.45, 0.45].map((nz, idx) => (
          <mesh key={idx} position={[0, 2.72, nz]}>
            <boxGeometry args={[2.9, 0.06, 0.06]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        ))}

        <mesh ref={leftBrushRef} position={[-1.16, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.95, 14]} />
          <meshStandardMaterial color="#2563EB" roughness={0.75} />
        </mesh>
        <mesh ref={rightBrushRef} position={[1.16, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.95, 14]} />
          <meshStandardMaterial color="#2563EB" roughness={0.75} />
        </mesh>
        <mesh
          ref={topBrushRef}
          position={[0, 2.02, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.36, 0.36, 2.15, 14]} />
          <meshStandardMaterial color="#EAB308" roughness={0.75} />
        </mesh>

        <group ref={mistGroupRef} visible={false}>
          {WASH_MIST_OFFSETS.map(([mx, my, mz], idx) => (
            <mesh key={idx} position={[mx, my, mz]}>
              <sphereGeometry args={[0.11, 10, 10]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#BAE6FD" : "#FFFFFF"}
                transparent
                opacity={0.55}
                roughness={0.3}
              />
            </mesh>
          ))}
        </group>

        <pointLight
          position={[0, 2.7, 0]}
          intensity={lightingMode === "day" ? 0.65 : 1.45}
          distance={6.5}
          color="#E0F2FE"
        />
      </group>

      {bay.occupied && (
        <group ref={carRef} position={[0, 0, 1.75]}>
          <SculptedVehicle
            paintColor={INDIAN_CAR_PAINTS["BAY 01"]}
            stageId={bay.stageId}
            lightingMode={lightingMode}
            brakeStateRef={bay1BrakeRef}
          />
        </group>
      )}
    </group>
  );
}

/**
 * BAY 02 & BAY 03: Red Overhead Curved Service Equipment Canopy Bays
 */
function RedServiceCanopyBay({
  bay,
  bx,
  isSelected,
  isHovered,
  hasHoseWorker,
  lightingMode,
  onHoverChange,
  onSelectBay,
}: {
  bay: ControlTowerBay;
  bx: number;
  isSelected: boolean;
  isHovered: boolean;
  hasHoseWorker?: boolean;
  lightingMode: LightingShiftMode;
  onHoverChange: (hovered: boolean) => void;
  onSelectBay: (bayNumber: string) => void;
}) {
  const paintColor = INDIAN_CAR_PAINTS[bay.bayNumber] ?? "#1D3B6E";
  const borderColor = isSelected
    ? "#C8A97E"
    : isHovered
      ? "#F87171"
      : "#DC2626";

  return (
    <group
      position={[bx, 0, -2.6]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBay(bay.bayNumber);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHoverChange(true);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
        onHoverChange(false);
      }}
    >
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.024, 6.8]} />
        <meshStandardMaterial
          color={isSelected ? "#243044" : isHovered ? "#1B2537" : "#151D2B"}
          roughness={0.32}
          metalness={0.32}
        />
      </mesh>
      <mesh position={[-2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.016, 6.8]} />
        <meshStandardMaterial
          color={borderColor}
          emissive={isHovered || isSelected ? borderColor : "#000000"}
          emissiveIntensity={isHovered || isSelected ? 0.9 : 0}
        />
      </mesh>
      <mesh position={[2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.016, 6.8]} />
        <meshStandardMaterial
          color={borderColor}
          emissive={isHovered || isSelected ? borderColor : "#000000"}
          emissiveIntensity={isHovered || isSelected ? 0.9 : 0}
        />
      </mesh>

      <Html
        position={[0, 0.03, 2.95]}
        transform
        rotation={[-Math.PI / 2, 0, 0]}
        distanceFactor={12}
      >
        <div className="pointer-events-none select-none font-display text-2xl font-extrabold tracking-widest text-[#94A3B8]/55">
          {BAY_SHORT_NUMBERS[bay.bayNumber]}
        </div>
      </Html>

      <group position={[0, 0, -0.2]}>
        {[-1.85, 1.85].map((cx, idx) => (
          <group key={idx} position={[cx, 0, 0]}>
            <mesh position={[0, 1.8, -1.6]} castShadow>
              <boxGeometry args={[0.22, 3.6, 0.34]} />
              <meshStandardMaterial
                color="#B91C1C"
                roughness={0.32}
                metalness={0.65}
              />
            </mesh>
            <mesh position={[0, 1.8, 1.6]} castShadow>
              <boxGeometry args={[0.22, 3.6, 0.34]} />
              <meshStandardMaterial
                color="#B91C1C"
                roughness={0.32}
                metalness={0.65}
              />
            </mesh>
            <mesh position={[0, 0.75, 0]} castShadow>
              <boxGeometry args={[0.38, 1.5, 0.65]} />
              <meshStandardMaterial
                color="#1E293B"
                roughness={0.45}
                metalness={0.6}
              />
            </mesh>
          </group>
        ))}

        <mesh position={[-0.95, 3.68, 0]} rotation={[0, 0, 0.14]} castShadow>
          <boxGeometry args={[2.15, 0.16, 4.2]} />
          <meshStandardMaterial
            color="#DC2626"
            roughness={0.28}
            metalness={0.62}
          />
        </mesh>
        <mesh position={[0.95, 3.68, 0]} rotation={[0, 0, -0.14]} castShadow>
          <boxGeometry args={[2.15, 0.16, 4.2]} />
          <meshStandardMaterial
            color="#DC2626"
            roughness={0.28}
            metalness={0.62}
          />
        </mesh>

        <mesh position={[0, 3.55, 0]}>
          <boxGeometry args={[2.8, 0.06, 0.14]} />
          <meshStandardMaterial
            color={bay.isBottleneck ? "#F59E0B" : "#C8A97E"}
            emissive={bay.isBottleneck ? "#F59E0B" : "#C8A97E"}
            emissiveIntensity={bay.occupied ? 1.2 : 0.25}
          />
        </mesh>

        {[-1.35, 1.35].map((hx, idx) => (
          <group key={idx} position={[hx, 0, 0.25]}>
            <mesh position={[0, 2.75, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1.5, 8]} />
              <meshStandardMaterial color="#0F172A" roughness={0.7} />
            </mesh>
            <mesh
              position={[idx === 0 ? 0.14 : -0.14, 1.9, 0.1]}
              rotation={[0, 0, idx === 0 ? 0.35 : -0.35]}
            >
              <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} />
              <meshStandardMaterial color="#111827" roughness={0.7} />
            </mesh>
          </group>
        ))}

        {bay.occupied && (
          <pointLight
            position={[0, 3.2, 0]}
            intensity={lightingMode === "day" ? 0.7 : 1.45}
            distance={6.5}
            color="#FFF3D6"
          />
        )}
      </group>

      {bay.occupied && (
        <SculptedVehicle
          position={[0, 0, 0.1]}
          paintColor={paintColor}
          stageId={bay.stageId}
          lightingMode={lightingMode}
          braking
        />
      )}

      {bay.occupied && hasHoseWorker && (
        <ArticulatedHuman
          gender="male"
          uniformColor="#1E3A8A"
          vestColor="#D97706"
          mode="hose"
          initialPos={[-1.48, 0, 0.35]}
          facingAngle={Math.PI / 2}
          heldTool="hose"
        />
      )}
    </group>
  );
}

/**
 * BAY 04: Detailing & Paint/Polish Bay
 * Top-Mounted Bay Header + Partial Industrial Wall + Hazard Stripes + Chemical Rack + Tool Cart
 */
function DetailingPolishBay({
  bay,
  bx,
  isSelected,
  isHovered,
  lightingMode,
  onHoverChange,
  onSelectBay,
}: {
  bay: ControlTowerBay;
  bx: number;
  isSelected: boolean;
  isHovered: boolean;
  lightingMode: LightingShiftMode;
  onHoverChange: (hovered: boolean) => void;
  onSelectBay: (bayNumber: string) => void;
}) {
  const qcRingRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (qcRingRef.current) {
      qcRingRef.current.emissiveIntensity =
        0.95 + Math.sin(state.clock.elapsedTime * 2.8) * 0.35;
    }
  });

  return (
    <group
      position={[bx, 0, -2.6]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBay(bay.bayNumber);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHoverChange(true);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
        onHoverChange(false);
      }}
    >
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.024, 6.8]} />
        <meshStandardMaterial
          color={isSelected ? "#243044" : isHovered ? "#1D273A" : "#161E2D"}
          roughness={0.3}
          metalness={0.35}
        />
      </mesh>

      {(isHovered || isSelected) && (
        <mesh position={[0, 0.027, 3.34]}>
          <boxGeometry args={[4.3, 0.016, 0.1]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={1.1}
          />
        </mesh>
      )}

      {/* Yellow & Black Hazard Safety Floor Border Stripes */}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} position={[-2.14, 0.025, -2.9 + i * 0.65]}>
          <boxGeometry args={[0.12, 0.012, 0.42]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? "#EAB308" : "#0B0D10"}
            roughness={0.5}
          />
        </mesh>
      ))}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} position={[2.14, 0.025, -2.9 + i * 0.65]}>
          <boxGeometry args={[0.12, 0.012, 0.42]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? "#EAB308" : "#0B0D10"}
            roughness={0.5}
          />
        </mesh>
      ))}

      {bay.stageId === "ready" && (
        <mesh position={[0, 0.028, 3.35]}>
          <boxGeometry args={[4.0, 0.02, 0.12]} />
          <meshStandardMaterial
            color="#10B981"
            emissive="#10B981"
            emissiveIntensity={1.4}
          />
        </mesh>
      )}

      <Html
        position={[0, 0.03, 2.95]}
        transform
        rotation={[-Math.PI / 2, 0, 0]}
        distanceFactor={12}
      >
        <div className="pointer-events-none select-none font-display text-2xl font-extrabold tracking-widest text-[#C8A97E]/70">
          04
        </div>
      </Html>

      {/* Light-Industrial Partition Wall */}
      <mesh position={[2.18, 1.55, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.1, 5.6]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.25} />
      </mesh>
      <mesh position={[2.1, 2.65, -0.3]}>
        <boxGeometry args={[0.04, 0.25, 5.4]} />
        <meshStandardMaterial
          color="#FEF3C7"
          emissive="#FDE68A"
          emissiveIntensity={0.85}
        />
      </mesh>

      <mesh position={[0, 3.25, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.15, 0.05, 12, 36]} />
        <meshStandardMaterial
          ref={qcRingRef}
          color="#FEF3C7"
          emissive="#FDE68A"
          emissiveIntensity={1.1}
        />
      </mesh>
      <pointLight
        position={[0, 3.1, 0.1]}
        intensity={lightingMode === "day" ? 0.9 : 1.75}
        distance={7.5}
        color="#FFFBEB"
      />

      {/* Chemical / Bottle Storage Rack */}
      <group position={[1.76, 0, -1.65]}>
        <mesh position={[0, 0.95, 0]} castShadow>
          <boxGeometry args={[0.45, 1.9, 1.4]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.6} />
        </mesh>
        {[
          [-0.45, 1.15, "#38BDF8"],
          [-0.22, 1.15, "#F59E0B"],
          [0.0, 1.15, "#10B981"],
          [0.24, 1.15, "#EF4444"],
          [0.46, 1.15, "#C8A97E"],
          [-0.36, 1.65, "#A855F7"],
          [0.02, 1.65, "#38BDF8"],
          [0.36, 1.65, "#F97316"],
        ].map(([bz, by, col], i) => (
          <mesh key={i} position={[-0.08, by as number, bz as number]}>
            <cylinderGeometry args={[0.055, 0.06, 0.24, 10]} />
            <meshStandardMaterial color={col as string} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Rolling Tool Cart */}
      <group position={[1.62, 0, 1.15]}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[0.52, 0.85, 0.82]} />
          <meshStandardMaterial color="#B91C1C" roughness={0.4} metalness={0.55} />
        </mesh>
        <mesh position={[0, 0.99, 0]}>
          <boxGeometry args={[0.54, 0.05, 0.84]} />
          <meshStandardMaterial color="#0F172A" roughness={0.5} />
        </mesh>
      </group>

      {bay.occupied && (
        <SculptedVehicle
          position={[0, 0, 0.1]}
          paintColor={INDIAN_CAR_PAINTS["BAY 04"]}
          stageId={bay.stageId}
          lightingMode={lightingMode}
          braking
        />
      )}

      {bay.occupied && (
        <>
          <ArticulatedHuman
            gender="female"
            uniformColor="#1E293B"
            vestColor="#C8A97E"
            hairColor="#1C1917"
            mode="polish"
            initialPos={[-1.42, 0, -0.45]}
            facingAngle={Math.PI / 2}
            heldTool="buffer"
            phaseOffset={0.3}
          />
          <ArticulatedHuman
            gender="male"
            uniformColor="#1E3A8A"
            vestColor="#D97706"
            mode="polish"
            initialPos={[1.38, 0, 0.45]}
            facingAngle={-Math.PI / 2}
            heldTool="spray"
            phaseOffset={1.6}
          />
        </>
      )}
    </group>
  );
}

interface StockExecutiveMeta {
  avgDailyBurnPct: number;
  costPerWashInr: number;
  expectedPct: number;
  recommendedQty: string;
  restockCostInr: number;
}

function getStockExecutiveMetrics(item: StockItem): StockExecutiveMeta {
  const lower = item.name.toLowerCase();
  if (lower.includes("snow")) {
    return {
      avgDailyBurnPct: 11,
      costPerWashInr: 18,
      expectedPct: 60,
      recommendedQty: "2 × 20L Jerrycans",
      restockCostInr: 3800,
    };
  }
  if (lower.includes("shampoo")) {
    return {
      avgDailyBurnPct: 13,
      costPerWashInr: 14,
      expectedPct: 58,
      recommendedQty: "2 × 20L Jerrycans",
      restockCostInr: 3200,
    };
  }
  if (lower.includes("ceramic")) {
    return {
      avgDailyBurnPct: 5.5,
      costPerWashInr: 220,
      expectedPct: 32,
      recommendedQty: "15 Ceramic Coat Kits",
      restockCostInr: 11250,
    };
  }
  return {
    avgDailyBurnPct: 8,
    costPerWashInr: 12,
    expectedPct: 65,
    recommendedQty: "20 Microfiber Packs",
    restockCostInr: 2400,
  };
}

/**
 * Translucent 20L Industrial Chemical Jerrycan with Live Liquid Level Scaling
 */
function ChemicalJerrycan({
  position,
  liquidColor,
  emissiveColor,
  percent,
}: {
  position: [number, number, number];
  liquidColor: string;
  emissiveColor: string;
  percent: number;
}) {
  const clampedPct = Math.max(4, Math.min(100, percent));
  const maxLiquidHeight = 0.44;
  const liquidHeight = (clampedPct / 100) * maxLiquidHeight;
  const liquidCenterY = 0.04 + liquidHeight / 2;

  return (
    <group position={position}>
      {/* Internal Colored Chemical Liquid Mesh Scaling Live With Stock Percentage */}
      <mesh position={[0, liquidCenterY, 0]}>
        <boxGeometry args={[0.31, liquidHeight, 0.25]} />
        <meshStandardMaterial
          color={liquidColor}
          emissive={emissiveColor}
          emissiveIntensity={0.28}
          roughness={0.25}
        />
      </mesh>

      {/* Translucent 20L HDPE Jerrycan Shell */}
      <mesh position={[0, 0.27, 0]} castShadow>
        <boxGeometry args={[0.36, 0.52, 0.3]} />
        <meshPhysicalMaterial
          color="#E2E8F0"
          transparent
          opacity={0.34}
          roughness={0.14}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>

      {/* Molded Top Handle Bar */}
      <mesh position={[0, 0.54, -0.05]}>
        <boxGeometry args={[0.2, 0.06, 0.08]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.4} />
      </mesh>

      {/* Threaded Cap */}
      <mesh position={[0, 0.56, 0.08]}>
        <cylinderGeometry args={[0.045, 0.05, 0.06, 12]} />
        <meshStandardMaterial color={liquidColor} roughness={0.35} />
      </mesh>
    </group>
  );
}

/**
 * Stockroom Shelves + Showroom Pickup Desk
 */
function StockroomAndShowroom({
  stock,
  stockOpen,
  isStockHovered,
  onStockHoverChange,
  onSelectStockroom,
}: {
  stock: StockItem[];
  stockOpen: boolean;
  isStockHovered: boolean;
  onStockHoverChange: (hovered: boolean) => void;
  onSelectStockroom: () => void;
}) {
  const ceramicGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  const snowItem = stock.find((s) => s.name.toLowerCase().includes("snow"));
  const shampooItem = stock.find((s) =>
    s.name.toLowerCase().includes("shampoo")
  );
  const ceramicItem = stock.find((s) =>
    s.name.toLowerCase().includes("ceramic")
  );
  const microItem = stock.find((s) =>
    s.name.toLowerCase().includes("microfiber")
  );

  const snowPct = snowItem?.percent ?? 68;
  const shampooPct = shampooItem?.percent ?? 42;
  const ceramicPct = ceramicItem?.percent ?? 16;
  const ceramicLow = ceramicPct < (ceramicItem?.reorderThreshold ?? 20);
  const lowStockCount = stock.filter(
    (s) => s.percent < s.reorderThreshold
  ).length;

  useFrame((state) => {
    if (ceramicGlowRef.current && ceramicLow) {
      ceramicGlowRef.current.emissiveIntensity =
        0.55 + Math.sin(state.clock.elapsedTime * 4.2) * 0.45;
    }
  });

  return (
    <group>
      {/* Stockroom Corner */}
      <group
        position={[10.8, 0, -4.2]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectStockroom();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
          onStockHoverChange(true);
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
          onStockHoverChange(false);
        }}
      >
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[2.9, 0.028, 4.4]} />
          <meshStandardMaterial
            color={
              stockOpen ? "#233044" : isStockHovered ? "#1C283B" : "#151D2B"
            }
            roughness={0.4}
            metalness={0.3}
          />
        </mesh>

        <mesh position={[-1.42, 0.028, 0]}>
          <boxGeometry args={[0.07, 0.016, 4.4]} />
          <meshStandardMaterial
            color={stockOpen || isStockHovered ? "#C8A97E" : "#334155"}
            emissive={stockOpen || isStockHovered ? "#C8A97E" : "#000000"}
            emissiveIntensity={stockOpen || isStockHovered ? 1.0 : 0}
          />
        </mesh>

        {/* Industrial Shelving Frame */}
        {[
          [-0.7, 1.5, -1.5],
          [0.7, 1.5, -1.5],
          [-0.7, 1.5, 1.5],
          [0.7, 1.5, 1.5],
        ].map(([sx, sy, sz], i) => (
          <mesh key={i} position={[sx, sy, sz]} castShadow>
            <boxGeometry args={[0.1, 3.0, 0.1]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.8}
              roughness={0.35}
            />
          </mesh>
        ))}

        {/* 3 Shelf Tiers */}
        {[0.55, 1.45, 2.35].map((shelfY) => (
          <mesh key={shelfY} position={[0, shelfY, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.08, 3.1]} />
            <meshStandardMaterial
              color="#1E293B"
              metalness={0.65}
              roughness={0.5}
            />
          </mesh>
        ))}

        {/* LOWER RACK (y = 0.59): Stacked Folded Bundles for Microfiber Packs */}
        {[-0.95, 0.0, 0.95].map((bz, bIdx) => (
          <group key={bIdx} position={[0, 0.59, bz]}>
            {[
              [0.06, "#38BDF8"],
              [0.18, "#475569"],
              [0.3, "#94A3B8"],
              [0.42, "#C8A97E"],
            ].map(([by, col], lIdx) => (
              <mesh key={lIdx} position={[0, by as number, 0]} castShadow>
                <boxGeometry args={[0.72, 0.1, 0.62]} />
                <meshStandardMaterial color={col as string} roughness={0.85} />
              </mesh>
            ))}
            {/* Bundle Wrapper Strap */}
            <mesh position={[0, 0.24, 0]}>
              <boxGeometry args={[0.74, 0.48, 0.1]} />
              <meshStandardMaterial color="#0F172A" roughness={0.5} />
            </mesh>
          </group>
        ))}

        {/* MIDDLE RACK (y = 1.49): Translucent 20L Chemical Jerrycans (Snow Foam & pH Shampoo) */}
        <ChemicalJerrycan
          position={[0, 1.49, -1.05]}
          liquidColor="#38BDF8"
          emissiveColor="#0284C7"
          percent={snowPct}
        />
        <ChemicalJerrycan
          position={[0, 1.49, -0.45]}
          liquidColor="#38BDF8"
          emissiveColor="#0284C7"
          percent={snowPct}
        />
        <ChemicalJerrycan
          position={[0, 1.49, 0.45]}
          liquidColor="#F59E0B"
          emissiveColor="#D97706"
          percent={shampooPct}
        />
        <ChemicalJerrycan
          position={[0, 1.49, 1.05]}
          liquidColor="#F59E0B"
          emissiveColor="#D97706"
          percent={shampooPct}
        />

        {/* UPPER RACK (y = 2.39): Sealed Rectangular Kits for Ceramic Coat Kits */}
        {[-0.85, 0.05, 0.92].map((kz, kIdx) => (
          <group key={kIdx} position={[0, 2.39, kz]}>
            {/* Subtle Pulsing Red Emissive Outline Frame when percent < 20 */}
            {ceramicLow && (
              <mesh position={[0, 0.2, 0]}>
                <boxGeometry args={[0.8, 0.42, 0.62]} />
                <meshStandardMaterial
                  ref={kIdx === 0 ? ceramicGlowRef : undefined}
                  color="#EF4444"
                  emissive="#EF4444"
                  emissiveIntensity={0.85}
                  transparent
                  opacity={0.32}
                />
              </mesh>
            )}
            <mesh position={[0, 0.2, 0]} castShadow>
              <boxGeometry args={[0.72, 0.34, 0.54]} />
              <meshPhysicalMaterial
                color="#0F172A"
                clearcoat={1}
                roughness={0.25}
                metalness={0.45}
              />
            </mesh>
            {/* Champagne-Gold Tamper Seal Tape */}
            <mesh position={[0, 0.375, 0]}>
              <boxGeometry args={[0.73, 0.02, 0.14]} />
              <meshStandardMaterial
                color="#C8A97E"
                metalness={0.8}
                roughness={0.25}
              />
            </mesh>
          </group>
        ))}

        {/* Crisp Front Shelf Labels Facing Interior Floor (-X) */}
        <Html position={[-0.78, 2.36, 0.05]} center distanceFactor={14}>
          <div className="pointer-events-none whitespace-nowrap border border-[#2A2E35] bg-[#0B0D10]/90 px-1.5 py-0.5 font-mono text-[7px] font-bold tracking-wider text-[#F5F5F7] uppercase">
            CERAMIC KITS · {ceramicPct}%
          </div>
        </Html>
        <Html position={[-0.78, 1.46, -0.75]} center distanceFactor={14}>
          <div className="pointer-events-none whitespace-nowrap border border-cyan-500/40 bg-[#0B0D10]/90 px-1.5 py-0.5 font-mono text-[7px] font-bold tracking-wider text-cyan-300 uppercase">
            SNOW FOAM 20L · {snowPct}%
          </div>
        </Html>
        <Html position={[-0.78, 1.46, 0.75]} center distanceFactor={14}>
          <div className="pointer-events-none whitespace-nowrap border border-amber-500/40 bg-[#0B0D10]/90 px-1.5 py-0.5 font-mono text-[7px] font-bold tracking-wider text-amber-300 uppercase">
            pH SHAMPOO 20L · {shampooPct}%
          </div>
        </Html>
        <Html position={[-0.78, 0.56, 0.0]} center distanceFactor={14}>
          <div className="pointer-events-none whitespace-nowrap border border-[#2A2E35] bg-[#0B0D10]/90 px-1.5 py-0.5 font-mono text-[7px] font-bold tracking-wider text-[#C8A97E] uppercase">
            MICROFIBER PACKS · {microItem?.percent ?? 74}%
          </div>
        </Html>

        {/* Compact Status Header Above Rack */}
        <Html position={[0, 3.38, 0]} center distanceFactor={16}>
          <div
            className={`pointer-events-none inline-flex items-center gap-1.5 whitespace-nowrap border px-2.5 py-1 font-mono text-[8px] font-bold tracking-wider uppercase backdrop-blur-md transition-colors ${
              stockOpen
                ? "border-[#C8A97E] bg-[#0B0D10]/95 text-[#C8A97E]"
                : isStockHovered
                  ? "border-[#C8A97E]/80 bg-[#0B0D10]/90 text-[#F5F5F7]"
                  : lowStockCount > 0
                    ? "border-rose-500/70 bg-[#0B0D10]/90 text-rose-300"
                    : "border-[#2A2E35] bg-[#0B0D10]/90 text-[#F5F5F7]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                lowStockCount > 0
                  ? "bg-rose-500 animate-pulse"
                  : "bg-emerald-400"
              }`}
            />
            <span>
              {lowStockCount > 0
                ? `STOCKROOM • ${lowStockCount} REORDER`
                : "STOCKROOM • OPTIMAL"}
            </span>
          </div>
        </Html>
      </group>

      {/* Showroom & Number Plate Pickup Desk */}
      <group position={[10.4, 0, 2.4]}>
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.028, 4.0]} />
          <meshStandardMaterial color="#18202E" roughness={0.25} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.1, 1.1, 2.5]} />
          <meshPhysicalMaterial color="#111827" clearcoat={1} roughness={0.2} />
        </mesh>
        <mesh position={[-0.56, 0.55, 0]}>
          <boxGeometry args={[0.04, 0.9, 2.4]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh position={[-0.1, 1.32, -0.35]}>
          <boxGeometry args={[0.08, 0.36, 0.62]} />
          <meshStandardMaterial
            color="#0F172A"
            emissive="#38BDF8"
            emissiveIntensity={0.45}
          />
        </mesh>
        <pointLight position={[-0.8, 2.6, 0]} intensity={0.9} distance={5} color="#FFF3D6" />
        <Html position={[0, 2.1, 0]} center distanceFactor={16}>
          <div className="pointer-events-none whitespace-nowrap border border-[#C8A97E]/60 bg-[#0B0D10]/90 px-2.5 py-0.5 font-mono text-[8px] font-bold tracking-wider text-[#C8A97E] uppercase">
            SHOWROOM · PLATE PICKUP
          </div>
        </Html>

        <ArticulatedHuman
          gender="female"
          uniformColor="#111827"
          vestColor="#C8A97E"
          hairColor="#1C1917"
          mode="idle"
          initialPos={[0.92, 0, -0.25]}
          facingAngle={-Math.PI / 2}
        />
        <ArticulatedHuman
          gender="male"
          uniformColor="#1E3A8A"
          vestColor="#D97706"
          mode="idle"
          initialPos={[-0.4, 0, -4.6]}
          facingAngle={Math.PI}
        />
      </group>
    </group>
  );
}

/**
 * Subtle Painted Interior Floor Lane Markings & Direction Arrows
 */
function InteriorFloorLaneMarkings() {
  return (
    <group position={[0, 0.02, 0]}>
      {/* Main interior transfer lane guide strip from Entry Gate to Wash/Service bays */}
      <mesh position={[-0.5, 0, 2.3]}>
        <boxGeometry args={[15.5, 0.008, 0.06]} />
        <meshStandardMaterial color="#334155" roughness={0.6} />
      </mesh>
      {/* Subtle lane chevron arrows guiding cars from Entry Gate (X=-6.5) toward Bays */}
      {[4.4, 3.3].map((az, idx) => (
        <group key={idx} position={[-6.5, 0, az]}>
          <mesh position={[-0.22, 0, 0]} rotation={[0, 0.55, 0]}>
            <boxGeometry args={[0.07, 0.008, 0.45]} />
            <meshStandardMaterial color="#C8A97E" roughness={0.5} />
          </mesh>
          <mesh position={[0.22, 0, 0]} rotation={[0, -0.55, 0]}>
            <boxGeometry args={[0.07, 0.008, 0.45]} />
            <meshStandardMaterial color="#C8A97E" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {[-4.2, 0.8, 5.2].map((ax, idx) => (
        <group key={idx} position={[ax, 0, 2.0]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh position={[-0.18, 0, 0]} rotation={[0, 0.55, 0]}>
            <boxGeometry args={[0.06, 0.008, 0.36]} />
            <meshStandardMaterial color="#64748B" roughness={0.6} />
          </mesh>
          <mesh position={[0.18, 0, 0]} rotation={[0, -0.55, 0]}>
            <boxGeometry args={[0.06, 0.008, 0.36]} />
            <meshStandardMaterial color="#64748B" roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CameraRig({
  cameraTarget,
  cameraPosition,
  transitionKey,
  onUserInteract,
}: {
  cameraTarget: [number, number, number];
  cameraPosition: [number, number, number];
  transitionKey: number;
  onUserInteract: () => void;
}) {
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const desiredPos = useRef(new THREE.Vector3(...cameraPosition));
  const desiredTarget = useRef(new THREE.Vector3(...cameraTarget));
  const isLerping = useRef(false);

  useEffect(() => {
    if (transitionKey === 0) return;
    desiredPos.current.set(...cameraPosition);
    desiredTarget.current.set(...cameraTarget);
    isLerping.current = true;
  }, [transitionKey, cameraPosition, cameraTarget]);

  useFrame((state, delta) => {
    if (!isLerping.current) return;
    const smoothSpeed = 4.8;
    state.camera.position.x = THREE.MathUtils.damp(
      state.camera.position.x,
      desiredPos.current.x,
      smoothSpeed,
      delta
    );
    state.camera.position.y = THREE.MathUtils.damp(
      state.camera.position.y,
      desiredPos.current.y,
      smoothSpeed,
      delta
    );
    state.camera.position.z = THREE.MathUtils.damp(
      state.camera.position.z,
      desiredPos.current.z,
      smoothSpeed,
      delta
    );

    if (controlsRef.current) {
      controlsRef.current.target.x = THREE.MathUtils.damp(
        controlsRef.current.target.x,
        desiredTarget.current.x,
        smoothSpeed,
        delta
      );
      controlsRef.current.target.y = THREE.MathUtils.damp(
        controlsRef.current.target.y,
        desiredTarget.current.y,
        smoothSpeed,
        delta
      );
      controlsRef.current.target.z = THREE.MathUtils.damp(
        controlsRef.current.target.z,
        desiredTarget.current.z,
        smoothSpeed,
        delta
      );
      controlsRef.current.update();
    }

    const posDist = state.camera.position.distanceTo(desiredPos.current);
    const tgtDist = controlsRef.current
      ? controlsRef.current.target.distanceTo(desiredTarget.current)
      : 0;
    if (posDist < 0.04 && tgtDist < 0.04) {
      isLerping.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={5}
      maxDistance={32}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={() => {
        isLerping.current = false;
        onUserInteract();
      }}
    />
  );
}

function FactoryScene({
  bays,
  stock,
  queueCount,
  avgWaitMinutes,
  lightingMode,
  demoActive,
  demoPhaseIndex,
  selectedBay,
  hoveredBay,
  hoveredZone,
  stockOpen,
  onSelectBay,
  onSelectStockroom,
  onSelectEntryGate,
  onHoverBay,
  onHoverZone,
  cameraPosition,
  cameraTarget,
  transitionKey,
  onUserInteract,
}: {
  bays: ControlTowerBay[];
  stock: StockItem[];
  queueCount: number;
  avgWaitMinutes: number;
  lightingMode: LightingShiftMode;
  demoActive?: boolean;
  demoPhaseIndex?: number;
  selectedBay: string | null;
  hoveredBay: string | null;
  hoveredZone: "entry" | "stockroom" | null;
  stockOpen: boolean;
  onSelectBay: (bayNumber: string) => void;
  onSelectStockroom: () => void;
  onSelectEntryGate: () => void;
  onHoverBay: (bayNumber: string | null) => void;
  onHoverZone: (zone: "entry" | "stockroom" | null) => void;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  transitionKey: number;
  onUserInteract: () => void;
}) {
  const isDay = lightingMode === "day";

  // Shared live traffic & interior collision refs
  const bay1WorldZRef = useRef<number>(-999);
  const entryTurnBlockingRef = useRef<boolean>(false);

  const bay1 = bays.find((b) => b.bayNumber === "BAY 01") ?? {
    bayNumber: "BAY 01",
    occupied: false,
  };
  const bay2 = bays.find((b) => b.bayNumber === "BAY 02") ?? {
    bayNumber: "BAY 02",
    occupied: false,
  };
  const bay3 = bays.find((b) => b.bayNumber === "BAY 03") ?? {
    bayNumber: "BAY 03",
    occupied: false,
  };
  const bay4 = bays.find((b) => b.bayNumber === "BAY 04") ?? {
    bayNumber: "BAY 04",
    occupied: false,
  };

  return (
    <>
      <color attach="background" args={[isDay ? "#9DB4CD" : "#0c1220"]} />
      <fog
        attach="fog"
        args={[isDay ? "#9DB4CD" : "#0c1220", isDay ? 26 : 22, isDay ? 62 : 54]}
      />

      <EnvironmentErrorBoundary>
        <Suspense fallback={null}>
          <Environment
            preset="city"
            environmentIntensity={isDay ? 1.15 : 0.65}
          />
        </Suspense>
      </EnvironmentErrorBoundary>

      <hemisphereLight
        args={[
          isDay ? "#F8FAFC" : "#dbeafe",
          isDay ? "#334155" : "#0f172a",
          isDay ? 0.95 : 0.5,
        ]}
      />
      <directionalLight
        position={[11, 19, 13]}
        intensity={isDay ? 2.35 : 1.6}
        color={isDay ? "#FFFFFF" : "#FFF5E4"}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        position={[-6, 9, -15]}
        intensity={isDay ? 1.3 : 1.1}
        color={isDay ? "#E0F2FE" : "#93C5FD"}
      />

      <CameraRig
        cameraPosition={cameraPosition}
        cameraTarget={cameraTarget}
        transitionKey={transitionKey}
        onUserInteract={onUserInteract}
      />

      {/* Clean Industrial Epoxy Concrete Floor INSIDE Compound */}
      <mesh position={[0, -0.18, -1.25]} receiveShadow>
        <boxGeometry args={[25, 0.36, 14.5]} />
        <meshStandardMaterial
          color={isDay ? "#263042" : "#1c2330"}
          roughness={0.34}
          metalness={0.28}
        />
      </mesh>

      <Grid
        position={[0, 0.004, -1.25]}
        args={[25, 14.5]}
        cellSize={1}
        cellThickness={0.45}
        cellColor={isDay ? "#334155" : "#263042"}
        sectionSize={5}
        sectionThickness={0.9}
        sectionColor={isDay ? "#475569" : "#364257"}
        fadeDistance={30}
        fadeStrength={1.0}
      />

      <ContactShadows
        position={[0, 0.026, -1.25]}
        opacity={isDay ? 0.52 : 0.55}
        scale={28}
        blur={1.8}
        far={4.5}
        resolution={512}
        frames={1}
        color="#020617"
      />

      <InteriorFloorLaneMarkings />

      {/* Back Wall + Top Roofline Architectural "Z3 WASH FACTORY" Fascia Sign */}
      <group position={[0, 0, -8.5]}>
        <mesh position={[0, 3.0, 0]}>
          <boxGeometry args={[25.0, 6.0, 0.16]} />
          <meshPhysicalMaterial
            color="#0F172A"
            transparent
            opacity={0.62}
            roughness={0.14}
            metalness={0.55}
            clearcoat={1}
          />
        </mesh>

        {[-8.2, -3.2, 1.8, 6.8].map((doorX) => (
          <group key={doorX} position={[doorX, 0, 0.16]}>
            <mesh position={[-1.85, 1.85, 0]}>
              <boxGeometry args={[0.12, 3.7, 0.12]} />
              <meshStandardMaterial color="#334155" metalness={0.75} />
            </mesh>
            <mesh position={[1.85, 1.85, 0]}>
              <boxGeometry args={[0.12, 3.7, 0.12]} />
              <meshStandardMaterial color="#334155" metalness={0.75} />
            </mesh>
            <mesh position={[0, 3.62, 0.06]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 3.75, 14]} />
              <meshStandardMaterial color="#1E293B" metalness={0.7} />
            </mesh>
            {[2.85, 3.1, 3.35].map((slatY) => (
              <mesh key={slatY} position={[0, slatY, 0.02]}>
                <boxGeometry args={[3.62, 0.18, 0.05]} />
                <meshStandardMaterial color="#1E293B" metalness={0.6} />
              </mesh>
            ))}
          </group>
        ))}

        {[-12.4, -5.7, -0.7, 4.3, 9.3, 12.4].map((colX) => (
          <mesh key={colX} position={[colX, 3.05, 0.1]} castShadow>
            <boxGeometry args={[0.26, 6.1, 0.3]} />
            <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.38} />
          </mesh>
        ))}

        {/* Upper Steel Roofline Beam */}
        <mesh position={[0, 5.9, 0.14]} castShadow>
          <boxGeometry args={[25.2, 0.44, 0.38]} />
          <meshStandardMaterial color="#131926" metalness={0.75} roughness={0.4} />
        </mesh>
        <mesh position={[0, 5.67, 0.34]}>
          <boxGeometry args={[24.6, 0.065, 0.04]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={isDay ? 0.25 : 0.6}
          />
        </mesh>

        {/* 4 Clean Evenly Spaced Back-Wall Bay Header Boards (Aligned Directly Above BAY 01-04) */}
        {[bay1, bay2, bay3, bay4].map((bayItem) => {
          const bx = BAY_X_POSITIONS[bayItem.bayNumber] ?? 0;
          return (
            <BackWallBayHeaderBoard
              key={bayItem.bayNumber}
              bay={bayItem}
              position={[bx, 4.48, 0.52]}
              isSelected={selectedBay === bayItem.bayNumber}
              isHovered={hoveredBay === bayItem.bayNumber}
              isDay={isDay}
              onSelect={() => onSelectBay(bayItem.bayNumber)}
              onHoverChange={(h) =>
                onHoverBay(h ? bayItem.bayNumber : null)
              }
            />
          );
        })}

        {/* Guaranteed-Visible "Z3 WASH FACTORY" Rooftop Fascia Signboard In Front of Roofline */}
        <RooftopBrandSign position={[0, 6.25, 0.58]} isDay={isDay} />
      </group>

      <FactoryPerimeter />
      <ExteriorEnvironment
        lightingMode={lightingMode}
        entryTurnBlockingRef={entryTurnBlockingRef}
      />

      <EntryGateSystem
        demoActive={demoActive}
        demoPhaseIndex={demoPhaseIndex}
        queueCount={queueCount}
        avgWaitMinutes={avgWaitMinutes}
        lightingMode={lightingMode}
        isHovered={hoveredZone === "entry"}
        onHoverChange={(h) => onHoverZone(h ? "entry" : null)}
        onSelectEntryGate={onSelectEntryGate}
        bay1Occupied={bay1.occupied}
        bay1WorldZRef={bay1WorldZRef}
        entryTurnBlockingRef={entryTurnBlockingRef}
      />

      <AutomaticCarWashBay
        bay={bay1}
        bx={BAY_X_POSITIONS["BAY 01"]}
        isSelected={selectedBay === "BAY 01"}
        isHovered={hoveredBay === "BAY 01"}
        lightingMode={lightingMode}
        onHoverChange={(h) => onHoverBay(h ? "BAY 01" : null)}
        onSelectBay={onSelectBay}
        bay1WorldZRef={bay1WorldZRef}
      />
      <RedServiceCanopyBay
        bay={bay2}
        bx={BAY_X_POSITIONS["BAY 02"]}
        isSelected={selectedBay === "BAY 02"}
        isHovered={hoveredBay === "BAY 02"}
        hasHoseWorker
        lightingMode={lightingMode}
        onHoverChange={(h) => onHoverBay(h ? "BAY 02" : null)}
        onSelectBay={onSelectBay}
      />
      <RedServiceCanopyBay
        bay={bay3}
        bx={BAY_X_POSITIONS["BAY 03"]}
        isSelected={selectedBay === "BAY 03"}
        isHovered={hoveredBay === "BAY 03"}
        lightingMode={lightingMode}
        onHoverChange={(h) => onHoverBay(h ? "BAY 03" : null)}
        onSelectBay={onSelectBay}
      />
      <DetailingPolishBay
        bay={bay4}
        bx={BAY_X_POSITIONS["BAY 04"]}
        isSelected={selectedBay === "BAY 04"}
        isHovered={hoveredBay === "BAY 04"}
        lightingMode={lightingMode}
        onHoverChange={(h) => onHoverBay(h ? "BAY 04" : null)}
        onSelectBay={onSelectBay}
      />

      <StockroomAndShowroom
        stock={stock}
        stockOpen={stockOpen}
        isStockHovered={hoveredZone === "stockroom"}
        onStockHoverChange={(h) => onHoverZone(h ? "stockroom" : null)}
        onSelectStockroom={onSelectStockroom}
      />

      {/* Roaming Staff with Speed-Matched Stride & 2-Second Inspection Pauses */}
      <ArticulatedHuman
        gender="female"
        uniformColor="#0F766E"
        vestColor="#C8A97E"
        hairColor="#1C1917"
        mode="walk"
        initialPos={[-5.5, 0, 2.2]}
        waypoints={[
          [-5.5, 2.2],
          [8.4, 2.2],
          [8.4, -2.5],
          [4.2, 2.2],
        ]}
        walkSpeed={1.25}
        phaseOffset={0.4}
      />
      <ArticulatedHuman
        gender="male"
        uniformColor="#1E3A8A"
        vestColor="#D97706"
        mode="walk"
        initialPos={[-0.7, 0, 1.8]}
        waypoints={[
          [-0.7, 1.8],
          [-5.8, 1.8],
          [-5.8, 3.6],
          [4.2, 1.8],
        ]}
        walkSpeed={1.35}
        phaseOffset={1.9}
      />
      <ArticulatedHuman
        gender="male"
        uniformColor="#1E293B"
        vestColor="#EAB308"
        mode="walk"
        initialPos={[9.2, 0, -1.4]}
        waypoints={[
          [9.2, -1.4],
          [4.5, 1.8],
          [-0.5, 1.8],
          [9.2, 1.8],
        ]}
        walkSpeed={1.15}
        phaseOffset={3.1}
      />
    </>
  );
}

export default function FactoryControlTower({
  bays,
  stock,
  queueCount = 3,
  avgWaitMinutes = 14,
  demoActive = false,
  demoPhaseIndex = 0,
  demoPhaseLabel,
}: FactoryControlTowerProps) {
  const [presetIdx, setPresetIdx] = useState<number>(0);
  const [selectedBayNumber, setSelectedBayNumber] = useState<string | null>(
    null
  );
  const [hoveredBayNumber, setHoveredBayNumber] = useState<string | null>(null);
  const [hoveredZone, setHoveredZone] = useState<"entry" | "stockroom" | null>(
    null
  );
  const [stockPanelOpen, setStockPanelOpen] = useState<boolean>(false);
  const [draftReorderOpen, setDraftReorderOpen] = useState<boolean>(false);
  const [reorderSent, setReorderSent] = useState<boolean>(false);
  const [autoTour, setAutoTour] = useState<boolean>(false);
  const [lightingMode, setLightingMode] = useState<LightingShiftMode>("night");
  const [cameraPosition, setCameraPosition] = useState<
    [number, number, number]
  >(CAMERA_PRESETS[0].position);
  const [cameraTarget, setCameraTarget] = useState<[number, number, number]>(
    CAMERA_PRESETS[0].target
  );
  const [transitionKey, setTransitionKey] = useState<number>(0);

  const activePreset = CAMERA_PRESETS[presetIdx];

  const inspectedBay = useMemo(
    () => bays.find((b) => b.bayNumber === selectedBayNumber) ?? null,
    [bays, selectedBayNumber]
  );

  useEffect(() => {
    if (!autoTour) return;
    const interval = setInterval(() => {
      setPresetIdx((prev) => {
        const nextIdx = (prev + 1) % CAMERA_PRESETS.length;
        const preset = CAMERA_PRESETS[nextIdx];
        setSelectedBayNumber(null);
        setStockPanelOpen(preset.id === "stockroom");
        setCameraPosition(preset.position);
        setCameraTarget(preset.target);
        setTransitionKey((k) => k + 1);
        return nextIdx;
      });
    }, 5500);
    return () => clearInterval(interval);
  }, [autoTour]);

  const applyPreset = (idx: number, pauseTour = true) => {
    if (pauseTour) setAutoTour(false);
    const wrapped = (idx + CAMERA_PRESETS.length) % CAMERA_PRESETS.length;
    const preset = CAMERA_PRESETS[wrapped];
    setPresetIdx(wrapped);
    setSelectedBayNumber(null);
    setStockPanelOpen(preset.id === "stockroom");
    setCameraPosition(preset.position);
    setCameraTarget(preset.target);
    setTransitionKey((k) => k + 1);
  };

  const handleSelectBay = (bayNumber: string) => {
    setAutoTour(false);
    const bx = BAY_X_POSITIONS[bayNumber] ?? 0;
    setSelectedBayNumber(bayNumber);
    setStockPanelOpen(false);
    setPresetIdx(3);
    setCameraPosition([bx + 2.4, 4.1, 4.0]);
    setCameraTarget([bx, 0.9, -2.6]);
    setTransitionKey((k) => k + 1);
  };

  const handleSelectEntryGate = () => {
    setAutoTour(false);
    const entryPresetIdx = CAMERA_PRESETS.findIndex((p) => p.id === "entry");
    applyPreset(entryPresetIdx >= 0 ? entryPresetIdx : 2);
  };

  const handleSelectStockroom = () => {
    setAutoTour(false);
    const stockPresetIdx = CAMERA_PRESETS.findIndex(
      (p) => p.id === "stockroom"
    );
    applyPreset(stockPresetIdx >= 0 ? stockPresetIdx : 4);
    setStockPanelOpen(true);
  };

  const handleResetView = () => {
    setAutoTour(false);
    applyPreset(0);
    setSelectedBayNumber(null);
    setStockPanelOpen(false);
  };

  const lowStockCount = stock.filter(
    (s) => s.percent < s.reorderThreshold
  ).length;
  const lowStockItems = stock.filter((s) => s.percent < s.reorderThreshold);
  const reorderCandidates =
    lowStockItems.length > 0
      ? lowStockItems
      : stock.slice().sort((a, b) => a.percent - b.percent).slice(0, 1);
  const totalRestockEstimateInr = reorderCandidates.reduce(
    (sum, item) => sum + getStockExecutiveMetrics(item).restockCostInr,
    0
  );

  return (
    <section
      id="control-tower"
      className="border-t border-[#2A2E35]/80 bg-transparent py-10"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Section Header + Top Bar Controls */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#2A2E35]/80 pb-5 lg:flex-row lg:items-end">
          <div>
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              {"00B // 3D LIVE FACTORY CONTROL TOWER"}
            </span>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              ARCHITECTURAL BAY FLOOR &amp; TELEMETRY VIEW
            </h2>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
              Yielding exterior road traffic, collision-safe interior queue with
              brake-light indicators, top-mounted bay headers, and Day/Night
              shift lighting.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {demoActive && demoPhaseLabel && (
              <span className="inline-flex items-center gap-2 border border-[#C8A97E] bg-[#14171D]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#C8A97E] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#C8A97E] animate-pulse" />
                {demoPhaseLabel}
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                setLightingMode((m) => (m === "night" ? "day" : "night"))
              }
              aria-pressed={lightingMode === "day"}
              className={`inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors ${
                lightingMode === "day"
                  ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                  : "border-[#2A2E35] bg-[#14171D]/85 text-[#F5F5F7] hover:border-[#C8A97E]"
              }`}
            >
              {lightingMode === "day" ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Day Shift</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#C8A97E]" />
                  <span>Night Shift</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[#2A2E35] bg-[#14171D]/85 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#F5F5F7] uppercase transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#C8A97E]" />
              <span>Reset View</span>
            </button>

            <button
              type="button"
              onClick={handleSelectStockroom}
              className={`inline-flex cursor-pointer items-center gap-2 border px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                stockPanelOpen
                  ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10] font-bold"
                  : lowStockCount > 0
                    ? "border-rose-500/60 bg-[#14171D]/85 text-rose-300 hover:border-rose-400"
                    : "border-[#2A2E35] bg-[#14171D]/85 text-[#F5F5F7] hover:border-[#C8A97E]"
              }`}
            >
              <Boxes className="h-3.5 w-3.5" />
              <span>
                Stockroom{lowStockCount > 0 ? ` (${lowStockCount} Reorder)` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* 3D Canvas Viewport */}
        <div className="relative h-[440px] w-full overflow-hidden border border-[#2A2E35]/80 bg-[#0c1220] sm:h-[530px] lg:h-[580px]">
          <Canvas
            shadows
            dpr={[1, 1.5]}
            camera={{ position: CAMERA_PRESETS[0].position, fov: 42 }}
          >
            <FactoryScene
              bays={bays}
              stock={stock}
              queueCount={queueCount}
              avgWaitMinutes={avgWaitMinutes}
              lightingMode={lightingMode}
              demoActive={demoActive}
              demoPhaseIndex={demoPhaseIndex}
              selectedBay={selectedBayNumber}
              hoveredBay={hoveredBayNumber}
              hoveredZone={hoveredZone}
              stockOpen={stockPanelOpen}
              onSelectBay={handleSelectBay}
              onSelectStockroom={handleSelectStockroom}
              onSelectEntryGate={handleSelectEntryGate}
              onHoverBay={setHoveredBayNumber}
              onHoverZone={setHoveredZone}
              cameraPosition={cameraPosition}
              cameraTarget={cameraTarget}
              transitionKey={transitionKey}
              onUserInteract={() => setAutoTour(false)}
            />
          </Canvas>

          {/* Top-Left Legend */}
          <div className="pointer-events-none absolute top-4 left-4 hidden items-center gap-3 border border-[#2A2E35]/80 bg-[#14171D]/75 px-3 py-1.5 font-mono text-[10px] text-[#94A3B8] backdrop-blur-md sm:flex">
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Wash Tunnel
            </span>
            <span className="text-[#2A2E35]">|</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Ready
            </span>
            <span className="text-[#2A2E35]">|</span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Braking / Yield
            </span>
          </div>

          {/* Click-to-Inspect Glass Side-Card: Bay Inspector */}
          {inspectedBay && (
            <div className="absolute top-4 right-4 z-20 w-[calc(100%-2rem)] max-w-xs border border-[#C8A97E]/60 bg-[#14171D]/88 p-4 shadow-2xl backdrop-blur-xl sm:w-80">
              <div className="flex items-start justify-between gap-2 border-b border-[#2A2E35] pb-3">
                <div>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                    {`${inspectedBay.bayNumber} // LIVE TELEMETRY`}
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#F5F5F7]">
                    {inspectedBay.occupied
                      ? inspectedBay.plate
                      : "BAY AVAILABLE"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBayNumber(null)}
                  aria-label="Close bay inspector"
                  className="cursor-pointer border border-[#2A2E35] bg-[#0B0D10] p-1 text-[#94A3B8] hover:border-[#C8A97E] hover:text-[#F5F5F7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {inspectedBay.occupied ? (
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                      <CarFront className="h-3.5 w-3.5 text-[#C8A97E]" />
                      Vehicle
                    </span>
                    <span className="font-semibold text-[#F5F5F7]">
                      {inspectedBay.vehicleName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#94A3B8]">Current Stage</span>
                    <span className="border border-[#C8A97E]/50 bg-[#0B0D10] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C8A97E]">
                      {inspectedBay.stageLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                      <UserCheck className="h-3.5 w-3.5 text-[#C8A97E]" />
                      Worker
                    </span>
                    <span className="text-right font-medium text-[#F5F5F7]">
                      {inspectedBay.technician}
                      {inspectedBay.faceIdVerified && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 font-mono text-[9px] text-emerald-400">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          ID
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                      <Clock className="h-3.5 w-3.5 text-[#C8A97E]" />
                      Elapsed Time
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        inspectedBay.isBottleneck
                          ? "text-amber-300"
                          : "text-[#F5F5F7]"
                      }`}
                    >
                      {inspectedBay.elapsedMinutes} mins
                    </span>
                  </div>

                  {inspectedBay.isBottleneck && (
                    <div className="mt-2 flex items-center gap-2 border border-amber-500/50 bg-amber-950/30 px-2.5 py-1.5 font-mono text-[10px] text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Bottleneck Alert (&gt;45 mins in stage)</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-[#94A3B8]">
                  {inspectedBay.bayNumber} is clear and ready for incoming ANPR
                  gate assignment.
                </p>
              )}
            </div>
          )}

          {/* Click-to-Inspect Glass Side-Card: Stockroom Inventory */}
          {stockPanelOpen && (
            <div className="absolute top-4 right-4 z-20 w-[calc(100%-2rem)] max-w-sm border border-[#C8A97E]/60 bg-[#14171D]/90 p-4 shadow-2xl backdrop-blur-xl sm:w-96">
              <div className="flex items-start justify-between gap-2 border-b border-[#2A2E35] pb-3">
                <div>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                    {"STOCKROOM // EXECUTIVE TELEMETRY"}
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#F5F5F7]">
                    LIVE SUPPLY LEVELS
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStockPanelOpen(false);
                    setDraftReorderOpen(false);
                    setReorderSent(false);
                  }}
                  aria-label="Close stockroom panel"
                  className="cursor-pointer border border-[#2A2E35] bg-[#0B0D10] p-1 text-[#94A3B8] hover:border-[#C8A97E] hover:text-[#F5F5F7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 space-y-3">
                {stock.map((item) => {
                  const needsReorder = item.percent < item.reorderThreshold;
                  const meta = getStockExecutiveMetrics(item);
                  const daysLeft = Math.max(
                    1,
                    Math.round(item.percent / meta.avgDailyBurnPct)
                  );
                  const hasVariance = item.percent <= meta.expectedPct - 12;

                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#F5F5F7]">
                          {item.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {hasVariance && (
                            <span className="border border-amber-500/50 bg-amber-950/40 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300 uppercase">
                              Variance
                            </span>
                          )}
                          {needsReorder && (
                            <span className="border border-rose-500/60 bg-rose-950/50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-rose-300 uppercase">
                              Reorder
                            </span>
                          )}
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              needsReorder ? "text-rose-300" : "text-[#C8A97E]"
                            }`}
                          >
                            {item.percent}%
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden bg-[#0B0D10]">
                        <div
                          className={`h-full transition-all duration-500 ${
                            needsReorder ? "bg-rose-500" : "bg-[#C8A97E]"
                          }`}
                          style={{ width: `${Math.max(4, item.percent)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[9px] text-[#94A3B8]">
                        <span>
                          {item.unitLabel} · ~{daysLeft} days left
                        </span>
                        <span className="text-[#C8A97E]">
                          {formatInr(meta.costPerWashInr)}/wash
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Draft Reorder Preview Panel */}
              {draftReorderOpen && (
                <div className="mt-3.5 border border-[#C8A97E]/45 bg-[#0B0D10]/90 p-3">
                  <div className="flex items-center justify-between border-b border-[#2A2E35] pb-2">
                    <span className="font-mono text-[9px] font-bold tracking-wider text-[#C8A97E] uppercase">
                      Purchase Order Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftReorderOpen(false)}
                      className="cursor-pointer font-mono text-[9px] text-[#94A3B8] hover:text-[#F5F5F7]"
                    >
                      Hide
                    </button>
                  </div>
                  <div className="mt-2 space-y-2">
                    {reorderCandidates.map((cand) => {
                      const cMeta = getStockExecutiveMetrics(cand);
                      return (
                        <div
                          key={cand.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div>
                            <div className="font-semibold text-[#F5F5F7]">
                              {cand.name}
                            </div>
                            <div className="font-mono text-[9px] text-[#94A3B8]">
                              Qty: {cMeta.recommendedQty}
                            </div>
                          </div>
                          <span className="font-mono font-semibold text-[#C8A97E]">
                            {formatInr(cMeta.restockCostInr)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#2A2E35] pt-2 font-mono text-[10px]">
                    <span className="text-[#94A3B8]">Est. Restock Total</span>
                    <span className="font-bold text-[#F5F5F7]">
                      {formatInr(totalRestockEstimateInr)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReorderSent(true)}
                    className={`mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 border py-1.5 font-mono text-[10px] font-bold uppercase transition-colors ${
                      reorderSent
                        ? "border-emerald-500/60 bg-emerald-950/40 text-emerald-300"
                        : "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10] hover:bg-[#D9BC93]"
                    }`}
                  >
                    {reorderSent ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>PO Draft Logged for Vendor</span>
                      </>
                    ) : (
                      <span>Confirm Reorder Draft</span>
                    )}
                  </button>
                </div>
              )}

              {/* Bottom Action: Draft Reorder */}
              <div className="mt-4 border-t border-[#2A2E35] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setReorderSent(false);
                    setDraftReorderOpen((v) => !v);
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E]/70 bg-[#0B0D10] py-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-[#0B0D10]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>
                    {draftReorderOpen
                      ? "Close Reorder Preview"
                      : `Draft Reorder (${reorderCandidates.length})`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Floating Bottom Glass Camera Preset Pill Bar + Auto Tour */}
          <div className="absolute right-3 bottom-4 left-3 z-20 flex justify-center">
            <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5 border border-[#2A2E35]/90 bg-[#14171D]/85 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl sm:flex-nowrap sm:gap-2 sm:px-3">
              <button
                type="button"
                onClick={() => applyPreset(presetIdx - 1)}
                aria-label="Previous camera preset"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-[#2A2E35] bg-[#0B0D10] text-[#C8A97E] transition-colors hover:border-[#C8A97E]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex flex-wrap items-center justify-center gap-1">
                {CAMERA_PRESETS.map((preset, idx) => {
                  const isActive = presetIdx === idx && !selectedBayNumber;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(idx)}
                      className={`cursor-pointer px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase transition-all ${
                        isActive
                          ? "bg-[#C8A97E] text-[#0B0D10]"
                          : "text-[#94A3B8] hover:text-[#F5F5F7]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => applyPreset(presetIdx + 1)}
                aria-label="Next camera preset"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-[#2A2E35] bg-[#0B0D10] text-[#C8A97E] transition-colors hover:border-[#C8A97E]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="hidden h-5 w-[1px] bg-[#2A2E35] sm:block" />

              <button
                type="button"
                onClick={handleResetView}
                title={`Reset camera (${activePreset.label})`}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#2A2E35] bg-[#0B0D10] px-2.5 font-mono text-[10px] text-[#F5F5F7] uppercase transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E]"
              >
                <RotateCcw className="h-3 w-3 text-[#C8A97E]" />
                <span className="hidden md:inline">Reset View</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoTour((v) => !v)}
                aria-pressed={autoTour}
                title="Toggle Auto Tour camera glide"
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 border px-2.5 font-mono text-[10px] uppercase transition-colors ${
                  autoTour
                    ? "border-[#C8A97E] bg-[#C8A97E] font-bold text-[#0B0D10]"
                    : "border-[#2A2E35] bg-[#0B0D10] text-[#C8A97E] hover:border-[#C8A97E]"
                }`}
              >
                {autoTour ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                <span className="hidden md:inline">
                  {autoTour ? "Pause Tour" : "Auto Tour"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
