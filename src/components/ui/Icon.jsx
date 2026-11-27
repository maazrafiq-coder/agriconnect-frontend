// ─── AgriConnect icon system ────────────────────────────────────────────────
// One place that owns every icon in the UI. All icons are lucide-react
// stroke icons, so weight, corner style and optical size are consistent.
//
// Usage
//   <Icon name="wheat" />                 inline with text (scales with font-size)
//   <Icon name="truck" size="md" />       standalone: 'sm' 16 · 'md' 18 · 'lg' 20 · 'xl' 24
//   <Icon name="warning" color={T.danger} />   colour only for meaningful status
//   <Icon name="lock" title="Locked" />   meaningful icon -> exposed to screen readers
//
// Conventions (see DESIGN_SYSTEM.md)
//   • Neutral by default (inherits the surrounding text colour).
//   • Green for selected / primary actions; red & amber only for real status.
//   • Decorative icons are aria-hidden; give `title` when an icon carries meaning
//     on its own (no adjacent text).
//
// `name` also accepts a legacy emoji. Data that still carries an emoji (for
// example a category icon supplied by the API) is resolved to the matching
// stroke icon instead of rendering a colour emoji. Unknown values render nothing.
import {
  Wheat, Truck, FlaskConical, User, Users, Search, MapPin, Droplets, Droplet, Ruler, Store,
  TriangleAlert, Clock, Landmark, FileText, CircleCheck, Check, ClipboardList, Package,
  MessageSquare, ShieldCheck, DoorOpen, Paperclip, CircleHelp, IdCard, CircleX, X, Wallet,
  Camera, ChartColumn, Mail, Pencil, Handshake, Receipt, Heart, Bell, Lock, Leaf, Circle,
  ShoppingCart, Scale, Send, Globe, Settings, ThumbsUp, CreditCard, Sprout, Wrench, Building2,
  KeyRound, Star, Image as ImageIcon, Phone, Printer, Snowflake, Thermometer, Tag, Inbox,
  ArrowRight, ArrowLeft, ChevronDown, ChevronRight, ChevronLeft, ChevronUp, Menu, LogOut,
  LayoutDashboard, Warehouse, LoaderCircle, Info, BadgeCheck, Percent, Filter,
  SlidersHorizontal, Download, Upload, Eye, Trash2, Plus, Ellipsis, ExternalLink, Navigation,
  Boxes, FileCheck, Banknote, Gavel, Factory, Microscope, TrendingUp, CalendarDays, Copy,
  RefreshCw, Ban, Flag, ListChecks, Minus, Archive, UserCog, Route, PackageCheck,
} from 'lucide-react';

export const ICONS = {
  // commodities & services
  wheat: Wheat, sprout: Sprout, leaf: Leaf, droplet: Droplet,
  truck: Truck, lab: FlaskConical, microscope: Microscope, warehouse: Warehouse, factory: Factory,
  store: Store, package: Package, packageCheck: PackageCheck, boxes: Boxes, route: Route, navigation: Navigation,
  // quality metrics
  moisture: Droplets, length: Ruler, broken: Percent, thermo: Thermometer, snow: Snowflake, scale: Scale,
  // people & trust
  user: User, users: Users, userCog: UserCog, verified: BadgeCheck, shield: ShieldCheck, id: IdCard,
  building: Building2, handshake: Handshake, key: KeyRound, lock: Lock,
  // money & documents
  bank: Landmark, wallet: Wallet, card: CreditCard, banknote: Banknote, receipt: Receipt,
  document: FileText, fileCheck: FileCheck, checklist: ClipboardList, list: ListChecks, gavel: Gavel,
  attachment: Paperclip, archive: Archive, tag: Tag, gate: DoorOpen,
  // communication
  message: MessageSquare, mail: Mail, send: Send, phone: Phone, bell: Bell, globe: Globe,
  // status
  success: CircleCheck, check: Check, error: CircleX, warning: TriangleAlert, info: Info,
  pending: Clock, help: CircleHelp, ban: Ban, flag: Flag, dot: Circle,
  // actions & chrome
  search: Search, pin: MapPin, edit: Pencil, close: X, plus: Plus, minus: Minus, copy: Copy,
  eye: Eye, trash: Trash2, download: Download, upload: Upload, print: Printer, camera: Camera,
  image: ImageIcon, filter: Filter, sliders: SlidersHorizontal, refresh: RefreshCw, more: Ellipsis,
  external: ExternalLink, settings: Settings, logout: LogOut, dashboard: LayoutDashboard, menu: Menu,
  arrowRight: ArrowRight, arrowLeft: ArrowLeft, chevronDown: ChevronDown, chevronUp: ChevronUp,
  chevronRight: ChevronRight, chevronLeft: ChevronLeft, inbox: Inbox, spinner: LoaderCircle,
  chart: ChartColumn, trendUp: TrendingUp, calendar: CalendarDays, cart: ShoppingCart,
  heart: Heart, star: Star, thumbsUp: ThumbsUp, tool: Wrench,
};

