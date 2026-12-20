"use client";

import React from "react";

export default function GlobalCarBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0D10]"
    >
      <div className="absolute top-1/2 left-1/2 aspect-video min-h-full min-w-full -translate-x-1/2 -translate-y-1/2">
        <video
          src="/hero-car.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="h-full w-full object-cover object-center opacity-100"
        />

        {/* Soft Photographic Automotive LED Taillight Glow Emitters */}
        <span
          className="pointer-events-none absolute h-14 w-24 animate-led-emitter"
          style={{
            left: "41.4%",
            top: "55.4%",
            mixBlendMode: "screen",
            filter: "blur(10px)",
            background:
              "radial-gradient(ellipse at center, rgba(255, 130, 20, 0.75) 0%, rgba(255, 70, 0, 0.25) 45%, transparent 70%)",
          }}
        />

        <span
          className="pointer-events-none absolute h-16 w-28 animate-led-emitter"
          style={{
            left: "59.6%",
            top: "55.5%",
            mixBlendMode: "screen",
            filter: "blur(10px)",
            background:
              "radial-gradient(ellipse at center, rgba(255, 130, 20, 0.75) 0%, rgba(255, 70, 0, 0.25) 45%, transparent 70%)",
          }}
        />

        {/* Subtle Lower Ambient Glow on Lower Bumper / Wet Concrete Beneath Taillights */}
        <span
          className="pointer-events-none absolute h-20 w-36 -translate-x-1/2 -translate-y-1/2 animate-led-ambient"
          style={{
            left: "41.2%",
            top: "71.8%",
            mixBlendMode: "screen",
            filter: "blur(18px)",
            background:
              "radial-gradient(ellipse at center, rgba(255, 130, 20, 0.75) 0%, rgba(255, 70, 0, 0.25) 45%, transparent 70%)",
          }}
        />

        <span
          className="pointer-events-none absolute h-20 w-40 -translate-x-1/2 -translate-y-1/2 animate-led-ambient"
          style={{
            left: "60.2%",
            top: "71.8%",
            mixBlendMode: "screen",
            filter: "blur(18px)",
            background:
              "radial-gradient(ellipse at center, rgba(255, 130, 20, 0.75) 0%, rgba(255, 70, 0, 0.25) 45%, transparent 70%)",
          }}
        />
      </div>
    </div>
  );
}
