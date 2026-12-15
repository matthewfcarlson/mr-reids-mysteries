"""Mr. Reid's Mysteries - art-style prototype: real-time 3D scene builder.

Builds the "hot day living room" scene (Reid, Ruby, caterpillar, wall air
conditioner, room) from primitives, bakes inverted-hull toon outlines into
the meshes and exports assets/3d/scene.glb (+ preview PNGs).

Run from an empty scene (fully reproducible):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python prototypes/art-styles/blender/build_3d.py [-- --no-preview]

render_hybrid.py imports this module and calls build_scene(...) with
characters/AC/outlines switched off.

Conventions: Blender Z-up meters, back wall face at y=+2, camera side is -y,
floor at z=0. The glTF exporter converts to Y-up: (x, y, z) -> (x, z, -y).
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.abspath(os.path.join(HERE, ".."))
OUT3D = os.path.join(ART, "assets", "3d")

OUTLINE_HEX = "#4a3428"
WALL_Y = 2.0  # front face of the back wall

# ---------------------------------------------------------------- utilities


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexcol(h):
    h = h.lstrip("#")
    return tuple(srgb_to_lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras,
                 bpy.data.lights, bpy.data.curves, bpy.data.images):
        for d in list(coll):
            coll.remove(d)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


_MATS = {}
PAINTERLY = False  # render_hybrid flips this on before building


def mat(name, hexc, rough=0.8, emit=0.0, spec=0.25):
    """One Principled BSDF material per descriptive name (cached)."""
    if name in _MATS and _MATS[name].name in bpy.data.materials:
        return _MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    col = hexcol(hexc)
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = spec
    if emit > 0:
        bsdf.inputs["Emission Color"].default_value = col
        bsdf.inputs["Emission Strength"].default_value = emit
    m.diffuse_color = col
    if PAINTERLY and emit == 0:
        # subtle storybook "gouache" mottling, only for the hybrid renders
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 3.0
        tex.inputs["Detail"].default_value = 6.0
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "OVERLAY"
        mix.inputs["Factor"].default_value = 0.22
        mix.inputs[6].default_value = col
        nt.links.new(tex.outputs["Fac"], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    _MATS[name] = m
    return m


def outline_mat():
    if "Outline" in _MATS and _MATS["Outline"].name in bpy.data.materials:
        return _MATS["Outline"]
    m = mat("Outline", OUTLINE_HEX, rough=1.0, spec=0.0)
    m.use_backface_culling = True          # -> glTF doubleSided: false
    m.use_backface_culling_shadow = True   # hull must not shadow its own mesh
    return m


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def xform_matrix(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    R = Euler(rot).to_matrix().to_4x4()
    S = Matrix.Diagonal(Vector(scale)).to_4x4()
    return Matrix.Translation(Vector(loc)) @ R @ S


def bm_to_obj(bm, name, material, smooth=True, sharp_angle=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    if smooth:
        me.shade_smooth()
        if sharp_angle is not None:
            me.set_sharp_from_angle(angle=math.radians(sharp_angle))
    ob = bpy.data.objects.new(name, me)
    link(ob)
    return ob


# All primitive builders return a world-space mesh object ("piece") with its
# transform baked into the vertices (object matrix = identity, scale 1).

def sphere(r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), seg=24, rings=12, name="piece"):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    bmesh.ops.transform(bm, matrix=xform_matrix(loc, rot, scale), verts=bm.verts)
    return bm_to_obj(bm, name, material)


def capsule_ab(p0, p1, r, material, seg=20, rings=12, r1=None, name="piece"):
    """Capsule between points p0 and p1 (optionally tapering to r1 at p1)."""
    p0, p1 = Vector(p0), Vector(p1)
    L = (p1 - p0).length
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    r1 = r if r1 is None else r1
    for v in bm.verts:
        z = v.co.z
        rr = r1 if z > 0 else r
        v.co = Vector((v.co.x * rr, v.co.y * rr, z * rr + (L if z > 0 else 0.0)))
    q = Vector((0, 0, 1)).rotation_difference((p1 - p0).normalized())
    M = Matrix.Translation(p0) @ q.to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm_to_obj(bm, name, material)


def rbox(size, loc, material, bevel=0.05, segs=3, rot=(0, 0, 0), name="piece"):
    """Rounded box. size = full extents (x, y, z)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bev = min(bevel, min(size) * 0.49)
    if bev > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=segs,
                        profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=xform_matrix(loc, rot), verts=bm.verts)
    return bm_to_obj(bm, name, material, sharp_angle=35)


def cyl(r, depth, loc, material, rot=(0, 0, 0), seg=28, r2=None, bevel=0.0, name="piece"):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg,
                          radius1=r, radius2=r if r2 is None else r2, depth=depth)
    if bevel > 0:
        rim = [e for e in bm.edges if abs(abs(e.verts[0].co.z) - depth / 2) < 1e-5
               and abs(abs(e.verts[1].co.z) - depth / 2) < 1e-5 and not e.is_boundary
               and len(e.link_faces) == 2 and abs(e.link_faces[0].normal.z) + abs(e.link_faces[1].normal.z) < 1.5]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=3, profile=0.5,
                        affect="EDGES", clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=xform_matrix(loc, rot), verts=bm.verts)
    return bm_to_obj(bm, name, material, sharp_angle=35)


