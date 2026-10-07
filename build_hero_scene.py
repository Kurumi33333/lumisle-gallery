"""
build_hero_scene.py — Lumisle Gallery Hero Scene Builder
=========================================================
Cinematic still-life scene: antique desk with hero book and atmospheric props.
Designed to run inside Blender 5.2.2 LTS via MCP or Script Editor.

Pipeline:
  1. Clean scene
  2. Create desk surface with PBR wood material
  3. Import hero book
  4. Import props (camera prop, encyclopedias, postcards, candleholder)
  5. Create scene camera with DOF
  6. Create three-point lighting
  7. Set HDRI environment
  8. Configure EEVEE render settings
  9. Save .blend
 10. Render preview
"""

import bpy
import os
import math
from pathlib import Path
from mathutils import Vector, Matrix

# ---------------------------------------------------------------------------
# CONFIGURATION
# ---------------------------------------------------------------------------

OUTPUT_DIR = "D:/Code_project/lumisle-gallery/blender_output"
BLEND_FILE = os.path.join(OUTPUT_DIR, "hero_scene_v01.blend")
RENDER_FILE = os.path.join(OUTPUT_DIR, "hero_preview_v01.png")

# Textures
TEX_WOOD_DIFF  = "D:/Code_project/lumisle-gallery/public/textures/wood_table_diff_2k.jpg"
TEX_WOOD_NOR   = "D:/Code_project/lumisle-gallery/public/textures/wood_table_nor_gl_2k.jpg"
TEX_WOOD_ROUGH = "D:/Code_project/lumisle-gallery/public/textures/wood_table_rough_2k.jpg"

TEX_HDRI = "D:/Code_project/lumisle-gallery/public/textures/hdri/ferndale_studio_08_2k.hdr"

# Models
MODEL_HERO_BOOK    = "D:/Code_project/lumisle-gallery/public/models/book_candidates/devgurav_book.glb"
MODEL_CAMERA_PROP  = "D:/Code_project/lumisle-gallery/public/models/camera/Camera_01_1k.gltf"
MODEL_ENCYCLOPEDIAS = "D:/Code_project/lumisle-gallery/public/models/books/book_encyclopedia_set_01_1k.gltf"
MODEL_POSTCARDS    = "D:/Code_project/lumisle-gallery/public/models/postcards/postcard_set_01_1k.gltf"
MODEL_CANDLEHOLDER = "D:/Code_project/lumisle-gallery/public/models/candleholder/brass_candleholders_1k.gltf"
MODEL_STATIONERY   = "D:/Code_project/lumisle-gallery/public/models/stationery/stationery_supplies_1k.gltf"


# ===========================================================================
# UTILITY FUNCTIONS
# ===========================================================================

def log(msg: str):
    """Print a timestamped log message."""
    print(f"[HeroScene] {msg}")


def ensure_dir(path: str):
    """Create directory if it doesn't exist."""
    os.makedirs(path, exist_ok=True)
    log(f"Output directory ready: {path}")


def clean_scene():
    """
    Remove all objects, orphan data, and world nodes from the current scene.
    Does NOT call bpy.ops.wm.read_factory_settings().
    """
    log("Cleaning scene...")

    # Deselect all first
    bpy.ops.object.select_all(action='DESELECT')

    # Delete every object individually
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    # Purge orphan data blocks
    for block_coll in [
        bpy.data.meshes, bpy.data.materials, bpy.data.textures,
        bpy.data.images, bpy.data.cameras, bpy.data.lights,
        bpy.data.curves, bpy.data.armatures, bpy.data.actions,
        bpy.data.node_groups, bpy.data.collections,
    ]:
        for block in list(block_coll):
            if block.users == 0:
                block_coll.remove(block)

    log("Scene cleaned.")


def load_texture(filepath: str, name: str, color_space: str = "sRGB"):
    """Load an image texture, returning the Image datablock or None."""
    if not os.path.isfile(filepath):
        log(f"  WARNING: Texture not found — {filepath}")
        return None
    img = bpy.data.images.load(filepath, check_existing=True)
    img.name = name
    img.colorspace_settings.name = color_space
    log(f"  Loaded texture: {name} ({color_space})")
    return img


