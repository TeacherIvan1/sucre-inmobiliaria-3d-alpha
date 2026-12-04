"""
Blender 5.3.0 Procedural Architecture & Urban Maquette Builder
==============================================================
Generates and exports two lightweight, self-contained .glb assets for the
Sucre 3D Real Estate Alpha web application:
  1. public/models/sucre_context.glb   (Sucre 3D urban map + pins + cameras)
  2. public/models/propiedad_piloto.glb (Casona Mirador La Recoleta + 5 interiors + 7 cameras)

Coordinate standard:
  - 1 Blender unit = 1 meter (METRIC, scale_length = 1.0)
  - Strict collections: Exterior, Ambientes, Camaras (+ Parcela_Piloto in map)
  - Required cameras: CAM_MAPA, CAM_FACHADA, CAM_PATIO, CAM_SALA, CAM_COCINA,
                      CAM_DORMITORIO, CAM_TERRAZA
"""

import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Euler


# ---------------------------------------------------------------------------
# Scene & Collection Helpers
# ---------------------------------------------------------------------------

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene


def get_or_create_collection(name, parent=None):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        if parent is None:
            bpy.context.scene.collection.children.link(col)
        else:
            parent.children.link(col)
    return col


def link_object(obj, collection):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)
    return obj


def create_empty(name, location, collection, empty_size=0.35):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = empty_size
    obj.location = Vector(location)
    link_object(obj, collection)
    return obj


def create_aimed_camera(name, location, target_location, collection, lens_mm=26.0, create_target=True):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens_mm
    cam_data.clip_start = 0.08
    cam_data.clip_end = 600.0
    cam_obj = bpy.data.objects.new(name, cam_data)
    cam_obj.location = Vector(location)

    direction = Vector(target_location) - Vector(location)
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()
    link_object(cam_obj, collection)

    if create_target:
        tgt_name = name.replace("CAM_", "TGT_", 1)
        create_empty(tgt_name, target_location, collection, empty_size=0.25)

    return cam_obj


# ---------------------------------------------------------------------------
# Procedural Packed PBR Textures & Materials (Blender 5.3 clean API)
# ---------------------------------------------------------------------------

def _make_packed_texture(name, size, rgb_array_uint8):
    """Create a packed RGBA bpy.types.Image from a (H, W, 3) uint8 numpy array."""
    img = bpy.data.images.new(name, width=size, height=size, alpha=False)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb_array_uint8.astype(np.float32) / 255.0
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


