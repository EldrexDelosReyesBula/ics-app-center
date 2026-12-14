"use client";

import {
  AppWindow,
  ArrowClockwise,
  BookOpen,
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowSquareOut,
  Buildings,
  CalendarBlank,
  Certificate,
  CaretDown,
  CheckCircle,
  CircleDashed,
  Clock,
  CloudArrowDown,
  CodesandboxLogo,
  Coins,
  CornersOut,
  CreditCard,
  Crown,
  Database,
  DownloadSimple,
  DotsThreeVertical,
  Eye,
  Flag,
  FloppyDisk,
  FolderOpen,
  Gear,
  Hammer,
  House,
  IdentificationCard,
  Info,
  ListBullets,
  Lock,
  MagnifyingGlass,
  Moon,
  NotePencil,
  Package,
  PlugsConnected,
  Question,
  Rocket,
  ShieldCheck,
  SignIn,
  SignOut,
  SquaresFour,
  Star,
  Storefront,
  Sun,
  Swatches,
  Trash,
  Tray,
  Lifebuoy,
  TrendUp,
  Warning,
  Wrench,
  X,
  type Icon as PhosphorIconType,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

/**
 * Single entry point for icons. Phosphor Duotone only (OnePass Lyra rule:
 * no other icon sets, no raw SVGs, no emojis in UI chrome).
 */
const ICONS = {
  appWindow: AppWindow,
  book: BookOpen,
  refresh: ArrowClockwise,
  reset: ArrowCounterClockwise,
  back: ArrowLeft,
  external: ArrowSquareOut,
  organization: Buildings,
  calendar: CalendarBlank,
  verified: Certificate,
  check: CheckCircle,
  chevronDown: CaretDown,
  pending: CircleDashed,
  clock: Clock,
  download: DownloadSimple,
  cloudDownload: CloudArrowDown as PhosphorIconType,
  cardshell: CodesandboxLogo,
  wallet: Coins,
  expand: CornersOut,
  card: CreditCard,
  crown: Crown,
  database: Database,
  dots: DotsThreeVertical,
  eye: Eye,
  flag: Flag,
  save: FloppyDisk,
  folder: FolderOpen,
  gear: Gear,
  hammer: Hammer,
  home: House,
  idCard: IdentificationCard,
  info: Info,
  list: ListBullets,
  lock: Lock,
  search: MagnifyingGlass,
  moon: Moon,
  edit: NotePencil,
  package: Package,
  plugs: PlugsConnected,
  question: Question,
  rocket: Rocket,
  shield: ShieldCheck,
  signIn: SignIn,
  signOut: SignOut,
  grid: SquaresFour,
  star: Star,
  storefront: Storefront,
  sun: Sun,
  swatches: Swatches,
  trash: Trash,
  inbox: Tray,
  trend: TrendUp,
  support: Lifebuoy,
  warning: Warning,
  wrench: Wrench,
  close: X,
} as const;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  weight?: "duotone" | "regular" | "bold" | "fill" | "thin" | "light";
  "aria-hidden"?: boolean;
}

export function Icon({ name, size = 20, className, weight = "duotone", ...rest }: IconProps) {
  const Glyph = ICONS[name] as PhosphorIconType;
  return <Glyph size={size} weight={weight} className={cn("shrink-0", className)} {...rest} />;
}