def import_gltf(filepath: str, label: str):
    """
    Import a glTF/GLB file. Returns list of imported root-level objects,
    or an empty list if the file doesn't exist.
    """
    if not os.path.isfile(filepath):
        log(f"  WARNING: Model not found, skipping — {filepath}")
        return []

    # Deselect all so we can identify newly imported objects
    bpy.ops.object.select_all(action='DESELECT')

    bpy.ops.import_scene.gltf(filepath=filepath)
    imported = list(bpy.context.selected_objects)
    log(f"  Imported '{label}': {len(imported)} object(s)")
    return imported


def parent_to_empty(objects: list, name: str):
    """Parent a list of objects to a new Empty for easy grouping."""
    if not objects:
        return None
    empty = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(empty)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 0.1
    for obj in objects:
        obj.parent = empty
    return empty


# ===========================================================================
# 1. CLEAN SCENE
# ===========================================================================
clean_scene()
ensure_dir(OUTPUT_DIR)


# ===========================================================================
# 2. DESK SURFACE WITH PBR WOOD MATERIAL
# ===========================================================================
log("Creating desk surface...")

bpy.ops.mesh.primitive_plane_add(size=5.0, location=(0, 0, 0))
desk = bpy.context.active_object
desk.name = "Desk_Surface"

# --- PBR Wood Material ---
mat_wood = bpy.data.materials.new(name="M_WoodTable")
mat_wood.use_nodes = True
nodes = mat_wood.node_tree.nodes
links = mat_wood.node_tree.links

# Clear defaults
for n in list(nodes):
    nodes.remove(n)

# Output
node_output = nodes.new("ShaderNodeOutputMaterial")
node_output.location = (600, 0)

# Principled BSDF
node_bsdf = nodes.new("ShaderNodeBsdfPrincipled")
node_bsdf.location = (200, 0)
node_bsdf.inputs["Roughness"].default_value = 0.88
node_bsdf.inputs["Specular IOR Level"].default_value = 0.3
links.new(node_bsdf.outputs["BSDF"], node_output.inputs["Surface"])

# Texture Coordinate → Mapping (for UV scale control)
node_texcoord = nodes.new("ShaderNodeTexCoord")
node_texcoord.location = (-800, 0)

node_mapping = nodes.new("ShaderNodeMapping")
node_mapping.location = (-600, 0)
node_mapping.inputs["Scale"].default_value = (2.0, 2.0, 1.0)  # Tile the 2k texture twice across the 5m plane
links.new(node_texcoord.outputs["UV"], node_mapping.inputs["Vector"])

# Diffuse texture × darken multiply
img_diff = load_texture(TEX_WOOD_DIFF, "wood_table_diff")
if img_diff:
    node_diff = nodes.new("ShaderNodeTexImage")
    node_diff.image = img_diff
    node_diff.location = (-400, 200)
    links.new(node_mapping.outputs["Vector"], node_diff.inputs["Vector"])

    # Darken: multiply by 0.6 for aged dark walnut
    node_darken = nodes.new("ShaderNodeMixRGB")
    node_darken.blend_type = 'MULTIPLY'
    node_darken.location = (0, 200)
    node_darken.inputs["Fac"].default_value = 1.0
    node_darken.inputs["Color2"].default_value = (0.6, 0.6, 0.6, 1.0)
    links.new(node_diff.outputs["Color"], node_darken.inputs["Color1"])
    links.new(node_darken.outputs["Color"], node_bsdf.inputs["Base Color"])

# Normal map
img_nor = load_texture(TEX_WOOD_NOR, "wood_table_nor", color_space="Non-Color")
if img_nor:
    node_nor_tex = nodes.new("ShaderNodeTexImage")
    node_nor_tex.image = img_nor
    node_nor_tex.location = (-400, -200)
    links.new(node_mapping.outputs["Vector"], node_nor_tex.inputs["Vector"])

    node_normal_map = nodes.new("ShaderNodeNormalMap")
    node_normal_map.location = (0, -200)
    node_normal_map.inputs["Strength"].default_value = 1.2
    links.new(node_nor_tex.outputs["Color"], node_normal_map.inputs["Color"])
    links.new(node_normal_map.outputs["Normal"], node_bsdf.inputs["Normal"])

