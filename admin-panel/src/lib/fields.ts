// UI metadata only: how each optional field is rendered. WHICH fields a module shows is stored in the database.
export interface FieldDef {
  key: string;
  label: string;
  help?: string;
}

export const TEMPLATE_FIELD_DEFS: FieldDef[] = [
  { key: "description", label: "Description" },
  { key: "prompt", label: "AI prompt", help: "Main generation prompt." },
  { key: "negative_prompt", label: "Negative prompt" },
  { key: "style_title_prompt", label: "Style title prompt", help: "Sent as style_title (max 500 characters)." },
  { key: "style_desc_prompt", label: "Style description prompt", help: "Sent as style_desc (max 1000 characters)." },
  { key: "value", label: "Value", help: "The exact value the generate API expects (style name, preset or type)." },
  { key: "color", label: "Hair color", help: "Colour sent to the generate API." },
  { key: "gender", label: "Gender" },
  { key: "aspect_ratio", label: "Aspect ratio" },
  { key: "cost_coins", label: "Credit / token cost" },
  { key: "num_inputs", label: "Number of input photos" },
  { key: "min_people", label: "Minimum people" },
  { key: "before_image", label: "Before image" },
  { key: "sub_title", label: "Sub title" },
];

export const CATEGORY_FIELD_DEFS: FieldDef[] = [
  { key: "description", label: "Description" },
  { key: "subtitle", label: "Sub title" },
  { key: "gender", label: "Gender" },
  { key: "image", label: "Cover image" },
  { key: "media", label: "Carousel media (video or image)" },
  { key: "timing", label: "Display time (seconds)" },
];

export const ASPECT_RATIOS = ["9:16", "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "16:9", "21:9"];
export const PLATFORMS = ["android", "ios"] as const;
export const GENDERS = ["all", "male", "female"] as const;
export const MODULE_ICONS = ["layers", "camera", "film", "scissors", "palette", "user", "sparkles", "wand", "smile", "image", "star", "heart"];
