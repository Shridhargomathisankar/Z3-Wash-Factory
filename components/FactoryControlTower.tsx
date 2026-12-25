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
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { StockItem } from "@/data/mockData";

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
  demoActive?: boolean;
  demoPhaseIndex?: number;
  demoPhaseLabel?: string;
}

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
    position: [12.8, 10.6, 15.0],
    target: [-0.4, 0.7, -0.2],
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
    position: [-12.2, 4.3, 13.6],
    target: [-5.4, 1.3, 6.2],
  },
  {
    id: "bays",
    label: "Wash Bays",
    position: [-0.8, 4.6, 4.8],
    target: [-0.8, 1.0, -2.6],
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
  // Across the street (low enough not to obstruct Overview camera, framing skyline)
  { pos: [-18.5, 3.2, 19.2], size: [6.0, 6.4, 4.4], color: "#1B2332" },
  { pos: [-10.0, 2.4, 19.5], size: [5.5, 4.8, 4.2], color: "#171F2C" },
  { pos: [-1.5, 2.8, 19.6], size: [6.4, 5.6, 4.0], color: "#1E2738" },
  { pos: [7.2, 2.3, 19.4], size: [5.8, 4.6, 4.2], color: "#161E2B" },
  { pos: [17.8, 3.5, 19.2], size: [6.8, 7.0, 4.5], color: "#1B2332" },
  // Flanking exterior blocks left & right outside factory walls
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

function SculptedVehicle({
  position = [0, 0, 0],
  rotationY = 0,
  paintColor,
  stageId,
}: {
  position?: [number, number, number];
  rotationY?: number;
  paintColor: string;
  stageId?: string;
}) {
  const headlightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (headlightMatRef.current) {
      headlightMatRef.current.emissiveIntensity =
        stageId === "ready"
          ? 1.15 + Math.sin(state.clock.elapsedTime * 2.6) * 0.45
          : 0.85;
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
          roughness={0.22}
          clearcoat={1}
          clearcoatRoughness={0.15}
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
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.15}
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
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {/* Cabin Roof */}
      <mesh position={[0, 1.06, 0.12]} castShadow>
        <boxGeometry args={[1.44, 0.12, 1.55]} />
        <meshPhysicalMaterial
          color={paintColor}
          metalness={0.6}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {/* Smoked Cabin Core */}
      <mesh position={[0, 0.85, 0.12]} castShadow>
        <boxGeometry args={[1.48, 0.36, 1.75]} />
        <meshPhysicalMaterial
          color="#090D16"
          metalness={0.3}
          roughness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Sloped Front & Rear Windshields */}
      <mesh position={[0, 0.86, -0.82]} rotation={[-0.64, 0, 0]} castShadow>
        <boxGeometry args={[1.42, 0.04, 0.78]} />
        <meshPhysicalMaterial
          color="#0B1322"
          metalness={0.4}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>
      <mesh position={[0, 0.86, 1.08]} rotation={[0.58, 0, 0]} castShadow>
        <boxGeometry args={[1.42, 0.04, 0.76]} />
        <meshPhysicalMaterial
          color="#0B1322"
          metalness={0.4}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.06}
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
            clearcoatRoughness={0.15}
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
            emissiveIntensity={stageId === "ready" ? 1.3 : 0.85}
          />
        </mesh>
      ))}

      {/* Dual Red Tail Lights */}
      {[-0.64, 0.64].map((tx, i) => (
        <mesh key={i} position={[tx, 0.52, 1.98]}>
          <boxGeometry args={[0.42, 0.09, 0.04]} />
          <meshStandardMaterial
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={1.0}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.52, 1.98]}>
        <boxGeometry args={[0.78, 0.035, 0.03]} />
        <meshStandardMaterial
          color="#DC2626"
          emissive="#DC2626"
          emissiveIntensity={0.65}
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
 * Supports: 'walk' (waypoint loop), 'polish' (arm/torso buffing),
 * 'hose' (service hose handling), and 'idle' (reception/stockroom).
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

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime + phaseOffset;

    if (mode === "walk" && rootRef.current && waypoints && waypoints.length >= 2) {
      const targetPt = waypoints[wpIndexRef.current % waypoints.length];
      const dx = targetPt[0] - rootRef.current.position.x;
      const dz = targetPt[1] - rootRef.current.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.18) {
        wpIndexRef.current = (wpIndexRef.current + 1) % waypoints.length;
      } else {
        const step = Math.min(dist, walkSpeed * delta);
        rootRef.current.position.x += (dx / dist) * step;
        rootRef.current.position.z += (dz / dist) * step;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - rootRef.current.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rootRef.current.rotation.y += diff * Math.min(1, delta * 7);
      }

      const swing = Math.sin(t * walkSpeed * 4.4) * 0.55;
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.75;
      if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.75;
      if (torsoRef.current)
        torsoRef.current.position.y = Math.abs(Math.sin(t * walkSpeed * 4.4)) * 0.03;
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
      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.09, 0.72, 0]}>
        <mesh position={[0, -0.35, 0]} castShadow>
          <boxGeometry args={[0.13, 0.7, 0.14]} />
          <meshStandardMaterial color="#172554" roughness={0.75} />
        </mesh>
      </group>
      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.09, 0.72, 0]}>
        <mesh position={[0, -0.35, 0]} castShadow>
          <boxGeometry args={[0.13, 0.7, 0.14]} />
          <meshStandardMaterial color="#172554" roughness={0.75} />
        </mesh>
      </group>

      {/* Upper Body Group */}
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

        {/* Left Arm */}
        <group
          ref={leftArmRef}
          position={[-shoulderWidth * 0.58, 1.22, 0]}
        >
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.1, 0.44, 0.11]} />
            <meshStandardMaterial color={uniformColor} roughness={0.7} />
          </mesh>
        </group>

        {/* Right Arm + Optional Detailing Tool */}
        <group
          ref={rightArmRef}
          position={[shoulderWidth * 0.58, 1.22, 0]}
        >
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
              <mesh position={[0, -0.02, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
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

        {/* Head & Hair / Cap */}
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
 * Exterior Street, Sidewalks, Streetlights, City Buildings, Passing Traffic & Pedestrians
 * STRICTLY OUTSIDE the factory perimeter walls (Z > +6.0 or outside X: [-12.5, +12.5]).
 */
function ExteriorEnvironment() {
  const car1Ref = useRef<THREE.Group>(null);
  const car2Ref = useRef<THREE.Group>(null);
  const car3Ref = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (car1Ref.current) {
      car1Ref.current.position.x -= delta * 5.2;
      if (car1Ref.current.position.x < -25) car1Ref.current.position.x = 25;
    }
    if (car2Ref.current) {
      car2Ref.current.position.x += delta * 6.0;
      if (car2Ref.current.position.x > 25) car2Ref.current.position.x = -25;
    }
    if (car3Ref.current) {
      car3Ref.current.position.x -= delta * 4.4;
      if (car3Ref.current.position.x < -25) car3Ref.current.position.x = 25;
    }
  });

  return (
    <group>
      {/* Exterior Ground Apron */}
      <mesh position={[0, -0.2, 13.5]} receiveShadow>
        <boxGeometry args={[56, 0.36, 18]} />
        <meshStandardMaterial color="#111622" roughness={0.85} />
      </mesh>

      {/* Exterior Sidewalk Outside Front Fence (Z: +6.0 to +8.4) */}
      <mesh position={[0, 0.04, 7.2]} receiveShadow>
        <boxGeometry args={[52, 0.08, 2.4]} />
        <meshStandardMaterial color="#273040" roughness={0.82} />
      </mesh>
      {/* Sidewalk Curb */}
      <mesh position={[0, 0.05, 8.38]}>
        <boxGeometry args={[52, 0.1, 0.12]} />
        <meshStandardMaterial color="#475569" roughness={0.75} />
      </mesh>

      {/* Exterior Asphalt Road (Z: +8.4 to +14.8) — Strictly Outside */}
      <mesh position={[0, 0.01, 11.6]} receiveShadow>
        <boxGeometry args={[52, 0.02, 6.4]} />
        <meshStandardMaterial color="#141820" roughness={0.88} />
      </mesh>
      {/* Dashed Road Center Line */}
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh key={i} position={[-22.5 + i * 3.5, 0.024, 11.6]}>
          <boxGeometry args={[1.6, 0.008, 0.12]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
        </mesh>
      ))}
      {/* Road Edge Lines */}
      <mesh position={[0, 0.024, 8.6]}>
        <boxGeometry args={[52, 0.008, 0.1]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.024, 14.6]}>
        <boxGeometry args={[52, 0.008, 0.1]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.6} />
      </mesh>

      {/* Driveway Apron Connecting Exterior Road Across Sidewalk to Entry Gate Only */}
      <mesh position={[-6.5, 0.045, 7.2]} receiveShadow>
        <boxGeometry args={[4.4, 0.07, 2.5]} />
        <meshStandardMaterial color="#1D2432" roughness={0.6} />
      </mesh>

      {/* Exterior Streetlights Along Front Sidewalk */}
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
              emissiveIntensity={1.5}
            />
          </mesh>
        </group>
      ))}

      {/* Prominent Illuminated Architectural Monument Sign: "Z3 WASH FACTORY" */}
      <group position={[2.2, 0, 6.55]}>
        {/* Concrete Plinth */}
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[6.4, 0.5, 0.65]} />
          <meshStandardMaterial color="#1E2532" roughness={0.5} />
        </mesh>
        {/* Brushed Steel Columns */}
        {[-2.85, 2.85].map((cx, i) => (
          <mesh key={i} position={[cx, 1.65, 0]} castShadow>
            <boxGeometry args={[0.26, 2.4, 0.38]} />
            <meshStandardMaterial
              color="#334155"
              metalness={0.85}
              roughness={0.28}
            />
          </mesh>
        ))}
        {/* Sign Board Fascia */}
        <mesh position={[0, 1.95, 0]} castShadow>
          <boxGeometry args={[5.8, 1.35, 0.32]} />
          <meshStandardMaterial
            color="#0B0D10"
            metalness={0.5}
            roughness={0.3}
          />
        </mesh>
        {/* Champagne-Gold Metallic Crown Emblem & Trim */}
        <mesh position={[0, 2.7, 0]}>
          <boxGeometry args={[6.0, 0.14, 0.38]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={0.45}
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>
        <mesh position={[0, 1.26, 0]}>
          <boxGeometry args={[5.9, 0.08, 0.36]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={0.35}
            metalness={0.85}
          />
        </mesh>
        <pointLight position={[0, 2.1, 1.2]} intensity={0.9} distance={5} color="#FFF3D6" />
        <Html position={[0, 1.95, 0.22]} center distanceFactor={14}>
          <div className="pointer-events-none select-none border border-[#C8A97E]/70 bg-[#0B0D10]/95 px-4 py-1.5 text-center shadow-xl">
            <div className="font-mono text-[8px] tracking-[0.28em] text-[#C8A97E] uppercase">
              Z3 CONNECT STUDIO
            </div>
            <div className="whitespace-nowrap font-display text-lg font-extrabold tracking-[0.18em] text-[#F5F5F7]">
              Z3 WASH FACTORY
            </div>
          </div>
        </Html>
      </group>

      {/* Low-Poly Surrounding City Buildings (Strictly Outside) */}
      {EXTERIOR_BUILDINGS.map((b, i) => (
        <group key={i} position={b.pos}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial color={b.color} roughness={0.78} />
          </mesh>
          {/* Lit Architectural Window Strips */}
          {[0.3, 0.65].map((ratio, wIdx) => (
            <mesh
              key={wIdx}
              position={[0, b.size[1] * (ratio - 0.5), -b.size[2] / 2 - 0.02]}
            >
              <boxGeometry args={[b.size[0] * 0.72, 0.28, 0.04]} />
              <meshStandardMaterial
                color={wIdx === 0 ? "#FDE68A" : "#93C5FD"}
                emissive={wIdx === 0 ? "#F59E0B" : "#3B82F6"}
                emissiveIntensity={0.4}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3 Passing Cars Smoothly Driving Along Exterior Street */}
      <group ref={car1Ref} position={[12, 0.02, 10.0]}>
        <SculptedVehicle rotationY={Math.PI / 2} paintColor="#1D3B6E" />
      </group>
      <group ref={car2Ref} position={[-14, 0.02, 13.1]}>
        <SculptedVehicle rotationY={-Math.PI / 2} paintColor="#94A3B8" />
      </group>
      <group ref={car3Ref} position={[-4, 0.02, 10.0]}>
        <SculptedVehicle rotationY={Math.PI / 2} paintColor="#EEF2F7" />
      </group>

      {/* 4 Stylized Male & Female Pedestrians Walking Continuously Along Exterior Sidewalk */}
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
      {/* Left Perimeter Wall & Fence (X = -12.5) */}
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

      {/* Right Perimeter Wall & Fence (X = +12.5) */}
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

      {/* Front Perimeter Left of Entrance (X: -12.5 to -8.8, Z = +6.0) */}
      <mesh position={[-10.65, 0.45, 6.0]} castShadow receiveShadow>
        <boxGeometry args={[3.7, 0.9, 0.28]} />
        <meshStandardMaterial color="#1E2532" roughness={0.65} />
      </mesh>
      <mesh position={[-10.65, 1.35, 6.0]}>
        <boxGeometry args={[3.7, 0.9, 0.08]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.4} />
      </mesh>

      {/* Front Perimeter Right of Entrance (X: -4.2 to +12.5, Z = +6.0) */}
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
 * Entry Gate: Security Booth + Boom Barrier + ANPR Scanner Arch + Animated Incoming Vehicle
 */
function EntryGateSystem({
  demoActive,
  demoPhaseIndex,
}: {
  demoActive?: boolean;
  demoPhaseIndex?: number;
}) {
  const approachCarRef = useRef<THREE.Group>(null);
  const barrierArmRef = useRef<THREE.Group>(null);
  const scanPulseMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const badgeRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    // Smooth continuous entry sequence (or demo phase 1 hold):
    // 0..2.5s approach from Z=8.6 -> 6.9, 2.5..5.5s wait & scan (barrier lifts), 5.5..8.5s drive inside Z=2.2
    const cycle = demoActive && demoPhaseIndex === 1 ? 5.2 : t % 10;
    let targetZ = 8.4;
    if (cycle < 2.2) {
      targetZ = THREE.MathUtils.lerp(8.6, 7.0, cycle / 2.2);
    } else if (cycle < 5.0) {
      targetZ = 7.0;
    } else if (cycle < 8.4) {
      targetZ = THREE.MathUtils.lerp(7.0, 2.3, (cycle - 5.0) / 3.4);
    } else {
      targetZ = 8.6;
    }

    if (approachCarRef.current) {
      approachCarRef.current.position.z = THREE.MathUtils.damp(
        approachCarRef.current.position.z,
        targetZ,
        5.0,
        delta
      );
    }

    const carNearGate = targetZ < 7.6 && targetZ > 4.2;
    if (barrierArmRef.current) {
      const desiredAngle = carNearGate ? 1.18 : 0;
      barrierArmRef.current.rotation.z = THREE.MathUtils.damp(
        barrierArmRef.current.rotation.z,
        desiredAngle,
        5.5,
        delta
      );
    }

    if (scanPulseMatRef.current) {
      const pulse = carNearGate ? 0.25 + Math.abs(Math.sin(t * 5.0)) * 0.35 : 0.08;
      scanPulseMatRef.current.opacity = pulse;
      scanPulseMatRef.current.emissiveIntensity = carNearGate ? 1.5 : 0.5;
    }

    if (badgeRef.current) {
      badgeRef.current.position.y = 4.42 + Math.sin(t * 2.2) * 0.08;
    }
  });

  return (
    <group>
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
        {/* Booth Smoked Glass Window */}
        <mesh position={[0.45, 1.45, 0.35]}>
          <boxGeometry args={[0.68, 0.85, 0.95]} />
          <meshPhysicalMaterial
            color="#0F172A"
            clearcoat={1}
            roughness={0.1}
          />
        </mesh>
        <pointLight position={[0, 1.7, 0]} intensity={0.6} distance={4} color="#FDE68A" />
      </group>

      {/* Boom Barrier Gate Pedestal & Articulated Arm */}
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

      {/* ANPR License-Plate Scanner Arch (Bridging Road to Interior Floor) */}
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

        {/* Glowing Cyan ANPR Camera Lens */}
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

        {/* Hovering ANPR Plate Scanner Indicator */}
        <group ref={badgeRef} position={[0, 4.42, 0]}>
          <Html center distanceFactor={16}>
            <div className="pointer-events-none whitespace-nowrap border border-cyan-400/60 bg-[#0B0D10]/90 px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-cyan-300 uppercase">
              ANPR ARCH · SCANNING PLATE
            </div>
          </Html>
        </group>
      </group>

      {/* Incoming Animated Vehicle */}
      <group ref={approachCarRef} position={[-6.5, 0, 8.4]}>
        <SculptedVehicle paintColor="#EEF2F7" stageId="checked_in" />
      </group>
    </group>
  );
}

/**
 * BAY 01: Yellow & Blue Automatic Gantry Car Wash Machine
 * PROXIMITY-TRIGGERED: Brushes & water/foam spray ONLY activate when car enters wash zone!
 */
function AutomaticCarWashBay({
  bay,
  bx,
  isSelected,
  onSelectBay,
}: {
  bay: ControlTowerBay;
  bx: number;
  isSelected: boolean;
  onSelectBay: (bayNumber: string) => void;
}) {
  const carRef = useRef<THREE.Group>(null);
  const leftBrushRef = useRef<THREE.Mesh>(null);
  const rightBrushRef = useRef<THREE.Mesh>(null);
  const topBrushRef = useRef<THREE.Mesh>(null);
  const mistGroupRef = useRef<THREE.Group>(null);
  const brushSpeedRef = useRef<number>(0);

  const gantryLocalZ = -0.35;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    let carLocalZ = 999;

    if (bay.occupied && carRef.current) {
      // Smoothly glides into the gantry, holds inside for washing, exits & pauses (clearly stationary outside zone!)
      const cycle = t % 12;
      if (cycle < 2.2) {
        carLocalZ = 2.65; // Parked outside gantry (brushes stationary)
      } else if (cycle < 4.5) {
        carLocalZ = THREE.MathUtils.lerp(2.65, -0.35, (cycle - 2.2) / 2.3);
      } else if (cycle < 7.8) {
        carLocalZ = -0.35; // Centered inside automatic wash tunnel
      } else if (cycle < 9.8) {
        carLocalZ = THREE.MathUtils.lerp(-0.35, -3.1, (cycle - 7.8) / 2.0);
      } else {
        carLocalZ = -3.1; // Exited wash zone (brushes stop!)
      }
      carRef.current.position.z = carLocalZ;
    }

    // PROXIMITY CHECK (CRITICAL)
    const inWashZone =
      bay.occupied && Math.abs(carLocalZ - gantryLocalZ) < 1.95;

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

    if (mistGroupRef.current) {
      mistGroupRef.current.visible = brushSpeedRef.current > 0.6;
      if (mistGroupRef.current.visible) {
        mistGroupRef.current.children.forEach((child, idx) => {
          const [, baseY, , phase] = WASH_MIST_OFFSETS[idx];
          child.position.y = baseY + Math.sin(t * 3.0 + phase) * 0.16;
        });
      }
    }
  });

  return (
    <group
      position={[bx, 0, -2.6]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBay(bay.bayNumber);
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    >
      {/* Clean Epoxy Pad + Painted Border */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.024, 6.8]} />
        <meshStandardMaterial
          color={isSelected ? "#243044" : "#151D2B"}
          roughness={0.34}
          metalness={0.32}
        />
      </mesh>
      <mesh position={[-2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.015, 6.8]} />
        <meshStandardMaterial color={isSelected ? "#C8A97E" : "#38BDF8"} />
      </mesh>
      <mesh position={[2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.015, 6.8]} />
        <meshStandardMaterial color={isSelected ? "#C8A97E" : "#38BDF8"} />
      </mesh>

      {/* Painted Floor Bay Number */}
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
        {/* Yellow Side Columns */}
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
            {/* Blue Side Shroud Accent */}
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

        {/* Top Yellow & Blue Gantry Bridge */}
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

        {/* Water Spray Nozzle Bars */}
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

        {/* Left Spinning Side Brush */}
        <mesh ref={leftBrushRef} position={[-1.16, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.95, 14]} />
          <meshStandardMaterial color="#2563EB" roughness={0.75} />
        </mesh>

        {/* Right Spinning Side Brush */}
        <mesh ref={rightBrushRef} position={[1.16, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.38, 0.38, 1.95, 14]} />
          <meshStandardMaterial color="#2563EB" roughness={0.75} />
        </mesh>

        {/* Overhead Horizontal Roller Brush */}
        <mesh
          ref={topBrushRef}
          position={[0, 2.02, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.36, 0.36, 2.15, 14]} />
          <meshStandardMaterial color="#EAB308" roughness={0.75} />
        </mesh>

        {/* Proximity-Triggered Water & Foam Mist Particles */}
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

        <pointLight position={[0, 2.7, 0]} intensity={1.4} distance={6.5} color="#E0F2FE" />
      </group>

      {/* Wash Bay Vehicle */}
      {bay.occupied && (
        <group ref={carRef} position={[0, 0, 2.4]}>
          <SculptedVehicle
            paintColor={INDIAN_CAR_PAINTS["BAY 01"]}
            stageId={bay.stageId}
          />
        </group>
      )}

      {/* Status Pill */}
      <Html position={[0, 0.16, 3.6]} center distanceFactor={16}>
        <div
          className={`pointer-events-none whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${
            isSelected
              ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
              : "border-cyan-400/60 bg-[#0B0D10]/90 text-cyan-200"
          }`}
        >
          {bay.bayNumber} · WASH TUNNEL
          {bay.occupied && bay.plate ? ` · ${bay.plate}` : ""}
        </div>
      </Html>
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
  hasHoseWorker,
  onSelectBay,
}: {
  bay: ControlTowerBay;
  bx: number;
  isSelected: boolean;
  hasHoseWorker?: boolean;
  onSelectBay: (bayNumber: string) => void;
}) {
  const paintColor = INDIAN_CAR_PAINTS[bay.bayNumber] ?? "#1D3B6E";

  return (
    <group
      position={[bx, 0, -2.6]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectBay(bay.bayNumber);
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    >
      {/* Clean Epoxy Bay Pad */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.024, 6.8]} />
        <meshStandardMaterial
          color={isSelected ? "#243044" : "#151D2B"}
          roughness={0.34}
          metalness={0.32}
        />
      </mesh>
      <mesh position={[-2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.015, 6.8]} />
        <meshStandardMaterial color={isSelected ? "#C8A97E" : "#DC2626"} />
      </mesh>
      <mesh position={[2.06, 0.024, 0]}>
        <boxGeometry args={[0.08, 0.015, 6.8]} />
        <meshStandardMaterial color={isSelected ? "#C8A97E" : "#DC2626"} />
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

      {/* Red Steel Curved Overhead Canopy Structure & Equipment Columns */}
      <group position={[0, 0, -0.2]}>
        {[-1.85, 1.85].map((cx, idx) => (
          <group key={idx} position={[cx, 0, 0]}>
            {/* Equipment Column */}
            <mesh position={[0, 1.8, -1.6]} castShadow>
              <boxGeometry args={[0.22, 3.6, 0.34]} />
              <meshStandardMaterial
                color="#B91C1C"
                roughness={0.35}
                metalness={0.65}
              />
            </mesh>
            <mesh position={[0, 1.8, 1.6]} castShadow>
              <boxGeometry args={[0.22, 3.6, 0.34]} />
              <meshStandardMaterial
                color="#B91C1C"
                roughness={0.35}
                metalness={0.65}
              />
            </mesh>
            {/* Vacuum / Pressure Equipment Cabinet */}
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

        {/* Curved Overhead Red Canopy Roof Hood */}
        <mesh position={[-0.95, 3.68, 0]} rotation={[0, 0, 0.14]} castShadow>
          <boxGeometry args={[2.15, 0.16, 4.2]} />
          <meshStandardMaterial
            color="#DC2626"
            roughness={0.32}
            metalness={0.6}
          />
        </mesh>
        <mesh position={[0.95, 3.68, 0]} rotation={[0, 0, -0.14]} castShadow>
          <boxGeometry args={[2.15, 0.16, 4.2]} />
          <meshStandardMaterial
            color="#DC2626"
            roughness={0.32}
            metalness={0.6}
          />
        </mesh>

        {/* Overhead LED Strip */}
        <mesh position={[0, 3.55, 0]}>
          <boxGeometry args={[2.8, 0.06, 0.14]} />
          <meshStandardMaterial
            color={bay.isBottleneck ? "#F59E0B" : "#C8A97E"}
            emissive={bay.isBottleneck ? "#F59E0B" : "#C8A97E"}
            emissiveIntensity={bay.occupied ? 1.2 : 0.25}
          />
        </mesh>

        {/* Suspended Overhead Vacuum / Air Hoses */}
        {[-1.35, 1.35].map((hx, idx) => (
          <group key={idx} position={[hx, 0, 0.25]}>
            <mesh position={[0, 2.75, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1.5, 8]} />
              <meshStandardMaterial color="#0F172A" roughness={0.7} />
            </mesh>
            <mesh position={[idx === 0 ? 0.14 : -0.14, 1.9, 0.1]} rotation={[0, 0, idx === 0 ? 0.35 : -0.35]}>
              <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} />
              <meshStandardMaterial color="#111827" roughness={0.7} />
            </mesh>
          </group>
        ))}

        {bay.occupied && (
          <pointLight position={[0, 3.2, 0]} intensity={1.45} distance={6.5} color="#FFF3D6" />
        )}
      </group>

      {bay.occupied && (
        <SculptedVehicle
          position={[0, 0, 0.1]}
          paintColor={paintColor}
          stageId={bay.stageId}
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

      <Html position={[0, 0.16, 3.6]} center distanceFactor={16}>
        <div
          className={`pointer-events-none whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${
            isSelected
              ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
              : bay.isBottleneck
                ? "border-amber-400 bg-[#0B0D10]/90 text-amber-300"
                : "border-[#2A2E35] bg-[#0B0D10]/90 text-[#F5F5F7]"
          }`}
        >
          {bay.bayNumber}
          {bay.occupied && bay.plate ? ` · ${bay.plate}` : " · OPEN"}
        </div>
      </Html>
    </group>
  );
}

/**
 * BAY 04: Detailing & Paint/Polish Bay (Light-Industrial Partition, Hazard Stripes, Chemical Rack & Tool Cart)
 */
function DetailingPolishBay({
  bay,
  bx,
  isSelected,
  onSelectBay,
}: {
  bay: ControlTowerBay;
  bx: number;
  isSelected: boolean;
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
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    >
      {/* Epoxy Bay Pad */}
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.024, 6.8]} />
        <meshStandardMaterial
          color={isSelected ? "#243044" : "#161E2D"}
          roughness={0.3}
          metalness={0.35}
        />
      </mesh>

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

      {/* Emerald Readiness Floor Strip when Ready */}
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

      {/* Light-Industrial Partial Partition Wall (Right Side of Bay 04) */}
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

      {/* Overhead Inspection Lights (Bright Warm Ring + Panel Frame) */}
      <mesh position={[0, 3.25, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.15, 0.05, 12, 36]} />
        <meshStandardMaterial
          ref={qcRingRef}
          color="#FEF3C7"
          emissive="#FDE68A"
          emissiveIntensity={1.1}
        />
      </mesh>
      <pointLight position={[0, 3.1, 0.1]} intensity={1.75} distance={7.5} color="#FFFBEB" />

      {/* Chemical / Bottle Storage Rack Against Bay 04 Partition */}
      <group position={[1.76, 0, -1.65]}>
        <mesh position={[0, 0.95, 0]} castShadow>
          <boxGeometry args={[0.45, 1.9, 1.4]} />
          <meshStandardMaterial color="#1E293B" roughness={0.5} metalness={0.6} />
        </mesh>
        {/* Colorful Detailing Bottles */}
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

      {/* Vehicle Inside Detailing Bay */}
      {bay.occupied && (
        <SculptedVehicle
          position={[0, 0, 0.1]}
          paintColor={INDIAN_CAR_PAINTS["BAY 04"]}
          stageId={bay.stageId}
        />
      )}

      {/* 2 Detailing Specialists Actively Polishing & Spraying Beside the Car */}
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

      <Html position={[0, 0.16, 3.6]} center distanceFactor={16}>
        <div
          className={`pointer-events-none whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${
            isSelected
              ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
              : bay.stageId === "ready"
                ? "border-emerald-400/70 bg-[#0B0D10]/90 text-emerald-300"
                : "border-[#C8A97E]/70 bg-[#0B0D10]/90 text-[#F5F5F7]"
          }`}
        >
          {bay.bayNumber} · DETAILING
          {bay.occupied && bay.plate ? ` · ${bay.plate}` : ""}
        </div>
      </Html>
    </group>
  );
}

/**
 * Stockroom Shelves + Showroom / Number Plate Pickup Desk Corner
 */
function StockroomAndShowroom({
  stock,
  stockOpen,
  onSelectStockroom,
}: {
  stock: StockItem[];
  stockOpen: boolean;
  onSelectStockroom: () => void;
}) {
  const alertLightRef = useRef<THREE.MeshStandardMaterial>(null);
  const lowStockExists = stock.some((s) => s.percent < s.reorderThreshold);

  useFrame((state) => {
    if (alertLightRef.current && lowStockExists) {
      alertLightRef.current.emissiveIntensity =
        0.65 + Math.sin(state.clock.elapsedTime * 4.0) * 0.55;
    }
  });

  return (
    <group>
      {/* Stockroom Corner (X = +10.8, Z = -4.2) */}
      <group
        position={[10.8, 0, -4.2]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectStockroom();
        }}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      >
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[2.9, 0.028, 4.4]} />
          <meshStandardMaterial
            color={stockOpen ? "#233044" : "#151D2B"}
            roughness={0.4}
            metalness={0.3}
          />
        </mesh>

        {/* Shelving Posts & Tiers */}
        {[
          [-0.7, 1.5, -1.5],
          [0.7, 1.5, -1.5],
          [-0.7, 1.5, 1.5],
          [0.7, 1.5, 1.5],
        ].map(([sx, sy, sz], i) => (
          <mesh key={i} position={[sx, sy, sz]} castShadow>
            <boxGeometry args={[0.1, 3.0, 0.1]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}

        {[0.55, 1.45, 2.35].map((shelfY) => (
          <mesh key={shelfY} position={[0, shelfY, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.08, 3.1]} />
            <meshStandardMaterial color="#1E293B" metalness={0.65} roughness={0.5} />
          </mesh>
        ))}

        {/* Drums & Boxes */}
        <mesh position={[0, 0.9, -0.85]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.62, 14]} />
          <meshStandardMaterial color="#475569" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.9, 0.0]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.62, 14]} />
          <meshStandardMaterial color="#334155" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.85, 0.85]} castShadow>
          <boxGeometry args={[0.68, 0.5, 0.7]} />
          <meshStandardMaterial color="#C8A97E" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.75, -0.75]} castShadow>
          <boxGeometry args={[0.72, 0.48, 0.82]} />
          <meshStandardMaterial color="#64748B" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.75, 0.38]} castShadow>
          <boxGeometry args={[0.78, 0.48, 0.92]} />
          <meshStandardMaterial
            ref={alertLightRef}
            color={lowStockExists ? "#B91C1C" : "#C8A97E"}
            emissive={lowStockExists ? "#EF4444" : "#000000"}
            emissiveIntensity={lowStockExists ? 0.85 : 0}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 2.65, -0.2]} castShadow>
          <boxGeometry args={[0.8, 0.48, 1.2]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>

        <Html position={[0, 3.5, 0]} center distanceFactor={16}>
          <div
            className={`pointer-events-none w-36 border px-2.5 py-1.5 backdrop-blur-md ${
              stockOpen
                ? "border-[#C8A97E] bg-[#0B0D10]/95"
                : lowStockExists
                  ? "border-rose-500/70 bg-[#0B0D10]/90"
                  : "border-[#2A2E35] bg-[#0B0D10]/90"
            }`}
          >
            <div className="flex items-center justify-between font-mono text-[8px] font-bold tracking-wider uppercase">
              <span className="text-[#F5F5F7]">STOCKROOM</span>
              {lowStockExists && <span className="text-rose-400">REORDER</span>}
            </div>
            <div className="mt-1 space-y-1">
              {stock.slice(0, 4).map((s) => {
                const low = s.percent < s.reorderThreshold;
                return (
                  <div key={s.id} className="h-1 w-full bg-[#1E293B]">
                    <div
                      className={`h-full ${low ? "bg-rose-500" : "bg-[#C8A97E]"}`}
                      style={{ width: `${Math.max(8, s.percent)}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </Html>
      </group>

      {/* Showroom & Number Plate Pickup Desk Corner (X = +10.4, Z = +2.4) */}
      <group position={[10.4, 0, 2.4]}>
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.028, 4.0]} />
          <meshStandardMaterial color="#18202E" roughness={0.25} metalness={0.35} />
        </mesh>
        {/* Reception Counter */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.1, 1.1, 2.5]} />
          <meshPhysicalMaterial
            color="#111827"
            clearcoat={1}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[-0.56, 0.55, 0]}>
          <boxGeometry args={[0.04, 0.9, 2.4]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={0.35}
          />
        </mesh>
        {/* Counter Display Monitor */}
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

        {/* Female Reception Specialist & Stockroom Coordinator */}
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
  demoActive,
  demoPhaseIndex,
  selectedBay,
  stockOpen,
  onSelectBay,
  onSelectStockroom,
  cameraPosition,
  cameraTarget,
  transitionKey,
  onUserInteract,
}: {
  bays: ControlTowerBay[];
  stock: StockItem[];
  demoActive?: boolean;
  demoPhaseIndex?: number;
  selectedBay: string | null;
  stockOpen: boolean;
  onSelectBay: (bayNumber: string) => void;
  onSelectStockroom: () => void;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  transitionKey: number;
  onUserInteract: () => void;
}) {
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
      <color attach="background" args={["#0c1220"]} />
      <fog attach="fog" args={["#0c1220", 22, 54]} />

      <EnvironmentErrorBoundary>
        <Suspense fallback={null}>
          <Environment preset="city" environmentIntensity={0.65} />
        </Suspense>
      </EnvironmentErrorBoundary>

      <hemisphereLight args={["#dbeafe", "#0f172a", 0.5]} />
      <directionalLight
        position={[11, 19, 13]}
        intensity={1.6}
        color="#FFF5E4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        position={[-6, 9, -15]}
        intensity={1.1}
        color="#93C5FD"
      />

      <CameraRig
        cameraPosition={cameraPosition}
        cameraTarget={cameraTarget}
        transitionKey={transitionKey}
        onUserInteract={onUserInteract}
      />

      {/* Clean Industrial Epoxy Concrete Floor INSIDE Compound (NO interior roads/crosswalks) */}
      <mesh position={[0, -0.18, -1.25]} receiveShadow>
        <boxGeometry args={[25, 0.36, 14.5]} />
        <meshStandardMaterial
          color="#1c2330"
          roughness={0.36}
          metalness={0.28}
        />
      </mesh>

      <Grid
        position={[0, 0.004, -1.25]}
        args={[25, 14.5]}
        cellSize={1}
        cellThickness={0.45}
        cellColor="#263042"
        sectionSize={5}
        sectionThickness={0.9}
        sectionColor="#364257"
        fadeDistance={30}
        fadeStrength={1.0}
      />
      <ContactShadows
        position={[0, 0.008, -1.25]}
        opacity={0.42}
        scale={28}
        blur={2.0}
        far={5}
        resolution={256}
        frames={1}
        color="#020617"
      />

      {/* Back Wall (Smoked Glass + Steel Framing + Shutter Doors) */}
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

        <mesh position={[0, 5.9, 0.14]} castShadow>
          <boxGeometry args={[25.2, 0.44, 0.38]} />
          <meshStandardMaterial color="#131926" metalness={0.75} roughness={0.4} />
        </mesh>
        <mesh position={[0, 5.67, 0.34]}>
          <boxGeometry args={[24.6, 0.065, 0.04]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={0.35}
          />
        </mesh>

        <Html position={[0, 5.9, 0.44]} center distanceFactor={18}>
          <div className="pointer-events-none whitespace-nowrap border border-[#C8A97E]/55 bg-[#0B0D10]/90 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.25em] text-[#C8A97E] uppercase">
            {"Z3 WASH FACTORY · CONTROL TOWER"}
          </div>
        </Html>
      </group>

      {/* Perimeter Fence/Walls Separating Clean Floor from Exterior Road */}
      <FactoryPerimeter />

      {/* Exterior Street, Sidewalks, Streetlights, Passing Traffic & Pedestrians */}
      <ExteriorEnvironment />

      {/* Security Booth, Boom Barrier & ANPR Arch */}
      <EntryGateSystem
        demoActive={demoActive}
        demoPhaseIndex={demoPhaseIndex}
      />

      {/* Specialized Interior Bays (BAY 01..04) */}
      <AutomaticCarWashBay
        bay={bay1}
        bx={BAY_X_POSITIONS["BAY 01"]}
        isSelected={selectedBay === "BAY 01"}
        onSelectBay={onSelectBay}
      />
      <RedServiceCanopyBay
        bay={bay2}
        bx={BAY_X_POSITIONS["BAY 02"]}
        isSelected={selectedBay === "BAY 02"}
        hasHoseWorker
        onSelectBay={onSelectBay}
      />
      <RedServiceCanopyBay
        bay={bay3}
        bx={BAY_X_POSITIONS["BAY 03"]}
        isSelected={selectedBay === "BAY 03"}
        onSelectBay={onSelectBay}
      />
      <DetailingPolishBay
        bay={bay4}
        bx={BAY_X_POSITIONS["BAY 04"]}
        isSelected={selectedBay === "BAY 04"}
        onSelectBay={onSelectBay}
      />

      {/* Stockroom & Showroom Pickup Corner */}
      <StockroomAndShowroom
        stock={stock}
        stockOpen={stockOpen}
        onSelectStockroom={onSelectStockroom}
      />

      {/* 3 Roaming Interior Staff Walking Smoothly Between Bays, Showroom & Stockroom */}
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
  demoActive = false,
  demoPhaseIndex = 0,
  demoPhaseLabel,
}: FactoryControlTowerProps) {
  const [presetIdx, setPresetIdx] = useState<number>(0);
  const [selectedBayNumber, setSelectedBayNumber] = useState<string | null>(
    null
  );
  const [stockPanelOpen, setStockPanelOpen] = useState<boolean>(false);
  const [autoTour, setAutoTour] = useState<boolean>(false);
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

  return (
    <section
      id="control-tower"
      className="border-t border-[#2A2E35]/80 bg-transparent py-10"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Section Header */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#2A2E35]/80 pb-5 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              {"00B // 3D LIVE FACTORY CONTROL TOWER"}
            </span>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              ARCHITECTURAL BAY FLOOR &amp; TELEMETRY VIEW
            </h2>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
              Live compound featuring exterior street traffic, ANPR boom-barrier
              gate, proximity-triggered Bay 01 wash tunnel, Red Canopy bays
              02–03, Detailing bay 04, and Stockroom/Showroom.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {demoActive && demoPhaseLabel && (
              <span className="inline-flex items-center gap-2 border border-[#C8A97E] bg-[#14171D]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#C8A97E] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#C8A97E] animate-pulse" />
                {demoPhaseLabel}
              </span>
            )}
            <button
              type="button"
              onClick={handleSelectStockroom}
              className={`inline-flex cursor-pointer items-center gap-2 border px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                stockPanelOpen
                  ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10] font-bold"
                  : lowStockCount > 0
                    ? "border-rose-500/60 bg-[#14171D]/80 text-rose-300 hover:border-rose-400"
                    : "border-[#2A2E35] bg-[#14171D]/80 text-[#F5F5F7] hover:border-[#C8A97E]"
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
            dpr={[1, 2]}
            camera={{ position: CAMERA_PRESETS[0].position, fov: 42 }}
          >
            <FactoryScene
              bays={bays}
              stock={stock}
              demoActive={demoActive}
              demoPhaseIndex={demoPhaseIndex}
              selectedBay={selectedBayNumber}
              stockOpen={stockPanelOpen}
              onSelectBay={handleSelectBay}
              onSelectStockroom={handleSelectStockroom}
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
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              &gt;45m Bottleneck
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
            <div className="absolute top-4 right-4 z-20 w-[calc(100%-2rem)] max-w-xs border border-[#C8A97E]/60 bg-[#14171D]/88 p-4 shadow-2xl backdrop-blur-xl sm:w-80">
              <div className="flex items-start justify-between gap-2 border-b border-[#2A2E35] pb-3">
                <div>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                    {"STOCKROOM // CONSUMABLES"}
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#F5F5F7]">
                    LIVE SUPPLY LEVELS
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setStockPanelOpen(false)}
                  aria-label="Close stockroom panel"
                  className="cursor-pointer border border-[#2A2E35] bg-[#0B0D10] p-1 text-[#94A3B8] hover:border-[#C8A97E] hover:text-[#F5F5F7]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 space-y-3">
                {stock.map((item) => {
                  const needsReorder = item.percent < item.reorderThreshold;
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#F5F5F7]">
                          {item.name}
                        </span>
                        <div className="flex items-center gap-1.5">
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
                      <div className="font-mono text-[9px] text-[#94A3B8]">
                        {item.unitLabel} · {item.category}
                      </div>
                    </div>
                  );
                })}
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