# Roughness map
img_rough = load_texture(TEX_WOOD_ROUGH, "wood_table_rough", color_space="Non-Color")
if img_rough:
    node_rough_tex = nodes.new("ShaderNodeTexImage")
    node_rough_tex.image = img_rough
    node_rough_tex.location = (-400, -500)
    links.new(node_mapping.outputs["Vector"], node_rough_tex.inputs["Vector"])
    # Mix with high base roughness to keep it matte
    node_rough_mix = nodes.new("ShaderNodeMath")
    node_rough_mix.operation = 'MAXIMUM'
    node_rough_mix.location = (0, -500)
    node_rough_mix.inputs[1].default_value = 0.85  # Floor value
    links.new(node_rough_tex.outputs["Color"], node_rough_mix.inputs[0])
    links.new(node_rough_mix.outputs["Value"], node_bsdf.inputs["Roughness"])

# Assign material
desk.data.materials.append(mat_wood)
log("Desk surface created with PBR wood material.")


# ===========================================================================
# 3. IMPORT HERO BOOK
# ===========================================================================
log("Importing hero book...")
hero_objs = import_gltf(MODEL_HERO_BOOK, "Hero Book")
hero_empty = parent_to_empty(hero_objs, "GRP_HeroBook")

if hero_empty:
    # Position book at center, sitting on desk surface
    # glTF models often have their own origin; nudge Z up slightly
    hero_empty.location = (0.0, 0.05, 0.008)
    hero_empty.rotation_euler = (0, 0, math.radians(3))
    log("Hero book positioned at scene center.")


# ===========================================================================
# 4. IMPORT PROPS
# ===========================================================================

# --- 4a. Camera Prop (right-rear) ---
log("Importing camera prop...")
cam_prop_objs = import_gltf(MODEL_CAMERA_PROP, "Camera Prop")
cam_prop_empty = parent_to_empty(cam_prop_objs, "GRP_CameraProp")

if cam_prop_empty:
    cam_prop_empty.location = (-0.35, -0.1, 0.003)
    cam_prop_empty.scale = (1.2, 1.2, 1.2)
    cam_prop_empty.rotation_euler = (0, 0, math.radians(45))
    log("Camera prop positioned (left of book).")

# --- 4b. Encyclopedia Books (left-rear, stacked) ---
log("Importing encyclopedia books...")
enc_objs = import_gltf(MODEL_ENCYCLOPEDIAS, "Encyclopedia Set")
enc_empty = parent_to_empty(enc_objs, "GRP_Encyclopedias")

if enc_empty:
    enc_empty.location = (-0.3, -0.08, 0.003)
    enc_empty.scale = (1.8, 1.8, 1.8)
    enc_empty.rotation_euler = (0, math.radians(8), math.radians(-15))
    # Hide all except first 3 books
    for obj in enc_objs:
        if hasattr(obj, 'name') and 'book' in obj.name:
            book_num = ''.join(filter(str.isdigit, obj.name.split('book')[-1]))
            if book_num and int(book_num) > 3:
                obj.hide_render = True
                obj.hide_viewport = True
    log("Encyclopedia books positioned (left-rear, 3 visible).")

# --- 4c. Postcards (foreground-left) ---
log("Importing postcards...")
pc_objs = import_gltf(MODEL_POSTCARDS, "Postcards")
pc_empty = parent_to_empty(pc_objs, "GRP_Postcards")

if pc_empty:
    pc_empty.hide_render = True
    pc_empty.hide_viewport = True
    for obj in pc_objs:
        obj.hide_render = True
        obj.hide_viewport = True
    log("Postcards hidden (removed from composition).")

# --- 4d. Brass Candleholder (far right-rear) ---
log("Importing brass candleholder...")
candle_objs = import_gltf(MODEL_CANDLEHOLDER, "Brass Candleholder")
candle_empty = parent_to_empty(candle_objs, "GRP_Candleholder")

if candle_empty:
    candle_empty.location = (-0.42, -0.22, 0.003)
    candle_empty.scale = (1.0, 1.0, 1.0)
    # Hide all candle objects except brass_candleholder_01
    for obj in candle_objs:
        if hasattr(obj, 'name') and 'candleholder' in obj.name and '01' not in obj.name:
            obj.hide_render = True
            obj.hide_viewport = True
    log("Candleholder positioned (left-rear), only candleholder_01 visible.")

# --- 4e. Fountain Pen (foreground-right) ---
log("Importing stationery (fountain pen)...")
stat_objs = import_gltf(MODEL_STATIONERY, "Stationery Supplies")
stat_empty = parent_to_empty(stat_objs, "GRP_Stationery")

