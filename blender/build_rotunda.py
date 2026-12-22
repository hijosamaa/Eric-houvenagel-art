"""
Parametric smooth contemporary art gallery rotunda generator for Blender 4.0+.

Generates:
  - Seamless smooth curved cylindrical outer wall (alabaster #F7F6F2)
  - Recessed shadow-gap baseboard
  - Freestanding curved inner island (2 smooth pill-ended arcs with open sightline portals)
  - Floating flat alabaster ceiling with wide continuous peripheral daylight cove (NO central oculus)
  - Trimless recessed ceiling spotlight trims aligned with every artwork slot
  - Pale bleached oak + cream bouclé linen sculptural bench(es)
  - Dual UV channels: UVMap (world-scaled HD PBR tiling) + LightmapUV (shared non-overlapping atlas)
  - Cycles baked Day lightmap, Evening lightmap, and AO contact shadow pass
  - Clean glTF (.glb) shell WITHOUT paintings (Three.js mounts artworks dynamically from data/)
  - rotunda-manifest.json in Three.js Y-up coordinates
  - Temporary-artwork Cycles preview renders (day & evening)

Usage:
  blender --background --python blender/build_rotunda.py -- [options]
    --count N          Optional override to simulate N works (e.g., 50)
    --out-dir DIR      Output directory for .glb / manifest / raw bakes (default: public/models)
    --preview-dir DIR  Output directory for verification renders (default: blender/previews)
    --lm-res RES       Lightmap resolution (default: 1024)
    --samples N        Cycles bake samples for day (default: 40)
    --render-samples N Cycles preview render samples (default: 48)
    --skip-bake        Skip lightmap baking (geometry check only)
    --skip-render      Skip Cycles preview renders
"""

import argparse
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--count", type=int, default=0)
    parser.add_argument("--out-dir", type=str, default="public/models")
    parser.add_argument("--preview-dir", type=str, default="blender/previews")
    parser.add_argument("--lm-res", type=int, default=1024)
    parser.add_argument("--samples", type=int, default=40)
    parser.add_argument("--render-samples", type=int, default=48)
    parser.add_argument("--skip-bake", action="store_true")
    parser.add_argument("--skip-render", action="store_true")
    return parser.parse_args(argv)


ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TEX_DIR = os.path.join(ROOT, "blender", "textures")
DATA_JSON = os.path.join(ROOT, "public", "data", "works.json")


def to_three(vx, vy, vz):
    """Blender Z-up (x, y, z) -> Three.js/glTF Y-up (x, z, -y)."""
    return [round(float(vx), 4), round(float(vz), 4), round(float(-vy), 4)]


def load_works(override_count=0):
    with open(DATA_JSON, "r", encoding="utf-8") as f:
        data = json.load(f)
    rooms = sorted(data.get("rooms", []), key=lambda r: r.get("order", 0))
    room_idx = {r["id"]: i for i, r in enumerate(rooms)}
    works = sorted(
        data.get("works", []),
        key=lambda w: (room_idx.get(w.get("room", ""), 99), w.get("order", 0), w.get("id", "")),
    )
    if override_count and override_count > 0:
        base = list(works)
        expanded = []
        for i in range(override_count):
            src = dict(base[i % len(base)])
            src["id"] = f"{src['id']}-sim-{i + 1}" if i >= len(base) else src["id"]
            expanded.append(src)
        # Keep series grouped cleanly for quadrant layout
        expanded.sort(key=lambda w: (room_idx.get(w.get("room", ""), 99), w.get("id", "")))
        works = expanded
    return rooms, works


def work_dimensions_m(w):
    size = w.get("size") or {}
    wm = float(size.get("w", 90)) / 100.0
    hm = float(size.get("h", 90)) / 100.0
    # Clamp nicely to gallery scale if metadata is missing/extreme
    wm = max(0.55, min(2.2, wm))
    hm = max(0.55, min(2.0, hm))
    return wm, hm


def compute_layout(rooms, works):
    n = len(works)
    # Assign outer vs inner wall slots so BOTH walls feel curated from 15 to 50+ works
    if n <= 10:
        inner_count = 0
    elif n <= 18:
        inner_count = min(4, max(2, round(n * 0.27)))
    else:
        inner_count = round(n * 0.36)
        if inner_count % 2 == 1:
            inner_count -= 1
    outer_count = n - inner_count

    # Pick evenly-spaced featured works for the solid central drum
    inner_indices = set()
    if inner_count > 0:
        step = n / inner_count
        for k in range(inner_count):
            inner_indices.add(int(round(k * step + step * 0.5)) % n)
        idx = 0
        while len(inner_indices) < inner_count:
            if idx not in inner_indices:
                inner_indices.add(idx)
            idx += 1
        while len(inner_indices) > inner_count:
            inner_indices.pop()

    outer_works = [w for i, w in enumerate(works) if i not in inner_indices]
    inner_works = [w for i, w in enumerate(works) if i in inner_indices]

    # Generous museum slot widths
    def slot_w(w, min_gap=1.65, min_slot=2.80):
        wm, _ = work_dimensions_m(w)
        return max(wm + min_gap, min_slot)

    outer_arc_needed = sum(slot_w(w, min_gap=1.60, min_slot=2.80) for w in outer_works)
    r_outer_from_outer = outer_arc_needed / (2.0 * math.pi)
    walkway_w = 6.55 if n <= 24 else 6.70
    ceiling_h = 4.90 if n <= 24 else 5.05

    # Closed solid central drum generously sized for 360° hanging + diagonal lounges
    if inner_count > 0:
        inner_arc_needed = sum(slot_w(w, min_gap=2.20, min_slot=3.80) for w in inner_works)
        r_inner_needed = inner_arc_needed / (2.0 * math.pi)
    else:
        r_inner_needed = 4.20

    r_inner = max(4.65, r_inner_needed)
    r_outer = max(11.20, r_outer_from_outer, r_inner + walkway_w)
    r_inner = max(4.65, r_outer - walkway_w)

    cove_width = 0.82
    inner_cove_w = 0.62
    cove_rise = 1.05
    r_ceil = r_outer - cove_width
    r_ceil_in = r_inner + inner_cove_w
    shadow_gap_h = 0.042
    shadow_gap_d = 0.032

    # Build artwork slots (Blender Z-up)
    eye_center_z = 1.56
    wall_cleat_offset = 0.048

    outer_slots = []
    if outer_works:
        step = (2.0 * math.pi) / len(outer_works)
        # Clockwise progression so facing the outer wall, "Suivant" / Right arrow moves RIGHT
        start_a = math.pi * 0.72
        for i, w in enumerate(outer_works):
            a = start_a - i * step
            wm, hm = work_dimensions_m(w)
            nx, ny = -math.cos(a), -math.sin(a)
            r_mount = r_outer - wall_cleat_offset
            pos = [r_mount * math.cos(a), r_mount * math.sin(a), eye_center_z]
            r_spot = r_outer - 1.48
            spot_pos = [r_spot * math.cos(a), r_spot * math.sin(a), ceiling_h - 0.04]
            outer_slots.append({
                "surface": "outer",
                "workId": w["id"],
                "room": w.get("room", ""),
                "angle": a,
                "width": wm,
                "height": hm,
                "pos_b": pos,
                "norm_b": [nx, ny, 0.0],
                "spot_b": spot_pos,
                "mountRadius": r_outer,
            })

    inner_slots = []
    if inner_works:
        step_in = (2.0 * math.pi) / len(inner_works)
        # Evenly spaced around full 360° solid central drum (90°, 0°, -90°, -180° for 4 works)
        start_in = math.pi * 0.5
        for j, w in enumerate(inner_works):
            a = start_in - j * step_in
            wm, hm = work_dimensions_m(w)
            nx, ny = math.cos(a), math.sin(a)
            r_mount = r_inner + wall_cleat_offset
            pos = [r_mount * math.cos(a), r_mount * math.sin(a), eye_center_z]
            r_spot = r_inner + 1.48
            spot_pos = [r_spot * math.cos(a), r_spot * math.sin(a), ceiling_h - 0.04]
            inner_slots.append({
                "surface": "inner",
                "workId": w["id"],
                "room": w.get("room", ""),
                "angle": a,
                "width": wm,
                "height": hm,
                "pos_b": pos,
                "norm_b": [nx, ny, 0.0],
                "spot_b": spot_pos,
                "mountRadius": r_inner,
            })

    # Room/series angular metadata based on outer works (clockwise ordering)
    room_meta = []
    room_slot_lists = []
    for r in rooms:
        r_slots = [s for s in outer_slots if s["room"] == r["id"]]
        if not r_slots:
            continue
        room_slot_lists.append(r_slots)
        ang_mean = sum(s["angle"] for s in r_slots) / len(r_slots)
        room_meta.append({
            "id": r["id"],
            "name": r["name"],
            "startAngle": round(r_slots[0]["angle"], 4),
            "endAngle": round(r_slots[-1]["angle"], 4),
            "centerAngle": round(ang_mean, 4),
            "count": sum(1 for w in works if w.get("room") == r["id"]),
        })

    # Vertical architectural reveal joints between consecutive series quadrants (breaks flatness!)
    reveal_angles = []
    for idx_r in range(len(room_slot_lists)):
        cur_last = room_slot_lists[idx_r][-1]["angle"]
        nxt_first = room_slot_lists[(idx_r + 1) % len(room_slot_lists)][0]["angle"]
        # Moving clockwise, angle decreases from cur_last to nxt_first (wrap by -2*pi if needed)
        diff = nxt_first - cur_last
        while diff > 0:
            diff -= 2.0 * math.pi
        while diff < -2.0 * math.pi:
            diff += 2.0 * math.pi
        reveal_angles.append(round(cur_last + diff * 0.5, 5))

    # Furnishings cleanly tucked along 45° diagonals hugging the solid central drum
    b_rad = r_inner + 1.35
    benches = [
        {"type": "curved", "radius": b_rad, "a0": -math.pi * 0.25 - 0.20, "a1": -math.pi * 0.25 + 0.20, "depth": 0.58},
        {"type": "curved", "radius": b_rad, "a0": math.pi * 0.75 - 0.20, "a1": math.pi * 0.75 + 0.20, "depth": 0.58},
    ]

    # One slender travertine olive planter near the central drum for organic rhythm
    pr = r_inner + 0.78
    planters = [
        {"x": pr * math.cos(math.pi * 0.25), "y": pr * math.sin(math.pi * 0.25), "radius": 0.36, "height": 0.66, "seed": 3},
    ]

    # 4 natural botanical & sculptural separators between series along the outer wall
    # (replaces harsh vertical black lines!)
    r_sep = r_outer - 0.76
    sep_specs = [
        ("olive", 0.40, 0.72, 1),
        ("ceramics", 0.28, 0.78, 10),
        ("olive", 0.40, 0.72, 2),
        ("books", 0.68, 0.62, 11),
    ]
    category_separators = []
    for idx_s, ang in enumerate(reveal_angles):
        stype, rad_or_size, height_s, seed_s = sep_specs[idx_s % len(sep_specs)]
        category_separators.append({
            "type": stype,
            "angle": ang,
            "x": r_sep * math.cos(ang),
            "y": r_sep * math.sin(ang),
            "size": rad_or_size,
            "height": height_s,
            "seed": seed_s,
        })

    return {
        "count": n,
        "outerCount": outer_count,
        "innerCount": inner_count,
        "solidCore": True,
        "rOuter": r_outer,
        "rInner": r_inner,
        "rCeil": r_ceil,
        "rCeilIn": r_ceil_in,
        "walkwayWidth": r_outer - r_inner,
        "ceilingH": ceiling_h,
        "coveWidth": cove_width,
        "innerCoveWidth": inner_cove_w,
        "coveRise": cove_rise,
        "islandThick": 0.0,
        "shadowGapH": shadow_gap_h,
        "shadowGapD": shadow_gap_d,
        "arcs": [],
        "revealAngles": reveal_angles,
        "categorySeparators": category_separators,
        "outerSlots": outer_slots,
        "innerSlots": inner_slots,
        "rooms": room_meta,
        "benches": benches,
        "plinth": None,
        "sidePlinth": None,
        "planters": planters,
    }


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_img(filename, colorspace="sRGB"):
    path = os.path.join(TEX_DIR, filename)
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_pbr_mat(name, albedo_file, rough_file, normal_file, normal_strength=0.45, rough_mult=1.0, spec=0.35):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (250, 0)
    bsdf.inputs["Specular IOR Level"].default_value = spec
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    uv.location = (-700, 0)

    tex_a = nt.nodes.new("ShaderNodeTexImage")
    tex_a.image = load_img(albedo_file, "sRGB")
    tex_a.location = (-350, 260)
    nt.links.new(uv.outputs["UV"], tex_a.inputs["Vector"])
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])

    tex_r = nt.nodes.new("ShaderNodeTexImage")
    tex_r.image = load_img(rough_file, "Non-Color")
    tex_r.location = (-350, -20)
    nt.links.new(uv.outputs["UV"], tex_r.inputs["Vector"])
    if abs(rough_mult - 1.0) > 1e-3:
        m = nt.nodes.new("ShaderNodeMath")
        m.operation = "MULTIPLY"
        m.use_clamp = True
        m.inputs[1].default_value = rough_mult
        m.location = (-60, -20)
        nt.links.new(tex_r.outputs["Color"], m.inputs[0])
        nt.links.new(m.outputs["Value"], bsdf.inputs["Roughness"])
    else:
        nt.links.new(tex_r.outputs["Color"], bsdf.inputs["Roughness"])

    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = load_img(normal_file, "Non-Color")
    tex_n.location = (-350, -320)
    nt.links.new(uv.outputs["UV"], tex_n.inputs["Vector"])

    nrm = nt.nodes.new("ShaderNodeNormalMap")
    nrm.inputs["Strength"].default_value = normal_strength
    nrm.location = (-60, -320)
    nt.links.new(tex_n.outputs["Color"], nrm.inputs["Color"])
    nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_simple_mat(name, color_rgba, roughness=0.8, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color_rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def make_emissive_mat(name, color_rgb, strength):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (color_rgb[0], color_rgb[1], color_rgb[2], 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat, em


def add_box_uv(bm, scale_u=0.5, scale_v=0.5):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * scale_u, co.y * scale_v)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * scale_u, co.z * scale_v)
            else:
                loop[uv_layer].uv = (co.x * scale_u, co.z * scale_v)


