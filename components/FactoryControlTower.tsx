"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import {
  AlertTriangle,
  Boxes,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Clock,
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
    position: [13.5, 10.5, 16.5],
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

function getCarColors(stageId?: string): {
  body: string;
  accent: string;
  roughness: number;
  metalness: number;
} {
  switch (stageId) {
    case "washing_completed":
      return {
        body: "#283240",
        accent: "#94A3B8",
        roughness: 0.25,
        metalness: 0.65,
      };
    case "polishing":
      return {
        body: "#1D222B",
        accent: "#C8A97E",
        roughness: 0.14,
        metalness: 0.82,
      };
    case "qc":
    case "ready":
      return {
        body: "#12161D",
        accent: "#C8A97E",
        roughness: 0.08,
        metalness: 0.9,
      };
    default:
      return {
        body: "#232832",
        accent: "#64748B",
        roughness: 0.55,
        metalness: 0.35,
      };
  }
}

function CarSilhouette({
  position,
  rotationY = 0,
  stageId,
}: {
  position: [number, number, number];
  rotationY?: number;
  stageId?: string;
}) {
  const { body, accent, roughness, metalness } = getCarColors(stageId);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Lower Chassis */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.85, 0.52, 4.1]} />
        <meshStandardMaterial
          color={body}
          roughness={roughness}
          metalness={metalness}
        />
      </mesh>

      {/* Cabin Greenhouse */}
      <mesh position={[0, 0.88, -0.15]} castShadow>
        <boxGeometry args={[1.56, 0.46, 2.15]} />
        <meshStandardMaterial
          color="#0B0E14"
          roughness={0.12}
          metalness={0.85}
        />
      </mesh>

      {/* Roof Gold Trim Highlight on Polishing/QC/Ready */}
      {(stageId === "polishing" ||
        stageId === "qc" ||
        stageId === "ready") && (
        <mesh position={[0, 1.12, -0.15]}>
          <boxGeometry args={[1.38, 0.025, 1.9]} />
          <meshStandardMaterial
            color={accent}
            roughness={0.2}
            metalness={0.85}
          />
        </mesh>
      )}

      {/* Subtle Foam Sheen Strip during Wash Stage */}
      {stageId === "washing_completed" && (
        <mesh position={[0, 0.69, 0.8]}>
          <boxGeometry args={[1.88, 0.04, 1.25]} />
          <meshStandardMaterial
            color="#CBD5E1"
            transparent
            opacity={0.35}
            roughness={0.4}
          />
        </mesh>
      )}

      {/* Rear Taillight Bar */}
      <mesh position={[0, 0.5, 2.06]}>
        <boxGeometry args={[1.55, 0.09, 0.03]} />
        <meshStandardMaterial
          color="#EA580C"
          emissive="#EA580C"
          emissiveIntensity={0.75}
        />
      </mesh>

      {/* Front Headlight Bar */}
      <mesh position={[0, 0.48, -2.06]}>
        <boxGeometry args={[1.5, 0.08, 0.03]} />
        <meshStandardMaterial
          color="#E2E8F0"
          emissive="#C8A97E"
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Four Wheels */}
      {[
        [-0.92, 0.28, -1.25],
        [0.92, 0.28, -1.25],
        [-0.92, 0.28, 1.25],
        [0.92, 0.28, 1.25],
      ].map(([wx, wy, wz], idx) => (
        <mesh
          key={idx}
          position={[wx, wy, wz]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.28, 0.28, 0.22, 18]} />
          <meshStandardMaterial
            color="#0B0D10"
            roughness={0.85}
            metalness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

function EntryApproachVehicle({
  demoActive,
  demoPhaseIndex,
}: {
  demoActive?: boolean;
  demoPhaseIndex?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const targetX = demoActive && demoPhaseIndex === 1 ? -10.8 : -13.6;
    groupRef.current.position.x = THREE.MathUtils.lerp(
      groupRef.current.position.x,
      targetX,
      Math.min(1, delta * 2.2)
    );
  });

  return (
    <group ref={groupRef} position={[-13.6, 0, 4.2]}>
      <CarSilhouette
        position={[0, 0, 0]}
        rotationY={Math.PI / 2}
        stageId={demoActive && demoPhaseIndex === 1 ? "polishing" : "checked_in"}
      />
    </group>
  );
}

function CameraRig({
  cameraTarget,
  cameraPosition,
  transitionKey,
}: {
  cameraTarget: [number, number, number];
  cameraPosition: [number, number, number];
  transitionKey: number;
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
    const alpha = Math.min(1, delta * 4.5);
    state.camera.position.lerp(desiredPos.current, alpha);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, alpha);
      controlsRef.current.update();
    }

    const posDist = state.camera.position.distanceTo(desiredPos.current);
    const tgtDist = controlsRef.current
      ? controlsRef.current.target.distanceTo(desiredTarget.current)
      : 0;
    if (posDist < 0.05 && tgtDist < 0.05) {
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
}) {
  const lowStockExists = stock.some((s) => s.percent < s.reorderThreshold);

  return (
    <>
      <color attach="background" args={["#0B0D10"]} />
      <fog attach="fog" args={["#0B0D10", 24, 48]} />

      <ambientLight intensity={0.62} />
      <directionalLight
        position={[10, 18, 12]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[0, 5.5, -2]} intensity={1.1} color="#C8A97E" />
      <pointLight position={[-11, 4.5, 4.2]} intensity={0.75} color="#E2E8F0" />

      <CameraRig
        cameraPosition={cameraPosition}
        cameraTarget={cameraTarget}
        transitionKey={transitionKey}
      />

      {/* Solid Dark Concrete Factory Slab (Zero Under-Floor Cutaway) */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[30, 0.36, 20]} />
        <meshStandardMaterial
          color="#13161C"
          roughness={0.92}
          metalness={0.08}
        />
      </mesh>

      {/* Subtle Concrete Slab Expansion Seams */}
      {[-10, -5, 0, 5, 10].map((gx) => (
        <mesh key={gx} position={[gx, 0.004, 0]}>
          <boxGeometry args={[0.04, 0.008, 18]} />
          <meshStandardMaterial color="#1F242D" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.004, 2]}>
        <boxGeometry args={[28, 0.008, 0.04]} />
        <meshStandardMaterial color="#1F242D" roughness={0.9} />
      </mesh>

      {/* Main Entry Drive Lane Stripes */}
      <mesh position={[-5.5, 0.01, 4.2]}>
        <boxGeometry args={[17, 0.01, 2.7]} />
        <meshStandardMaterial color="#101318" roughness={0.95} />
      </mesh>
      <mesh position={[-5.5, 0.015, 2.8]}>
        <boxGeometry args={[17, 0.012, 0.08]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.6} />
      </mesh>
      <mesh position={[-5.5, 0.015, 5.6]}>
        <boxGeometry args={[17, 0.012, 0.08]} />
        <meshStandardMaterial color="#D4A72C" roughness={0.6} />
      </mesh>

      {/* Architectural Smoked-Glass Back Wall & Matte Steel Framing */}
      <group position={[0, 0, -6.8]}>
        {/* Smoked Glass Panels */}
        <mesh position={[0, 2.9, 0]}>
          <boxGeometry args={[24.5, 5.8, 0.14]} />
          <meshStandardMaterial
            color="#0F141B"
            transparent
            opacity={0.68}
            roughness={0.18}
            metalness={0.65}
          />
        </mesh>

        {/* Matte Steel Columns */}
        {[-12, -5, 0, 5, 10, 12.2].map((colX) => (
          <mesh key={colX} position={[colX, 3.0, 0.08]} castShadow>
            <boxGeometry args={[0.24, 6.0, 0.28]} />
            <meshStandardMaterial
              color="#1E222B"
              roughness={0.45}
              metalness={0.75}
            />
          </mesh>
        ))}

        {/* Top Steel Fascia & Champagne-Gold Trim */}
        <mesh position={[0, 5.85, 0.12]} castShadow>
          <boxGeometry args={[24.6, 0.42, 0.36]} />
          <meshStandardMaterial
            color="#151920"
            roughness={0.5}
            metalness={0.7}
          />
        </mesh>
        <mesh position={[0, 5.63, 0.31]}>
          <boxGeometry args={[24.2, 0.06, 0.04]} />
          <meshStandardMaterial
            color="#C8A97E"
            roughness={0.3}
            metalness={0.85}
          />
        </mesh>

        <Html position={[0, 5.85, 0.4]} center distanceFactor={18}>
          <div className="pointer-events-none whitespace-nowrap border border-[#C8A97E]/45 bg-[#0B0D10]/90 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.25em] text-[#C8A97E] uppercase">
            Z3 WASH FACTORY · BAY FLOOR
          </div>
        </Html>
      </group>

      {/* Four Numbered Wash Bays (BAY 01 to BAY 04) */}
      {bays.map((bay) => {
        const bx = BAY_X_POSITIONS[bay.bayNumber] ?? 0;
        const isSelected = selectedBay === bay.bayNumber;
        const gantryColor = bay.isBottleneck
          ? "#F59E0B"
          : bay.occupied
            ? "#C8A97E"
            : "#2D333E";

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
            {/* Bay Concrete Pad */}
            <mesh position={[0, 0.01, 0]} receiveShadow>
              <boxGeometry args={[4.2, 0.02, 6.4]} />
              <meshStandardMaterial
                color={isSelected ? "#1B2029" : "#101319"}
                roughness={0.85}
                metalness={0.12}
              />
            </mesh>

            {/* Yellow Safety Floor Perimeter Stripes */}
            <mesh position={[-2.06, 0.02, 0]}>
              <boxGeometry args={[0.09, 0.015, 6.4]} />
              <meshStandardMaterial color="#D4A72C" roughness={0.55} />
            </mesh>
            <mesh position={[2.06, 0.02, 0]}>
              <boxGeometry args={[0.09, 0.015, 6.4]} />
              <meshStandardMaterial color="#D4A72C" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.02, -3.16]}>
              <boxGeometry args={[4.2, 0.015, 0.09]} />
              <meshStandardMaterial color="#D4A72C" roughness={0.55} />
            </mesh>

            {/* Matte Steel Overhead Bay Gantry */}
            <mesh position={[-2.0, 1.85, -2.9]} castShadow>
              <boxGeometry args={[0.16, 3.7, 0.16]} />
              <meshStandardMaterial
                color="#1E232C"
                roughness={0.45}
                metalness={0.75}
              />
            </mesh>
            <mesh position={[2.0, 1.85, -2.9]} castShadow>
              <boxGeometry args={[0.16, 3.7, 0.16]} />
              <meshStandardMaterial
                color="#1E232C"
                roughness={0.45}
                metalness={0.75}
              />
            </mesh>
            <mesh position={[0, 3.65, -2.9]} castShadow>
              <boxGeometry args={[4.16, 0.18, 0.22]} />
              <meshStandardMaterial
                color="#1E232C"
                roughness={0.45}
                metalness={0.75}
              />
            </mesh>

            {/* Gantry Studio Status Light Bar */}
            <mesh position={[0, 3.55, -2.78]}>
              <boxGeometry args={[3.4, 0.06, 0.06]} />
              <meshStandardMaterial
                color={gantryColor}
                emissive={gantryColor}
                emissiveIntensity={bay.occupied ? 0.9 : 0.2}
              />
            </mesh>

            {/* Car Inside Occupied Bay */}
            {bay.occupied && (
              <CarSilhouette position={[0, 0, 0.1]} stageId={bay.stageId} />
            )}

            {/* Clean Bay Label */}
            <Html position={[0, 0.12, 3.35]} center distanceFactor={16}>
              <div
                className={`pointer-events-none whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${
                  isSelected
                    ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                    : bay.isBottleneck
                      ? "border-amber-400 bg-[#0B0D10]/90 text-amber-300"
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

      {/* ANPR Entry Gate Arch */}
      <group position={[-11.2, 0, 4.2]}>
        <mesh position={[0, 1.9, -1.7]} castShadow>
          <boxGeometry args={[0.28, 3.8, 0.28]} />
          <meshStandardMaterial
            color="#1E232C"
            roughness={0.45}
            metalness={0.75}
          />
        </mesh>
        <mesh position={[0, 1.9, 1.7]} castShadow>
          <boxGeometry args={[0.28, 3.8, 0.28]} />
          <meshStandardMaterial
            color="#1E232C"
            roughness={0.45}
            metalness={0.75}
          />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow>
          <boxGeometry args={[0.42, 0.38, 3.7]} />
          <meshStandardMaterial
            color="#151920"
            roughness={0.45}
            metalness={0.75}
          />
        </mesh>
        {/* Yellow Curb Hazard Blocks */}
        <mesh position={[0, 0.16, -1.7]}>
          <boxGeometry args={[0.38, 0.32, 0.38]} />
          <meshStandardMaterial color="#D4A72C" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.16, 1.7]}>
          <boxGeometry args={[0.38, 0.32, 0.38]} />
          <meshStandardMaterial color="#D4A72C" roughness={0.6} />
        </mesh>
        {/* ANPR Camera Unit + Subtle Amber LED */}
        <mesh position={[-0.26, 3.55, 0]}>
          <boxGeometry args={[0.34, 0.22, 0.45]} />
          <meshStandardMaterial
            color="#0B0D10"
            roughness={0.3}
            metalness={0.8}
          />
        </mesh>
        <mesh position={[-0.44, 3.55, 0]}>
          <boxGeometry args={[0.04, 0.08, 0.16]} />
          <meshStandardMaterial
            color="#C8A97E"
            emissive="#C8A97E"
            emissiveIntensity={1.1}
          />
        </mesh>

        <Html position={[0, 4.35, 0]} center distanceFactor={16}>
          <div className="pointer-events-none whitespace-nowrap border border-[#2A2E35] bg-[#0B0D10]/90 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#C8A97E] uppercase">
            ANPR ENTRY GATE
          </div>
        </Html>
      </group>

      {/* Incoming Approach Vehicle at Entry Gate */}
      <EntryApproachVehicle
        demoActive={demoActive}
        demoPhaseIndex={demoPhaseIndex}
      />

      {/* Stockroom Corner (Shelving + Supply Boxes — Clickable) */}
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
        {/* Stockroom Concrete Zone Pad */}
        <mesh position={[0, 0.012, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.024, 4.6]} />
          <meshStandardMaterial
            color={stockOpen ? "#1B2029" : "#10141B"}
            roughness={0.88}
          />
        </mesh>

        {/* Yellow Perimeter Stripe */}
        <mesh position={[-1.66, 0.025, 0]}>
          <boxGeometry args={[0.08, 0.015, 4.6]} />
          <meshStandardMaterial color="#D4A72C" roughness={0.6} />
        </mesh>

        {/* Industrial Shelving Frame */}
        {[
          [-0.8, 1.5, -1.6],
          [0.8, 1.5, -1.6],
          [-0.8, 1.5, 1.6],
          [0.8, 1.5, 1.6],
        ].map(([sx, sy, sz], i) => (
          <mesh key={i} position={[sx, sy, sz]} castShadow>
            <boxGeometry args={[0.1, 3.0, 0.1]} />
            <meshStandardMaterial
              color="#2A2E35"
              roughness={0.4}
              metalness={0.8}
            />
          </mesh>
        ))}

        {/* 3 Shelf Tiers */}
        {[0.55, 1.45, 2.35].map((shelfY) => (
          <mesh key={shelfY} position={[0, shelfY, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.65, 0.08, 3.25]} />
            <meshStandardMaterial
              color="#1A1E26"
              roughness={0.6}
              metalness={0.6}
            />
          </mesh>
        ))}

        {/* Stacked Supply Boxes & Drums */}
        <mesh position={[0, 0.9, -0.9]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.62, 16]} />
          <meshStandardMaterial color="#475569" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.9, 0.0]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.62, 16]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.85, 0.95]} castShadow>
          <boxGeometry args={[0.75, 0.52, 0.75]} />
          <meshStandardMaterial color="#C8A97E" roughness={0.55} />
        </mesh>

        <mesh position={[0, 1.75, -0.85]} castShadow>
          <boxGeometry args={[0.8, 0.5, 0.9]} />
          <meshStandardMaterial color="#64748B" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.75, 0.4]} castShadow>
          <boxGeometry args={[0.85, 0.5, 1.0]} />
          <meshStandardMaterial
            color={lowStockExists ? "#991B1B" : "#C8A97E"}
            roughness={0.5}
          />
        </mesh>

        <mesh position={[0, 2.65, -0.3]} castShadow>
          <boxGeometry args={[0.9, 0.5, 1.3]} />
          <meshStandardMaterial color="#334155" roughness={0.65} />
        </mesh>

        <Html position={[0, 3.35, 0]} center distanceFactor={16}>
          <div
            className={`pointer-events-none whitespace-nowrap border px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${
              stockOpen
                ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                : lowStockExists
                  ? "border-rose-500/70 bg-[#0B0D10]/90 text-rose-300"
                  : "border-[#2A2E35] bg-[#0B0D10]/90 text-[#F5F5F7]"
            }`}
          >
            STOCKROOM{lowStockExists ? " · REORDER" : ""}
          </div>
        </Html>
      </group>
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

  const applyPreset = (idx: number) => {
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
    const bx = BAY_X_POSITIONS[bayNumber] ?? 0;
    setSelectedBayNumber(bayNumber);
    setStockPanelOpen(false);
    setPresetIdx(3); // Wash Bays context
    setCameraPosition([bx + 2.4, 4.1, 4.6]);
    setCameraTarget([bx, 0.9, -2.0]);
    setTransitionKey((k) => k + 1);
  };

  const handleSelectStockroom = () => {
    const stockPresetIdx = CAMERA_PRESETS.findIndex(
      (p) => p.id === "stockroom"
    );
    applyPreset(stockPresetIdx >= 0 ? stockPresetIdx : 4);
    setStockPanelOpen(true);
  };

  const handleResetView = () => {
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
              00B // 3D LIVE FACTORY CONTROL TOWER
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
        <div className="relative h-[430px] w-full overflow-hidden border border-[#2A2E35]/80 bg-[#0B0D10] sm:h-[520px] lg:h-[560px]">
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
            />
          </Canvas>

          {/* Top-Left Minimal Legend */}
          <div className="pointer-events-none absolute top-4 left-4 hidden items-center gap-3 border border-[#2A2E35]/80 bg-[#14171D]/75 px-3 py-1.5 font-mono text-[10px] text-[#94A3B8] backdrop-blur-md sm:flex">
            <span className="inline-flex items-center gap-1.5 text-[#F5F5F7]">
              <span className="h-2 w-2 rounded-full bg-[#C8A97E]" />
              Occupied Bay
            </span>
            <span className="text-[#2A2E35]">|</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#334155]" />
              Open Bay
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
                    STOCKROOM // CONSUMABLES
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

          {/* Floating Bottom Glass Camera Preset Pill Bar */}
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
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
