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
    position: [13.5, 10.2, 16.5],
    target: [0, 0.7, -0.5],
  },
  {
    id: "top",
    label: "Top View",
    position: [0.01, 21.5, 0.8],
    target: [0, 0, -0.5],
  },
  {
    id: "entry",
    label: "Entry Gate",
    position: [-17.5, 4.8, 11.2],
    target: [-10.5, 1.3, 4.2],
  },
  {
    id: "bays",
    label: "Wash Bays",
    position: [0.5, 4.8, 10.8],
    target: [0, 1.0, -2.0],
  },
  {
    id: "stockroom",
    label: "Stockroom",
    position: [16.2, 4.6, 3.2],
    target: [10.8, 1.4, -3.8],
  },
];

const BAY_X_POSITIONS: Record<string, number> = {
  "BAY 01": -7.5,
  "BAY 02": -2.5,
  "BAY 03": 2.5,
  "BAY 04": 7.5,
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

const FOAM_PARTICLE_OFFSETS: [number, number, number, number][] = [
  [-0.9, 0.75, -1.2, 0.0],
  [0.92, 0.82, -0.7, 1.1],
  [-0.85, 0.95, 0.3, 2.2],
  [0.88, 0.68, 0.9, 3.1],
  [0.0, 1.35, -0.4, 0.7],
  [-0.45, 1.25, 0.8, 1.8],
  [0.52, 1.18, -1.0, 2.7],
  [0.0, 0.88, 1.45, 3.8],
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
  position,
  rotationY = 0,
  paintColor,
  stageId,
}: {
  position: [number, number, number];
  rotationY?: number;
  paintColor: string;
  stageId?: string;
}) {
  const headlightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (headlightMatRef.current) {
      if (stageId === "ready") {
        const pulse =
          1.15 + Math.sin(state.clock.elapsedTime * 2.6) * 0.45;
        headlightMatRef.current.emissiveIntensity = pulse;
      } else {
        headlightMatRef.current.emissiveIntensity = 0.85;
      }
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Sculpted Main Chassis Body */}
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

      {/* Sloped Sculpted Hood */}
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

      {/* Rear Trunk Deck */}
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

      {/* Cabin Roof Crown */}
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

      {/* Sloped Front Windshield */}
      <mesh
        position={[0, 0.86, -0.82]}
        rotation={[-0.64, 0, 0]}
        castShadow
      >
        <boxGeometry args={[1.42, 0.04, 0.78]} />
        <meshPhysicalMaterial
          color="#0B1322"
          metalness={0.4}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>

      {/* Sloped Rear Windshield */}
      <mesh
        position={[0, 0.86, 1.08]}
        rotation={[0.58, 0, 0]}
        castShadow
      >
        <boxGeometry args={[1.42, 0.04, 0.76]} />
        <meshPhysicalMaterial
          color="#0B1322"
          metalness={0.4}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>

      {/* Front Grille & Lower Splitter */}
      <mesh position={[0, 0.34, -1.91]}>
        <boxGeometry args={[1.3, 0.2, 0.06]} />
        <meshStandardMaterial
          color="#090B10"
          roughness={0.6}
          metalness={0.4}
        />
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

      {/* Glowing Dual LED Headlights */}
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

      {/* Glowing Red Tail Lights + Center Light Strip */}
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
          {/* Dark Wheel Well Arch Trim */}
          <mesh position={[-side * 0.04, 0.09, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.35, 0.35, 0.12, 20, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#090B10" roughness={0.85} />
          </mesh>
          {/* Tire */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.22, 20]} />
            <meshStandardMaterial
              color="#0B0D10"
              roughness={0.85}
              metalness={0.15}
            />
          </mesh>
          {/* Metallic Alloy Rim */}
          <mesh
            position={[side * 0.08, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.17, 0.17, 0.08, 16]} />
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

function TechnicianFigure({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    groupRef.current.position.y =
      position[1] + Math.sin(state.clock.elapsedTime * 1.8) * 0.018;
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Boots / Legs (Dark Navy Uniform) */}
      {[-0.09, 0.09].map((lx, idx) => (
        <mesh key={idx} position={[lx, 0.38, 0]} castShadow>
          <boxGeometry args={[0.14, 0.76, 0.16]} />
          <meshStandardMaterial color="#172554" roughness={0.75} />
        </mesh>
      ))}
      {/* Torso (Navy Uniform) */}
      <mesh position={[0, 1.02, 0]} castShadow>
        <boxGeometry args={[0.38, 0.54, 0.22]} />
        <meshStandardMaterial color="#1E3A8A" roughness={0.65} />
      </mesh>
      {/* Safety Vest Accent Band */}
      <mesh position={[0, 1.02, 0]}>
        <boxGeometry args={[0.4, 0.36, 0.24]} />
        <meshStandardMaterial
          color="#D97706"
          emissive="#D97706"
          emissiveIntensity={0.18}
          roughness={0.5}
        />
      </mesh>
      {/* Arms */}
      {[-0.24, 0.24].map((ax, idx) => (
        <mesh key={idx} position={[ax, 1.0, 0]} castShadow>
          <boxGeometry args={[0.1, 0.46, 0.12]} />
          <meshStandardMaterial color="#1E3A8A" roughness={0.7} />
        </mesh>
      ))}
      {/* Head */}
      <mesh position={[0, 1.44, 0]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshStandardMaterial color="#D6B49A" roughness={0.65} />
      </mesh>
      {/* Studio Cap */}
      <mesh position={[0, 1.53, 0]}>
        <cylinderGeometry args={[0.145, 0.145, 0.07, 14]} />
        <meshStandardMaterial color="#0F172A" roughness={0.5} />
      </mesh>
    </group>
  );
}

function BayStageAnimations({ stageId }: { stageId?: string }) {
  const scanBarRef = useRef<THREE.Mesh>(null);
  const sprayArmRef = useRef<THREE.Group>(null);
  const foamGroupRef = useRef<THREE.Group>(null);
  const qcRingRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    if (scanBarRef.current && stageId === "checked_in") {
      scanBarRef.current.position.z = Math.sin(t * 1.8) * 1.95;
    }

    if (sprayArmRef.current && stageId === "washing_completed") {
      sprayArmRef.current.rotation.y += delta * 2.2;
    }

    if (foamGroupRef.current && stageId === "washing_completed") {
      foamGroupRef.current.children.forEach((child, idx) => {
        const [, baseY, , phase] = FOAM_PARTICLE_OFFSETS[idx];
        child.position.y = baseY + Math.sin(t * 2.4 + phase) * 0.14;
      });
    }

    if (
      qcRingRef.current &&
      (stageId === "polishing" || stageId === "qc")
    ) {
      qcRingRef.current.emissiveIntensity = 0.8 + Math.sin(t * 3.0) * 0.45;
    }
  });

  if (stageId === "checked_in") {
    return (
      <mesh ref={scanBarRef} position={[0, 0.85, 0]}>
        <boxGeometry args={[2.35, 1.25, 0.05]} />
        <meshStandardMaterial
          color="#22D3EE"
          emissive="#06B6D4"
          emissiveIntensity={1.2}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>
    );
  }

  if (stageId === "washing_completed") {
    return (
      <>
        {/* Rotating Overhead Spray Arms */}
        <group ref={sprayArmRef} position={[0, 2.85, 0]}>
          <mesh>
            <boxGeometry args={[2.8, 0.07, 0.08]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[0.08, 0.07, 2.8]} />
            <meshStandardMaterial
              color="#94A3B8"
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
          {[-1.3, 1.3].map((nx, idx) => (
            <mesh key={idx} position={[nx, -0.06, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.08, 10]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#38BDF8"
                emissiveIntensity={0.8}
              />
            </mesh>
          ))}
        </group>

        {/* Drifting Foam-Mist Particles */}
        <group ref={foamGroupRef}>
          {FOAM_PARTICLE_OFFSETS.map(([fx, fy, fz], idx) => (
            <mesh key={idx} position={[fx, fy, fz]}>
              <sphereGeometry args={[0.09, 10, 10]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#E0F2FE" : "#FFFFFF"}
                transparent
                opacity={0.45}
                roughness={0.4}
              />
            </mesh>
          ))}
        </group>
      </>
    );
  }

  if (stageId === "polishing" || stageId === "qc") {
    return (
      <mesh position={[0, 2.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.05, 0.045, 12, 36]} />
        <meshStandardMaterial
          ref={qcRingRef}
          color="#FEF3C7"
          emissive="#FDE68A"
          emissiveIntensity={1.0}
        />
      </mesh>
    );
  }

  if (stageId === "ready") {
    return (
      <>
        {/* Emerald Floor Readiness Strip */}
        <mesh position={[-1.95, 0.028, 0]}>
          <boxGeometry args={[0.07, 0.02, 5.8]} />
          <meshStandardMaterial
            color="#10B981"
            emissive="#10B981"
            emissiveIntensity={1.25}
          />
        </mesh>
        <mesh position={[1.95, 0.028, 0]}>
          <boxGeometry args={[0.07, 0.02, 5.8]} />
          <meshStandardMaterial
            color="#10B981"
            emissive="#10B981"
            emissiveIntensity={1.25}
          />
        </mesh>
      </>
    );
  }

  return null;
}

function EntryGateWithAnpr({
  demoActive,
  demoPhaseIndex,
}: {
  demoActive?: boolean;
  demoPhaseIndex?: number;
}) {
  const approachCarRef = useRef<THREE.Group>(null);
  const scanPulseRef = useRef<THREE.MeshStandardMaterial>(null);
  const badgeRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    if (approachCarRef.current) {
      const targetX = demoActive && demoPhaseIndex === 1 ? -10.8 : -13.6;
      approachCarRef.current.position.x = THREE.MathUtils.damp(
        approachCarRef.current.position.x,
        targetX,
        3.2,
        delta
      );
    }

    if (scanPulseRef.current) {
      // Smooth periodic ANPR pulse every ~3s
      const cycle = (Math.sin(t * 2.1) + 1) * 0.5;
      scanPulseRef.current.opacity = 0.08 + Math.pow(cycle, 3) * 0.35;
      scanPulseRef.current.emissiveIntensity = 0.6 + Math.pow(cycle, 3) * 1.4;
    }

    if (badgeRef.current) {
      badgeRef.current.position.y = 4.42 + Math.sin(t * 2.0) * 0.08;
    }
  });

  return (
    <>
      <group position={[-11.2, 0, 4.2]}>
        <mesh position={[0, 1.9, -1.7]} castShadow>
          <boxGeometry args={[0.28, 3.8, 0.28]} />
          <meshStandardMaterial
            color="#1E2532"
            roughness={0.4}
            metalness={0.8}
          />
        </mesh>
        <mesh position={[0, 1.9, 1.7]} castShadow>
          <boxGeometry args={[0.28, 3.8, 0.28]} />
          <meshStandardMaterial
            color="#1E2532"
            roughness={0.4}
            metalness={0.8}
          />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow>
          <boxGeometry args={[0.44, 0.38, 3.7]} />
          <meshStandardMaterial
            color="#151B26"
            roughness={0.4}
            metalness={0.8}
          />
        </mesh>

        {/* Yellow Hazard Curb Blocks */}
        <mesh position={[0, 0.16, -1.7]}>
          <boxGeometry args={[0.38, 0.32, 0.38]} />
          <meshStandardMaterial color="#D4A72C" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.16, 1.7]}>
          <boxGeometry args={[0.38, 0.32, 0.38]} />
          <meshStandardMaterial color="#D4A72C" roughness={0.55} />
        </mesh>

        {/* Glowing ANPR Camera Housing & Lens */}
        <mesh position={[-0.28, 3.56, 0]}>
          <boxGeometry args={[0.36, 0.22, 0.48]} />
          <meshStandardMaterial
            color="#0B0F17"
            roughness={0.25}
            metalness={0.85}
          />
        </mesh>
        <mesh position={[-0.47, 3.56, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.075, 0.05, 16]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={1.6}
          />
        </mesh>

        {/* Periodic ANPR Optical Scan Gate Sheet */}
        <mesh position={[0, 1.85, 0]}>
          <boxGeometry args={[0.04, 3.3, 3.05]} />
          <meshStandardMaterial
            ref={scanPulseRef}
            color="#38BDF8"
            emissive="#0EA5E9"
            emissiveIntensity={0.9}
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </mesh>

        {/* Hovering ANPR Scanning Badge */}
        <group ref={badgeRef} position={[0, 4.42, 0]}>
          <Html center distanceFactor={16}>
            <div className="pointer-events-none whitespace-nowrap border border-cyan-400/50 bg-[#0B0D10]/90 px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-cyan-300 uppercase">
              ANPR GATE · SCANNING PLATE
            </div>
          </Html>
        </group>
      </group>

      {/* Incoming Sculpted Approach Vehicle */}
      <group ref={approachCarRef} position={[-13.6, 0, 4.2]}>
        <SculptedVehicle
          position={[0, 0, 0]}
          rotationY={Math.PI / 2}
          paintColor="#EEF2F7"
          stageId={demoActive && demoPhaseIndex === 1 ? "ready" : "checked_in"}
        />
      </group>
    </>
  );
}

