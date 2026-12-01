// The glossy color avatars a producer can pick instead of uploading a photo.

const createGlossyAvatarDataUrl = ({ rim, shell, glow, inner, highlight }) => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none">
      <defs>
        <radialGradient id="bgGlow" cx="50%" cy="46%" r="54%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="0.95" />
          <stop offset="72%" stop-color="${glow}" stop-opacity="0.12" />
          <stop offset="100%" stop-color="${glow}" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="headFill" x1="50%" y1="14%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="${highlight}" />
          <stop offset="58%" stop-color="${shell}" />
          <stop offset="100%" stop-color="${inner}" />
        </linearGradient>
        <linearGradient id="bodyFill" x1="50%" y1="10%" x2="50%" y2="100%">
          <stop offset="0%" stop-color="${highlight}" />
          <stop offset="48%" stop-color="${shell}" />
          <stop offset="100%" stop-color="${inner}" />
        </linearGradient>
        <linearGradient id="gloss" x1="18%" y1="16%" x2="78%" y2="78%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.88" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect width="240" height="240" fill="url(#bgGlow)" />
      <g filter="drop-shadow(0 0 16px ${glow})">
        <circle cx="120" cy="60" r="34" fill="url(#headFill)" stroke="${rim}" stroke-width="4" />
        <path d="M61 190c0-42 26-72 59-72s59 30 59 72c0 8-6 14-14 16-17 5-33 8-45 8s-28-3-45-8c-8-2-14-8-14-16Z" fill="url(#bodyFill)" stroke="${rim}" stroke-width="4" stroke-linejoin="round" />
        <ellipse cx="120" cy="118" rx="42" ry="12" fill="${rim}" opacity="0.16" />
        <ellipse cx="120" cy="42" rx="20" ry="10" fill="url(#gloss)" opacity="0.7" />
        <ellipse cx="88" cy="150" rx="18" ry="56" fill="url(#gloss)" opacity="0.3" transform="rotate(8 88 150)" />
        <ellipse cx="152" cy="150" rx="18" ry="56" fill="url(#gloss)" opacity="0.3" transform="rotate(-8 152 150)" />
      </g>
    </svg>
  `;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

export const AVATAR_CHOICES = [
  { id: "1", label: "Blue", url: createGlossyAvatarDataUrl({ rim: "#0b42d9", shell: "#4fa7ff", glow: "#2d7dff", inner: "#7cecff", highlight: "#c5ebff" }) },
  { id: "2", label: "Red", url: createGlossyAvatarDataUrl({ rim: "#8f0011", shell: "#ff2641", glow: "#ff3048", inner: "#ff8b93", highlight: "#ffe0e4" }) },
  { id: "3", label: "Green", url: createGlossyAvatarDataUrl({ rim: "#0d6c08", shell: "#65dd2f", glow: "#63f53d", inner: "#b5ff98", highlight: "#ebffd9" }) },
  { id: "4", label: "Orange", url: createGlossyAvatarDataUrl({ rim: "#a64f00", shell: "#ffab1f", glow: "#ff8d18", inner: "#ffd36c", highlight: "#fff0bf" }) },
  { id: "5", label: "Gold", url: createGlossyAvatarDataUrl({ rim: "#b57b00", shell: "#ffd432", glow: "#ffbd20", inner: "#ffe98b", highlight: "#fff8d2" }) },
  { id: "6", label: "Purple", url: createGlossyAvatarDataUrl({ rim: "#6e1fcf", shell: "#b659ff", glow: "#a246ff", inner: "#deb0ff", highlight: "#f4e4ff" }) },
];
export const DEFAULT_AVATAR_URL = AVATAR_CHOICES[0].url;