def add_cylindrical_uv(bm, radius, tile_m=2.4):
    uv_layer = bm.loops.layers.uv.verify()
    circumference = 2.0 * math.pi * radius
    for f in bm.faces:
        angs = [math.atan2(l.vert.co.y, l.vert.co.x) for l in f.loops]
        # Avoid UV wrap seam across +-pi
        if max(angs) - min(angs) > math.pi:
            angs = [a + 2 * math.pi if a < 0 else a for a in angs]
        for loop, a in zip(f.loops, angs):
            loop[uv_layer].uv = (a * radius / tile_m, loop.vert.co.z / tile_m)


def finalize_bmesh(name, bm, mat, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    # Rename default UV layer to UVMap
    if obj.data.uv_layers:
        obj.data.uv_layers[0].name = "UVMap"
    else:
        obj.data.uv_layers.new(name="UVMap")
    bpy.context.collection.objects.link(obj)
    return obj


def build_outer_wall(layout, mat_wall, mat_skirting):
    """Smooth continuous alabaster outer wall with natural chamfered plaster skirting (no dark stripes or vertical bars)."""
    r_out = layout["rOuter"]
    h = layout["ceilingH"]
    h_top = h + layout["coveRise"]
    segs = 192

    # Continuous smooth plaster cylinder straight to z=0.0 (zero dark floor gap!)
    bm = bmesh.new()
    rings = []
    for z in [0.0, h_top]:
        ring = []
        for i in range(segs):
            a = (i / segs) * 2.0 * math.pi
            ring.append(bm.verts.new((r_out * math.cos(a), r_out * math.sin(a), z)))
        rings.append(ring)
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((rings[0][j], rings[0][i], rings[1][i], rings[1][j]))
    add_cylindrical_uv(bm, r_out, tile_m=2.6)
    outer_obj = finalize_bmesh("OuterWall", bm, mat_wall, smooth=True)

    # Low-profile warm alabaster plaster skirting (h=0.085m, projects 0.015m with crisp 45° chamfer)
    bm_sk = bmesh.new()
    r_face = r_out - 0.015
    s0 = [bm_sk.verts.new((r_face * math.cos((i / segs) * 2 * math.pi), r_face * math.sin((i / segs) * 2 * math.pi), 0.0)) for i in range(segs)]
    s1 = [bm_sk.verts.new((r_face * math.cos((i / segs) * 2 * math.pi), r_face * math.sin((i / segs) * 2 * math.pi), 0.072)) for i in range(segs)]
    s2 = [bm_sk.verts.new((r_out * math.cos((i / segs) * 2 * math.pi), r_out * math.sin((i / segs) * 2 * math.pi), 0.085)) for i in range(segs)]
    for i in range(segs):
        j = (i + 1) % segs
        bm_sk.faces.new((s0[j], s0[i], s1[i], s1[j]))
        bm_sk.faces.new((s1[j], s1[i], s2[i], s2[j]))
    add_cylindrical_uv(bm_sk, r_face, tile_m=2.4)
    skirt_obj = finalize_bmesh("OuterSkirting", bm_sk, mat_skirting, smooth=True)
    return outer_obj, skirt_obj


def build_floor(layout, mat_floor):
    r = layout["rOuter"] + 0.08
    segs = 144
    bm = bmesh.new()
    center = bm.verts.new((0.0, 0.0, 0.0))
    ring = [bm.verts.new((r * math.cos((i / segs) * 2 * math.pi), r * math.sin((i / segs) * 2 * math.pi), 0.0)) for i in range(segs)]
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((center, ring[i], ring[j]))
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops:
            l[uv_layer].uv = (l.vert.co.x / 3.2, l.vert.co.y / 3.2)
    return finalize_bmesh("Floor", bm, mat_floor, smooth=False)


def build_ceiling_and_cove(layout, mat_ceil, mat_cove_light):
    """Multi-level stepped coffered annular ceiling with dual peripheral skylight coves."""
    r_ceil = layout["rCeil"]
    r_ceil_in = layout["rCeilIn"]
    r_in = layout["rInner"]
    r_out = layout["rOuter"]
    h = layout["ceilingH"]
    rise = layout["coveRise"]
    r_mid = (r_ceil_in + r_ceil) * 0.5
    coffer_half = min(1.18, (r_ceil - r_ceil_in) * 0.23)
    coffer_h = h + 0.24
    segs = 192

    # Continuous radial profile from inner cove lip -> inner soffit -> raised central coffer -> outer soffit -> outer cove lip
    profile = [
        (r_ceil_in, h + rise),
        (r_ceil_in, h + 0.03),
        (r_ceil_in + 0.012, h + 0.010),
        (r_ceil_in + 0.036, h),
        (r_mid - coffer_half, h),
        (r_mid - coffer_half, coffer_h),
        (r_mid + coffer_half, coffer_h),
        (r_mid + coffer_half, h),
        (r_ceil - 0.036, h),
        (r_ceil - 0.012, h + 0.010),
        (r_ceil, h + 0.03),
        (r_ceil, h + rise),
    ]

    bm = bmesh.new()
    rings = []
    for rad, z in profile:
        rings.append([bm.verts.new((rad * math.cos((i / segs) * 2 * math.pi), rad * math.sin((i / segs) * 2 * math.pi), z)) for i in range(segs)])

    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            # Winding ensures undersides point -Z, outer cove lip points +R, inner cove lip points -R,
            # and central coffer riser faces face inward toward the center of the coffer!
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))

    add_box_uv(bm, 0.38, 0.38)
    ceil_obj = finalize_bmesh("Ceiling", bm, mat_ceil, smooth=True)
    # Keep horizontal ceiling planes & crisp stepped risers flat-shaded, smooth only tiny bevel lips
    for poly in ceil_obj.data.polygons:
        poly.use_smooth = abs(poly.normal.z) > 0.15 and abs(poly.normal.z) < 0.88

    # Dual peripheral skylight cove diffuser rings (outer wall + central drum)
    bm_l = bmesh.new()
    z_l = h + rise - 0.04
    for ra, rb in ((r_ceil + 0.02, r_out - 0.02), (r_in + 0.02, r_ceil_in - 0.02)):
        ri = [bm_l.verts.new((ra * math.cos((i / segs) * 2 * math.pi), ra * math.sin((i / segs) * 2 * math.pi), z_l)) for i in range(segs)]
        ro = [bm_l.verts.new((rb * math.cos((i / segs) * 2 * math.pi), rb * math.sin((i / segs) * 2 * math.pi), z_l)) for i in range(segs)]
        for i in range(segs):
            j = (i + 1) % segs
            bm_l.faces.new((ri[i], ri[j], ro[j], ro[i]))
    add_box_uv(bm_l, 0.5, 0.5)
    cove_obj = finalize_bmesh("CoveLight", bm_l, mat_cove_light, smooth=True)
    return ceil_obj, cove_obj