function StockroomSection({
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
    <group
      position={[11.2, 0, -3.8]}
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
      {/* Stockroom Floor Pad */}
      <mesh position={[0, 0.014, 0]} receiveShadow>
        <boxGeometry args={[3.5, 0.028, 4.7]} />
        <meshStandardMaterial
          color={stockOpen ? "#1E293B" : "#111827"}
          roughness={0.45}
          metalness={0.25}
        />
      </mesh>

      <mesh position={[-1.7, 0.028, 0]}>
        <boxGeometry args={[0.08, 0.018, 4.7]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.55} />
      </mesh>

      {/* Matte Steel Shelving Racks */}
      {[
        [-0.82, 1.5, -1.6],
        [0.82, 1.5, -1.6],
        [-0.82, 1.5, 1.6],
        [0.82, 1.5, 1.6],
      ].map(([sx, sy, sz], i) => (
        <mesh key={i} position={[sx, sy, sz]} castShadow>
          <boxGeometry args={[0.1, 3.0, 0.1]} />
          <meshStandardMaterial
            color="#334155"
            roughness={0.35}
            metalness={0.8}
          />
        </mesh>
      ))}

      {[0.55, 1.45, 2.35].map((shelfY) => (
        <mesh key={shelfY} position={[0, shelfY, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.68, 0.08, 3.28]} />
          <meshStandardMaterial
            color="#1E293B"
            roughness={0.5}
            metalness={0.65}
          />
        </mesh>
      ))}

      {/* Supply Drums & Boxes */}
      <mesh position={[0, 0.9, -0.9]} castShadow>
        <cylinderGeometry args={[0.32, 0.32, 0.62, 16]} />
        <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.9, 0.0]} castShadow>
        <cylinderGeometry args={[0.32, 0.32, 0.62, 16]} />
        <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.85, 0.95]} castShadow>
        <boxGeometry args={[0.75, 0.52, 0.75]} />
        <meshStandardMaterial color="#C8A97E" roughness={0.45} metalness={0.2} />
      </mesh>

      <mesh position={[0, 1.75, -0.85]} castShadow>
        <boxGeometry args={[0.8, 0.5, 0.9]} />
        <meshStandardMaterial color="#64748B" roughness={0.5} />
      </mesh>
      {/* Ceramic Kits Box with Pulsing Soft Red Alert if Below 20% */}
      <mesh position={[0, 1.75, 0.4]} castShadow>
        <boxGeometry args={[0.85, 0.5, 1.0]} />
        <meshStandardMaterial
          ref={alertLightRef}
          color={lowStockExists ? "#B91C1C" : "#C8A97E"}
          emissive={lowStockExists ? "#EF4444" : "#000000"}
          emissiveIntensity={lowStockExists ? 0.8 : 0}
          roughness={0.4}
        />
      </mesh>

      <mesh position={[0, 2.65, -0.3]} castShadow>
        <boxGeometry args={[0.9, 0.5, 1.3]} />
        <meshStandardMaterial color="#334155" roughness={0.55} />
      </mesh>

      {/* Floating Mini Status Bars Above Shelves */}
      <Html position={[0, 3.55, 0]} center distanceFactor={16}>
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
            {lowStockExists && (
              <span className="text-rose-400">REORDER</span>
            )}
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
      maxDistance={28}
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
  return (
    <>
      <color attach="background" args={["#0c1220"]} />
      <fog attach="fog" args={["#0c1220", 18, 42]} />

      {/* Studio City Reflections */}
      <EnvironmentErrorBoundary>
        <Suspense fallback={null}>
          <Environment preset="city" environmentIntensity={0.7} />
        </Suspense>
      </EnvironmentErrorBoundary>

      {/* Studio Key + Rim Lighting */}
      <hemisphereLight args={["#dbeafe", "#0f172a", 0.45]} />
      <directionalLight
        position={[10, 18, 12]}
        intensity={1.65}
        color="#FFF5E4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        position={[-6, 9, -15]}
        intensity={1.15}
        color="#93C5FD"
      />

      <CameraRig
        cameraPosition={cameraPosition}
        cameraTarget={cameraTarget}
        transitionKey={transitionKey}
        onUserInteract={onUserInteract}
      />

      {/* Polished Epoxy Concrete Floor */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[32, 0.36, 22]} />
        <meshStandardMaterial
          color="#131926"
          roughness={0.35}
          metalness={0.3}
        />
      </mesh>

      {/* Architectural Grid & Grounded Soft Contact Shadows */}
      <Grid
        position={[0, 0.004, 0]}
        args={[32, 22]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1E293B"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={34}
        fadeStrength={1.2}
      />
      <ContactShadows
        position={[0, 0.008, 0]}
        opacity={0.45}
        scale={32}
        blur={2.1}
        far={5}
        resolution={256}
        frames={1}
        color="#020617"
      />

      {/* Entry Drive Lane */}
      <mesh position={[-5.5, 0.011, 4.2]}>
        <boxGeometry args={[17, 0.01, 2.7]} />
        <meshStandardMaterial
          color="#0F172A"
          roughness={0.4}
          metalness={0.25}
        />
      </mesh>
      <mesh position={[-5.5, 0.015, 2.8]}>
        <boxGeometry args={[17, 0.012, 0.08]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.5} />
      </mesh>
      <mesh position={[-5.5, 0.015, 5.6]}>
        <boxGeometry args={[17, 0.012, 0.08]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.5} />
      </mesh>

      {/* Architectural Smoked-Glass Back Wall, Steel Framing & Rolled Shutter Doors */}
      <group position={[0, 0, -6.8]}>
        <mesh position={[0, 3.0, 0]}>
          <boxGeometry args={[24.8, 6.0, 0.14]} />
          <meshPhysicalMaterial
            color="#0F172A"
            transparent
            opacity={0.62}
            roughness={0.14}
            metalness={0.55}
            clearcoat={1}
          />
        </mesh>

        {/* Rolled-Up Sectional Shutter Doors Behind Bays 01-04 */}
        {[-7.5, -2.5, 2.5, 7.5].map((doorX) => (
          <group key={doorX} position={[doorX, 0, 0.16]}>
            {/* Door Side Tracks */}
            <mesh position={[-1.9, 1.85, 0]}>
              <boxGeometry args={[0.12, 3.7, 0.12]} />
              <meshStandardMaterial
                color="#334155"
                metalness={0.75}
                roughness={0.35}
              />
            </mesh>
            <mesh position={[1.9, 1.85, 0]}>
              <boxGeometry args={[0.12, 3.7, 0.12]} />
              <meshStandardMaterial
                color="#334155"
                metalness={0.75}
                roughness={0.35}
              />
            </mesh>
            {/* Rolled-up Shutter Drum Housing */}
            <mesh position={[0, 3.62, 0.06]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.28, 0.28, 3.85, 16]} />
              <meshStandardMaterial
                color="#1E293B"
                metalness={0.7}
                roughness={0.38}
              />
            </mesh>
            {/* Top Visible Ribbed Shutter Slats */}
            {[2.85, 3.1, 3.35].map((slatY) => (
              <mesh key={slatY} position={[0, slatY, 0.02]}>
                <boxGeometry args={[3.72, 0.2, 0.05]} />
                <meshStandardMaterial
                  color="#1E293B"
                  metalness={0.6}
                  roughness={0.45}
                />
              </mesh>
            ))}
          </group>
        ))}

        {/* Matte Steel Columns */}
        {[-12, -5, 0, 5, 10, 12.4].map((colX) => (
          <mesh key={colX} position={[colX, 3.05, 0.1]} castShadow>
            <boxGeometry args={[0.26, 6.1, 0.3]} />
            <meshStandardMaterial
              color="#1E293B"
              roughness={0.38}
              metalness={0.8}
            />
          </mesh>
        ))}

        {/* Top Steel Fascia & Champagne-Gold Trim */}
        <mesh position={[0, 5.9, 0.14]} castShadow>
          <boxGeometry args={[25.0, 0.44, 0.38]} />
          <meshStandardMaterial
            color="#131926"
            roughness={0.4}
            metalness={0.75}
          />
        </mesh>
        <mesh position={[0, 5.67, 0.34]}>
          <boxGeometry args={[24.4, 0.065, 0.04]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={0.35}
            roughness={0.25}
            metalness={0.85}
          />
        </mesh>

        <Html position={[0, 5.9, 0.44]} center distanceFactor={18}>
          <div className="pointer-events-none whitespace-nowrap border border-[#C8A97E]/55 bg-[#0B0D10]/90 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.25em] text-[#C8A97E] uppercase">
            Z3 WASH FACTORY · CONTROL TOWER
          </div>
        </Html>
      </group>

      {/* Four Numbered Wash Bays (BAY 01 to BAY 04) */}
      {bays.map((bay) => {
        const bx = BAY_X_POSITIONS[bay.bayNumber] ?? 0;
        const shortNum = BAY_SHORT_NUMBERS[bay.bayNumber] ?? "01";
        const isSelected = selectedBay === bay.bayNumber;
        const paintColor = INDIAN_CAR_PAINTS[bay.bayNumber] ?? "#EEF2F7";
        const ledColor = bay.isBottleneck
          ? "#F59E0B"
          : bay.stageId === "ready"
            ? "#10B981"
            : bay.occupied
              ? "#C8A97E"
              : "#334155";

        return (
          <group
            key={bay.bayNumber}
            position={[bx, 0, -2.0]}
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
            {/* Bay Epoxy Pad (Highlights Cleanly When Selected) */}
            <mesh position={[0, 0.012, 0]} receiveShadow>
              <boxGeometry args={[4.2, 0.024, 6.4]} />
              <meshStandardMaterial
                color={isSelected ? "#1E293B" : "#101724"}
                roughness={0.32}
                metalness={0.35}
              />
            </mesh>

            {/* Selection Highlight Rim */}
            {isSelected && (
              <mesh position={[0, 0.026, 3.16]}>
                <boxGeometry args={[4.2, 0.02, 0.1]} />
                <meshStandardMaterial
                  color="#C8A97E"
                  emissive="#C8A97E"
                  emissiveIntensity={1.2}
                />
              </mesh>
            )}

            {/* Yellow Safety Perimeter Stripes */}
            <mesh position={[-2.06, 0.022, 0]}>
              <boxGeometry args={[0.09, 0.015, 6.4]} />
              <meshStandardMaterial color="#D4A72C" roughness={0.5} />
            </mesh>
            <mesh position={[2.06, 0.022, 0]}>
              <boxGeometry args={[0.09, 0.015, 6.4]} />
              <meshStandardMaterial color="#D4A72C" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.022, -3.16]}>
              <boxGeometry args={[4.2, 0.015, 0.09]} />
              <meshStandardMaterial color="#D4A72C" roughness={0.5} />
            </mesh>

            {/* Painted Bay Number Stencil on Floor */}
            <Html
              position={[0, 0.03, 2.55]}
              transform
              rotation={[-Math.PI / 2, 0, 0]}
              distanceFactor={12}
            >
              <div className="pointer-events-none select-none font-display text-2xl font-extrabold tracking-widest text-[#94A3B8]/50">
                {shortNum}
              </div>
            </Html>

            {/* Matte Steel Overhead Bay Arch + Spray Gantry */}
            <mesh position={[-2.0, 1.9, -2.85]} castShadow>
              <boxGeometry args={[0.16, 3.8, 0.16]} />
              <meshStandardMaterial
                color="#263142"
                roughness={0.35}
                metalness={0.82}
              />
            </mesh>
            <mesh position={[2.0, 1.9, -2.85]} castShadow>
              <boxGeometry args={[0.16, 3.8, 0.16]} />
              <meshStandardMaterial
                color="#263142"
                roughness={0.35}
                metalness={0.82}
              />
            </mesh>
            <mesh position={[0, 3.72, -2.85]} castShadow>
              <boxGeometry args={[4.16, 0.18, 0.24]} />
              <meshStandardMaterial
                color="#263142"
                roughness={0.35}
                metalness={0.82}
              />
            </mesh>

            {/* Overhead Horizontal Spray / LED Gantry Rail */}
            <mesh position={[-2.0, 1.9, 0.1]} castShadow>
              <boxGeometry args={[0.14, 3.8, 0.14]} />
              <meshStandardMaterial
                color="#1E293B"
                roughness={0.4}
                metalness={0.8}
              />
            </mesh>
            <mesh position={[2.0, 1.9, 0.1]} castShadow>
              <boxGeometry args={[0.14, 3.8, 0.14]} />
              <meshStandardMaterial
                color="#1E293B"
                roughness={0.4}
                metalness={0.8}
              />
            </mesh>
            <mesh position={[0, 3.72, 0.1]} castShadow>
              <boxGeometry args={[4.14, 0.16, 0.22]} />
              <meshStandardMaterial
                color="#1E293B"
                roughness={0.4}
                metalness={0.8}
              />
            </mesh>

            {/* Overhead LED Strip Fixture + Localized Light */}
            <mesh position={[0, 3.6, 0.1]}>
              <boxGeometry args={[3.4, 0.06, 0.1]} />
              <meshStandardMaterial
                color={ledColor}
                emissive={ledColor}
                emissiveIntensity={bay.occupied ? 1.4 : 0.25}
              />
            </mesh>
            {bay.occupied && (
              <pointLight
                position={[0, 3.3, 0.1]}
                intensity={1.5}
                distance={7}
                color={bay.stageId === "ready" ? "#D1FAE5" : "#FFF3D6"}
              />
            )}

            {/* Sculpted Vehicle, Live Stage Animations & Bay Technician */}
            {bay.occupied && (
              <>
                <SculptedVehicle
                  position={[0, 0, 0.1]}
                  paintColor={paintColor}
                  stageId={bay.stageId}
                />
                <BayStageAnimations stageId={bay.stageId} />
                <TechnicianFigure position={[-1.58, 0, 0.45]} />
              </>
            )}

            {/* Compact Bay Status Pill */}
            <Html position={[0, 0.14, 3.45]} center distanceFactor={16}>
              <div
                className={`pointer-events-none whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${
                  isSelected
                    ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                    : bay.isBottleneck
                      ? "border-amber-400 bg-[#0B0D10]/90 text-amber-300"
                      : bay.stageId === "ready"
                        ? "border-emerald-400/70 bg-[#0B0D10]/90 text-emerald-300"
                        : bay.occupied
                          ? "border-[#C8A97E]/70 bg-[#0B0D10]/90 text-[#F5F5F7]"
                          : "border-[#2A2E35] bg-[#0B0D10]/85 text-[#94A3B8]"
                }`}
              >
                {bay.bayNumber}
                {bay.occupied && bay.plate ? ` · ${bay.plate}` : " · OPEN"}
              </div>
            </Html>
          </group>
        );
      })}

      {/* ANPR Entry Gate + Pulsing Scan + Approach Vehicle */}
      <EntryGateWithAnpr
        demoActive={demoActive}
        demoPhaseIndex={demoPhaseIndex}
      />

      {/* Stockroom Corner */}
      <StockroomSection
        stock={stock}
        stockOpen={stockOpen}
        onSelectStockroom={onSelectStockroom}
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

  // Auto Tour gently glides between camera presets every 5.5s when enabled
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
    setCameraPosition([bx + 2.4, 4.1, 4.6]);
    setCameraTarget([bx, 0.9, -2.0]);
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
              Click any wash bay (`BAY 01`–`BAY 04`) or the Stockroom corner to
              inspect live vehicle stages, Face ID-verified technicians, and
              chemical inventory levels.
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
        <div className="relative h-[430px] w-full overflow-hidden border border-[#2A2E35]/80 bg-[#0c1220] sm:h-[520px] lg:h-[560px]">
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

          {/* Top-Left Minimal Legend */}
          <div className="pointer-events-none absolute top-4 left-4 hidden items-center gap-3 border border-[#2A2E35]/80 bg-[#14171D]/75 px-3 py-1.5 font-mono text-[10px] text-[#94A3B8] backdrop-blur-md sm:flex">
            <span className="inline-flex items-center gap-1.5 text-[#F5F5F7]">
              <span className="h-2 w-2 rounded-full bg-[#C8A97E]" />
              Occupied Bay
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

          {/* Click-to-Inspect Compact Glass Side-Card: Bay Inspector */}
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

          {/* Click-to-Inspect Compact Glass Side-Card: Stockroom Inventory */}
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
                  const isActive =
                    presetIdx === idx && !selectedBayNumber;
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