def disc(r, thick, pos, normal, material, sx=1.0, sy=1.0, seg=24, spin=0.0, name="piece"):
    """Flattened sphere lying on a surface, facing `normal`."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=10, radius=1.0)
    S = Matrix.Diagonal((r * sx, r * sy, thick * 0.5, 1.0))
    q = Vector((0, 0, 1)).rotation_difference(Vector(normal).normalized())
    M = Matrix.Translation(Vector(pos)) @ q.to_matrix().to_4x4() @ Matrix.Rotation(spin, 4, "Z") @ S
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm_to_obj(bm, name, material)


def arc_tube(R, tr, a0, a1, M, material, seg=16, tseg=8, name="piece"):
    """Tube along a circular arc (radius R, angles a0..a1 in the local XZ plane),
    rounded ends; transformed by matrix M. Used for smiles and collars."""
    bm = bmesh.new()
    rings = []
    for i in range(seg + 1):
        a = a0 + (a1 - a0) * i / seg
        c = Vector((R * math.cos(a), 0, R * math.sin(a)))
        t = Vector((-math.sin(a), 0, math.cos(a)))
        n1 = Vector((math.cos(a), 0, math.sin(a)))
        n2 = Vector((0, 1, 0))
        ring = []
        for j in range(tseg):
            b = 2 * math.pi * j / tseg
            ring.append(bm.verts.new(c + tr * (math.cos(b) * n1 + math.sin(b) * n2)))
        rings.append(ring)
    for i in range(seg):
        for j in range(tseg):
            bm.faces.new((rings[i][j], rings[i][(j + 1) % tseg],
                          rings[i + 1][(j + 1) % tseg], rings[i + 1][j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    ob = bm_to_obj(bm, name, material)
    return ob


def torus(R, tr, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), name="piece"):
    M = xform_matrix(loc, rot) @ Matrix.Diagonal(Vector(scale)).to_4x4() @ Matrix.Rotation(math.pi / 2, 4, "X")
    return arc_tube(R, tr, 0, 2 * math.pi, M, material, seg=32, tseg=8, name=name)


# ---------------------------------------------------------------- parts

OUTLINES = True


def add_hull(ob, t):
    """Inverted hull: Solidify (flip normals, offset +1) using the last
    material slot ("Outline"), applied into the mesh."""
    if not OUTLINES or t <= 0:
        return
    ob.data.materials.append(outline_mat())
    md = ob.modifiers.new("Outline", "SOLIDIFY")
    md.thickness = t
    md.offset = 1.0
    md.use_flip_normals = True
    md.use_rim = False
    md.use_even_offset = False
    md.material_offset = 32  # clamps to the last slot = Outline
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=md.name)


def make_part(name, pieces, pivot, parent=None, hull=0.012):
    """pieces: list of (obj, outline_bool or thickness). Joins them into one
    mesh object called `name` whose origin is at world-space `pivot`."""
    objs = []
    for item in pieces:
        ob, ol = item if isinstance(item, tuple) else (item, True)
        if ol:
            add_hull(ob, hull if ol is True else ol)
        objs.append(ob)
    target = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=target, object=target,
                                       selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
    target.name = name
    target.data.name = name
    pivot = Vector(pivot)
    target.data.transform(Matrix.Translation(-pivot))
    set_parent(target, parent, pivot)
    return target


def empty(name, world_loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.2
    link(e)
    set_parent(e, parent, Vector(world_loc))
    return e


def world_loc_of(ob):
    p = Vector((0, 0, 0))
    while ob is not None:
        p += ob.location
        ob = ob.parent
    return p


def set_parent(ob, parent, world_pivot):
    """All parents are unrotated/unscaled, so local = world - parent world."""
    if parent is None:
        ob.location = world_pivot
    else:
        ob.parent = parent
        ob.matrix_parent_inverse = Matrix.Identity(4)
        ob.location = world_pivot - world_loc_of(parent)


def face_dir(az_deg, el_deg):
    """Direction on a sphere: az 0 = facing camera (-y), + = toward +x."""
    a, e = math.radians(az_deg), math.radians(el_deg)
    return Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))


def eye(c, R, az, el, iris_hex, size, pupil=True, sclera=True, name_prefix=""):
    """Big cartoon eye on a sphere of radius R at centre c. Returns pieces."""
    n = face_dir(az, el)
    out = []
    base = c + n * (R - 0.004)
    if sclera:
        out.append((disc(size, size * 0.55, base, n, mat("EyeWhite", "#ffffff", 0.3), sy=1.12), False))
        base = base + n * size * 0.2
        ir = size * 0.74
    else:
        ir = size
    out.append((disc(ir, ir * 0.6, base + n * 0.004, n, mat(iris_hex[1], iris_hex[0], 0.25), sy=1.1), False))
    if pupil:
        out.append((disc(ir * 0.58, ir * 0.5, base + n * (ir * 0.16 + 0.004), n,
                         mat("EyeBlack", "#1d1410", 0.15), sy=1.1), False))
    up = Vector((0, 0, 1))
    side = n.cross(up).normalized()
    gl = base + n * (ir * 0.3 + 0.004) + up * ir * 0.38 - side * ir * 0.3
    out.append((sphere(ir * 0.26, gl, mat("EyeShine", "#ffffff", 0.2, emit=0.4), seg=12, rings=6), False))
    gl2 = base + n * (ir * 0.3 + 0.002) - up * ir * 0.32 + side * ir * 0.3
    out.append((sphere(ir * 0.12, gl2, mat("EyeShine", "#ffffff", 0.2, emit=0.4), seg=10, rings=5), False))
    return out


def smile(c, R, el, width, tube, material, az=0.0):
    """Smile arc on the sphere surface facing direction az/el."""
    n = face_dir(az, el)
    pos = c + n * (R + tube * 0.2)
    # local frame: x = side, z = up(ish), y = -normal
    side = Vector((math.cos(math.radians(az)), math.sin(math.radians(az)), 0))
    up = n.cross(side).normalized() * -1
    if up.z < 0:
        up = -up
    yaxis = up.cross(side)
    rotm = Matrix((side, yaxis, up)).transposed().to_4x4()
    Rarc = width
    M = Matrix.Translation(pos + up * Rarc * 0.75) @ rotm
    return arc_tube(Rarc, tube, math.radians(-150), math.radians(-30), M, material, seg=14, tseg=8)


# ---------------------------------------------------------------- Reid

def build_reid(root_loc=(-0.62, 0.25, 0.0)):
    S = mat("Skin", "#ffd2b0")
    HAIR = mat("Hair", "#ffd95a", 0.85)
    COAT = mat("Coat", "#d9b07a")
    COATD = mat("CoatTrim", "#b88a52")
    SHIRT = mat("ShirtWhite", "#fff6ea")
    STRIPE = mat("ShirtStripe", "#ff4f4f")
    PANTS = mat("Trousers", "#4f86e8")
    SHOE = mat("Sneaker", "#ff7a59")
    SOLE = mat("SneakerSole", "#ffffff")
    CHEEK = mat("Cheek", "#ff8f9a", 0.9)
    MOUTH = mat("Mouth", "#b5413f", 0.6)
    T = 0.011

    root = empty("Reid", root_loc)
    o = Vector(root_loc)

    # ---- body: torso + stripes + open coat + buttons
    tc = o + Vector((0, 0, 0.455))
    trx, try_, trz = 0.155, 0.125, 0.165
    pcs = [sphere(1.0, tc, SHIRT, scale=(trx, try_, trz), seg=28, rings=14)]
    for dz in (-0.09, -0.045, 0.0, 0.045, 0.09):
        f = math.sqrt(max(0.0, 1 - (dz / trz) ** 2))
        pcs.append((torus(1.0, 0.011, tc + Vector((0, 0, dz)), STRIPE,
                          scale=(trx * f + 0.001, try_ * f + 0.001, 1.0)), False))
    # coat: ellipsoid shell, open at the front, flared hem
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1.0)
    for v in bm.verts:
        z = v.co.z
        flare = 1.0 + max(0.0, -z) * 0.22
        v.co.x *= flare
        v.co.y *= flare
    def _cut(f):  # open front slit along whole meridian strips, hem along a ring
        cm = f.calc_center_median()
        az = math.degrees(math.atan2(cm.x, -cm.y))
        return (abs(az) < 24 and cm.z < 0.8) or cm.z < -0.8
    kill = [f for f in bm.faces if _cut(f)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.transform(bm, matrix=xform_matrix(tc + Vector((0, 0.005, -0.03)), (0, 0, 0),
                                                (trx + 0.018, try_ + 0.02, trz + 0.05)), verts=bm.verts)
    coat = bm_to_obj(bm, "coat", COAT)
    sol = coat.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.01
    sol.offset = 1
    with bpy.context.temp_override(object=coat, active_object=coat):
        bpy.ops.object.modifier_apply(modifier=sol.name)
    pcs.append(coat)
    # pockets
    for sx in (-1, 1):
        pcs.append((rbox((0.06, 0.012, 0.035), tc + Vector((sx * 0.105, -0.13, -0.1)), COATD, bevel=0.006,
                         rot=(0, 0, sx * -0.55)), False))
    # neck
    pcs.append((capsule_ab(tc + Vector((0, 0, 0.12)), tc + Vector((0, 0, 0.18)), 0.055, S), False))
    make_part("Reid_Body", [(p, True) if not isinstance(p, tuple) else p for p in pcs],
              pivot=o + Vector((0, 0, 0.36)), parent=root, hull=T)

    # ---- head (pivot at neck)
    neck = o + Vector((0, 0, 0.585))
    hc = o + Vector((0, 0, 0.78))
    HR = 0.205
    pcs = [sphere(1.0, hc, S, scale=(HR * 1.04, HR * 0.98, HR * 0.97), seg=32, rings=16)]
    for sx in (-1, 1):
        pcs.append(sphere(0.042, hc + Vector((sx * 0.205, 0.0, -0.01)), S, scale=(0.6, 1, 1)))
    pcs += eye(hc, HR * 0.98, -22, -2, ("#3f9bff", "EyeBlue"), 0.052)
    pcs += eye(hc, HR * 0.98, 22, -2, ("#3f9bff", "EyeBlue"), 0.052)
    for az in (-40, 40):
        pcs.append((disc(0.036, 0.012, hc + face_dir(az, -22) * (HR * 0.985), face_dir(az, -22), CHEEK, sy=0.75), False))
    pcs.append((sphere(0.02, hc + face_dir(0, -12) * (HR * 0.99), S), False))
    pcs.append((smile(hc, HR * 0.975, -27, 0.05, 0.0085, MOUTH), False))
    # fluffy hair puffs
    hair = []
    for el, n_az, rad, rr in ((88, 1, 0.0, 0.11), (62, 7, 0.0, 0.095), (35, 10, 0.0, 0.085), (12, 10, 0.0, 0.075)):
        for k in range(n_az):
            az = 360.0 * k / n_az + (18 if el in (35,) else 0)
            azn = ((az + 180) % 360) - 180
            if el < 50 and abs(azn) < 62:
                continue  # keep the face clear
            if el < 20 and abs(azn) < 95:
                continue
            d = face_dir(azn, el)
            hair.append(sphere(rr, hc + Vector((d.x * HR * 1.0, d.y * HR * 0.95, d.z * HR * 0.92)), HAIR,
                               seg=18, rings=10))
    # bangs / fringe tufts over the forehead
    for az, el, rr in ((-34, 48, 0.06), (0, 52, 0.065), (34, 48, 0.06), (-16, 58, 0.06), (16, 58, 0.06)):
        d = face_dir(az, el)
        hair.append(sphere(rr, hc + d * HR * 0.97, HAIR, seg=18, rings=10))
    # one cheeky cowlick
    hair.append(capsule_ab(hc + Vector((0.01, 0.02, HR * 1.05)), hc + Vector((0.05, 0.0, HR * 1.32)), 0.032, HAIR,
                           r1=0.014))
    pcs += [(h, T * 0.8) for h in hair]
    make_part("Reid_Head", [(p, True) if not isinstance(p, tuple) else p for p in pcs],
              pivot=neck, parent=root, hull=T)

    # ---- arms (pivot at shoulder, hanging down)
    def arm(sx, name):
        sh = o + Vector((sx * 0.185, 0.0, 0.565))
        tilt = Matrix.Rotation(sx * math.radians(-13), 4, Vector((0, 1, 0)))
        def P(v):
            return sh + (tilt @ Vector(v))
        pp = [capsule_ab(P((0, 0, -0.005)), P((0, 0, -0.19)), 0.052, COAT, r1=0.056),
              sphere(0.058, P((0, 0, -0.245)), S, scale=(1, 0.9, 1.05)),
              (torus(0.052, 0.012, P((0, 0, -0.2)), COATD, rot=(0, sx * math.radians(-13), 0)), False)]
        # little thumb
        pp.append((sphere(0.022, P((sx * -0.04, -0.03, -0.235)), S), False))
        return make_part(name, [(p, True) if not isinstance(p, tuple) else p for p in pp],
                         pivot=sh, parent=root, hull=T)
    arm(+1, "Reid_ArmPoint")   # screen-right arm (Reid's left), the side facing the AC
    arm(-1, "Reid_ArmBack")

    # ---- legs (pivot at hips)
    for sx, name in ((-1, "Reid_LegL"), (1, "Reid_LegR")):
        hip = o + Vector((sx * 0.072, 0.0, 0.36))
        pp = [capsule_ab(hip, o + Vector((sx * 0.075, 0.0, 0.1)), 0.07, PANTS, r1=0.062),
              rbox((0.11, 0.17, 0.075), o + Vector((sx * 0.078, -0.035, 0.05)), SHOE, bevel=0.035),
              rbox((0.118, 0.178, 0.025), o + Vector((sx * 0.078, -0.035, 0.0125)), SOLE, bevel=0.01),
              (rbox((0.05, 0.012, 0.02), o + Vector((sx * 0.078, -0.12, 0.06)), SOLE, bevel=0.005,
                    rot=(math.radians(-30), 0, 0)), False)]
        make_part(name, [(p, True) if not isinstance(p, tuple) else p for p in pp],
                  pivot=hip, parent=root, hull=T)
    # Note: "L" is screen-left (-x) for both legs/arms naming.
    return root


# ---------------------------------------------------------------- Ruby

def build_ruby(root_loc=(0.5, 0.3, 0.0)):
    FUR = mat("Fur", "#f2b24c")
    FURD = mat("FurDark", "#d9902f")
    CREAM = mat("FurCream", "#fff0cf")
    NOSE = mat("Nose", "#2a1d18", 0.3)
    TONGUE = mat("Tongue", "#ff7f93", 0.6)
    COLLAR = mat("Collar", "#ff5a6e")
    TAG = mat("Tag", "#ffd23f", 0.4)
    MOUTH = mat("Mouth", "#b5413f", 0.6)
    T = 0.012
    root = empty("Ruby", root_loc)
    o = Vector(root_loc)

    # ---- body
    pcs = [sphere(1.0, o + Vector((0, 0.06, 0.29)), FUR, scale=(0.19, 0.21, 0.27), rot=(math.radians(-12), 0, 0)),
           sphere(1.0, o + Vector((0, -0.105, 0.34)), CREAM, scale=(0.125, 0.08, 0.16), rot=(math.radians(-12), 0, 0))]
    for sx in (-1, 1):
        pcs.append(sphere(1.0, o + Vector((sx * 0.135, 0.1, 0.13)), FUR, scale=(0.1, 0.15, 0.13)))
        pcs.append(sphere(1.0, o + Vector((sx * 0.19, -0.05, 0.035)), FUR, scale=(0.06, 0.09, 0.04)))
        pcs.append(capsule_ab(o + Vector((sx * 0.075, -0.115, 0.33)), o + Vector((sx * 0.08, -0.14, 0.06)), 0.047, FUR))
        pcs.append(sphere(1.0, o + Vector((sx * 0.082, -0.175, 0.035)), CREAM, scale=(0.058, 0.075, 0.038)))
        for k in (-1, 0, 1):  # toe lines
            pcs.append((sphere(0.009, o + Vector((sx * 0.082 + k * 0.02, -0.245, 0.04)), FURD, seg=8, rings=4), False))
    # collar + tag
    pcs.append((torus(1.0, 0.016, o + Vector((0, -0.04, 0.5)), COLLAR, scale=(0.115, 0.1, 1.0),
                      rot=(math.radians(-14), 0, 0)), True))
    pcs.append((sphere(0.025, o + Vector((0, -0.15, 0.455)), TAG, scale=(1, 0.4, 1)), True))
    make_part("Ruby_Body", [(p, True) if not isinstance(p, tuple) else p for p in pcs],
              pivot=o + Vector((0, 0, 0.0)), parent=root, hull=T)

    # ---- head (pivot at neck)
    neck = o + Vector((0, -0.04, 0.48))
    hc = o + Vector((0, -0.06, 0.6))
    HR = 0.155
    pcs = [sphere(1.0, hc, FUR, scale=(HR * 1.08, HR, HR * 0.96), seg=32, rings=16)]
    mz = hc + Vector((0, -0.125, -0.045))
    pcs.append(sphere(1.0, mz, CREAM, scale=(0.088, 0.075, 0.062)))
    pcs.append((sphere(1.0, hc + Vector((0, -0.12, 0.03)), CREAM, scale=(0.04, 0.05, 0.07)), False))  # blaze
    pcs.append(sphere(1.0, mz + Vector((0, -0.068, 0.03)), NOSE, scale=(0.034, 0.026, 0.024)))
    pcs.append((sphere(0.008, mz + Vector((-0.01, -0.092, 0.042)), mat("EyeShine", "#ffffff", 0.2, emit=0.4),
                       seg=8, rings=4), False))
    pcs += eye(hc, HR * 0.99, -30, 8, ("#6b3b1f", "EyeBrown"), 0.04, sclera=False)
    pcs += eye(hc, HR * 0.99, 30, 8, ("#6b3b1f", "EyeBrown"), 0.04, sclera=False)
    for az in (-30, 30):  # eyebrow tufts
        n = face_dir(az, 35)
        pcs.append((disc(0.024, 0.012, hc + n * HR * 0.97, n, FURD, sx=1.0, sy=0.45), False))
    # little smile under the nose
    for sx in (-1, 1):
        M = Matrix.Translation(mz + Vector((sx * 0.02, -0.07, -0.012))) @ Matrix.Rotation(math.radians(sx * 20), 4, "Z")
        pcs.append((arc_tube(0.02, 0.0055, math.radians(-170 if sx > 0 else -100), math.radians(-80 if sx > 0 else -10),
                             M, MOUTH, seg=10, tseg=6), False))
    # static ear (screen-left)
    pcs.append(sphere(1.0, hc + Vector((-0.165, 0.01, -0.085)), FURD, scale=(0.055, 0.035, 0.115),
                      rot=(0, math.radians(14), 0)))
    make_part("Ruby_Head", [(p, True) if not isinstance(p, tuple) else p for p in pcs],
              pivot=neck, parent=root, hull=T)
    head = bpy.data.objects["Ruby_Head"]

    # ---- floppy ear (screen-right, pivot at its top), child of head
    ear_top = hc + Vector((0.14, 0.01, 0.02))
    ear = sphere(1.0, ear_top + Vector((0.025, 0, -0.105)), FURD, scale=(0.055, 0.035, 0.115),
                 rot=(0, math.radians(-14), 0))
    make_part("Ruby_Ear", [ear], pivot=ear_top, parent=head, hull=T)

    # ---- tongue (pivot at mouth), child of head
    mouth = mz + Vector((0, -0.045, -0.05))
    tg = sphere(1.0, mouth + Vector((0.0, -0.012, -0.035)), TONGUE, scale=(0.03, 0.014, 0.042),
                rot=(math.radians(15), 0, 0))
    make_part("Ruby_Tongue", [tg], pivot=mouth, parent=head, hull=T * 0.7)

    # ---- tail (pivot at base), sticks out to screen-right
    base = o + Vector((0.1, 0.25, 0.08))
    tl = [capsule_ab(base, base + Vector((0.2, 0.02, 0.13)), 0.04, FUR, r1=0.055),
          sphere(1.0, base + Vector((0.24, 0.02, 0.2)), FUR, scale=(0.06, 0.05, 0.075), rot=(0, math.radians(30), 0)),
          (sphere(1.0, base + Vector((0.27, 0.0, 0.25)), CREAM, scale=(0.035, 0.035, 0.04)), True)]
    make_part("Ruby_Tail", tl, pivot=base, parent=root, hull=T)
    return root


# ---------------------------------------------------------------- caterpillar

def build_caterpillar(root_loc):
    BODY_A = mat("CaterpillarPeriwinkle", "#8f9cff", 0.6)
    BODY_B = mat("CaterpillarTeal", "#4fb8d8", 0.6)
    DOT = mat("CaterpillarDots", "#ffe14d", 0.6)
    FACE = mat("CaterpillarFace", "#bfcbff", 0.6)
    POM = mat("CaterpillarPomPom", "#ff7f66", 0.7)
    CHEEK = mat("Cheek", "#ff8f9a", 0.9)
    MOUTH = mat("Mouth", "#b5413f", 0.6)
    T = 0.006
    root = empty("Caterpillar", root_loc)
    o = Vector(root_loc)
    r = 0.031
    xs = [-0.072, -0.031, 0.010, 0.050, 0.088]
    rs = [0.034, 0.033, 0.031, 0.029, 0.026]
    for i, (x, rr) in enumerate(zip(xs, rs)):
        bc = o + Vector((x, 0, 0))
        c = bc + Vector((0, 0, rr * 0.92))
        M = BODY_A if i % 2 == 0 else BODY_B
        pp = [sphere(rr, c, M, scale=(1.0, 1.0, 0.95), seg=20, rings=10)]
        for az, el in ((-20 + 25 * (i % 2), 30), (40 - 30 * (i % 2), -5), (170, 25)):
            n = face_dir(az, el)
            pp.append((disc(rr * 0.26, rr * 0.12, c + n * rr * 0.97, n, DOT, seg=12), False))
        for sx in (-1, 1):  # tiny feet
            pp.append((sphere(rr * 0.25, bc + Vector((0, sx * rr * 0.55, rr * 0.18)), BODY_B if M is BODY_A else BODY_A,
                              seg=10, rings=5), False))
        make_part(f"Cat_Seg{i + 1}", pp, pivot=bc, parent=root, hull=T)
    # head (faces the camera, turned a little toward -x)
    hb = o + Vector((-0.122, -0.006, 0.0))
    HR = 0.047
    hc = hb + Vector((0, 0, HR * 1.05))
    pp = [sphere(HR, hc, FACE, seg=24, rings=12)]
    pp += eye(hc, HR, -38, 10, ("#1d1410", "EyeBlack"), 0.0115, pupil=False, sclera=False)
    pp += eye(hc, HR, 4, 10, ("#1d1410", "EyeBlack"), 0.0115, pupil=False, sclera=False)
    for az in (-60, 26):
        n = face_dir(az, -12)
        pp.append((disc(0.011, 0.004, hc + n * HR * 0.99, n, CHEEK, sy=0.75), False))
    pp.append((smile(hc, HR * 0.98, -20, 0.012, 0.0028, MOUTH, az=-17), False))
    for sx, ang in ((-1, -22), (1, 22)):
        a = hc + Vector((sx * 0.018, 0.0, HR * 0.85))
        b = a + Vector((sx * 0.018, 0.002, 0.045))
        pp.append(capsule_ab(a, b, 0.0045, BODY_B, seg=10, rings=6))
        pp.append(sphere(0.0125, b + Vector((sx * 0.002, 0, 0.008)), POM, seg=14, rings=8))
    make_part("Cat_Head", pp, pivot=hb, parent=root, hull=T)
    return root


# ---------------------------------------------------------------- AC

AC_DIMS = (1.4, 0.3, 0.48)  # width, depth, height


def build_ac(center, parent_name="AC", scale=1.0, flap_open_deg=0.0, light_on=False):
    """center = world-space centre of the AC body. Returns the AC empty."""
    W, D, H = (v * scale for v in AC_DIMS)
    BODY = mat("ACBody", "#f8fbff", 0.5)
    TRIM = mat("ACTrim", "#e3e6ea", 0.55)
    GRILLE = mat("ACGrille", "#c9d4e2", 0.6)
    SLAT = mat("ACSlat", "#6f7f94", 0.6)
    VENT = mat("ACVent", "#4b5563", 0.8)
    T = 0.012 * scale
    c = Vector(center)
    root = empty(parent_name, c)
    front = c.y - D / 2
    bevel = 0.11 * scale
    pcs = [rbox((W, D, H), c, BODY, bevel=bevel, segs=5),
           (rbox((W * 0.84, 0.02 * scale, 0.02 * scale), Vector((c.x, front + 0.006 * scale, c.z + H * 0.26)), TRIM,
                 bevel=0.008 * scale), False),
           # static lower front panel
           (rbox((W * 0.86, 0.018 * scale, 0.1 * scale), Vector((c.x, front - 0.004 * scale, c.z - H * 0.31)), TRIM,
                 bevel=0.008 * scale, segs=2), False),
           # dark air-outlet slot on the underside (hidden by the closed flap)
           (rbox((W * 0.8, 0.06 * scale, 0.02 * scale), Vector((c.x, front + 0.1 * scale, c.z - H / 2 + 0.009 * scale)),
                 VENT, bevel=0.006 * scale, segs=2), False),
           # little snowflake-ish badge (three crossed bars) on the left
           ]
    for k in range(3):
        pcs.append((rbox((0.06 * scale, 0.01 * scale, 0.011 * scale),
                         Vector((c.x - W * 0.4, front - 0.002 * scale, c.z + H * 0.36)), mat("ACBadge", "#7ec8ff", 0.5),
                         bevel=0.004 * scale, rot=(0, math.radians(60 * k), 0)), False))
    make_part(parent_name + "_Body", pcs, pivot=c, parent=root, hull=T)

    # grille panel: a flat slab on the front, with horizontal slats
    gw, gh = W * 0.80, H * 0.42
    gc = Vector((c.x, front - 0.004 * scale, c.z + H * 0.02))
    gp = [rbox((gw, 0.012 * scale, gh), gc, GRILLE, bevel=0.03 * scale, segs=3)]
    nsl = 6
    for i in range(nsl):
        z = gc.z - gh / 2 + gh * (i + 0.75) / (nsl + 0.5)
        gp.append(rbox((gw * 0.92, 0.012 * scale, gh * 0.085), Vector((gc.x, gc.y - 0.007 * scale, z)), SLAT,
                       bevel=0.005 * scale, segs=2))
    grille = make_part(parent_name + "_Grille", [(p, False) for p in gp], pivot=gc, parent=root, hull=0)
    grille["corners_local"] = [gw, gh]

    # flap / louver: a plate under the unit, hinged along its front edge.
    # Closed = flat against the underside covering the outlet slot.
    # Open = rotation about local X by a NEGATIVE angle (Blender and glTF alike):
    # the back edge swings down so the louver hangs below the unit.
    hinge = Vector((c.x, front + 0.045 * scale, c.z - H / 2 - 0.006 * scale))
    fl = rbox((W * 0.84, 0.1 * scale, 0.014 * scale), hinge + Vector((0, 0.05 * scale, 0)), TRIM,
              bevel=0.006 * scale, segs=2)
    flap = make_part(parent_name + "_Flap", [fl], pivot=hinge, parent=root, hull=T * 0.6)
    flap.rotation_euler.x = math.radians(-flap_open_deg)

    # status light (both present; the game toggles visibility)
    lp = Vector((c.x + W * 0.41, front - 0.014 * scale, c.z - H * 0.31))
    off = make_part(parent_name + "_LightOff",
                    [(disc(0.027 * scale, 0.016 * scale, lp, Vector((0, -1, 0)), mat("ACLightOff", "#8c949e", 0.5)), False)],
                    pivot=lp, parent=root, hull=0)
    on = make_part(parent_name + "_LightOn",
                   [(disc(0.027 * scale, 0.018 * scale, lp + Vector((0, -0.0015 * scale, 0)), Vector((0, -1, 0)),
                          mat("ACLightOn", "#22d84f", 0.4, emit=1.6)), False)],
                   pivot=lp, parent=root, hull=0)
    on.hide_render = not light_on
    off.hide_render = light_on
    return root


# ---------------------------------------------------------------- room

PLANT_POT = Vector((1.62, 0.62, 0.0))
LEAF_TOP = Vector((1.50, 0.5, 0.455))     # top-centre of the big caterpillar leaf


def build_room(with_sky=True):
    WALL = mat("Wall", "#ffe7a0", 0.9)
    WALL2 = mat("WallSide", "#ffd98f", 0.9)
    BASE = mat("Baseboard", "#fff8ec", 0.7)
    FLOORA = mat("FloorWood", "#e9b277", 0.75)
    FLOORB = mat("FloorWoodLight", "#f1c28b", 0.75)
    FRAME = mat("WindowFrame", "#ffffff", 0.6)
    SKY = mat("Sky", "#7fd0ff", 1.0, emit=1.0)
    SUN = mat("Sun", "#ffe34d", 1.0, emit=2.2)
    HILL = mat("Hill", "#8fdc6a", 0.9, emit=0.5)
    CLOUD = mat("Cloud", "#ffffff", 1.0, emit=0.8)
    COUCH = mat("Couch", "#57bfb2", 0.85)
    COUCHD = mat("CouchCushion", "#6fd3c4", 0.85)
    WOOD = mat("WoodLeg", "#a8703f", 0.7)
    POT = mat("Pot", "#ff8c5a", 0.7)
    POTR = mat("PotRim", "#ffa77d", 0.7)
    SOIL = mat("Soil", "#6b4a33", 1.0)
    LEAF = mat("Leaf", "#5ec46b", 0.7)
    LEAFL = mat("LeafLight", "#7fda7c", 0.7)
    STEM = mat("Stem", "#3f9d55", 0.7)
    RUG = mat("Rug", "#ff9fb8", 0.95)
    RUGB = mat("RugBorder", "#ffd2de", 0.95)
    TRUCK = mat("TruckRed", "#ff5444", 0.5)
    TRUCKY = mat("TruckYellow", "#ffcf33", 0.5)
    TIRE = mat("Tire", "#3a3a44", 0.8)
    HUB = mat("Hubcap", "#e8edf2", 0.4)
    GLASS = mat("TruckWindow", "#bfe8ff", 0.2)
    PICF = mat("PictureFrame", "#c98a4b", 0.7)
    PICB = mat("PictureBg", "#fff3d6", 0.9)
    PICH = mat("PictureHeart", "#ff7a8a", 0.8)
    T = 0.016

    room = empty("Room", (0, 0, 0))
    WH = 2.9
    WX = 3.0
    wy = WALL_Y
    # back wall with a window opening
    win = (-2.8, -1.47, 0.53, 1.83)  # x0, x1, z0, z1 (outer frame)
    th = 0.15
    back = rbox((2 * WX + 0.3, th, WH), Vector((0, wy + th / 2, WH / 2)), WALL, bevel=0)
    cutter = rbox((win[1] - win[0], th * 4, win[3] - win[2]), Vector(((win[0] + win[1]) / 2, wy, (win[2] + win[3]) / 2)),
                  WALL, bevel=0)
    bo = back.modifiers.new("hole", "BOOLEAN")
    bo.operation = "DIFFERENCE"
    bo.solver = "EXACT"
    bo.object = cutter
    with bpy.context.temp_override(object=back, active_object=back):
        bpy.ops.object.modifier_apply(modifier=bo.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    walls = [back]
    for sx in (-1, 1):
        walls.append(rbox((th, 5.4, WH), Vector((sx * (WX + th / 2), wy - 2.7 + th, WH / 2)), WALL2, bevel=0))
    make_part("Room_Walls", [(w, False) for w in walls], pivot=(0, 0, 0), parent=room, hull=0)

    ceil = rbox((2 * WX + 0.4, 5.6, 0.1), Vector((0, wy - 2.6, WH + 0.05)), mat("Ceiling", "#fff4dc", 0.9), bevel=0)
    under = rbox((2 * WX, 5.4, 0.02), Vector((0, wy - 2.7, -0.045)), mat("FloorGap", "#b9824f", 0.9), bevel=0)
    make_part("Room_Ceiling", [(ceil, False)], pivot=(0, 0, WH), parent=room, hull=0)
    make_part("Room_FloorBase", [(under, False)], pivot=(0, 0, 0), parent=room, hull=0)

    base = [rbox((2 * WX, 0.03, 0.1), Vector((0, wy - 0.015, 0.05)), BASE, bevel=0.01)]
    for sx in (-1, 1):
        base.append(rbox((0.03, 5.4, 0.1), Vector((sx * (WX - 0.015), wy - 2.7, 0.05)), BASE, bevel=0.01))
    make_part("Room_Baseboard", [(b, False) for b in base], pivot=(0, 0, 0), parent=room, hull=0)

    # floor planks running toward the camera
    planks = []
    n = 12
    pw = 2 * WX / n
    for i in range(n):
        x = -WX + pw * (i + 0.5)
        planks.append(rbox((pw - 0.012, 5.4, 0.04), Vector((x, wy - 2.7, -0.02)), FLOORA if i % 2 else FLOORB,
                           bevel=0.006, segs=1))
    make_part("Room_Floor", [(p, False) for p in planks], pivot=(0, 0, 0), parent=room, hull=0)

    # window frame + mullions + sill
    fx0, fx1, fz0, fz1 = win
    fw = 0.08
    cx = (fx0 + fx1) / 2
    cz = (fz0 + fz1) / 2
    fy = wy - 0.01
    frame = [rbox((fx1 - fx0, 0.08, fw), Vector((cx, fy, fz1 - fw / 2)), FRAME, bevel=0.02),
             rbox((fx1 - fx0, 0.08, fw), Vector((cx, fy, fz0 + fw / 2)), FRAME, bevel=0.02),
             rbox((fw, 0.08, fz1 - fz0), Vector((fx0 + fw / 2, fy, cz)), FRAME, bevel=0.02),
             rbox((fw, 0.08, fz1 - fz0), Vector((fx1 - fw / 2, fy, cz)), FRAME, bevel=0.02),
             rbox((0.05, 0.05, fz1 - fz0), Vector((cx, fy + 0.03, cz)), FRAME, bevel=0.015),
             rbox((fx1 - fx0, 0.05, 0.05), Vector((cx, fy + 0.03, cz + 0.1)), FRAME, bevel=0.015),
             rbox((fx1 - fx0 + 0.16, 0.16, 0.06), Vector((cx, wy - 0.06, fz0 - 0.01)), FRAME, bevel=0.025)]
    make_part("Room_Window", frame, pivot=(cx, wy, cz), parent=room, hull=T * 0.8)

    if with_sky:
        sky = [rbox((3.0, 0.05, 2.4), Vector((cx, wy + 1.2, 1.2)), SKY, bevel=0),
               cyl(0.9, 0.05, Vector((cx - 0.6, wy + 1.1, -0.12)), HILL, rot=(math.radians(90), 0, 0), seg=40),
               cyl(1.1, 0.05, Vector((cx + 0.9, wy + 1.12, -0.3)), HILL, rot=(math.radians(90), 0, 0), seg=40)]
        sun_c = Vector((cx + 0.32, wy + 1.0, fz1 - 0.38))
        sky.append(cyl(0.2, 0.04, sun_c, SUN, rot=(math.radians(90), 0, 0), seg=36))
        for k in range(10):
            a = 2 * math.pi * k / 10
            d = Vector((math.cos(a), 0, math.sin(a)))
            sky.append(rbox((0.1, 0.03, 0.035), sun_c + d * 0.29 + Vector((0, 0.01, 0)), SUN, bevel=0.015,
                            rot=(0, -a, 0)))
        for dx, dz, rr in ((-0.45, 0.05, 0.11), (-0.32, 0.1, 0.14), (-0.18, 0.05, 0.11)):
            sky.append(sphere(rr, Vector((cx + dx, wy + 1.05, fz1 - 0.55 + dz)), CLOUD, scale=(1, 0.3, 0.8)))
        make_part("Room_Sky", [(s, False) for s in sky], pivot=(cx, wy + 1.2, 1.4), parent=room, hull=0)

    # couch (right, against the back wall)
    cxc, cyc = 2.25, wy - 0.42
    cw = 1.35
    couch = [rbox((cw, 0.7, 0.26), Vector((cxc, cyc, 0.25)), COUCH, bevel=0.08),
             rbox((cw, 0.22, 0.6), Vector((cxc, wy - 0.13, 0.52)), COUCH, bevel=0.1),
             rbox((0.2, 0.74, 0.5), Vector((cxc - cw / 2 - 0.02, cyc, 0.33)), COUCH, bevel=0.09),
             rbox((0.2, 0.74, 0.5), Vector((cxc + cw / 2 + 0.02, cyc, 0.33)), COUCH, bevel=0.09)]
    for sx in (-1, 1):
        couch.append(rbox((cw / 2 - 0.04, 0.55, 0.13), Vector((cxc + sx * cw / 4, cyc - 0.06, 0.43)), COUCHD,
                          bevel=0.06))
        couch.append(rbox((cw / 2 - 0.1, 0.16, 0.34), Vector((cxc + sx * cw / 4, wy - 0.3, 0.62)), COUCHD,
                          bevel=0.07, rot=(math.radians(-10), 0, 0)))
        for sy in (-1, 1):
            couch.append(cyl(0.035, 0.12, Vector((cxc + sx * (cw / 2 + 0.02), cyc + sy * 0.28, 0.06)), WOOD, r2=0.025))
    couch.append(rbox((0.32, 0.12, 0.28), Vector((cxc - 0.38, cyc - 0.05, 0.6)), mat("Pillow", "#ffcf5c", 0.9),
                      bevel=0.06, rot=(math.radians(-15), 0, math.radians(8))))
    make_part("Room_Couch", couch, pivot=(cxc, cyc, 0), parent=room, hull=T)

    # potted plant with one big broad leaf for the caterpillar
    pc = PLANT_POT
    plant = [cyl(0.17, 0.3, pc + Vector((0, 0, 0.15)), POT, r2=0.21, bevel=0.02, seg=32),
             cyl(0.225, 0.07, pc + Vector((0, 0, 0.32)), POTR, bevel=0.02, seg=32),
             (cyl(0.19, 0.02, pc + Vector((0, 0, 0.35)), SOIL, seg=24), False)]

    def leaf(stem_from, tip, width, material, curl=0.0, flat_mid=None):
        a, b = Vector(stem_from), Vector(tip)
        if flat_mid is None:
            out = [capsule_ab(a, a + (b - a) * 0.45, 0.012, STEM, seg=10, rings=6)]
        mid = a + (b - a) * 0.62
        L = (b - a).length * 0.62
        if flat_mid is not None:  # horizontal blade centred on flat_mid
            mid = Vector(flat_mid)
            hb = Vector((mid.x - a.x, mid.y - a.y, 0)).normalized()
            L = 0.36
            base = mid - hb * L * 0.5
            out = [capsule_ab(a, base + Vector((0, 0, -0.005)), 0.013, STEM, seg=10, rings=6)]
            b = mid + hb * L * 0.5
            a = base
        d = (b - a).normalized()
        if flat_mid is not None:
            d = Vector((d.x, d.y, 0)).normalized()
        yaw = math.atan2(d.y, d.x)
        pitch = math.asin(max(-1, min(1, d.z)))
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=1.0)
        for v in bm.verts:
            x, y, z = v.co
            # leaf blade: pointy tip, slight central fold
            w = width * (1 - 0.35 * max(0.0, x)) * (1 - 0.2 * max(0.0, -x))
            v.co = Vector((x * L * 0.5, y * w, z * 0.022 + abs(y) * 0.25 * width * curl))
        M = Matrix.Translation(mid) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(-pitch, 4, "Y")
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        out.append(bm_to_obj(bm, "leaf", material))
        # midrib
        out.append((capsule_ab(a + (b - a) * 0.35 + Vector((0, 0, 0.016)), a + (b - a) * 0.88 + Vector((0, 0, 0.012)),
                               0.005, STEM, seg=8, rings=4), False))
        return out

    st = pc + Vector((0, 0, 0.36))
    # the caterpillar leaf: long, broad, nearly horizontal toward the room centre
    blade_mid = LEAF_TOP - Vector((0, 0, 0.011))
    plant += leaf(st + Vector((-0.03, -0.03, 0.02)), blade_mid, 0.17, LEAF, curl=0.3, flat_mid=blade_mid)
    for tip, w, m in (((pc.x + 0.05, pc.y - 0.1, 1.12), 0.12, LEAFL), ((pc.x + 0.38, pc.y + 0.05, 0.95), 0.13, LEAF),
                      ((pc.x - 0.25, pc.y + 0.12, 1.02), 0.12, LEAF), ((pc.x + 0.32, pc.y - 0.2, 0.68), 0.12, LEAFL),
                      ((pc.x - 0.05, pc.y + 0.2, 1.25), 0.11, LEAFL)):
        plant += leaf(st + Vector((0, 0, 0.02)), Vector(tip), w, m, curl=0.8)
    make_part("Room_Plant", plant, pivot=pc, parent=room, hull=T * 0.75)

    # rug
    rc = Vector((-0.05, 0.05, 0.0))
    rug = [cyl(1.0, 0.02, rc + Vector((0, 0, 0.01)), RUGB, seg=48),
           (cyl(0.82, 0.022, rc + Vector((0, 0, 0.012)), RUG, seg=48), False),
           (cyl(0.5, 0.024, rc + Vector((0, 0, 0.013)), RUGB, seg=48), False),
           (cyl(0.36, 0.026, rc + Vector((0, 0, 0.014)), RUG, seg=48), False)]
    rugo = make_part("Room_Rug", rug, pivot=rc, parent=room, hull=0.012)
    rugo.data.transform(Matrix.Diagonal((1.55, 0.95, 1.0, 1.0)))

    # toy truck on the floor, front-left (out of the character band)
    tcn = Vector((-1.4, -0.15, 0.0))
    rotz = math.radians(25)
    Rz = Matrix.Rotation(rotz, 4, "Z")

    def tp(v):
        return tcn + (Rz @ Vector(v))
    truck = [rbox((0.42, 0.22, 0.1), tp((0.0, 0, 0.11)), TRUCKY, bevel=0.03, rot=(0, 0, rotz)),
             rbox((0.17, 0.21, 0.17), tp((-0.14, 0, 0.23)), TRUCK, bevel=0.045, rot=(0, 0, rotz)),
             rbox((0.24, 0.23, 0.1), tp((0.08, 0, 0.21)), TRUCK, bevel=0.03, rot=(0, math.radians(-12), rotz)),
             (rbox((0.12, 0.012, 0.08), tp((-0.14, -0.108, 0.25)), GLASS, bevel=0.02, rot=(0, 0, rotz)), False),
             (rbox((0.012, 0.15, 0.07), tp((-0.226, 0, 0.25)), GLASS, bevel=0.02, rot=(0, 0, rotz)), False)]
    for wx in (-0.13, 0.13):
        for wy_ in (-1, 1):
            p = tp((wx, wy_ * 0.115, 0.06))
            truck.append(cyl(0.06, 0.05, p, TIRE, rot=(math.radians(90), 0, rotz), bevel=0.012, seg=24))
            truck.append((cyl(0.028, 0.054, p, HUB, rot=(math.radians(90), 0, rotz), seg=16), False))
    make_part("Room_Truck", truck, pivot=tcn, parent=room, hull=0.01)

    # framed picture (a heart) above the couch
    pcn = Vector((2.25, wy - 0.02, 1.55))
    pic = [rbox((0.55, 0.04, 0.45), pcn, PICF, bevel=0.03),
           (rbox((0.45, 0.04, 0.35), pcn + Vector((0, -0.006, 0)), PICB, bevel=0.01), False)]
    for sx in (-1, 1):
        pic.append((sphere(0.075, pcn + Vector((sx * 0.055, -0.03, 0.03)), PICH, scale=(1, 0.3, 1)), False))
    pic.append((rbox((0.13, 0.02, 0.13), pcn + Vector((0, -0.03, -0.035)), PICH, bevel=0.02, rot=(0, math.radians(45), 0)),
                False))
    make_part("Room_Picture", pic, pivot=pcn, parent=room, hull=0.01)
    return room


# ---------------------------------------------------------------- scene

AC_CENTER_3D = Vector((0.0, WALL_Y - AC_DIMS[1] / 2, 2.1 + AC_DIMS[2] / 2))


def build_scene(characters=True, ac=True, outlines=True, painterly=False, ac_kwargs=None):
    global OUTLINES, PAINTERLY
    OUTLINES = outlines
    PAINTERLY = painterly
    _MATS.clear()
    clear_scene()
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    build_room()
    if characters:
        build_reid()
        build_ruby()
        build_caterpillar(LEAF_TOP + Vector((0.02, -0.01, 0.0)))
    if ac:
        build_ac(AC_CENTER_3D, **(ac_kwargs or {}))
    return sc


def add_camera(name, loc, look_at, vfov_deg, shift_y=0.0):
    cd = bpy.data.cameras.new(name)
    cd.sensor_fit = "VERTICAL"
    cd.angle_y = math.radians(vfov_deg)
    cd.clip_start = 0.05
    cd.clip_end = 50
    cd.shift_y = shift_y
    co = bpy.data.objects.new(name, cd)
    link(co)
    co.location = Vector(loc)
    d = Vector(look_at) - Vector(loc)
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return co


MAINCAM = dict(loc=(0.0, -4.0, 1.5), look_at=(0.0, 1.0, 1.12), vfov=38.0)


def add_cameras():
    main = add_camera("MainCam", MAINCAM["loc"], MAINCAM["look_at"], MAINCAM["vfov"])
    g = bpy.data.objects["AC_Grille"]
    gc = g.matrix_world.translation
    gw = g["corners_local"][0]
    vfov = 35.0
    hfov_half = math.atan(math.tan(math.radians(vfov / 2)) * 16 / 9)
    dist = (gw / 0.6) / 2 / math.tan(hfov_half)
    close = add_camera("CloseCam", (gc.x, gc.y - dist, gc.z), (gc.x, gc.y, gc.z), vfov)
    sc = bpy.context.scene
    sc.camera = main
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    return main, close


def setup_lighting(engine_preview=True):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    world = bpy.data.worlds.new("World") if not sc.world else sc.world
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = hexcol("#fff1dc")
    bg.inputs["Strength"].default_value = 0.7
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = 2.6
    sun.color = hexcol("#fff0d0")[:3]
    sun.angle = math.radians(8)
    so = bpy.data.objects.new("SunLight", sun)
    link(so)
    # sun from behind-left-above (through the window) toward the camera
    so.rotation_euler = Vector((-0.75, -0.55, -1.0)).to_track_quat("-Z", "Y").to_euler()
    fill = bpy.data.lights.new("Fill", "AREA")
    fill.energy = 260
    fill.size = 4
    fill.color = hexcol("#fff6ea")[:3]
    fo = bpy.data.objects.new("FillLight", fill)
    link(fo)
    fo.location = (0.5, -4.5, 2.6)
    fo.rotation_euler = (Vector((0, 1.0, 0.7)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    for n in ("Room_Ceiling", "Room_Walls"):
        if n in bpy.data.objects:
            bpy.data.objects[n].visible_shadow = False
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.eevee.taa_render_samples = 32
    return so, fo


def render_to(path, cam):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.filepath = path
    sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def export_glb(path):
    # lights are preview-only: hide them from the glb by exporting with
    # export_lights False (default) - cameras on.
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True,
                              export_cameras=True, export_yup=True, export_animations=False,
                              export_texcoords=False, export_lights=False, use_visible=False,
                              export_extras=False)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    os.makedirs(OUT3D, exist_ok=True)
    build_scene()
    main_cam, close_cam = add_cameras()
    # remove helper custom props so they don't leak into extras
    g = bpy.data.objects["AC_Grille"]
    gw, gh = g["corners_local"]
    del g["corners_local"]
    export_glb(os.path.join(OUT3D, "scene.glb"))
    if "--no-preview" not in argv:
        setup_lighting()
        render_to(os.path.join(OUT3D, "preview_main.png"), main_cam)
        render_to(os.path.join(OUT3D, "preview_close.png"), close_cam)
        # light-on / flap-open variant of the close-up for checking the pivots
        bpy.data.objects["AC_LightOn"].hide_render = False
        bpy.data.objects["AC_LightOff"].hide_render = True
        bpy.data.objects["AC_Flap"].rotation_euler.x = math.radians(-30)
        render_to(os.path.join(OUT3D, "preview_close_on.png"), close_cam)
    print("BUILD_3D_DONE")


if __name__ == "__main__":
    main()