def arc_pill_points(r_outer_face, thick, a0, a1, arc_segs=48, cap_segs=18):
    """Return closed 2D CCW loop (x, y) for a thick curved arc wall with smooth semicircular pill ends."""
    r_mid = r_outer_face - thick * 0.5
    half_t = thick * 0.5
    pts = []
    for i in range(arc_segs + 1):
        a = a0 + (a1 - a0) * (i / arc_segs)
        pts.append((r_outer_face * math.cos(a), r_outer_face * math.sin(a)))
    c1x, c1y = r_mid * math.cos(a1), r_mid * math.sin(a1)
    for i in range(1, cap_segs):
        phi = a1 + math.pi * (i / cap_segs)
        pts.append((c1x + half_t * math.cos(phi), c1y + half_t * math.sin(phi)))
    r_in = r_outer_face - thick
    for i in range(arc_segs + 1):
        a = a1 - (a1 - a0) * (i / arc_segs)
        pts.append((r_in * math.cos(a), r_in * math.sin(a)))
    c0x, c0y = r_mid * math.cos(a0), r_mid * math.sin(a0)
    for i in range(1, cap_segs):
        phi = (a0 + math.pi) + math.pi * (i / cap_segs)
        pts.append((c0x + half_t * math.cos(phi), c0y + half_t * math.sin(phi)))
    return pts


def extrude_closed_loop(name, pts_2d, z0, z1, mat, cap_top=True, cap_bottom=False):
    bm = bmesh.new()
    n = len(pts_2d)
    r0 = [bm.verts.new((x, y, z0)) for (x, y) in pts_2d]
    r1 = [bm.verts.new((x, y, z1)) for (x, y) in pts_2d]
    cum = [0.0]
    for i in range(1, n):
        cum.append(cum[-1] + math.hypot(pts_2d[i][0] - pts_2d[i - 1][0], pts_2d[i][1] - pts_2d[i - 1][1]))
    perim = cum[-1] + math.hypot(pts_2d[0][0] - pts_2d[-1][0], pts_2d[0][1] - pts_2d[-1][1])

    uv_layer = bm.loops.layers.uv.verify()
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
        u0 = cum[i]
        u1 = cum[j] if j > 0 else perim
        for l in f.loops:
            u = u0 if (l.vert == r0[i] or l.vert == r1[i]) else u1
            l[uv_layer].uv = (u / 2.6, l.vert.co.z / 2.6)
    if cap_top:
        ft = bm.faces.new(r1)
        for l in ft.loops:
            l[uv_layer].uv = (l.vert.co.x / 2.6, l.vert.co.y / 2.6)
    if cap_bottom:
        fb = bm.faces.new(list(reversed(r0)))
        for l in fb.loops:
            l[uv_layer].uv = (l.vert.co.x / 2.6, l.vert.co.y / 2.6)
    obj = finalize_bmesh(name, bm, mat, smooth=True)
    for poly in obj.data.polygons:
        poly.use_smooth = abs(poly.normal.z) < 0.7
    return obj


def build_central_drum(layout, mat_wall, mat_skirting):
    """Solid closed cylindrical museum drum anchoring the center of the wide circular gallery."""
    r_in = layout["rInner"]
    h = layout["ceilingH"]
    h_top = h + layout["coveRise"]
    segs = 144

    # Continuous smooth alabaster central drum from floor z=0.0 straight into the inner skylight cove
    bm = bmesh.new()
    r0 = [bm.verts.new((r_in * math.cos((i / segs) * 2 * math.pi), r_in * math.sin((i / segs) * 2 * math.pi), 0.0)) for i in range(segs)]
    r1 = [bm.verts.new((r_in * math.cos((i / segs) * 2 * math.pi), r_in * math.sin((i / segs) * 2 * math.pi), h_top)) for i in range(segs)]
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    add_cylindrical_uv(bm, r_in, tile_m=2.6)
    drum_obj = finalize_bmesh("CentralDrum", bm, mat_wall, smooth=True)

    # Matching low-profile warm alabaster plaster skirting (h=0.085m, projects outward 0.015m with 45° chamfer)
    bm_sk = bmesh.new()
    r_face = r_in + 0.015
    s0 = [bm_sk.verts.new((r_face * math.cos((i / segs) * 2 * math.pi), r_face * math.sin((i / segs) * 2 * math.pi), 0.0)) for i in range(segs)]
    s1 = [bm_sk.verts.new((r_face * math.cos((i / segs) * 2 * math.pi), r_face * math.sin((i / segs) * 2 * math.pi), 0.072)) for i in range(segs)]
    s2 = [bm_sk.verts.new((r_in * math.cos((i / segs) * 2 * math.pi), r_in * math.sin((i / segs) * 2 * math.pi), 0.085)) for i in range(segs)]
    for i in range(segs):
        j = (i + 1) % segs
        bm_sk.faces.new((s0[i], s0[j], s1[j], s1[i]))
        bm_sk.faces.new((s1[i], s1[j], s2[j], s2[i]))
    add_cylindrical_uv(bm_sk, r_face, tile_m=2.4)
    skirt_obj = finalize_bmesh("CentralSkirting", bm_sk, mat_skirting, smooth=True)
    return [drum_obj, skirt_obj]


def build_bench_straight(name, b, mat_oak, mat_linen):
    objs = []
    length, depth = b["length"], b["depth"]
    seat_h = 0.43
    frame_h = 0.065
    leg_t = 0.065
    leg_inset = 0.24

    # Bench oak top plank
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(length, depth, frame_h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, seat_h - frame_h * 0.5 - 0.065), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.008, segments=2, affect="EDGES")
    add_box_uv(bm, 0.85, 0.85)
    objs.append(finalize_bmesh(f"{name}_OakTop", bm, mat_oak, smooth=True))

    # Two minimal oak slab legs
    for sx in (-1, 1):
        bm_l = bmesh.new()
        bmesh.ops.create_cube(bm_l, size=1.0)
        bmesh.ops.scale(bm_l, vec=(leg_t, depth * 0.82, seat_h - 0.065 - frame_h), verts=bm_l.verts)
        bmesh.ops.translate(bm_l, vec=(sx * (length * 0.5 - leg_inset), 0, (seat_h - 0.065 - frame_h) * 0.5), verts=bm_l.verts)
        bmesh.ops.bevel(bm_l, geom=list(bm_l.edges), offset=0.006, segments=2, affect="EDGES")
        add_box_uv(bm_l, 0.85, 0.85)
        objs.append(finalize_bmesh(f"{name}_Leg{sx}", bm_l, mat_oak, smooth=True))

    # Cream bouclé linen cushion
    bm_c = bmesh.new()
    bmesh.ops.create_cube(bm_c, size=1.0)
    bmesh.ops.scale(bm_c, vec=(length - 0.08, depth - 0.06, 0.075), verts=bm_c.verts)
    bmesh.ops.translate(bm_c, vec=(0, 0, seat_h - 0.032), verts=bm_c.verts)
    bmesh.ops.bevel(bm_c, geom=list(bm_c.edges), offset=0.022, segments=3, affect="EDGES")
    add_box_uv(bm_c, 1.4, 1.4)
    objs.append(finalize_bmesh(f"{name}_Cushion", bm_c, mat_linen, smooth=True))
    return objs


def build_bench_curved(name, b, mat_oak, mat_linen):
    objs = []
    rad, a0, a1, depth = b["radius"], b["a0"], b["a1"], b["depth"]
    seat_h = 0.43
    pts_top = arc_pill_points(rad + depth * 0.5, depth, a0, a1, arc_segs=28, cap_segs=10)
    objs.append(extrude_closed_loop(f"{name}_OakTop", pts_top, seat_h - 0.13, seat_h - 0.065, mat_oak, cap_top=True, cap_bottom=True))
    pts_cush = arc_pill_points(rad + depth * 0.46, depth - 0.08, a0 + 0.015, a1 - 0.015, arc_segs=28, cap_segs=10)
    objs.append(extrude_closed_loop(f"{name}_Cushion", pts_cush, seat_h - 0.065, seat_h + 0.005, mat_linen, cap_top=True, cap_bottom=True))
    # Two radial slab legs
    for idx, ang in enumerate((a0 + (a1 - a0) * 0.18, a0 + (a1 - a0) * 0.82)):
        pts_leg = arc_pill_points(rad + depth * 0.41, depth * 0.82, ang - 0.01, ang + 0.01, arc_segs=4, cap_segs=4)
        objs.append(extrude_closed_loop(f"{name}_Leg{idx}", pts_leg, 0.0, seat_h - 0.13, mat_oak, cap_top=False, cap_bottom=False))
    return objs