// Legacy emoji -> icon name. Used by the resolver and by the one-off sweep that
// removed emoji from the JSX.
export const EMOJI_TO_ICON = {
  '🌾': 'wheat', '🌽': 'sprout', '🫘': 'leaf', '🌿': 'leaf', '🛢': 'droplet',
  '🚛': 'truck', '🚚': 'truck', '🧪': 'lab', '🏭': 'warehouse', '🏪': 'store', '🏢': 'building', '🏙': 'building',
  '📦': 'package', '👤': 'user', '👥': 'users', '🔍': 'search', '📍': 'pin',
  '💧': 'moisture', '📏': 'length', '💔': 'broken', '🌡': 'thermo', '❄': 'snow', '⚖': 'scale',
  '⚠': 'warning', '⏳': 'pending', '⌛': 'pending', '❓': 'help', 'ℹ': 'info',
  '🏦': 'bank', '💰': 'wallet', '💳': 'card', '🧾': 'receipt',
  '📄': 'document', '📋': 'checklist', '📎': 'attachment', '🏷': 'tag',
  '✅': 'success', '❌': 'error', '✓': 'check', '✔': 'check', '✕': 'close', '✗': 'close', '✖': 'close',
  '🛡': 'shield', '🪪': 'id', '🤝': 'handshake', '🔒': 'lock', '🔐': 'lock', '🔑': 'key',
  '💬': 'message', '✉': 'mail', '📨': 'mail', '📞': 'phone', '🔔': 'bell', '🌐': 'globe',
  '🚪': 'gate', '📷': 'camera', '🖼': 'image', '🖨': 'print', '📊': 'chart',
  '✏': 'edit', '❤': 'heart', '⭐': 'star', '★': 'star', '☆': 'star', '👍': 'thumbsUp',
  '⬆': 'upload', '🗑': 'trash', '🔽': 'chevronDown', '🕒': 'pending', '⏰': 'pending', '🗺': 'route',
  '🛒': 'cart', '⚙': 'settings', '🔧': 'tool', '🟢': 'dot', '🔴': 'dot',
};

// Sizes for standalone icons (px). Inline icons default to 1.1em.
export const ICON_SIZE = { sm: 16, md: 18, lg: 20, xl: 24 };
export const ICON_STROKE = 1.75;

export function resolveIcon(name) {
  if (!name) return null;
  if (ICONS[name]) return ICONS[name];
  const key = String(name).replace(/️/g, '');
  const mapped = EMOJI_TO_ICON[key];
  return mapped ? ICONS[mapped] : null;
}

export default function Icon({ name, size = '1.1em', strokeWidth = ICON_STROKE, color, style, title, ...rest }) {
  const Cmp = resolveIcon(name);
  if (!Cmp) return null;
  const px = ICON_SIZE[size] || size;
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true, focusable: false };
  return (
    <Cmp
      size={px}
      strokeWidth={strokeWidth}
      color={color || 'currentColor'}
      style={{ display: 'inline-block', verticalAlign: '-0.18em', flexShrink: 0, ...style }}
      {...a11y}
      {...rest}
    />
  );
}
