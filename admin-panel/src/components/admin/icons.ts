import { Boxes, Camera, Film, Heart, Image as ImageIcon, Layers, Palette, Scissors, Smile, Sparkles, Star, User, WandSparkles, type LucideIcon } from "lucide-react";

// Module icons are stored by name in the database.
export const MODULE_ICON_MAP: Record<string, LucideIcon> = {
  layers: Layers,
  camera: Camera,
  film: Film,
  scissors: Scissors,
  palette: Palette,
  user: User,
  sparkles: Sparkles,
  wand: WandSparkles,
  smile: Smile,
  image: ImageIcon,
  star: Star,
  heart: Heart,
};

export const moduleIcon = (name: string | null | undefined): LucideIcon => MODULE_ICON_MAP[name ?? ""] ?? Boxes;