if stat_empty:
    stat_empty.location = (0.3, 0.05, 0.002)
    stat_empty.scale = (2.0, 2.0, 2.0)
    stat_empty.rotation_euler = (0, 0, math.radians(-8))
    # Hide everything except pen_fancy (the dark/brass pen we want)
    for obj in stat_objs:
        if hasattr(obj, 'name') and 'pen_fancy' not in obj.name.lower():
            obj.hide_render = True
            obj.hide_viewport = True
    log("Fountain pen positioned (foreground-right), other items hidden.")


# ===========================================================================
# 5. SCENE CAMERA WITH DOF
# ===========================================================================
# Focus target empty at hero book center
focus_empty = bpy.data.objects.new("Focus_Target", None)
bpy.context.scene.collection.objects.link(focus_empty)
focus_empty.location = (-0.02, 0.0, 0.015)  # Exact book center height
focus_empty.empty_display_type = 'SPHERE'
focus_empty.empty_display_size = 0.03

# Create camera
cam_data = bpy.data.cameras.new(name="HeroCamera")
cam_data.lens = 58  # 58mm focal length
cam_data.sensor_width = 36  # Full-frame 35mm sensor

# DOF settings
cam_data.dof.use_dof = True
cam_data.dof.focus_object = focus_empty
cam_data.dof.aperture_fstop = 2.0

cam_obj = bpy.data.objects.new("HeroCamera", cam_data)
bpy.context.scene.collection.objects.link(cam_obj)

# Position: slightly right, in front, looking down with cinematic still-life framing
cam_obj.location = (0.35, 0.68, 0.40)
target_pos = Vector((-0.02, 0.0, 0.01))
direction = target_pos - Vector(cam_obj.location)

# Blender cameras look down -Z with Y up
rot_quat = direction.to_track_quat('-Z', 'Y')
cam_obj.rotation_euler = rot_quat.to_euler()

# Set as active camera
bpy.context.scene.camera = cam_obj
log(f"Camera created: 58mm, f/2.0 DOF, position={cam_obj.location[:]}")


# ===========================================================================
# 6. THREE-POINT LIGHTING
# ===========================================================================
log("Creating lights...")

# --- Key Light: Large warm area light (upper-left) ---
key_data = bpy.data.lights.new(name="Key_Light", type='AREA')
key_data.energy = 180  # Watts
key_data.color = (1.0, 0.82, 0.6)  # Warm tungsten ~2900K
key_data.size = 2.5  # 2.5m soft source
key_data.use_shadow = True
# Soft shadow settings (EEVEE)
key_data.shadow_filter_radius = 0.8

key_obj = bpy.data.objects.new("Key_Light", key_data)
bpy.context.scene.collection.objects.link(key_obj)
key_obj.location = (-1.2, -0.8, 1.8)

# Aim key light at desk center
key_dir = Vector((0, 0, 0)) - Vector((-1.2, -0.8, 1.8))
key_rot = key_dir.to_track_quat('-Z', 'Y')
key_obj.rotation_euler = key_rot.to_euler()
log("  Key light: 180W warm area, 2.5m size")

# --- Fill Light: Dim cool point light (right side) ---
fill_data = bpy.data.lights.new(name="Fill_Light", type='POINT')
fill_data.energy = 12  # Watts — very dim
fill_data.color = (0.85, 0.88, 1.0)  # Slightly cool
fill_data.shadow_soft_size = 0.5
fill_data.use_shadow = False  # Fill doesn't need shadows

fill_obj = bpy.data.objects.new("Fill_Light", fill_data)
bpy.context.scene.collection.objects.link(fill_obj)
fill_obj.location = (2.0, 1.5, 1.5)
log("  Fill light: 12W cool point")

# --- Rim Light: Small area light for edge separation (behind book) ---
rim_data = bpy.data.lights.new(name="Rim_Light", type='AREA')
rim_data.energy = 25  # Watts
rim_data.color = (1.0, 0.95, 0.9)  # Neutral warm
rim_data.size = 0.5
rim_data.use_shadow = False

rim_obj = bpy.data.objects.new("Rim_Light", rim_data)
bpy.context.scene.collection.objects.link(rim_obj)
rim_obj.location = (0.5, -1.0, 0.8)