def build_benches(layout, mat_oak, mat_linen):
    objs = []
    for i, b in enumerate(layout["benches"]):
        if b["type"] == "straight":
            objs.extend(build_bench_straight(f"Bench_{i + 1}", b, mat_oak, mat_linen))
        else:
            objs.extend(build_bench_curved(f"Bench_{i + 1}", b, mat_oak, mat_linen))
    return objs


def build_recessed_spots(layout, mat_spot_white, mat_spot_lens):
    """Discreet flush/semi-recessed matte alabaster-white architectural spotlights aimed at each artwork
    (no black double ceiling track rails, no hanger rods, no dark coffer trim rings)."""
    objs = []
    h = layout["ceilingH"]
    r_ceil = layout["rCeil"]
    r_ceil_in = layout["rCeilIn"]
    r_mid = (r_ceil_in + r_ceil) * 0.5
    coffer_h = h + 0.24

    bm_s = bmesh.new()
    bm_lens = bmesh.new()

    for s in layout["outerSlots"] + layout["innerSlots"]:
        sx, sy, sz = s["spot_b"]
        tx, ty, tz = s["pos_b"]
        origin = Vector((sx, sy, sz))
        target = Vector((tx, ty, tz))
        direction = (target - origin).normalized()
        rot_q = direction.to_track_quat("Z", "Y")
        rot_m = rot_q.to_matrix().to_4x4()

        # Subtle flush matte-white ceiling bezel ring seated tightly against ceiling soffit
        m_bezel = Matrix.Translation((sx, sy, h - 0.008))
        bmesh.ops.create_cone(bm_s, cap_ends=True, segments=18, radius1=0.068, radius2=0.060, depth=0.016, matrix=m_bezel)

        # Compact angled matte-white directional optical head
        m_can = Matrix.Translation(origin) @ rot_m
        bmesh.ops.create_cone(bm_s, cap_ends=True, segments=16, radius1=0.032, radius2=0.037, depth=0.088, matrix=m_can)

        # Warm glowing optical lens seated at the front opening of the directional head
        lens_pos = origin + direction * 0.045
        m_lens = Matrix.Translation(lens_pos) @ rot_m
        bmesh.ops.create_cone(bm_lens, cap_ends=True, segments=16, radius1=0.031, radius2=0.031, depth=0.007, matrix=m_lens)

    # 12 discreet flush matte-white coffer downlight bezels + warm glowing lenses
    for i in range(12):
        ang = (i / 12.0) * 2.0 * math.pi + math.pi / 12.0
        dlx = r_mid * math.cos(ang)
        dly = r_mid * math.sin(ang)
        m_dl = Matrix.Translation((dlx, dly, coffer_h - 0.007))
        bmesh.ops.create_cone(bm_s, cap_ends=True, segments=18, radius1=0.064, radius2=0.050, depth=0.014, matrix=m_dl)
        m_dl_lens = Matrix.Translation((dlx, dly, coffer_h - 0.015))
        bmesh.ops.create_cone(bm_lens, cap_ends=True, segments=16, radius1=0.040, radius2=0.040, depth=0.006, matrix=m_dl_lens)

    add_box_uv(bm_s, 1.0, 1.0)
    add_box_uv(bm_lens, 1.0, 1.0)
    objs.append(finalize_bmesh("SpotTrims", bm_s, mat_spot_white, smooth=True))
    objs.append(finalize_bmesh("SpotLenses", bm_lens, mat_spot_lens, smooth=True))
    return objs


def build_bench_rugs(layout, mat_rug, mat_rug_border):
    """Two curved sandy-linen woven lounge rugs grounding each diagonal seating area along the promenade."""
    objs = []
    rug_h = 0.010
    for idx, b in enumerate(layout["benches"]):
        if b["type"] != "curved":
            continue
        rad = b["radius"]
        a0 = b["a0"] - 0.08
        a1 = b["a1"] + 0.14
        half_w = 0.68
        pts_outer = arc_pill_points(rad + half_w, half_w * 2.0, a0, a1, arc_segs=32, cap_segs=12)
        objs.append(extrude_closed_loop(f"LoungeRugBorder_{idx + 1}", pts_outer, 0.0, rug_h, mat_rug_border, cap_top=True))
        pts_inner = arc_pill_points(rad + half_w - 0.07, (half_w - 0.07) * 2.0, a0 + 0.014, a1 - 0.014, arc_segs=32, cap_segs=12)
        rug_obj = extrude_closed_loop(f"LoungeRug_{idx + 1}", pts_inner, 0.0, rug_h + 0.002, mat_rug, cap_top=True)
        # Re-project fine woven basket UV cleanly across top surface
        mesh = rug_obj.data
        uv_layer = mesh.uv_layers["UVMap"].data
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                v = mesh.vertices[mesh.loops[li].vertex_index].co
                uv_layer[li].uv = (v.x / 1.05, v.y / 1.05)
        objs.append(rug_obj)
    return objs


def build_lathe_vessel(name, cx, cy, z0, profile_rz, segs, mat):
    bm = bmesh.new()
    rings = []
    for rad, z in profile_rz:
        rings.append([
            bm.verts.new((cx + rad * math.cos(i / segs * 2 * math.pi), cy + rad * math.sin(i / segs * 2 * math.pi), z0 + z))
            for i in range(segs)
        ])
    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    add_box_uv(bm, 1.8, 1.8)
    return finalize_bmesh(name, bm, mat, smooth=True)


def add_tapered_branch_to_bm(bm_wood, pts, radii, b_segs=8):
    b_rings = []
    for pt, rr in zip(pts, radii):
        ring = []
        for k in range(b_segs):
            ang = (k / b_segs) * 2 * math.pi
            ring.append(bm_wood.verts.new((pt[0] + rr * math.cos(ang), pt[1] + rr * math.sin(ang), pt[2])))
        b_rings.append(ring)
    for m in range(len(b_rings) - 1):
        for k in range(b_segs):
            kn = (k + 1) % b_segs
            bm_wood.faces.new((b_rings[m][k], b_rings[m][kn], b_rings[m + 1][kn], b_rings[m + 1][k]))


