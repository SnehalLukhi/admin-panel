import type { Role } from "./permissions";

export type Gender = "male" | "female" | "all";

export interface ModuleRow {
  key: string;
  name: string;
  singular_label: string;
  description: string | null;
  icon: string;
  sort_order: number;
  is_active: boolean;
  category_fields: string[];
  template_fields: string[];
  default_cost: number;
}

export type Platform = "android" | "ios";

export interface CategoryRow {
  id: string;
  slug: string;
  module_key: string;
  parent_id: string | null;
  is_group: boolean;
  name: string;
  description: string | null;
  subtitle: string | null;
  gender: Gender | null;
  image_path: string | null;
  media_path: string | null;
  media_type: "image" | "video" | null;
  timing_seconds: number | null;
  sort_order: number;
  is_active: boolean;
  is_published: boolean;
  platforms: Platform[];
  created_at: string;
  updated_at: string;
}

export interface TemplateRow {
  id: string;
  slug: string;
  category_id: string;
  name: string;
  description: string | null;
  preview_path: string | null;
  before_path: string | null;
  gender: Gender | null;
  aspect_ratio: string;
  cost_coins: number;
  num_inputs: number;
  min_people: number;
  prompt: string | null;
  negative_prompt: string | null;
  style_title_prompt: string | null;
  style_desc_prompt: string | null;
  value: string | null;
  color: string | null;
  sub_title: string | null;
  params: Record<string, unknown>;
  sort_order: number;
  is_active: boolean;
  is_published: boolean;
  /** Apps the template is shown in (also limited by its category). Missing before migration 0005 = both. */
  platforms?: Platform[];
  created_at: string;
  updated_at: string;
}

export interface MediaAsset {
  id: string;
  bucket: string;
  path: string;
  name: string;
  kind: "image" | "video";
  mime: string | null;
  size_bytes: number | null;
  folder: string;
  created_at: string;
}

export interface HomeSlot {
  id: string;
  group_key: string;
  slot_key: string;
  title: string | null;
  description: string | null;
  media_path: string | null;
  media_type: "image" | "video";
  sort_order: number;
  is_active: boolean;
  /** Apps the item is shown in. Missing before migration 0005 = both. */
  platforms?: Platform[];
}

export interface AiFeature {
  key: string;
  name: string;
  description: string | null;
  provider: string;
  endpoint: string | null;
  module_key: string | null;
  token_cost: number;
  max_upload_mb: number;
  allowed_formats: string[];
  is_enabled: boolean;
  config: Record<string, unknown>;
  updated_at: string;
}

export interface AiOption {
  id: string;
  feature_key: string;
  value: string;
  label: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface AppSetting {
  key: string;
  value: unknown;
  group_key: string;
  description: string | null;
  updated_at: string;
}

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  summary: string | null;
  details: unknown;
  created_at: string;
}
