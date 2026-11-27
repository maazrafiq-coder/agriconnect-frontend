// ─── AgriConnect design tokens ──────────────────────────────────────────────
// Single source of truth for colour, type, radius and elevation.
// The same values are exposed to CSS as custom properties (src/styles/global.css),
// so inline styles (`T.green`) and stylesheet rules (`var(--ac-green)`) always agree.
//
// Palette rules: green establishes the brand and is used for primary actions and
// structure; gold is a rare accent; red / amber / blue appear only when they carry
// status meaning. Never add a new accent colour without updating DESIGN_SYSTEM.md.
const T = {
  // ── brand ──────────────────────────────────────────
  green:   '#173D2B', // primary forest green
  mid:     '#47765B', // secondary green
  mint:    '#BFD6C7', // soft green for text/lines on dark green
  soft:    '#EAF1EB', // muted green tint (selected rows, success wash)
  gold:    '#B69A58', // accent — use sparingly
  // ── surfaces & lines ───────────────────────────────
  bg:      '#F7F8F5', // page background
  white:   '#FFFFFF', // cards
  surface: '#F2F5F1', // subtle panel / table stripe
  border:  '#E5EAE5',
  borderStrong: '#CBD5CD',
  // ── text ───────────────────────────────────────────
  text:    '#202923',
  muted:   '#66736B', // 4.7:1 on page background, 5.0:1 on white
  // ── status (restrained) ────────────────────────────
  danger:  '#B3372E', // error
  warn:    '#B7791F', // warning (fills/borders). Use warnText for text.
  teal:    '#2E7D5B', // success
  info:    '#2F5D8A', // informational
  cyan:    '#2F5D8A', // legacy alias of info
  // Darker variants for TEXT on light backgrounds (all ≥ 4.5:1)
  goldText: '#7A6428',
  warnText: '#8A5A0B',
  cyanText: '#2F5D8A',
  tealText: '#256B4A',
  dangerText: '#9B2C24',
  // Tinted backgrounds + borders for alerts, badges and callouts
  dangerBg: '#FBEEEC', dangerBorder: '#EFCBC6',
  warnBg:   '#FBF4E3', warnBorder:   '#E6D3A0',
  infoBg:   '#EDF2F7', infoBorder:   '#C9D7E5',
  successBg:'#EAF1EB', successBorder:'#C5D9CB',
  // ── shape & elevation ──────────────────────────────
  radius:   8,   // inputs, buttons
  radiusLg: 12,  // cards, modals
  shadow:   '0 1px 2px rgba(23,61,43,0.06)',
  shadowMd: '0 4px 14px rgba(23,61,43,0.08)',
  shadowLg: '0 16px 40px rgba(16,34,25,0.22)',
  // ── type scale (px) ────────────────────────────────
  fs: { h1: 28, h2: 20, h3: 16, body: 14, small: 13, label: 12 },
};

export default T;
