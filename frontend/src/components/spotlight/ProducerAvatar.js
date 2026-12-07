import React from "react";

// Producers without their own photo get their initials on a color of their own, instead of
// the generic default picture. Uploaded photos are always JPEG/PNG/WebP; the preset and
// server-made pictures are SVG data URLs, so those count as "no photo".
export function hasOwnPicture(producer) {
  const url = String(producer?.avatar_url || "").trim();
  return Boolean(url) && !url.startsWith("data:image/svg");
}

// alx.made -> AM, lowkey_jay -> LJ, nightshift -> NI
export function producerInitials(name) {
  const text = String(name || "").trim();
  const parts = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (parts.length >= 2) return (Array.from(parts[0])[0] + Array.from(parts[1])[0]).toUpperCase();
  const chars = Array.from(parts[0] || text);
  return chars.slice(0, 2).join("").toUpperCase() || "?";
}

export const AVATAR_COLORS = [
  ["#8b6cff", "#5b3fd9"],
  ["#ff6f9b", "#d63a6e"],
  ["#2fd0c9", "#118e9b"],
  ["#ffb648", "#e07b12"],
  ["#4fd06b", "#1f9a45"],
  ["#ff7a5c", "#cf4128"],
  ["#5f9dff", "#2c5fd6"],
  ["#d27dff", "#9a3fd6"],
  ["#22c7a9", "#0d8f7a"],
  ["#ff9a3d", "#d1610b"],
];

// The same producer always lands on the same color.
export function avatarColor(seed) {
  const text = String(seed || "");
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export default function ProducerAvatar({ producer, size = 40, className = "", ring = false }) {
  const name = producer?.username || producer?.name || "";
  const style = { width: size, height: size, flex: "none" };
  if (hasOwnPicture(producer)) {
    return (
      <img
        src={producer.avatar_url}
        alt=""
        loading="lazy"
        className={`sp-ava ${ring ? "sp-ava--ring" : ""} ${className}`}
        style={style}
      />
    );
  }
  const [a, b] = avatarColor(producer?.user_id || producer?.underground_id || name);
  return (
    <span
      className={`sp-ava sp-ava--initials ${ring ? "sp-ava--ring" : ""} ${className}`}
      style={{ ...style, background: `linear-gradient(135deg, ${a}, ${b})`, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {producerInitials(name)}
    </span>
  );
}
