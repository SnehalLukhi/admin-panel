-- Configuration defaults that mirror the existing AI Photography backend (NOT content).
-- Categories, templates and media are imported from the reference project by `npm run import:reference`.

-- Fields: description, prompt, negative_prompt, style_title_prompt, style_desc_prompt, gender, aspect_ratio,
--         cost_coins, num_inputs, min_people, value, color, before_image, sub_title
-- Category fields: description, subtitle, gender, image, media, timing
insert into public.modules (key, name, singular_label, description, icon, sort_order, category_fields, template_fields, default_cost) values
 ('ai_photography', 'AI Photography', 'Template',
  'Portrait style templates (80s & 90s, LinkedIn Headshot, Old Money ...). Sent to /ai-photography as style_title + style_desc.',
  'camera', 10, '{description,subtitle,image}',
  '{description,style_title_prompt,style_desc_prompt,gender,aspect_ratio,cost_coins,num_inputs,min_people,sub_title}', 15),
 ('carousel', 'Top Carousel', 'Template',
  'Festival / seasonal carousel entries (Christmas, Cinematic, Diwali, Halloween). Each entry has a video and its own templates.',
  'film', 20, '{description,subtitle,image,media,timing}',
  '{description,style_title_prompt,style_desc_prompt,gender,aspect_ratio,cost_coins,num_inputs,min_people,sub_title}', 15),
 ('hairstyle', 'Hairstyle', 'Hairstyle',
  'Hairstyle changer (Men, Women, Baby). `value` is the hair_style name sent to AILab.',
  'scissors', 30, '{description,gender,image}',
  '{description,value,prompt,gender,aspect_ratio,cost_coins}', 10),
 ('hair_colors', 'Hair Colors', 'Hair color',
  'Hair colour options. `value` is the colour id sent with the hairstyle request; `prompt` is its description.',
  'palette', 40, '{description}',
  '{description,value,prompt}', 0),
 ('beard', 'Beard Styles', 'Beard style',
  'AI beard styling. `value` must be one of the AILab beard presets.',
  'user', 50, '{description,gender,image}',
  '{description,value,prompt,gender,aspect_ratio,cost_coins,before_image}', 15),
 ('fun', 'Fun Styles', 'Fun style',
  'Fun colourful hairstyles (Men, Women, Baby) with a before and after photo.',
  'sparkles', 60, '{description,gender,image}',
  '{description,value,color,gender,cost_coins,before_image}', 10),
 ('cartoon', 'Cartoon Styles', 'Cartoon style',
  'Cartoon Yourself (portrait animation). `value` is the AILab animation type.',
  'wand', 70, '{description,image}',
  '{description,value,aspect_ratio,cost_coins}', 10),
 ('skin', 'Skin Enhancement', 'Template',
  'AI skin enhancement / retouch templates.',
  'smile', 80, '{description,image}',
  '{description,prompt,gender,aspect_ratio,cost_coins,num_inputs,min_people}', 5)
on conflict (key) do nothing;

-- Generation features. token_cost mirrors the TOKEN_COST_* variables of the backend .env.
insert into public.ai_features (key, name, description, provider, endpoint, module_key, token_cost, max_upload_mb, allowed_formats) values
 ('hairstyle',          'Hairstyle / Beard',  'POST /hair/api/hairstyle (hairstyle-editor-pro and ai-beard-styling)', 'ailab', '/hair/api/hairstyle',           'hairstyle',      1, 10, '{jpeg,png}'),
 ('ai_photography',     'AI Photography',     'POST /hair/api/ai-photography (async, polled)',                         'ailab', '/hair/api/ai-photography',      'ai_photography', 1, 10, '{jpeg,png,webp}'),
 ('portrait_animation', 'Portrait Animation', 'POST /hair/api/portrait-animation (Cartoon Yourself, sync)',            'ailab', '/hair/api/portrait-animation',  'cartoon',        1,  5, '{jpeg,png}'),
 ('smart_skin',         'Smart Skin',         'POST /hair/api/smart-skin (retouch_degree / whitening_degree 0-1.5)',   'ailab', '/hair/api/smart-skin',          'skin',           1,  6, '{jpeg,png}')
on conflict (key) do nothing;

insert into public.ai_options (feature_key, value, label, sort_order)
select 'ai_photography', v, v, o from unnest(array['auto','1:1','2:3','3:2','3:4','4:3','4:5','5:4','9:16','16:9','21:9']) with ordinality as t(v, o)
on conflict do nothing;

insert into public.ai_options (feature_key, value, label, sort_order)
select 'hairstyle', v, v, o from unnest(array[
 'FullBeardClassic','CorporateBeard','Garibaldi','Verdi','FullBeardTapered','VanDyke','Bandholz','VanDykeRefined',
 'Goatee','ExtendedGoatee','Balbo','AnchorBeardClean','DucktailBeardPointed','AnchorBeardFull','DucktailBeardFull',
 'HeavyStubble','ChevronMoustache','HandlebarMoustache','ImperialMoustache','CircleBeard','ChinStrap','MuttonChops',
 'SoulPatch','PetiteGoatee']) with ordinality as t(v, o)
on conflict do nothing;

insert into public.ai_options (feature_key, value, label, sort_order)
select 'portrait_animation', v, v, o from unnest(array[
 'jpcartoon','anime','retro_anime_90s','shoujo_manga','black_white_manga','korean_webtoon','hkcartoon','hongkong',
 'amcartoon','comic','classic_cartoon','tccartoon','ukiyoe_cartoon','animation3d','3d_cartoon','3d','3d_game','pixar',
 'pixar_plus','handdrawn','sketch','pencil_drawing_2','colored_pencil','watercolor','gouache','oil_painting',
 'pastel_drawing','ink_wash','claborate','paper_cut','fashion_illustration','concept_art','flat_vector','sticker_cartoon',
 'low_poly','pixel_art','clay_animation','felt_doll','western','angel','demon','avatar','cyberpunk','steampunk',
 'noir_comic','bopu_cartoon','crayon_childlike','artstyle','famous']) with ordinality as t(v, o)
on conflict do nothing;

insert into public.app_settings (key, value, group_key, description) values
 ('app.name',               '"AI Photography"',  'app',     'Display name of the mobile app'),
 ('app.package_id',         '""',                'app',     'Android package id'),
 ('app.latest_version',     '""',                'app',     'Latest released version name'),
 ('app.min_version',        '""',                'app',     'Oldest version allowed to run (force update below this)'),
 ('app.update_url',         '""',                'app',     'Store link shown on the force-update screen'),
 ('app.maintenance_mode',   'false',             'app',     'Show a maintenance screen to every user'),
 ('app.maintenance_message','"We will be back shortly."', 'app', 'Message shown in maintenance mode'),
 ('app.support_email',      '""',                'app',     'Support contact email'),
 ('credits.welcome_tokens', '50',                'credits', 'Free tokens granted to every new device (backend WELCOME_TOKENS)'),
 ('catalog.cdn_base_url',   '""',                'catalog', 'Host prepended to media paths in the catalog API')
on conflict (key) do nothing;