def add_olive_planter_and_tree(name_prefix, px, py, r_max, ph, seed, tree_id, mat_stone, mat_pebbles, mat_bark, bake_objs, stem_objs, olive_anchors, spread_scale=1.0):
    """Sculptural travertine lathe planter with pale river pebbles & gnarled olive trunk/limbs."""
    # 1) Graceful curved lathe planter
    bm_pot = bmesh.new()
    profile = [
        (r_max * 0.68, 0.0),
        (r_max * 0.88, ph * 0.20),
        (r_max * 1.00, ph * 0.48),
        (r_max * 0.94, ph * 0.78),
        (r_max * 0.82, ph * 1.00),
        (r_max * 0.74, ph * 1.00),
        (r_max * 0.70, ph * 0.86),
    ]
    segs = 24
    rings = []
    for rad, z in profile:
        rings.append([
            bm_pot.verts.new((px + rad * math.cos(i / segs * 2 * math.pi), py + rad * math.sin(i / segs * 2 * math.pi), z))
            for i in range(segs)
        ])
    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm_pot.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    add_box_uv(bm_pot, 1.1, 1.1)
    bake_objs.append(finalize_bmesh(f"Planter_{name_prefix}", bm_pot, mat_stone, smooth=True))

    # 2) Pale gravel mulch mound + organic river pebbles inside pot
    bm_peb = bmesh.new()
    bmesh.ops.create_cone(
        bm_peb,
        cap_ends=True,
        segments=20,
        radius1=r_max * 0.73,
        radius2=r_max * 0.71,
        depth=0.05,
        matrix=Matrix.Translation((px, py, ph * 0.89)),
    )
    for pi in range(20):
        ang = pi * 2.39996 + seed * 0.9
        pr = r_max * (0.18 + 0.44 * ((pi * 37 % 19) / 19.0))
        sx_p = 0.032 + 0.024 * ((pi * 13 % 7) / 7.0)
        sy_p = 0.026 + 0.018 * ((pi * 17 % 7) / 7.0)
        sz_p = 0.014 + 0.008 * ((pi * 11 % 5) / 5.0)
        m_p = (
            Matrix.Translation((px + pr * math.cos(ang), py + pr * math.sin(ang), ph * 0.925))
            @ Euler((0.08 * math.sin(pi), 0.08 * math.cos(pi), ang)).to_matrix().to_4x4()
            @ Matrix.Diagonal((sx_p, sy_p, sz_p, 1.0))
        )
        bmesh.ops.create_icosphere(bm_peb, subdivisions=1, radius=1.0, matrix=m_p)
    add_box_uv(bm_peb, 2.2, 2.2)
    bake_objs.append(finalize_bmesh(f"PlanterPebbles_{name_prefix}", bm_peb, mat_pebbles, smooth=True))

    # 3) Gnarled Mediterranean olive trunk + 7 delicate branching limbs
    bm_wood = bmesh.new()
    sgn = 1.0 if (seed % 2 == 1) else -1.0
    rot_s = seed * 1.15
    cos_r, sin_r = math.cos(rot_s), math.sin(rot_s)

    def off(dx, dy, dz):
        return (
            px + (dx * cos_r - dy * sin_r) * spread_scale,
            py + (dx * sin_r + dy * cos_r) * spread_scale,
            dz,
        )

    base_z = ph * 0.89
    trunk_pts = [
        (px, py, base_z),
        off(0.055 * sgn, -0.032 * sgn, base_z + 0.40),
        off(-0.048 * sgn, 0.058 * sgn, base_z + 0.86),
        off(0.025 * sgn, 0.018 * sgn, base_z + 1.24),
    ]
    add_tapered_branch_to_bm(bm_wood, trunk_pts, [0.056, 0.043, 0.033, 0.023], b_segs=9)

    branch_defs = [
        (trunk_pts[2], off(0.36 * sgn, 0.24 * sgn, base_z + 1.50), 0.025, 0.009),
        (trunk_pts[2], off(-0.34 * sgn, -0.16 * sgn, base_z + 1.58), 0.023, 0.008),
        (trunk_pts[3], off(0.22 * sgn, -0.32 * sgn, base_z + 1.74), 0.021, 0.008),
        (trunk_pts[3], off(-0.20 * sgn, 0.29 * sgn, base_z + 1.86), 0.020, 0.007),
        (trunk_pts[3], off(0.05 * sgn, 0.08 * sgn, base_z + 2.02), 0.018, 0.007),
        (trunk_pts[2], off(0.06 * sgn, -0.30 * sgn, base_z + 1.38), 0.018, 0.007),
        (trunk_pts[3], off(-0.28 * sgn, 0.04 * sgn, base_z + 1.66), 0.016, 0.006),
    ]
    for bi, (p0, p1, r0, r1) in enumerate(branch_defs):
        mid = ((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5 + 0.07)
        add_tapered_branch_to_bm(bm_wood, [p0, mid, p1], [r0, (r0 + r1) * 0.56, r1], b_segs=7)
        twig_end = (
            p1[0] + 0.13 * spread_scale * math.cos(bi * 2.1 + seed),
            p1[1] + 0.13 * spread_scale * math.sin(bi * 2.1 + seed),
            p1[2] + 0.12,
        )
        add_tapered_branch_to_bm(bm_wood, [mid, twig_end], [(r0 + r1) * 0.35, 0.004], b_segs=5)
        olive_anchors.append({"pos": to_three(*p1), "radius": round(0.24 * spread_scale, 3), "tree": tree_id, "scale": 1.0})
        olive_anchors.append({"pos": to_three(*twig_end), "radius": round(0.19 * spread_scale, 3), "tree": tree_id, "scale": 1.0})
        olive_anchors.append({
            "pos": to_three((mid[0] + p1[0]) * 0.5, (mid[1] + p1[1]) * 0.5, (mid[2] + p1[2]) * 0.5 + 0.05),
            "radius": round(0.20 * spread_scale, 3),
            "tree": tree_id,
            "scale": 1.0,
        })

    add_box_uv(bm_wood, 2.0, 2.0)
    stem_objs.append(finalize_bmesh(f"OliveTrunk_{name_prefix}", bm_wood, mat_bark, smooth=True))


def build_planters_and_trees(layout, mat_stone, mat_pebbles, mat_bark):
    """Build inner travertine olive planter(s) near the central drum.
    Foliage is mounted dynamically in Three.js via alpha-cutout InstancedMesh olive sprigs using oliveAnchors."""
    bake_objs = []
    stem_objs = []
    olive_anchors = []

    for idx, pl in enumerate(layout["planters"]):
        add_olive_planter_and_tree(
            f"Inner_{idx + 1}",
            pl["x"],
            pl["y"],
            pl["radius"],
            pl["height"],
            pl["seed"],
            idx + 1,
            mat_stone,
            mat_pebbles,
            mat_bark,
            bake_objs,
            stem_objs,
            olive_anchors,
            spread_scale=1.0,
        )

    return bake_objs + stem_objs, olive_anchors


def build_category_separators(
    layout,
    mat_stone,
    mat_pebbles,
    mat_bark,
    mat_cream,
    mat_terra,
    mat_book_pages,
    mat_book_cover,
    mat_book_sand,
    mat_book_charcoal,
    start_tree_id=2,
):
    """4 varied natural botanical & sculptural gallery separators replacing harsh vertical divider lines."""
    bake_objs = []
    stem_objs = []
    olive_anchors = []
    tree_id = start_tree_id

    for idx, sep in enumerate(layout.get("categorySeparators", [])):
        stype = sep["type"]
        ang = sep["angle"]
        sx, sy = sep["x"], sep["y"]
        sz = sep["size"]
        sh = sep["height"]
        seed = sep["seed"]
        cos_a, sin_a = math.cos(ang), math.sin(ang)
        # Tangent unit vector along outer wall curve (left/right facing the room)
        tx, ty = -sin_a, cos_a

        if stype == "olive":
            add_olive_planter_and_tree(
                f"Sep_{idx + 1}",
                sx,
                sy,
                sz,
                sh,
                seed,
                tree_id,
                mat_stone,
                mat_pebbles,
                mat_bark,
                bake_objs,
                stem_objs,
                olive_anchors,
                spread_scale=0.86,
            )
            tree_id += 1

        elif stype == "ceramics":
            # Cylindrical travertine pedestal with crisp chamfered top lip
            ped_prof = [
                (sz * 0.98, 0.0),
                (sz, 0.02),
                (sz, sh - 0.015),
                (sz - 0.012, sh),
                (0.002, sh),
            ]
            bake_objs.append(build_lathe_vessel(f"SepPedestal_{idx + 1}", sx, sy, 0.0, ped_prof, 28, mat_stone))

            # Tall matte cream stoneware amphora offset along tangent
            ax = sx - tx * 0.068 - cos_a * 0.02
            ay = sy - ty * 0.068 - sin_a * 0.02
            vase_tall = [
                (0.058, 0.0),
                (0.090, 0.08),
                (0.114, 0.19),
                (0.100, 0.30),
                (0.050, 0.37),
                (0.044, 0.43),
                (0.054, 0.47),
                (0.045, 0.47),
                (0.036, 0.41),
            ]
            bake_objs.append(build_lathe_vessel(f"CeramicAmphora_{idx + 1}", ax, ay, sh, vase_tall, 24, mat_cream))

            # Smaller soft muted terracotta rounded pot beside it
            vx = sx + tx * 0.092 + cos_a * 0.025
            vy = sy + ty * 0.092 + sin_a * 0.025
            vase_low = [
                (0.048, 0.0),
                (0.078, 0.055),
                (0.088, 0.115),
                (0.068, 0.175),
                (0.046, 0.21),
                (0.054, 0.228),
                (0.046, 0.228),
                (0.038, 0.19),
            ]
            bake_objs.append(build_lathe_vessel(f"CeramicVessel_{idx + 1}", vx, vy, sh, vase_low, 22, mat_terra))

            # 3 slender curved woody olive stems emerging organically from the amphora mouth
            bm_st = bmesh.new()
            mouth_z = sh + 0.40
            stem_specs = [
                ((ax, ay, mouth_z), (ax + tx * 0.08 - cos_a * 0.05, ay + ty * 0.08 - sin_a * 0.05, mouth_z + 0.28), (ax + tx * 0.16 - cos_a * 0.08, ay + ty * 0.16 - sin_a * 0.08, mouth_z + 0.56)),
                ((ax, ay, mouth_z), (ax - tx * 0.09 - cos_a * 0.06, ay - ty * 0.09 - sin_a * 0.06, mouth_z + 0.24), (ax - tx * 0.18 - cos_a * 0.09, ay - ty * 0.18 - sin_a * 0.09, mouth_z + 0.48)),
                ((ax, ay, mouth_z), (ax + tx * 0.01 - cos_a * 0.03, ay + ty * 0.01 - sin_a * 0.03, mouth_z + 0.34), (ax - tx * 0.04 - cos_a * 0.05, ay - ty * 0.04 - sin_a * 0.05, mouth_z + 0.64)),
            ]
            for p0, pm, p1 in stem_specs:
                add_tapered_branch_to_bm(bm_st, [p0, pm, p1], [0.008, 0.006, 0.004], b_segs=6)
                olive_anchors.append({"pos": to_three(*p1), "radius": 0.14, "tree": tree_id, "scale": 0.56})
                olive_anchors.append({"pos": to_three(*pm), "radius": 0.12, "tree": tree_id, "scale": 0.52})
            add_box_uv(bm_st, 2.0, 2.0)
            stem_objs.append(finalize_bmesh(f"SepStems_{idx + 1}", bm_st, mat_bark, smooth=True))
            tree_id += 1

        elif stype == "books":
            # Low rectangular travertine book console tangent to outer wall facing the circular walkway
            pw, pd, ph = sz, 0.48, sh
            yaw_pl = ang + math.pi * 0.5
            rot_pl = Euler((0, 0, yaw_pl)).to_matrix().to_4x4()
            bm_pl = bmesh.new()
            bmesh.ops.create_cube(bm_pl, size=1.0)
            bmesh.ops.scale(bm_pl, vec=(pw, pd, ph), verts=bm_pl.verts)
            bmesh.ops.bevel(bm_pl, geom=list(bm_pl.edges), offset=0.010, segments=2, affect="EDGES")
            bmesh.ops.transform(bm_pl, matrix=Matrix.Translation((sx, sy, ph * 0.5)) @ rot_pl, verts=bm_pl.verts)
            add_box_uv(bm_pl, 0.9, 0.9)
            bake_objs.append(finalize_bmesh(f"SepPlinth_{idx + 1}", bm_pl, mat_stone, smooth=True))

            # Helper to place objects in plinth local coords (u along tangent, v toward room center)
            def to_world_xy(u, v):
                return (sx + tx * u - cos_a * v, sy + ty * u - sin_a * v)

            # Open monograph book slightly left
            ox, oy = to_world_xy(-0.11, 0.03)
            bw, bd, bh = 0.36, 0.26, 0.012
            bm_c = bmesh.new()
            m_c = Matrix.Translation((ox, oy, ph + bh * 0.5)) @ Euler((0, 0, yaw_pl + math.radians(10))).to_matrix().to_4x4() @ Matrix.Diagonal((bw, bd, bh, 1.0))
            bmesh.ops.create_cube(bm_c, size=1.0, matrix=m_c)
            add_box_uv(bm_c, 2.0, 2.0)
            bake_objs.append(finalize_bmesh(f"ArtBookCover_{idx + 1}", bm_c, mat_book_cover, smooth=False))

            bm_p = bmesh.new()
            for side_x in (-1, 1):
                tilt = side_x * math.radians(-5.5)
                m_p = (
                    Matrix.Translation((ox, oy, ph + bh + 0.009))
                    @ Euler((0, 0, yaw_pl + math.radians(10))).to_matrix().to_4x4()
                    @ Matrix.Translation((side_x * bw * 0.23, 0, 0))
                    @ Euler((0, tilt, 0)).to_matrix().to_4x4()
                    @ Matrix.Diagonal((bw * 0.45, bd - 0.016, 0.012, 1.0))
                )
                bmesh.ops.create_cube(bm_p, size=1.0, matrix=m_p)
            add_box_uv(bm_p, 2.0, 2.0)
            bake_objs.append(finalize_bmesh(f"ArtBookPages_{idx + 1}", bm_p, mat_book_pages, smooth=False))

            # Neat stack of 2 museum catalogues right-front
            s1x, s1y = to_world_xy(0.18, 0.08)
            s2x, s2y = to_world_xy(0.17, 0.07)
            stack_defs = [
                (f"ArtBookStack_{idx + 1}_1", s1x, s1y, ph + 0.012, 0.24, 0.18, 0.024, yaw_pl - math.radians(12), mat_book_charcoal),
                (f"ArtBookStack_{idx + 1}_2", s2x, s2y, ph + 0.034, 0.21, 0.16, 0.019, yaw_pl - math.radians(5), mat_book_sand),
            ]
            for bname, bx, by, bz, sw, sd, sh_b, rot_z, bmat in stack_defs:
                bm_sb = bmesh.new()
                m_sb = Matrix.Translation((bx, by, bz)) @ Euler((0, 0, rot_z)).to_matrix().to_4x4() @ Matrix.Diagonal((sw, sd, sh_b, 1.0))
                bmesh.ops.create_cube(bm_sb, size=1.0, matrix=m_sb)
                bmesh.ops.bevel(bm_sb, geom=list(bm_sb.edges), offset=0.002, segments=1, affect="EDGES")
                add_box_uv(bm_sb, 2.0, 2.0)
                bake_objs.append(finalize_bmesh(bname, bm_sb, bmat, smooth=False))

            # Small matte cream stoneware bud vase at back-right corner + 2 delicate olive sprigs
            bvx, bvy = to_world_xy(0.20, -0.11)
            bud_prof = [
                (0.036, 0.0),
                (0.058, 0.05),
                (0.062, 0.10),
                (0.038, 0.155),
                (0.024, 0.195),
                (0.030, 0.220),
                (0.024, 0.220),
                (0.020, 0.185),
            ]
            bake_objs.append(build_lathe_vessel(f"BudVase_{idx + 1}", bvx, bvy, ph, bud_prof, 22, mat_cream))

            bm_bs = bmesh.new()
            mouth_z = ph + 0.185
            bud_stems = [
                ((bvx, bvy, mouth_z), (bvx + tx * 0.05 - cos_a * 0.03, bvy + ty * 0.05 - sin_a * 0.03, mouth_z + 0.18), (bvx + tx * 0.10 - cos_a * 0.05, bvy + ty * 0.10 - sin_a * 0.05, mouth_z + 0.36)),
                ((bvx, bvy, mouth_z), (bvx - tx * 0.05 - cos_a * 0.02, bvy - ty * 0.05 - sin_a * 0.02, mouth_z + 0.15), (bvx - tx * 0.10 - cos_a * 0.04, bvy - ty * 0.10 - sin_a * 0.04, mouth_z + 0.29)),
            ]
            for p0, pm, p1 in bud_stems:
                add_tapered_branch_to_bm(bm_bs, [p0, pm, p1], [0.006, 0.0045, 0.003], b_segs=6)
                olive_anchors.append({"pos": to_three(*p1), "radius": 0.11, "tree": tree_id, "scale": 0.50})
                olive_anchors.append({"pos": to_three(*pm), "radius": 0.09, "tree": tree_id, "scale": 0.46})
            add_box_uv(bm_bs, 2.0, 2.0)
            stem_objs.append(finalize_bmesh(f"SepStems_{idx + 1}", bm_bs, mat_bark, smooth=True))
            tree_id += 1

    return bake_objs, stem_objs, olive_anchors


def setup_lightmap_uvs(bake_objs):
    """Create shared non-overlapping LightmapUV (uv1) across all architectural bake targets."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bake_objs:
        if "LightmapUV" not in obj.data.uv_layers:
            obj.data.uv_layers.new(name="LightmapUV")
        obj.data.uv_layers["LightmapUV"].active = True
        obj.data.uv_layers["LightmapUV"].active_render = False
        obj.data.uv_layers["UVMap"].active_render = True
        obj.select_set(True)
    bpy.context.view_layer.objects.active = bake_objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.008, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=False, margin=0.008)
    bpy.ops.object.mode_set(mode="OBJECT")


def create_bake_target_node(objs, img):
    nodes_created = []
    seen_mats = set()
    for obj in objs:
        for slot in obj.material_slots:
            mat = slot.material
            if not mat or mat.name in seen_mats:
                continue
            seen_mats.add(mat.name)
            nt = mat.node_tree
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.name = "__BAKE_TARGET__"
            tex.image = img
            for nd in nt.nodes:
                nd.select = False
            tex.select = True
            nt.nodes.active = tex
            nodes_created.append((nt, tex))
    return nodes_created


def remove_bake_target_nodes(nodes_created):
    for nt, tex in nodes_created:
        nt.nodes.remove(tex)


def bake_pass(bake_objs, out_path, res, samples, pass_type, pass_filter=None):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.sample_clamp_direct = 8.0
    scene.cycles.sample_clamp_indirect = 4.0

    img = bpy.data.images.new(f"bake_{pass_type}", width=res, height=res, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color" if pass_type == "AO" else "Linear Rec.709"

    nodes = create_bake_target_node(bake_objs, img)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bake_objs:
        obj.data.uv_layers["LightmapUV"].active = True
        obj.select_set(True)
    bpy.context.view_layer.objects.active = bake_objs[0]

    scene.render.bake.margin = 14
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True
    if pass_filter is not None:
        scene.render.bake.use_pass_direct = "DIRECT" in pass_filter
        scene.render.bake.use_pass_indirect = "INDIRECT" in pass_filter
        scene.render.bake.use_pass_color = "COLOR" in pass_filter

    print(f"[bake] {pass_type} ({res}px, {samples} samples) -> {out_path}")
    bpy.ops.object.bake(type=pass_type)

    # Save 16-bit PNG for clean postprocessing in sharp
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "16"
    img.filepath_raw = out_path
    img.save_render(out_path, scene=scene) if False else img.save()
    remove_bake_target_nodes(nodes)
    bpy.data.images.remove(img)


def save_bake_exr(bake_objs, out_path, res, samples, pass_type, pass_filter=None):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 6
    scene.cycles.glossy_bounces = 2
    scene.cycles.sample_clamp_direct = 6.0
    scene.cycles.sample_clamp_indirect = 3.5

    img = bpy.data.images.new(f"bake_{os.path.basename(out_path)}", width=res, height=res, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Linear Rec.709"

    nodes = create_bake_target_node(bake_objs, img)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bake_objs:
        obj.data.uv_layers["LightmapUV"].active = True
        obj.select_set(True)
    bpy.context.view_layer.objects.active = bake_objs[0]

    scene.render.bake.margin = 16
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True
    if pass_filter is not None:
        scene.render.bake.use_pass_direct = "DIRECT" in pass_filter
        scene.render.bake.use_pass_indirect = "INDIRECT" in pass_filter
        scene.render.bake.use_pass_color = False

    print(f"[bake] {os.path.basename(out_path)} ({res}px, {samples} samples)")
    bpy.ops.object.bake(type=pass_type)

    # Restore color management view to Standard while saving raw linear/sRGB image via save_render alternative
    old_vt = scene.view_settings.view_transform
    old_exp = scene.view_settings.exposure
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0
    img.filepath_raw = out_path
    img.file_format = "PNG"
    # Save directly (converts linear float -> sRGB PNG cleanly with Blender)
    img.save_render(out_path, scene=scene) if False else None
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "16"
    img.save_render(out_path)
    scene.view_settings.view_transform = old_vt
    scene.view_settings.exposure = old_exp

    remove_bake_target_nodes(nodes)
    bpy.data.images.remove(img)


def add_world_and_fill_lights(mode="day", layout=None):
    scene = bpy.context.scene
    world = bpy.data.worlds.new(f"World_{mode}")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if mode == "day":
        bg.inputs["Color"].default_value = (0.94, 0.96, 1.0, 1.0)
        bg.inputs["Strength"].default_value = 0.0
    else:
        bg.inputs["Color"].default_value = (0.14, 0.19, 0.29, 1.0)
        bg.inputs["Strength"].default_value = 0.0


def mount_temp_preview_works(layout, works_by_id, mat_oak):
    """Temporarily hang framed paintings ONLY for Blender Cycles verification renders."""
    temp_objs = []
    for slot in layout["outerSlots"] + layout["innerSlots"]:
        w = works_by_id.get(slot["workId"])
        if not w:
            continue
        img_rel = w.get("imageFull") or w.get("image") or ""
        img_path = os.path.join(ROOT, "public", img_rel.lstrip("/"))
        if not os.path.exists(img_path):
            continue
        wm, hm = slot["width"], slot["height"]
        px, py, pz = slot["pos_b"]
        nx, ny, _ = slot["norm_b"]
        rot_z = math.atan2(ny, nx) - math.pi * 0.5  # face +Y in local -> along normal

        # Canvas plane
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
        bmesh.ops.scale(bm, vec=(wm, hm, 1.0), verts=bm.verts)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((math.pi * 0.5, 0, rot_z)).to_matrix(), verts=bm.verts)
        # Push slightly proud from rear cleat
        bmesh.ops.translate(bm, vec=(px + nx * 0.015, py + ny * 0.015, pz), verts=bm.verts)
        # Fix UVs for grid
        uv_l = bm.loops.layers.uv.verify()
        for f in bm.faces:
            for l in f.loops:
                # Recompute local XY before rotation from vertex projection
                dx = l.vert.co.x - (px + nx * 0.015)
                dy = l.vert.co.y - (py + ny * 0.015)
                tx = -ny
                ty = nx
                u = (dx * tx + dy * ty) / wm + 0.5
                v = (l.vert.co.z - pz) / hm + 0.5
                l[uv_l].uv = (u, v)

        mat_art = bpy.data.materials.new(f"TempArt_{slot['workId']}")
        mat_art.use_nodes = True
        nt = mat_art.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value = 0.62
        tex = nt.nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(img_path, check_existing=True)
        tex.image = img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        temp_objs.append(finalize_bmesh(f"TempArt_{slot['workId']}", bm, mat_art, smooth=False))

        # Thin light-oak floating shadow-box frame (caisse américaine)
        fw = 0.022
        fd = 0.048
        bm_f = bmesh.new()
        bars = [
            (wm + fw * 2, fd, fw, 0, 0, hm * 0.5 + fw * 0.5),
            (wm + fw * 2, fd, fw, 0, 0, -hm * 0.5 - fw * 0.5),
            (fw, fd, hm, -wm * 0.5 - fw * 0.5, 0, 0),
            (fw, fd, hm, wm * 0.5 + fw * 0.5, 0, 0),
        ]
        for bw, bd, bh, ox, oy, oz in bars:
            m = Matrix.Translation((ox, oy, oz)) @ Matrix.Diagonal((bw, bd, bh, 1.0))
            bmesh.ops.create_cube(bm_f, size=1.0, matrix=m)
        bmesh.ops.rotate(bm_f, cent=(0, 0, 0), matrix=Euler((0, 0, rot_z)).to_matrix(), verts=bm_f.verts)
        bmesh.ops.translate(bm_f, vec=(px + nx * 0.008, py + ny * 0.008, pz), verts=bm_f.verts)
        add_box_uv(bm_f, 1.2, 1.2)
        temp_objs.append(finalize_bmesh(f"TempFrame_{slot['workId']}", bm_f, mat_oak, smooth=False))

    return temp_objs


def add_preview_spotlights(layout, mode="day"):
    lights = []
    strength = 85.0 if mode == "day" else 135.0
    col = (1.0, 0.96, 0.90) if mode == "day" else (1.0, 0.91, 0.78)
    for s in layout["outerSlots"] + layout["innerSlots"]:
        sx, sy, sz = s["spot_b"]
        tx, ty, tz = s["pos_b"]
        ldata = bpy.data.lights.new(f"Spot_{s['workId']}", type="SPOT")
        ldata.energy = strength
        ldata.color = col
        ldata.spot_size = math.radians(48)
        ldata.spot_blend = 0.72
        ldata.shadow_soft_size = 0.14
        lobj = bpy.data.objects.new(ldata.name, ldata)
        lobj.location = (sx, sy, sz - 0.06)
        direction = Vector((tx, ty, tz)) - lobj.location
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(lobj)
        lights.append(lobj)
    return lights


def render_preview(layout, out_path, samples=48, res_x=1280, res_y=720, cam_pos=None, cam_target=None):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"

    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    scene.view_settings.exposure = 0.0

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 24.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    if cam_pos is None:
        r_mid = layout["rInner"] + layout["walkwayWidth"] * 0.62
        ang = -math.pi * 0.96
        cam_pos = Vector((r_mid * math.cos(ang), r_mid * math.sin(ang), 1.56))
    if cam_target is None:
        ang_t = -math.pi * 0.56
        cam_target = Vector((layout["rOuter"] * 0.85 * math.cos(ang_t), layout["rOuter"] * 0.85 * math.sin(ang_t), 1.72))

    cam_obj.location = cam_pos
    cam_obj.rotation_euler = (cam_target - cam_pos).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = out_path
    print(f"[render] {out_path} ({res_x}x{res_y}, {samples} samples)")
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data)


def write_manifest(layout, out_dir, olive_anchors=None):
    def convert_slot(s):
        return {
            "surface": s["surface"],
            "workId": s["workId"],
            "room": s["room"],
            "angle": round(s["angle"], 5),
            "width": round(s["width"], 4),
            "height": round(s["height"], 4),
            "mountRadius": round(s["mountRadius"], 4),
            "position": to_three(*s["pos_b"]),
            "normal": to_three(*s["norm_b"]),
            "spotPosition": to_three(*s["spot_b"]),
        }

    benches_out = []
    for b in layout["benches"]:
        if b["type"] == "straight":
            benches_out.append({
                "type": "straight",
                "center": to_three(b["x"], b["y"], 0.0),
                "halfSize": [round(b["length"] * 0.5, 4), round(b["depth"] * 0.5, 4)],
            })
        else:
            benches_out.append({
                "type": "curved",
                "radius": round(b["radius"], 4),
                "depth": round(b["depth"], 4),
                "a0": round(b["a0"], 5),
                "a1": round(b["a1"], 5),
            })

    obstacles_out = []
    for pl in layout.get("planters", []):
        cx, _, cz = to_three(pl["x"], pl["y"], 0.0)
        obstacles_out.append({"x": cx, "z": cz, "radius": round(pl["radius"] + 0.14, 4)})
    for sep in layout.get("categorySeparators", []):
        sx, _, sz = to_three(sep["x"], sep["y"], 0.0)
        if sep["type"] == "books":
            obstacles_out.append({"x": sx, "z": sz, "radius": round(sep["size"] * 0.65 + 0.12, 4)})
        else:
            obstacles_out.append({"x": sx, "z": sz, "radius": round(sep["size"] + 0.16, 4)})

    manifest = {
        "version": 5,
        "count": layout["count"],
        "outerCount": layout["outerCount"],
        "innerCount": layout["innerCount"],
        "solidCore": bool(layout.get("solidCore", True)),
        "rOuter": round(layout["rOuter"], 4),
        "rInner": round(layout["rInner"], 4),
        "rCeil": round(layout["rCeil"], 4),
        "walkwayWidth": round(layout["walkwayWidth"], 4),
        "ceilingH": round(layout["ceilingH"], 4),
        "coveWidth": round(layout["coveWidth"], 4),
        "coveRise": round(layout["coveRise"], 4),
        "islandThick": round(layout["islandThick"], 4),
        "arcs": [{"a0": round(a["a0"], 5), "a1": round(a["a1"], 5)} for a in layout["arcs"]],
        "revealAngles": layout.get("revealAngles", []),
        "rooms": layout["rooms"],
        "benches": benches_out,
        "obstacles": obstacles_out,
        "oliveAnchors": olive_anchors or [],
        "slots": [convert_slot(s) for s in layout["outerSlots"] + layout["innerSlots"]],
        "assets": {
            "glb": "/models/rotunda.glb",
            "lightmapDay": "/models/lightmap-day.webp",
        },
    }
    path = os.path.join(out_dir, "rotunda-manifest.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"[manifest] wrote {path} (solidCore={manifest['solidCore']}, R_outer={layout['rOuter']:.2f}m, R_inner={layout['rInner']:.2f}m, walkway={layout['walkwayWidth']:.2f}m, H={layout['ceilingH']:.2f}m, oliveAnchors={len(olive_anchors or [])})")


def bake_ao_crevice(bake_objs, out_path, res, samples=16, distance=0.75):
    """Bake crisp architectural crevice AO via ShaderNodeAmbientOcclusion -> EMIT (never blackens closed rooms)."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False

    img = bpy.data.images.new("bake_ao_crevice", width=res, height=res, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"

    saved_links = []
    created_nodes = []
    seen_mats = set()
    for obj in bake_objs:
        for slot in obj.material_slots:
            mat = slot.material
            if not mat or mat.name in seen_mats:
                continue
            seen_mats.add(mat.name)
            nt = mat.node_tree
            out_node = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
            if not out_node:
                continue
            prev_link = out_node.inputs["Surface"].links[0].from_socket if out_node.inputs["Surface"].links else None
            saved_links.append((nt, out_node, prev_link))

            ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
            ao.samples = 12
            ao.inputs["Distance"].default_value = distance
            em = nt.nodes.new("ShaderNodeEmission")
            tex = nt.nodes.new("ShaderNodeTexImage")
            tex.image = img
            for nd in nt.nodes:
                nd.select = False
            tex.select = True
            nt.nodes.active = tex
            nt.links.new(ao.outputs["AO"], em.inputs["Color"])
            nt.links.new(em.outputs["Emission"], out_node.inputs["Surface"])
            created_nodes.append((nt, [ao, em, tex]))

    bpy.ops.object.select_all(action="DESELECT")
    for obj in bake_objs:
        obj.data.uv_layers["LightmapUV"].active = True
        obj.select_set(True)
    bpy.context.view_layer.objects.active = bake_objs[0]

    scene.render.bake.margin = 16
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True
    print(f"[bake] {os.path.basename(out_path)} (crevice AO d={distance}m, {res}px, {samples} samples)")
    bpy.ops.object.bake(type="EMIT")

    old_vt = scene.view_settings.view_transform
    old_exp = scene.view_settings.exposure
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.exposure = 0.0
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    img.save_render(out_path)
    scene.view_settings.view_transform = old_vt
    scene.view_settings.exposure = old_exp

    for nt, out_node, prev_link in saved_links:
        if prev_link is not None:
            nt.links.new(prev_link, out_node.inputs["Surface"])
    for nt, nodes in created_nodes:
        for nd in nodes:
            nt.nodes.remove(nd)
    bpy.data.images.remove(img)


def main():
    args = parse_args()
    out_dir = os.path.abspath(args.out_dir)
    preview_dir = os.path.abspath(args.preview_dir)
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(preview_dir, exist_ok=True)

    rooms, works = load_works(args.count)
    works_by_id = {w["id"]: w for w in works}
    layout = compute_layout(rooms, works)
    print(
        f"[rotunda] Building solid-core ring for {layout['count']} works "
        f"(outer={layout['outerCount']}, inner={layout['innerCount']}, "
        f"R_outer={layout['rOuter']:.2f}m, R_inner={layout['rInner']:.2f}m, "
        f"walkway={layout['walkwayWidth']:.2f}m, H={layout['ceilingH']:.2f}m)"
    )

    clear_scene()

    mat_wall = make_pbr_mat("Mat_AlabasterWall", "wall_albedo.png", "wall_roughness.png", "wall_normal.png", normal_strength=0.24, spec=0.22)
    mat_floor = make_pbr_mat("Mat_NaturalOakFloor", "floor_albedo.png", "floor_roughness.png", "floor_normal.png", normal_strength=0.38, spec=0.40)
    mat_ceil = make_pbr_mat("Mat_CeilingAlabaster", "wall_albedo.png", "wall_roughness.png", "wall_normal.png", normal_strength=0.14, spec=0.18)
    mat_oak = make_pbr_mat("Mat_WarmOak", "oak_albedo.png", "oak_roughness.png", "oak_normal.png", normal_strength=0.34, spec=0.36)
    mat_linen = make_pbr_mat("Mat_CreamLinen", "linen_albedo.png", "linen_roughness.png", "linen_normal.png", normal_strength=0.45, spec=0.15)
    mat_stone = make_pbr_mat("Mat_TravertineStone", "terracotta_albedo.png", "terracotta_roughness.png", "terracotta_normal.png", normal_strength=0.36, spec=0.26)
    mat_rug = make_pbr_mat("Mat_WovenRug", "rug_albedo.png", "rug_roughness.png", "rug_normal.png", normal_strength=0.55, spec=0.10)
    mat_rug_border = make_simple_mat("Mat_RugBorder", (0.68, 0.62, 0.54, 1.0), roughness=0.94)
    mat_ceramic_cream = make_pbr_mat("Mat_CeramicCream", "ceramic_cream_albedo.png", "ceramic_roughness.png", "ceramic_normal.png", normal_strength=0.28, spec=0.32)
    mat_ceramic_terra = make_pbr_mat("Mat_CeramicTerra", "ceramic_terra_albedo.png", "ceramic_roughness.png", "ceramic_normal.png", normal_strength=0.28, spec=0.28)
    mat_bark = make_pbr_mat("Mat_OliveBark", "bark_albedo.png", "bark_roughness.png", "bark_normal.png", normal_strength=0.48, spec=0.14)
    mat_skirting = make_simple_mat("Mat_AlabasterSkirting", (0.935, 0.922, 0.896, 1.0), roughness=0.80)
    mat_spot_white = make_simple_mat("Mat_SpotWhite", (0.935, 0.925, 0.900, 1.0), roughness=0.48, metallic=0.08)
    mat_book_cover = make_simple_mat("Mat_BookCover", (0.20, 0.28, 0.34, 1.0), roughness=0.82)
    mat_book_sand = make_simple_mat("Mat_BookSand", (0.76, 0.71, 0.63, 1.0), roughness=0.86)
    mat_book_charcoal = make_simple_mat("Mat_BookCharcoal", (0.24, 0.22, 0.20, 1.0), roughness=0.84)
    mat_book_pages = make_simple_mat("Mat_BookPages", (0.94, 0.91, 0.85, 1.0), roughness=0.90)

    # Pale Mediterranean river pebbles material using generated texture
    mat_pebbles = bpy.data.materials.new("Mat_RiverPebbles")
    mat_pebbles.use_nodes = True
    nt_p = mat_pebbles.node_tree
    bsdf_p = nt_p.nodes.get("Principled BSDF")
    bsdf_p.inputs["Roughness"].default_value = 0.82
    tex_p = nt_p.nodes.new("ShaderNodeTexImage")
    tex_p.image = load_img("pebbles_albedo.png", "sRGB")
    nt_p.links.new(tex_p.outputs["Color"], bsdf_p.inputs["Base Color"])

    mat_cove, cove_em = make_emissive_mat("Mat_CoveLight", (1.0, 0.97, 0.91), 3.3)
    mat_spot_lens, _ = make_emissive_mat("Mat_SpotLens", (1.0, 0.94, 0.80), 4.0)

    outer_obj, outer_skirt_obj = build_outer_wall(layout, mat_wall, mat_skirting)
    floor_obj = build_floor(layout, mat_floor)
    rug_objs = build_bench_rugs(layout, mat_rug, mat_rug_border)
    ceil_obj, cove_obj = build_ceiling_and_cove(layout, mat_ceil, mat_cove)
    cove_obj.visible_shadow = False
    drum_objs = build_central_drum(layout, mat_wall, mat_skirting)
    bench_objs = build_benches(layout, mat_oak, mat_linen)
    track_objs = build_recessed_spots(layout, mat_spot_white, mat_spot_lens)
    plant_objs, olive_anchors = build_planters_and_trees(layout, mat_stone, mat_pebbles, mat_bark)
    sep_bake_objs, sep_stem_objs, sep_anchors = build_category_separators(
        layout,
        mat_stone,
        mat_pebbles,
        mat_bark,
        mat_ceramic_cream,
        mat_ceramic_terra,
        mat_book_pages,
        mat_book_cover,
        mat_book_sand,
        mat_book_charcoal,
        start_tree_id=len(layout["planters"]) + 1,
    )
    olive_anchors.extend(sep_anchors)

    # Keep olive trunks/stems and emissive lenses out of lightmap atlas so architecture keeps max texel crispness
    arch_plant_pots = [o for o in plant_objs if o.name.startswith("Planter_") or o.name.startswith("PlanterPebbles_")]
    baked_tracks = [o for o in track_objs if o.name != "SpotLenses"]
    emissive_objs = [cove_obj] + [o for o in track_objs if o.name == "SpotLenses"]

    bake_objs = (
        [outer_obj, outer_skirt_obj, floor_obj, ceil_obj]
        + rug_objs
        + drum_objs
        + bench_objs
        + sep_bake_objs
        + arch_plant_pots
        + baked_tracks
    )
    all_export_objs = bake_objs + emissive_objs + [o for o in plant_objs if o not in arch_plant_pots] + sep_stem_objs
    setup_lightmap_uvs(bake_objs)

    # Restore UVMap active render before exporting glTF
    for obj in all_export_objs:
        if "UVMap" in obj.data.uv_layers:
            obj.data.uv_layers["UVMap"].active_render = True
            obj.data.uv_layers["UVMap"].active = True

    # Write manifest (with solidCore, revealAngles, and olive branch anchors)
    write_manifest(layout, out_dir, olive_anchors)

    # Bake Day and crevice AO passes (warm dual-cove daylight + soft angled natural SUN bounce)
    if not args.skip_bake:
        add_world_and_fill_lights("day", layout)
        cove_em.inputs["Color"].default_value = (1.0, 0.97, 0.91, 1.0)
        cove_em.inputs["Strength"].default_value = 3.3

        # Gentle warm directional sunlight angled through the peripheral coves
        sun_data = bpy.data.lights.new("WarmDaySun", type="SUN")
        sun_data.energy = 1.45
        sun_data.color = (1.0, 0.94, 0.84)
        sun_data.angle = math.radians(14.0)
        sun_obj = bpy.data.objects.new("WarmDaySun", sun_data)
        sun_obj.rotation_euler = Euler((math.radians(52), math.radians(18), math.radians(34)))
        bpy.context.collection.objects.link(sun_obj)

        save_bake_exr(
            bake_objs,
            os.path.join(out_dir, "lightmap-day-raw.png"),
            args.lm_res,
            args.samples,
            "DIFFUSE",
            pass_filter={"DIRECT", "INDIRECT"},
        )

        bpy.data.objects.remove(sun_obj, do_unlink=True)
        bpy.data.lights.remove(sun_data)

        # Crisp architectural crevice AO pass (distance 0.85m -> grounded benches, planters & plinth!)
        bake_ao_crevice(
            bake_objs,
            os.path.join(out_dir, "lightmap-ao-raw.png"),
            args.lm_res,
            samples=8,
            distance=0.85,
        )

    # Restore day cove glow in exported .glb & ensure clean UVMap active
    cove_em.inputs["Color"].default_value = (1.0, 0.97, 0.91, 1.0)
    cove_em.inputs["Strength"].default_value = 1.35
    for obj in all_export_objs:
        if "UVMap" in obj.data.uv_layers:
            obj.data.uv_layers["UVMap"].active = True
            obj.data.uv_layers["UVMap"].active_render = True

    glb_raw = os.path.join(out_dir, "rotunda-raw.glb")
    print(f"[export] {glb_raw}")
    bpy.ops.export_scene.gltf(
        filepath=glb_raw,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_lights=False,
        export_cameras=False,
    )

    # Verification Cycles renders WITH temporary real artworks hung & museum spotlights
    if not args.skip_render:
        temp_arts = mount_temp_preview_works(layout, works_by_id, mat_oak)

        # Day preview
        add_world_and_fill_lights("day", layout)
        cove_em.inputs["Color"].default_value = (0.98, 0.99, 1.0, 1.0)
        cove_em.inputs["Strength"].default_value = 3.2
        day_spots = add_preview_spotlights(layout, "day")
        render_preview(layout, os.path.join(preview_dir, "preview-day.png"), samples=args.render_samples, res_x=960, res_y=540)
        for l in day_spots:
            bpy.data.objects.remove(l, do_unlink=True)

        # Evening preview
        add_world_and_fill_lights("evening", layout)
        cove_em.inputs["Color"].default_value = (0.64, 0.76, 0.96, 1.0)
        cove_em.inputs["Strength"].default_value = 0.92
        eve_spots = add_preview_spotlights(layout, "evening")
        render_preview(layout, os.path.join(preview_dir, "preview-evening.png"), samples=args.render_samples, res_x=960, res_y=540)
        for l in eve_spots:
            bpy.data.objects.remove(l, do_unlink=True)

        for t in temp_arts:
            bpy.data.objects.remove(t, do_unlink=True)

    print("[rotunda] DONE")


if __name__ == "__main__":
    main()