def _noise_grid(size, seed, octaves=3):
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 1.0
    total_amp = 0.0
    for i in range(octaves):
        step = max(4, size // (2 ** (i + 2)))
        coarse = rng.random((step, step), dtype=np.float32)
        up = np.kron(coarse, np.ones((size // step, size // step), dtype=np.float32))
        up = up[:size, :size]
        acc += up * amp
        total_amp += amp
        amp *= 0.5
    return acc / max(total_amp, 1e-6)


def make_pbr_material(
    name,
    base_rgb,
    roughness=0.7,
    metallic=0.0,
    alpha=1.0,
    emission_rgb=None,
    emission_strength=0.0,
    tex_pattern=None,
    tex_seed=1,
):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True

    nt = mat.node_tree
    mat.diffuse_color = (*base_rgb, alpha)
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.99:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"

    if emission_rgb is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission_rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    if tex_pattern is not None:
        size = 128
        yy, xx = np.mgrid[0:size, 0:size]
        n = _noise_grid(size, tex_seed, octaves=3)
        base = np.array(base_rgb, dtype=np.float32) * 255.0
        rgb = np.broadcast_to(base, (size, size, 3)).copy()

        if tex_pattern == "stucco":
            delta = (n - 0.5) * 14.0
            rgb += delta[:, :, None]
        elif tex_pattern == "tiles":
            rib = np.sin((xx / size) * math.pi * 16.0)
            course = ((yy % 24) < 3).astype(np.float32)
            rgb += (rib * 16.0 + (n - 0.5) * 22.0 - course * 28.0)[:, :, None]
        elif tex_pattern == "wood":
            grain = np.sin((yy / size) * math.pi * 18.0 + n * 4.5) * 15.0
            plank = ((xx % 32) == 0).astype(np.float32) * 24.0
            rgb += (grain - plank)[:, :, None]
        elif tex_pattern == "stone":
            mortar = (((xx % 32) < 2) | ((yy % 24) < 2)).astype(np.float32)
            rgb += ((n - 0.5) * 24.0 - mortar * 26.0)[:, :, None]
        elif tex_pattern == "travertine":
            veins = np.sin((yy / size) * math.pi * 10.0 + n * 5.0) * 12.0
            rgb += (veins + (n - 0.5) * 10.0)[:, :, None]

        rgb = np.clip(rgb, 0, 255).astype(np.uint8)
        img = _make_packed_texture(f"TEX_{name}", size, rgb)
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = img
        tex_node.location = (-360, 260)
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    return mat


def build_material_library():
    return {
        "stucco": make_pbr_material("MAT_Estuco_Blanco", (0.95, 0.93, 0.89), roughness=0.80, tex_pattern="stucco", tex_seed=11),
        "stucco_cream": make_pbr_material("MAT_Estuco_Crema", (0.91, 0.88, 0.81), roughness=0.82, tex_pattern="stucco", tex_seed=12),
        "tile": make_pbr_material("MAT_Teja_Ceramica", (0.71, 0.32, 0.19), roughness=0.68, tex_pattern="tiles", tex_seed=13),
        "cedar": make_pbr_material("MAT_Madera_Cedro", (0.42, 0.25, 0.14), roughness=0.52, tex_pattern="wood", tex_seed=14),
        "tajibo": make_pbr_material("MAT_Madera_Tajibo", (0.31, 0.19, 0.11), roughness=0.42, tex_pattern="wood", tex_seed=15),
        "flagstone": make_pbr_material("MAT_Piedra_Laja", (0.73, 0.69, 0.63), roughness=0.76, tex_pattern="stone", tex_seed=16),
        "sandstone": make_pbr_material("MAT_Piedra_Arenisca", (0.78, 0.71, 0.59), roughness=0.72, tex_pattern="stucco", tex_seed=17),
        "travertine": make_pbr_material("MAT_Travertino", (0.88, 0.84, 0.77), roughness=0.35, tex_pattern="travertine", tex_seed=18),
        "iron": make_pbr_material("MAT_Hierro_Forjado", (0.11, 0.11, 0.12), roughness=0.42, metallic=0.86),
        "brass": make_pbr_material("MAT_Bronce_Calido", (0.78, 0.61, 0.34), roughness=0.28, metallic=0.90),
        "glass": make_pbr_material("MAT_Vidrio_Arquitectonico", (0.76, 0.87, 0.90), roughness=0.08, alpha=0.28),
        "water": make_pbr_material("MAT_Agua_Fuente", (0.20, 0.41, 0.44), roughness=0.06, metallic=0.12),
        "linen": make_pbr_material("MAT_Lino_Crudo", (0.91, 0.88, 0.83), roughness=0.88, tex_pattern="stucco", tex_seed=19),
        "terracotta_fabric": make_pbr_material("MAT_Textil_Terracota", (0.71, 0.33, 0.21), roughness=0.86),
        "foliage": make_pbr_material("MAT_Follaje_Andino", (0.28, 0.42, 0.29), roughness=0.72, tex_pattern="stucco", tex_seed=20),
        "hill": make_pbr_material("MAT_Cerro_Andino", (0.56, 0.59, 0.44), roughness=0.92, tex_pattern="stucco", tex_seed=21),
        "cobble": make_pbr_material("MAT_Calzada_Piedra", (0.58, 0.55, 0.50), roughness=0.86, tex_pattern="stone", tex_seed=22),
        "plinth": make_pbr_material("MAT_Zocalo_Piedra", (0.24, 0.23, 0.22), roughness=0.82),
        "glow": make_pbr_material("MAT_Luz_Calida", (1.0, 0.89, 0.70), roughness=0.30, emission_rgb=(1.0, 0.84, 0.58), emission_strength=2.4),
        "accent_pilot": make_pbr_material("MAT_Pin_Piloto", (0.76, 0.33, 0.20), roughness=0.35, emission_rgb=(0.78, 0.35, 0.20), emission_strength=0.45),
    }


# ---------------------------------------------------------------------------
# BMesh Geometry Builders (with box UVs, zero bpy.ops overhead)
# ---------------------------------------------------------------------------

def apply_box_uv(bm, scale=0.35):
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def finalize_mesh(name, bm, material, collection, location=(0, 0, 0), rotation=(0, 0, 0), uv_scale=0.35):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    if material is not None:
        obj.data.materials.append(material)
    link_object(obj, collection)
    return obj


def add_box(bm, center, size):
    cx, cy, cz = center
    sx, sy, sz = size
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    for v in verts:
        v.co.x = v.co.x * sx + cx
        v.co.y = v.co.y * sy + cy
        v.co.z = v.co.z * sz + cz
    return verts


def make_box_obj(name, center, size, material, collection, uv_scale=0.35):
    bm = bmesh.new()
    add_box(bm, center, size)
    return finalize_mesh(name, bm, material, collection, uv_scale=uv_scale)


def add_cylinder(bm, center, radius_bottom, radius_top, height, segments=14):
    cx, cy, cz = center
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
    )
    for v in res["verts"]:
        v.co.x += cx
        v.co.y += cy
        v.co.z += cz
    return res["verts"]


def add_gable_roof(bm, cx, cy, z_base, width_x, depth_y, ridge_height, axis="X", overhang=0.45):
    hx = width_x * 0.5 + overhang
    hy = depth_y * 0.5 + overhang
    z0 = z_base
    z1 = z_base + ridge_height

    if axis == "X":
        # Ridge runs along X
        v = [
            bm.verts.new((cx - hx, cy - hy, z0)),
            bm.verts.new((cx + hx, cy - hy, z0)),
            bm.verts.new((cx + hx, cy + hy, z0)),
            bm.verts.new((cx - hx, cy + hy, z0)),
            bm.verts.new((cx - hx, cy, z1)),
            bm.verts.new((cx + hx, cy, z1)),
        ]
    else:
        # Ridge runs along Y
        v = [
            bm.verts.new((cx - hx, cy - hy, z0)),
            bm.verts.new((cx + hx, cy - hy, z0)),
            bm.verts.new((cx + hx, cy + hy, z0)),
            bm.verts.new((cx - hx, cy + hy, z0)),
            bm.verts.new((cx, cy - hy, z1)),
            bm.verts.new((cx, cy + hy, z1)),
        ]

    if axis == "X":
        faces = [
            (v[0], v[1], v[5], v[4]),
            (v[1], v[2], v[5]),
            (v[2], v[3], v[4], v[5]),
            (v[3], v[0], v[4]),
            (v[3], v[2], v[1], v[0]),
        ]
    else:
        faces = [
            (v[0], v[1], v[4]),
            (v[1], v[2], v[5], v[4]),
            (v[2], v[3], v[5]),
            (v[3], v[0], v[4], v[5]),
            (v[3], v[2], v[1], v[0]),
        ]
    for f in faces:
        bm.faces.new(f)


def add_arch_bay(bm, origin, span_axis, span, depth, z_bottom, height, pier_w=0.35, arch_segs=10):
    """Creates a masonry colonial arch bay centered at origin (x, y) in Z=[z_bottom, z_bottom+height]."""
    ox, oy = origin
    half_s = span * 0.5
    inner_half = max(0.25, half_s - pier_w)
    spring_z = z_bottom + height - inner_half - 0.35
    spring_z = max(z_bottom + 0.5, spring_z)
    top_z = z_bottom + height

    # Left & right piers
    if span_axis == "X":
        add_box(bm, (ox - half_s + pier_w * 0.5, oy, (z_bottom + spring_z) * 0.5), (pier_w, depth, spring_z - z_bottom))
        add_box(bm, (ox + half_s - pier_w * 0.5, oy, (z_bottom + spring_z) * 0.5), (pier_w, depth, spring_z - z_bottom))
    else:
        add_box(bm, (ox, oy - half_s + pier_w * 0.5, (z_bottom + spring_z) * 0.5), (depth, pier_w, spring_z - z_bottom))
        add_box(bm, (ox, oy + half_s - pier_w * 0.5, (z_bottom + spring_z) * 0.5), (depth, pier_w, spring_z - z_bottom))

    # Spandrel segments forming semicircular arch
    half_d = depth * 0.5
    for i in range(arch_segs):
        t0 = math.pi * (i / arch_segs)
        t1 = math.pi * ((i + 1) / arch_segs)
        # Inner arc from +inner_half to -inner_half
        a0 = inner_half * math.cos(t0)
        z_in0 = spring_z + inner_half * math.sin(t0)
        a1 = inner_half * math.cos(t1)
        z_in1 = spring_z + inner_half * math.sin(t1)

        # Outer box edge along spandrel
        o0 = half_s * (1.0 - 2.0 * (i / arch_segs))
        o1 = half_s * (1.0 - 2.0 * ((i + 1) / arch_segs))

        if span_axis == "X":
            p_f = [
                bm.verts.new((ox + a0, oy - half_d, z_in0)),
                bm.verts.new((ox + a1, oy - half_d, z_in1)),
                bm.verts.new((ox + o1, oy - half_d, top_z)),
                bm.verts.new((ox + o0, oy - half_d, top_z)),
            ]
            p_b = [
                bm.verts.new((ox + a0, oy + half_d, z_in0)),
                bm.verts.new((ox + a1, oy + half_d, z_in1)),
                bm.verts.new((ox + o1, oy + half_d, top_z)),
                bm.verts.new((ox + o0, oy + half_d, top_z)),
            ]
        else:
            p_f = [
                bm.verts.new((ox - half_d, oy + a0, z_in0)),
                bm.verts.new((ox - half_d, oy + a1, z_in1)),
                bm.verts.new((ox - half_d, oy + o1, top_z)),
                bm.verts.new((ox - half_d, oy + o0, top_z)),
            ]
            p_b = [
                bm.verts.new((ox + half_d, oy + a0, z_in0)),
                bm.verts.new((ox + half_d, oy + a1, z_in1)),
                bm.verts.new((ox + half_d, oy + o1, top_z)),
                bm.verts.new((ox + half_d, oy + o0, top_z)),
            ]

        bm.faces.new(p_f)
        bm.faces.new(list(reversed(p_b)))
        bm.faces.new((p_f[0], p_b[0], p_b[1], p_f[1]))
        bm.faces.new((p_f[3], p_f[2], p_b[2], p_b[3]))


def build_tree_mesh(bm_trunk, bm_leaves, x, y, z, scale=1.0):
    add_cylinder(bm_trunk, (x, y, z + 0.9 * scale), 0.14 * scale, 0.09 * scale, 1.8 * scale, segments=8)
    for dx, dy, dz, r in [
        (0.0, 0.0, 2.3 * scale, 0.95 * scale),
        (0.45 * scale, 0.25 * scale, 2.0 * scale, 0.65 * scale),
        (-0.4 * scale, -0.3 * scale, 2.05 * scale, 0.68 * scale),
    ]:
        res = bmesh.ops.create_icosphere(bm_leaves, subdivisions=2, radius=r)
        for v in res["verts"]:
            v.co.x += x + dx
            v.co.y += y + dy
            v.co.z += z + dz


# ---------------------------------------------------------------------------
# MODEL A: Sucre 3D Urban Context Maquette (public/models/sucre_context.glb)
# ---------------------------------------------------------------------------

def build_sucre_context(output_path):
    reset_scene()
    mats = build_material_library()

    col_ext = get_or_create_collection("Exterior")
    col_pilot = get_or_create_collection("Parcela_Piloto")
    col_cam = get_or_create_collection("Camaras")

    # 1. Maquette Base & Topography (gentle slope rising east toward La Recoleta)
    bm_base = bmesh.new()
    res = bmesh.ops.create_cone(
        bm_base, cap_ends=True, cap_tris=False, segments=48, radius1=76.0, radius2=75.0, depth=4.0
    )
    for v in res["verts"]:
        v.co.z -= 2.0
    finalize_mesh("Sucre_Plinth", bm_base, mats["plinth"], col_ext, uv_scale=0.05)

    # Gently undulating urban ground grid
    bm_ground = bmesh.new()
    gx, gy = 38, 38
    span = 142.0
    verts_grid = []
    for iy in range(gy + 1):
        row = []
        y = -span * 0.5 + (iy / gy) * span
        for ix in range(gx + 1):
            x = -span * 0.5 + (ix / gx) * span
            # Rise smoothly toward La Recoleta (+X, -Y)
            recoleta_rise = max(0.0, (x - 10.0) * 0.095)
            north_dip = -max(0.0, (y - 25.0) * 0.025)
            z = recoleta_rise + north_dip
            if math.hypot(x, y) > 73.5:
                r = math.hypot(x, y)
                x *= 73.5 / r
                y *= 73.5 / r
            row.append(bm_ground.verts.new((x, y, z)))
        verts_grid.append(row)
    for iy in range(gy):
        for ix in range(gx):
            bm_ground.faces.new((
                verts_grid[iy][ix],
                verts_grid[iy][ix + 1],
                verts_grid[iy + 1][ix + 1],
                verts_grid[iy + 1][ix],
            ))
    finalize_mesh("Sucre_Terreno", bm_ground, mats["cobble"], col_ext, uv_scale=0.12)

    def ground_z(x, y):
        return max(0.0, (x - 10.0) * 0.095) - max(0.0, (y - 25.0) * 0.025)

    # 2. Cerros Sica Sica & Churuquella (South-East Backdrop Ridges)
    bm_hills = bmesh.new()
    for cx, cy, rx, ry, h in [
        (46.0, -48.0, 26.0, 20.0, 18.5),   # Cerro Churuquella
        (60.0, -24.0, 22.0, 24.0, 15.5),   # Cerro Sica Sica
        (48.0, 42.0, 24.0, 20.0, 11.0),    # Lomas de La Recoleta Norte
    ]:
        res = bmesh.ops.create_icosphere(bm_hills, subdivisions=3, radius=1.0)
        for v in res["verts"]:
            if v.co.z < 0:
                v.co.z = 0.0
            n_val = 0.85 + 0.15 * math.sin(v.co.x * 3.1 + v.co.y * 2.4)
            v.co.x = cx + v.co.x * rx * n_val
            v.co.y = cy + v.co.y * ry * n_val
            v.co.z = ground_z(cx, cy) - 0.5 + v.co.z * h
    finalize_mesh("Cerros_SicaSica_Churuquella", bm_hills, mats["hill"], col_ext, uv_scale=0.08)

    # 3. Urban Grid of Colonial Blocks (White Lime Stucco + Terracotta Pitched Roofs)
    bm_walls = bmesh.new()
    bm_roofs = bmesh.new()
    bm_trees_trunk = bmesh.new()
    bm_trees_leaf = bmesh.new()

    # Grid block coordinates (skipping Plaza 25, Parque Bolivar, and Pilot Parcel)
    grid_x = [-44, -30, -16, -2, 12, 26, 40]
    grid_y = [-40, -26, -12, 2, 16, 30, 44]

    for ix, bx in enumerate(grid_x):
        for iy, by in enumerate(grid_y):
            if math.hypot(bx, by) > 58.0:
                continue
            # Reserve Plaza 25 de Mayo (-16, -12)
            if bx == -16 and by == -12:
                continue
            # Reserve Parque Bolivar (-30, 16) and (-30, 30)
            if bx == -30 and by in (16, 30):
                continue
            # Reserve Pilot Parcel at La Recoleta (26, -12)
            if bx == 26 and by == -12:
                continue

            z0 = ground_z(bx, by)
            bw = 10.6
            bd = 10.2
            h = 3.2 + ((ix + iy) % 3) * 0.75

            # Hollow courtyard block: 4 wings around a central patio
            wing_t = 2.6
            # North & South wings
            add_box(bm_walls, (bx, by + bd * 0.5 - wing_t * 0.5, z0 + h * 0.5), (bw, wing_t, h))
            add_box(bm_walls, (bx, by - bd * 0.5 + wing_t * 0.5, z0 + h * 0.5), (bw, wing_t, h))
            # West & East wings
            add_box(bm_walls, (bx - bw * 0.5 + wing_t * 0.5, by, z0 + h * 0.5), (wing_t, bd - 2 * wing_t, h))
            add_box(bm_walls, (bx + bw * 0.5 - wing_t * 0.5, by, z0 + h * 0.5), (wing_t, bd - 2 * wing_t, h))

            # Terracotta pitched roofs on each wing
            add_gable_roof(bm_roofs, bx, by + bd * 0.5 - wing_t * 0.5, z0 + h, bw, wing_t, 1.05, axis="X", overhang=0.25)
            add_gable_roof(bm_roofs, bx, by - bd * 0.5 + wing_t * 0.5, z0 + h, bw, wing_t, 1.05, axis="X", overhang=0.25)
            add_gable_roof(bm_roofs, bx - bw * 0.5 + wing_t * 0.5, by, z0 + h, wing_t, bd - 1.2, 1.05, axis="Y", overhang=0.25)
            add_gable_roof(bm_roofs, bx + bw * 0.5 - wing_t * 0.5, by, z0 + h, wing_t, bd - 1.2, 1.05, axis="Y", overhang=0.25)

    finalize_mesh("Sucre_Manzanos_Muros", bm_walls, mats["stucco_cream"], col_ext, uv_scale=0.25)
    finalize_mesh("Sucre_Manzanos_Tejas", bm_roofs, mats["tile"], col_ext, uv_scale=0.35)

    # 4. Landmark: Plaza 25 de Mayo + Catedral Metropolitana + Casa de la Libertad
    px, py = -16.0, -12.0
    pz = ground_z(px, py)
    make_box_obj("Plaza25_Explanada", (px, py, pz + 0.12), (11.2, 11.2, 0.24), mats["flagstone"], col_ext)
    bm_obelisk = bmesh.new()
    add_cylinder(bm_obelisk, (px, py, pz + 1.5), 0.55, 0.22, 2.8, segments=8)
    finalize_mesh("Plaza25_Monumento", bm_obelisk, mats["sandstone"], col_ext)

    for tx, ty in [(-4.2, -4.2), (4.2, -4.2), (-4.2, 4.2), (4.2, 4.2), (0, -4.4), (0, 4.4)]:
        build_tree_mesh(bm_trees_trunk, bm_trees_leaf, px + tx, py + ty, pz + 0.2, scale=0.85)

    # Catedral Metropolitana (adjacent to Plaza 25)
    bm_cat = bmesh.new()
    cz = ground_z(-16.0, -24.5)
    add_box(bm_cat, (-16.0, -24.0, cz + 3.2), (10.5, 7.2, 6.4))
    # Bell tower
    add_box(bm_cat, (-20.0, -21.2, cz + 6.2), (2.4, 2.4, 12.4))
    add_cylinder(bm_cat, (-20.0, -21.2, cz + 13.0), 1.0, 0.2, 1.6, segments=12)
    # Nave dome
    res_dome = bmesh.ops.create_icosphere(bm_cat, subdivisions=2, radius=2.1)
    for v in res_dome["verts"]:
        if v.co.z < 0:
            v.co.z = 0
        v.co.x += -15.5
        v.co.y += -24.0
        v.co.z += cz + 6.4
    finalize_mesh("Catedral_Metropolitana", bm_cat, mats["stucco"], col_ext, uv_scale=0.25)

    # 5. Landmark: Parque Bolivar (North-West Green Boulevard)
    bx_p, by_p = -30.0, 23.0
    bz_p = ground_z(bx_p, by_p)
    make_box_obj("Parque_Bolivar_Prado", (bx_p, by_p, bz_p + 0.10), (11.0, 24.5, 0.20), mats["foliage"], col_ext)
    make_box_obj("Parque_Bolivar_Arco", (bx_p, by_p - 10.5, bz_p + 2.2), (4.8, 1.4, 4.4), mats["stucco"], col_ext)
    for dy in range(-9, 10, 4):
        build_tree_mesh(bm_trees_trunk, bm_trees_leaf, bx_p - 3.6, by_p + dy, bz_p + 0.2, scale=0.95)
        build_tree_mesh(bm_trees_trunk, bm_trees_leaf, bx_p + 3.6, by_p + dy, bz_p + 0.2, scale=0.95)

    # 6. Landmark: Mirador & Arcada La Recoleta (East Hill)
    rx, ry = 35.0, -14.0
    rz = ground_z(rx, ry)
    make_box_obj("Recoleta_Explanada", (rx, ry, rz + 0.35), (10.5, 13.5, 0.70), mats["flagstone"], col_ext)
    bm_rec = bmesh.new()
    for ay in (-4.2, -1.4, 1.4, 4.2):
        add_arch_bay(bm_rec, (rx + 3.2, ry + ay), "Y", 2.7, 0.7, rz + 0.7, 3.3, pier_w=0.35, arch_segs=8)
    finalize_mesh("Recoleta_Arcada", bm_rec, mats["stucco"], col_ext, uv_scale=0.3)

    # 7. Highlighted Pilot Property Parcel (Casona Mirador La Recoleta at (26, -12))
    pil_x, pil_y = 26.0, -12.0
    pil_z = ground_z(pil_x, pil_y)
    make_box_obj("Parcela_Piloto_Zocalo", (pil_x, pil_y, pil_z + 0.28), (11.4, 11.4, 0.56), mats["accent_pilot"], col_pilot)
    bm_pil_w = bmesh.new()
    bm_pil_r = bmesh.new()
    # Courtyard casona miniature matching propiedad_piloto layout
    add_box(bm_pil_w, (pil_x, pil_y - 3.4, pil_z + 2.3), (9.6, 2.4, 3.6))
    add_box(bm_pil_w, (pil_x, pil_y + 3.4, pil_z + 2.3), (9.6, 2.4, 3.6))
    add_box(bm_pil_w, (pil_x - 3.6, pil_y, pil_z + 2.3), (2.4, 4.6, 3.6))
    add_box(bm_pil_w, (pil_x + 3.6, pil_y, pil_z + 2.3), (2.4, 4.6, 3.6))
    add_gable_roof(bm_pil_r, pil_x, pil_y - 3.4, pil_z + 4.1, 9.6, 2.4, 1.1, axis="X", overhang=0.25)
    add_gable_roof(bm_pil_r, pil_x, pil_y + 3.4, pil_z + 4.1, 9.6, 2.4, 1.1, axis="X", overhang=0.25)
    add_gable_roof(bm_pil_r, pil_x + 3.6, pil_y, pil_z + 4.1, 2.4, 4.8, 1.1, axis="Y", overhang=0.25)
    finalize_mesh("Parcela_Piloto_Casona", bm_pil_w, mats["stucco"], col_pilot, uv_scale=0.35)
    finalize_mesh("Parcela_Piloto_Tejas", bm_pil_r, mats["tile"], col_pilot, uv_scale=0.35)
    build_tree_mesh(bm_trees_trunk, bm_trees_leaf, pil_x, pil_y, pil_z + 0.56, scale=0.65)

    finalize_mesh("Sucre_Arboles_Troncos", bm_trees_trunk, mats["cedar"], col_ext, uv_scale=0.4)
    finalize_mesh("Sucre_Arboles_Copas", bm_trees_leaf, mats["foliage"], col_ext, uv_scale=0.4)

    # 8. Property Pins (PIN_*) & Cameras (CAM_MAPA, CAM_FACHADA)
    pins = {
        "PIN_PILOTO": (pil_x, pil_y, pil_z + 5.6),
        "PIN_PLAZA_25": (-16.0, -12.0, ground_z(-16.0, -12.0) + 4.5),
        "PIN_PARQUE_BOLIVAR": (-30.0, 23.0, ground_z(-30.0, 23.0) + 4.8),
        "PIN_EL_GUEREO": (12.0, 2.0, ground_z(12.0, 2.0) + 5.2),
        "PIN_ARANJUEZ": (-2.0, 30.0, ground_z(-2.0, 30.0) + 5.2),
        "PIN_GARCILAZO": (-2.0, -26.0, ground_z(-2.0, -26.0) + 5.2),
    }
    for pname, ploc in pins.items():
        create_empty(pname, ploc, col_pilot if pname == "PIN_PILOTO" else col_ext, empty_size=0.6)

    create_aimed_camera("CAM_MAPA", (-48.0, -56.0, 44.0), (4.0, -4.0, 2.0), col_cam, lens_mm=28.0)
    create_aimed_camera("CAM_FACHADA", (pil_x + 11.0, pil_y - 16.0, pil_z + 8.5), (pil_x, pil_y, pil_z + 2.2), col_cam, lens_mm=32.0)

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        export_cameras=True,
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_hierarchy_full_collections=True,
        export_image_format="JPEG",
        export_jpeg_quality=85,
        export_shared_accessors=True,
    )
    return os.path.getsize(output_path)


# ---------------------------------------------------------------------------
# MODEL B: Casona Mirador La Recoleta (public/models/propiedad_piloto.glb)
# ---------------------------------------------------------------------------

def build_propiedad_piloto(output_path):
    reset_scene()
    mats = build_material_library()

    col_ext = get_or_create_collection("Exterior")
    col_amb = get_or_create_collection("Ambientes")
    col_cam = get_or_create_collection("Camaras")

    # Parent empties for the 5 rooms inside Ambientes (at origin so world coordinates stay 1:1)
    amb_patio = create_empty("AMB_Patio", (0.0, 0.0, 0.0), col_amb)
    amb_sala = create_empty("AMB_Sala", (0.0, 0.0, 0.0), col_amb)
    amb_cocina = create_empty("AMB_Cocina", (0.0, 0.0, 0.0), col_amb)
    amb_dorm = create_empty("AMB_Dormitorio", (0.0, 0.0, 0.0), col_amb)
    amb_terr = create_empty("AMB_Terraza", (0.0, 0.0, 0.0), col_amb)

    def link_to_room(obj, room_empty):
        link_object(obj, col_amb)
        obj.parent = room_empty
        return obj

    # -----------------------------------------------------------------------
    # 1. EXTERIOR: Cobblestone street, 2-story white stucco shell, sandstone
    #    portal, cantilevered cedar balconies, wrought-iron rails, removable roofs
    # -----------------------------------------------------------------------
    make_box_obj("Exterior_Calzada_Calle", (0.0, -15.5, -0.18), (34.0, 10.5, 0.36), mats["cobble"], col_ext)
    make_box_obj("Exterior_Vereda_Piedra", (0.0, -10.8, -0.04), (27.0, 2.2, 0.24), mats["flagstone"], col_ext)
    make_box_obj("Exterior_Terreno_Base", (0.0, 0.0, -0.25), (27.0, 24.5, 0.50), mats["plinth"], col_ext)

    # Outer Perimeter Envelope (with courtyard center open & window/portal recesses)
    bm_ext = bmesh.new()
    # South Street Facade (Y = -11.0, height 7.8m)
    # Left solid bay, central portal frame, right solid bay
    add_box(bm_ext, (-7.2, -10.75, 3.9), (9.6, 0.50, 7.8))
    add_box(bm_ext, (7.2, -10.75, 3.9), (9.6, 0.50, 7.8))
    # Upper header over entrance portal
    add_box(bm_ext, (0.0, -10.75, 5.75), (4.8, 0.50, 4.1))
    # North outer wall (Y = 10.75)
    add_box(bm_ext, (0.0, 10.75, 3.9), (24.0, 0.50, 7.8))
    # West outer wall (X = -11.75)
    add_box(bm_ext, (-11.75, 0.0, 3.9), (0.50, 22.0, 7.8))
    # East outer wall (X = 11.75)
    add_box(bm_ext, (11.75, 0.0, 3.9), (0.50, 22.0, 7.8))
    # Upper floor structural slab around courtyard (Z = 4.0..4.25)
    add_box(bm_ext, (0.0, -7.75, 4.125), (23.2, 6.2, 0.25))   # South wing slab
    add_box(bm_ext, (0.0, 7.75, 4.125), (23.2, 6.2, 0.25))    # North wing slab
    add_box(bm_ext, (-8.1, 0.0, 4.125), (7.0, 9.3, 0.25))     # West wing slab
    add_box(bm_ext, (8.1, 0.0, 4.125), (7.0, 9.3, 0.25))      # East wing slab
    # Interior wing dividing walls (leaving clean sightlines & openings)
    add_box(bm_ext, (-4.5, 7.5, 2.0), (0.32, 6.0, 4.0))       # Divides Sala / Cocina
    add_box(bm_ext, (4.7, 7.5, 2.0), (0.32, 6.0, 4.0))        # Cocina East wall
    add_box(bm_ext, (-3.4, -7.5, 6.0), (0.32, 6.0, 3.55))     # Dormitorio West wall (upper)
    finalize_mesh("Exterior_Muros_Estuco", bm_ext, mats["stucco"], col_ext, uv_scale=0.32)

    # Carved Sandstone Entrance Portal (South street facade)
    bm_portal = bmesh.new()
    add_arch_bay(bm_portal, (0.0, -11.18), "X", 4.6, 0.44, 0.0, 3.85, pier_w=0.85, arch_segs=12)
    add_box(bm_portal, (0.0, -11.20, 4.02), (5.0, 0.56, 0.28))  # Carved stone cornice
    finalize_mesh("Exterior_Portada_Arenisca", bm_portal, mats["sandstone"], col_ext, uv_scale=0.45)

    # Heavy Cedar Entrance Double Doors
    make_box_obj("Exterior_Puerta_Cedro", (0.0, -11.04, 1.75), (2.7, 0.16, 3.5), mats["cedar"], col_ext)

    # Colonial Street Cantilevered Balconies & Windows (South & West facades)
    bm_bal_wood = bmesh.new()
    bm_bal_iron = bmesh.new()
    bm_glass = bmesh.new()

    # Long front balcony deck (South facade Z = 4.15)
    add_box(bm_bal_wood, (0.0, -11.68, 4.16), (17.2, 1.35, 0.14))
    for cx_b in range(-8, 9, 1):
        add_box(bm_bal_wood, (cx_b * 1.0, -11.38, 3.98), (0.14, 0.85, 0.18))  # Corbel beams
    # Wrought-iron balcony balustrade
    add_box(bm_bal_iron, (0.0, -12.31, 5.10), (17.2, 0.06, 0.06))
    add_box(bm_bal_iron, (-8.57, -11.68, 5.10), (0.06, 1.30, 0.06))
    add_box(bm_bal_iron, (8.57, -11.68, 5.10), (0.06, 1.30, 0.06))
    for ix_b in range(-16, 17):
        add_box(bm_bal_iron, (ix_b * 0.52, -12.31, 4.65), (0.03, 0.03, 0.90))

    # Ground & upper street window frames + wrought-iron grilles + glass (proud of wall face -11.00)
    for wx in (-8.0, -5.0, 5.0, 8.0):
        # Ground window
        add_box(bm_bal_wood, (wx, -11.06, 1.9), (1.50, 0.14, 2.30))
        add_box(bm_glass, (wx, -11.11, 1.9), (1.22, 0.06, 2.02))
        add_box(bm_bal_iron, (wx, -11.20, 1.9), (1.42, 0.04, 2.15))
        # Upper balcony French doors
        add_box(bm_bal_wood, (wx, -11.06, 5.45), (1.50, 0.14, 2.45))
        add_box(bm_glass, (wx, -11.11, 5.45), (1.22, 0.06, 2.22))
    # Central upper balcony door
    add_box(bm_bal_wood, (0.0, -11.06, 5.45), (1.70, 0.14, 2.45))
    add_box(bm_glass, (0.0, -11.11, 5.45), (1.40, 0.06, 2.22))

    finalize_mesh("Exterior_Balcones_Cedro", bm_bal_wood, mats["cedar"], col_ext, uv_scale=0.5)
    finalize_mesh("Exterior_Rejas_Hierro", bm_bal_iron, mats["iron"], col_ext, uv_scale=0.5)
    finalize_mesh("Exterior_Vidrios", bm_glass, mats["glass"], col_ext, uv_scale=0.5)

    # Terracotta Roofs (split into 4 named sections so web viewer can toggle Cutaway!)
    bm_rs = bmesh.new()
    add_gable_roof(bm_rs, 0.0, -7.8, 7.8, 24.0, 6.2, 1.85, axis="X", overhang=0.65)
    finalize_mesh("Roof_Main_South", bm_rs, mats["tile"], col_ext, uv_scale=0.45)

    bm_re = bmesh.new()
    add_gable_roof(bm_re, 8.2, 0.0, 7.8, 7.2, 11.4, 1.75, axis="Y", overhang=0.65)
    finalize_mesh("Roof_Main_East", bm_re, mats["tile"], col_ext, uv_scale=0.45)

    bm_rw = bmesh.new()
    add_gable_roof(bm_rw, -8.2, -3.5, 7.8, 7.2, 8.2, 1.65, axis="Y", overhang=0.65)
    finalize_mesh("Roof_Main_West", bm_rw, mats["tile"], col_ext, uv_scale=0.45)

    bm_rn = bmesh.new()
    add_gable_roof(bm_rn, 7.2, 7.8, 7.8, 9.6, 6.2, 1.75, axis="X", overhang=0.65)
    finalize_mesh("Roof_Main_North", bm_rn, mats["tile"], col_ext, uv_scale=0.45)

    # -----------------------------------------------------------------------
    # 2. AMBIENTE 1: AMB_Patio (Central Courtyard, Cloister Arches, Fountain)
    # -----------------------------------------------------------------------
    o_patio_floor = make_box_obj("Patio_Piso_Laja", (0.0, 0.0, -0.02), (9.4, 9.4, 0.16), mats["flagstone"], col_amb, uv_scale=0.45)
    link_to_room(o_patio_floor, amb_patio)

    bm_arches = bmesh.new()
    bm_cols = bmesh.new()
    bm_bases = bmesh.new()
    # 4-sided 2-level colonial arcade around X=±4.35, Y=±4.35
    for sx in (-2.9, 0.0, 2.9):
        add_arch_bay(bm_arches, (sx, -4.35), "X", 2.9, 0.42, 0.0, 3.85, pier_w=0.34, arch_segs=10)
        add_arch_bay(bm_arches, (sx, 4.35), "X", 2.9, 0.42, 0.0, 3.85, pier_w=0.34, arch_segs=10)
    for sy in (-2.9, 0.0, 2.9):
        add_arch_bay(bm_arches, (-4.35, sy), "Y", 2.9, 0.42, 0.0, 3.85, pier_w=0.34, arch_segs=10)
        add_arch_bay(bm_arches, (4.35, sy), "Y", 2.9, 0.42, 0.0, 3.85, pier_w=0.34, arch_segs=10)

    # Upper level cedar gallery columns & railings overlooking patio
    for cx_c in (-4.35, -1.45, 1.45, 4.35):
        for cy_c in (-4.35, 4.35):
            add_box(bm_bases, (cx_c, cy_c, 0.20), (0.44, 0.44, 0.40))
            add_cylinder(bm_cols, (cx_c, cy_c, 5.95), 0.11, 0.09, 3.35, segments=10)
    for cy_c in (-1.45, 1.45):
        for cx_c in (-4.35, 4.35):
            add_box(bm_bases, (cx_c, cy_c, 0.20), (0.44, 0.44, 0.40))
            add_cylinder(bm_cols, (cx_c, cy_c, 5.95), 0.11, 0.09, 3.35, segments=10)

    # Upper corridor cedar balustrades around the courtyard void
    add_box(bm_cols, (0.0, -4.35, 4.75), (8.7, 0.10, 0.95))
    add_box(bm_cols, (0.0, 4.35, 4.75), (8.7, 0.10, 0.95))
    add_box(bm_cols, (-4.35, 0.0, 4.75), (0.10, 8.7, 0.95))
    add_box(bm_cols, (4.35, 0.0, 4.75), (0.10, 8.7, 0.95))

    link_to_room(finalize_mesh("Patio_Arcos_Cal", bm_arches, mats["stucco"], col_amb), amb_patio)
    link_to_room(finalize_mesh("Patio_Galeria_Cedro", bm_cols, mats["cedar"], col_amb), amb_patio)
    link_to_room(finalize_mesh("Patio_Basas_Arenisca", bm_bases, mats["sandstone"], col_amb), amb_patio)

    # Central Carved Stone Fountain + Water
    bm_fnt = bmesh.new()
    add_cylinder(bm_fnt, (0.0, 0.0, 0.28), 1.12, 1.08, 0.56, segments=24)
    add_cylinder(bm_fnt, (0.0, 0.0, 0.78), 0.20, 0.16, 0.95, segments=16)
    add_cylinder(bm_fnt, (0.0, 0.0, 1.24), 0.52, 0.42, 0.16, segments=20)
    link_to_room(finalize_mesh("Patio_Fuente_Piedra", bm_fnt, mats["sandstone"], col_amb), amb_patio)

    bm_wat = bmesh.new()
    add_cylinder(bm_wat, (0.0, 0.0, 0.48), 0.96, 0.96, 0.06, segments=24)
    link_to_room(finalize_mesh("Patio_Fuente_Agua", bm_wat, mats["water"], col_amb), amb_patio)

    # 4 Terracotta Olive Planters tucked near corner arcade piers (unobstructed fountain sightline)
    bm_pots = bmesh.new()
    bm_p_tr = bmesh.new()
    bm_p_lf = bmesh.new()
    for px_t, py_t in [(-3.05, -3.05), (3.05, -3.05), (-3.05, 3.05), (3.05, 3.05)]:
        add_cylinder(bm_pots, (px_t, py_t, 0.28), 0.22, 0.30, 0.56, segments=14)
        build_tree_mesh(bm_p_tr, bm_p_lf, px_t, py_t, 0.54, scale=0.45)
    link_to_room(finalize_mesh("Patio_Macetas_Terracota", bm_pots, mats["tile"], col_amb), amb_patio)
    link_to_room(finalize_mesh("Patio_Arboles_Troncos", bm_p_tr, mats["cedar"], col_amb), amb_patio)
    link_to_room(finalize_mesh("Patio_Arboles_Follaje", bm_p_lf, mats["foliage"], col_amb), amb_patio)

    # -----------------------------------------------------------------------
    # 3. AMBIENTE 2: AMB_Sala (West Ground Wing: Wood floor, Beams, Fireplace, Sofa, Dining)
    # -----------------------------------------------------------------------
    link_to_room(make_box_obj("Sala_Piso_Tajibo", (-8.0, -1.8, -0.02), (6.9, 12.6, 0.16), mats["tajibo"], col_amb), amb_sala)

    # Exposed Cedar Ceiling Beams
    bm_beams = bmesh.new()
    for by_s in (-7.2, -5.4, -3.6, -1.8, 0.0, 1.8, 3.6):
        add_box(bm_beams, (-8.0, by_s, 3.86), (6.8, 0.18, 0.24))
    link_to_room(finalize_mesh("Sala_Vigas_Cedro", bm_beams, mats["cedar"], col_amb), amb_sala)

    # Sculptural Lime-Plaster Fireplace on West Wall
    bm_fp = bmesh.new()
    add_box(bm_fp, (-11.15, -1.5, 2.0), (0.72, 2.4, 3.9))
    add_box(bm_fp, (-10.95, -1.5, 0.16), (1.15, 2.8, 0.32))
    link_to_room(finalize_mesh("Sala_Chimenea_Estuco", bm_fp, mats["stucco"], col_amb), amb_sala)
    link_to_room(make_box_obj("Sala_Chimenea_Brasa", (-10.76, -1.5, 0.56), (0.14, 1.05, 0.42), mats["glow"], col_amb), amb_sala)

    # L-Shaped Ivory Linen Sofa + Terracotta Cushions + Travertine Coffee Table
    bm_sofa = bmesh.new()
    add_box(bm_sofa, (-7.8, -3.8, 0.24), (3.1, 1.05, 0.44))   # Seat base
    add_box(bm_sofa, (-7.8, -4.22, 0.60), (3.1, 0.22, 0.52))  # Backrest
    add_box(bm_sofa, (-6.78, -2.55, 0.24), (1.05, 1.45, 0.44)) # Chaise return
    link_to_room(finalize_mesh("Sala_Sofa_Lino", bm_sofa, mats["linen"], col_amb), amb_sala)

    bm_cush = bmesh.new()
    for cx_c in (-8.7, -7.8, -6.9):
        add_box(bm_cush, (cx_c, -4.02, 0.62), (0.46, 0.18, 0.42))
    link_to_room(finalize_mesh("Sala_Cojines_Terracota", bm_cush, mats["terracotta_fabric"], col_amb), amb_sala)

    link_to_room(make_box_obj("Sala_Mesa_Travertino", (-8.1, -2.1, 0.36), (1.45, 0.85, 0.08), mats["travertine"], col_amb), amb_sala)
    link_to_room(make_box_obj("Sala_Mesa_Base", (-8.1, -2.1, 0.16), (0.75, 0.45, 0.32), mats["travertine"], col_amb), amb_sala)

    # Solid Cedar Dining Table & 6 Chairs (North side of Sala)
    bm_din = bmesh.new()
    add_box(bm_din, (-7.9, 2.0, 0.75), (1.25, 2.55, 0.08))
    add_box(bm_din, (-7.9, 1.15, 0.36), (0.70, 0.14, 0.72))
    add_box(bm_din, (-7.9, 2.85, 0.36), (0.70, 0.14, 0.72))
    for cy_ch in (1.1, 2.0, 2.9):
        for sx_ch in (-0.95, 0.95):
            add_box(bm_din, (-7.9 + sx_ch, cy_ch, 0.44), (0.44, 0.44, 0.07))
            add_box(bm_din, (-7.9 + sx_ch + (0.18 if sx_ch > 0 else -0.18), cy_ch, 0.68), (0.07, 0.44, 0.46))
    link_to_room(finalize_mesh("Sala_Comedor_Cedro", bm_din, mats["cedar"], col_amb), amb_sala)

    # Warm Brass Pendant Lamp
    bm_lamp = bmesh.new()
    add_cylinder(bm_lamp, (-7.9, 2.0, 2.65), 0.38, 0.22, 0.28, segments=16)
    add_cylinder(bm_lamp, (-7.9, 2.0, 3.30), 0.02, 0.02, 1.10, segments=8)
    link_to_room(finalize_mesh("Sala_Luminaria_Bronce", bm_lamp, mats["brass"], col_amb), amb_sala)

    # -----------------------------------------------------------------------
    # 4. AMBIENTE 3: AMB_Cocina (North Wing: Travertine Island, Fluted Cedar, Arched Alcove)
    # -----------------------------------------------------------------------
    link_to_room(make_box_obj("Cocina_Piso_Laja", (0.1, 7.6, -0.02), (8.9, 6.0, 0.16), mats["flagstone"], col_amb), amb_cocina)

    # Arched Alcove Wall & Countertop on North Wall (Y = 10.35)
    bm_alc = bmesh.new()
    add_arch_bay(bm_alc, (0.0, 10.20), "X", 4.4, 0.55, 1.0, 2.75, pier_w=0.45, arch_segs=12)
    link_to_room(finalize_mesh("Cocina_Arco_Estuco", bm_alc, mats["stucco"], col_amb), amb_cocina)

    # Back Cabinetry + Travertine Counter
    link_to_room(make_box_obj("Cocina_Muebles_Cedro", (0.0, 10.05, 0.45), (6.2, 0.72, 0.90), mats["cedar"], col_amb), amb_cocina)
    link_to_room(make_box_obj("Cocina_Meson_Travertino", (0.0, 10.05, 0.93), (6.25, 0.76, 0.08), mats["travertine"], col_amb), amb_cocina)
    link_to_room(make_box_obj("Cocina_Campana_Hierro", (0.0, 10.0, 2.35), (1.35, 0.58, 0.75), mats["stucco"], col_amb), amb_cocina)
    link_to_room(make_box_obj("Cocina_Luz_Bajo_Alacena", (0.0, 10.12, 1.65), (3.4, 0.08, 0.06), mats["glow"], col_amb), amb_cocina)

    # Monolithic Travertine Waterfall Island
    link_to_room(make_box_obj("Cocina_Isla_Travertino", (-0.3, 7.6, 0.47), (3.3, 1.15, 0.94), mats["travertine"], col_amb), amb_cocina)
    bm_tap = bmesh.new()
    add_cylinder(bm_tap, (-0.8, 7.6, 1.08), 0.03, 0.025, 0.30, segments=10)
    link_to_room(finalize_mesh("Cocina_Griferia_Bronce", bm_tap, mats["brass"], col_amb), amb_cocina)

    # 3 Cedar Barstools
    bm_stools = bmesh.new()
    for sx_st in (-1.2, -0.3, 0.6):
        add_box(bm_stools, (sx_st, 6.72, 0.35), (0.42, 0.38, 0.70))
    link_to_room(finalize_mesh("Cocina_Taburetes_Cedro", bm_stools, mats["cedar"], col_amb), amb_cocina)

    # Handmade Terracotta Ceramics in Alcove
    bm_cer = bmesh.new()
    for cx_v in (-1.4, -0.95, 0.95, 1.45):
        add_cylinder(bm_cer, (cx_v, 10.02, 1.85), 0.14, 0.09, 0.34, segments=12)
    link_to_room(finalize_mesh("Cocina_Ceramicas_Terracota", bm_cer, mats["tile"], col_amb), amb_cocina)

    # -----------------------------------------------------------------------
    # 5. AMBIENTE 4: AMB_Dormitorio (Upper South-East Wing, Z = 4.25..7.8)
    # -----------------------------------------------------------------------
    link_to_room(make_box_obj("Dormitorio_Piso_Tajibo", (4.1, -7.6, 4.28), (14.6, 5.9, 0.10), mats["tajibo"], col_amb), amb_dorm)

    # Headboard Wall (East X = 11.1) & Nightstands & Sconces
    link_to_room(make_box_obj("Dormitorio_Cabecera_Estuco", (11.2, -7.6, 5.5), (0.35, 4.6, 2.5), mats["stucco_cream"], col_amb), amb_dorm)
    bm_bed_wood = bmesh.new()
    add_box(bm_bed_wood, (9.85, -7.6, 4.46), (2.25, 1.95, 0.28))  # Bed frame
    add_box(bm_bed_wood, (10.75, -9.05, 4.78), (0.50, 0.56, 0.18)) # Nightstand L
    add_box(bm_bed_wood, (10.75, -6.15, 4.78), (0.50, 0.56, 0.18)) # Nightstand R
    # Wardrobe tucked against North wall (X = 4.2, Y = -4.85)
    add_box(bm_bed_wood, (4.2, -4.85, 5.65), (3.0, 0.55, 2.7))
    # Ceiling Cedar Beams
    for bx_d in (0.5, 2.8, 5.1, 7.4, 9.7):
        add_box(bm_bed_wood, (bx_d, -7.6, 7.62), (0.16, 5.8, 0.22))
    link_to_room(finalize_mesh("Dormitorio_Carpinteria_Cedro", bm_bed_wood, mats["cedar"], col_amb), amb_dorm)

    # Bed Linen + Pillows + Terracotta Throw
    bm_bed = bmesh.new()
    add_box(bm_bed, (9.85, -7.6, 4.72), (2.05, 1.82, 0.26))
    add_box(bm_bed, (10.65, -8.02, 4.92), (0.42, 0.68, 0.16))
    add_box(bm_bed, (10.65, -7.18, 4.92), (0.42, 0.68, 0.16))
    link_to_room(finalize_mesh("Dormitorio_Cama_Lino", bm_bed, mats["linen"], col_amb), amb_dorm)
    link_to_room(make_box_obj("Dormitorio_Manta_Terracota", (9.22, -7.6, 4.86), (0.76, 1.86, 0.06), mats["terracotta_fabric"], col_amb), amb_dorm)

    # Warm Globe Bedside Lamps
    bm_lamps = bmesh.new()
    for ly_l in (-9.05, -6.15):
        res_s = bmesh.ops.create_icosphere(bm_lamps, subdivisions=2, radius=0.14)
        for v in res_s["verts"]:
            v.co.x += 10.75
            v.co.y += ly_l
            v.co.z += 5.03
    link_to_room(finalize_mesh("Dormitorio_Lamparas_Luz", bm_lamps, mats["glow"], col_amb), amb_dorm)

    # -----------------------------------------------------------------------
    # 6. AMBIENTE 5: AMB_Terraza (Rooftop Mirador Deck Z = 7.80, Pergola, Firepit)
    # -----------------------------------------------------------------------
    link_to_room(make_box_obj("Terraza_Piso_Laja", (-5.5, 6.2, 7.82), (11.6, 8.2, 0.18), mats["flagstone"], col_amb), amb_terr)

    # Parapet Wall + Black Wrought-Iron Railing overlooking Sucre & Hills
    bm_par = bmesh.new()
    add_box(bm_par, (-5.5, 10.22, 8.38), (11.6, 0.28, 0.96))   # North parapet
    add_box(bm_par, (-11.16, 6.2, 8.38), (0.28, 8.2, 0.96))   # West parapet
    add_box(bm_par, (0.16, 6.2, 8.38), (0.28, 8.2, 0.96))     # East parapet
    link_to_room(finalize_mesh("Terraza_Parapeto_Estuco", bm_par, mats["stucco"], col_amb), amb_terr)

    bm_t_iron = bmesh.new()
    add_box(bm_t_iron, (-5.5, 10.22, 9.05), (11.6, 0.05, 0.05))
    add_box(bm_t_iron, (-11.16, 6.2, 9.05), (0.05, 8.2, 0.05))
    link_to_room(finalize_mesh("Terraza_Baranda_Hierro", bm_t_iron, mats["iron"], col_amb), amb_terr)

    # Tajibo Timber Pergola Overhead
    bm_perg = bmesh.new()
    for px_p in (-10.4, -0.6):
        for py_p in (2.5, 9.5):
            add_box(bm_perg, (px_p, py_p, 9.15), (0.18, 0.18, 2.55))
    add_box(bm_perg, (-5.5, 2.5, 10.42), (10.2, 0.18, 0.22))
    add_box(bm_perg, (-5.5, 9.5, 10.42), (10.2, 0.18, 0.22))
    for lx_p in range(-10, 0):
        add_box(bm_perg, (lx_p * 1.0, 6.0, 10.56), (0.08, 7.6, 0.14))
    link_to_room(finalize_mesh("Terraza_Pergola_Tajibo", bm_perg, mats["tajibo"], col_amb), amb_terr)

    # Outdoor Lounge Bench + Cushions + Stone Firepit Table
    link_to_room(make_box_obj("Terraza_Banca_Estuco", (-5.5, 3.1, 8.12), (4.6, 0.95, 0.44), mats["stucco_cream"], col_amb), amb_terr)
    link_to_room(make_box_obj("Terraza_Cojines_Lino", (-5.5, 3.1, 8.40), (4.4, 0.85, 0.14), mats["linen"], col_amb), amb_terr)
    bm_fpit = bmesh.new()
    add_cylinder(bm_fpit, (-5.5, 5.2, 8.18), 0.72, 0.72, 0.56, segments=16)
    link_to_room(finalize_mesh("Terraza_Fogon_Piedra", bm_fpit, mats["sandstone"], col_amb), amb_terr)
    bm_fglow = bmesh.new()
    add_cylinder(bm_fglow, (-5.5, 5.2, 8.48), 0.35, 0.35, 0.08, segments=12)
    link_to_room(finalize_mesh("Terraza_Fogon_Brasa", bm_fglow, mats["glow"], col_amb), amb_terr)

    # Rooftop Agave & Bougainvillea Planters
    bm_tpots = bmesh.new()
    bm_tfol = bmesh.new()
    for tx_p, ty_p in [(-9.5, 9.2), (-1.5, 9.2), (-9.5, 3.0)]:
        add_cylinder(bm_tpots, (tx_p, ty_p, 8.22), 0.26, 0.34, 0.62, segments=12)
        res_f = bmesh.ops.create_icosphere(bm_tfol, subdivisions=2, radius=0.45)
        for v in res_f["verts"]:
            v.co.x += tx_p
            v.co.y += ty_p
            v.co.z += 8.75
    link_to_room(finalize_mesh("Terraza_Macetas_Terracota", bm_tpots, mats["tile"], col_amb), amb_terr)
    link_to_room(finalize_mesh("Terraza_Vegetacion", bm_tfol, mats["foliage"], col_amb), amb_terr)

    # -----------------------------------------------------------------------
    # 7. ALL 7 REQUIRED CAMERAS (clean interior & exterior sightlines)
    # -----------------------------------------------------------------------
    create_aimed_camera("CAM_MAPA", (28.0, -30.0, 22.0), (0.0, 0.0, 3.2), col_cam, lens_mm=28.0)
    create_aimed_camera("CAM_FACHADA", (12.0, -25.0, 6.2), (-0.5, -4.0, 3.6), col_cam, lens_mm=28.0)
    create_aimed_camera("CAM_PATIO", (3.65, -1.25, 1.85), (-0.4, 0.3, 1.30), col_cam, lens_mm=24.0)
    create_aimed_camera("CAM_SALA", (-9.8, -7.2, 1.75), (-7.2, 1.2, 1.25), col_cam, lens_mm=24.0)
    create_aimed_camera("CAM_COCINA", (3.6, 5.4, 1.72), (-1.1, 8.8, 1.32), col_cam, lens_mm=24.0)
    create_aimed_camera("CAM_DORMITORIO", (0.8, -6.4, 5.80), (9.4, -7.6, 5.15), col_cam, lens_mm=24.0)
    create_aimed_camera("CAM_TERRAZA", (-10.1, 2.4, 9.75), (-4.5, 6.4, 8.55), col_cam, lens_mm=24.0)

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        export_cameras=True,
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_hierarchy_full_collections=True,
        export_image_format="JPEG",
        export_jpeg_quality=85,
        export_shared_accessors=True,
    )
    return os.path.getsize(output_path)


def build_all(repo_root):
    models_dir = os.path.join(repo_root, "public", "models")
    os.makedirs(models_dir, exist_ok=True)
    sucre_path = os.path.join(models_dir, "sucre_context.glb")
    prop_path = os.path.join(models_dir, "propiedad_piloto.glb")

    sucre_bytes = build_sucre_context(sucre_path)
    prop_bytes = build_propiedad_piloto(prop_path)

    print(f"Exported sucre_context.glb ({sucre_bytes} bytes)")
    print(f"Exported propiedad_piloto.glb ({prop_bytes} bytes)")
    return {
        "sucre_context": {"path": sucre_path, "bytes": sucre_bytes},
        "propiedad_piloto": {"path": prop_path, "bytes": prop_bytes},
    }


if __name__ == "__main__":
    if "REPO_ROOT" in globals():
        pass  # Caller invokes build_all(REPO_ROOT) explicitly
    elif "__file__" in globals():
        default_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
        build_all(default_root)