# Aim rim light toward book
rim_dir = Vector((0.0, 0.0, 0.01)) - Vector((0.5, -1.0, 0.8))
rim_rot = rim_dir.to_track_quat('-Z', 'Y')
rim_obj.rotation_euler = rim_rot.to_euler()
log("  Rim light: 25W warm area, 0.5m size")


# ===========================================================================
# 7. HDRI ENVIRONMENT
# ===========================================================================
log("Setting up world environment...")

world = bpy.context.scene.world
if world is None:
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world

world.use_nodes = True
w_nodes = world.node_tree.nodes
w_links = world.node_tree.links

# Clear existing world nodes
for n in list(w_nodes):
    w_nodes.remove(n)

# Create nodes
node_w_output = w_nodes.new("ShaderNodeOutputWorld")
node_w_output.location = (400, 0)

node_w_bg = w_nodes.new("ShaderNodeBackground")
node_w_bg.location = (200, 0)
w_links.new(node_w_bg.outputs["Background"], node_w_output.inputs["Surface"])

if os.path.isfile(TEX_HDRI):
    # Load HDRI
    hdri_img = bpy.data.images.load(TEX_HDRI, check_existing=True)
    hdri_img.name = "studio_hdri"
    hdri_img.colorspace_settings.name = "Linear Rec.709"

    node_env_tex = w_nodes.new("ShaderNodeTexEnvironment")
    node_env_tex.image = hdri_img
    node_env_tex.location = (0, 0)

    w_links.new(node_env_tex.outputs["Color"], node_w_bg.inputs["Color"])
    node_w_bg.inputs["Strength"].default_value = 0.18  # Very low, ambient only
    log("  HDRI loaded, strength=0.18")
else:
    # Fallback: very dark warm color
    node_w_bg.inputs["Color"].default_value = (0.02, 0.015, 0.01, 1.0)
    node_w_bg.inputs["Strength"].default_value = 1.0
    log("  HDRI not found — using dark warm fallback color")


# ===========================================================================
# 8. RENDER SETTINGS (EEVEE)
# ===========================================================================
log("Configuring render settings...")

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'

# Resolution
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100

# Film
scene.render.film_transparent = False

# Color management — Blender 5.2 supports Filmic looks
scene.view_settings.view_transform = 'Filmic'
scene.view_settings.look = 'Medium High Contrast'
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0

# EEVEE-specific settings (Blender 5.2 removed legacy SSR/GTAO/Bloom)
eevee = scene.eevee

# Sampling
eevee.taa_render_samples = 64
try:
    eevee.taa_samples = 16
except AttributeError:
    pass

# Legacy settings wrapped in try/except for compatibility
for attr, val in [
    ('use_ssr', True),
    ('use_ssr_refraction', False),
    ('ssr_quality', 0.5),
    ('ssr_thickness', 0.2),
    ('use_gtao', True),
    ('gtao_distance', 0.5),
    ('gtao_quality', 0.5),
    ('use_bloom', True),
    ('bloom_threshold', 0.8),
    ('bloom_intensity', 0.05),
    ('bloom_radius', 6.0),
    ('shadow_cube_size', '1024'),
    ('shadow_cascade_size', '2048'),
    ('use_shadow_high_bitdepth', True),
    ('use_soft_shadows', True),
]:
    try:
        setattr(eevee, attr, val)
    except (AttributeError, TypeError):
        pass  # Not available in Blender 5.2

# Output format
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 15

log("Render settings configured (EEVEE, 1920x1080, Filmic).")


# ===========================================================================
# 9. SAVE .BLEND FILE
# ===========================================================================
log(f"Saving .blend to {BLEND_FILE}...")
bpy.ops.wm.save_as_mainfile(filepath=BLEND_FILE)
log("Blend file saved.")


# ===========================================================================
# 10. RENDER PREVIEW
# ===========================================================================
log(f"Rendering preview to {RENDER_FILE}...")
scene.render.filepath = RENDER_FILE
bpy.ops.render.render(write_still=True)
log("Render complete!")


# ===========================================================================
# SUMMARY
# ===========================================================================
log("=" * 60)
log("HERO SCENE BUILD COMPLETE")
log(f"  Blend file : {BLEND_FILE}")
log(f"  Preview    : {RENDER_FILE}")
log(f"  Objects    : {len(bpy.data.objects)}")
log(f"  Materials  : {len(bpy.data.materials)}")
log(f"  Camera     : {scene.camera.name} (58mm, f/2.8)")
log("=" * 60)
