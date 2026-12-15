"""Mr. Reid's Mysteries - art-style prototype: "hybrid" painted backgrounds.

Renders the same living room as build_3d.py (no characters, caterpillar or AC)
with Eevee + Freestyle line art so it reads as a storybook illustration, plus
the AC alone on a transparent background cropped to the 2D stage slot.

  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python prototypes/art-styles/blender/render_hybrid.py

Outputs (assets/hybrid/):
  room.png     1920x1080  background
  ac.png       1120x440   AC (2x of stage rect x 680-1240, y 170-390), light off, flap closed
  ac_on.png    1120x440   same framing, light green, flap open 30 deg

2D stage layout targets (px, origin top-left, 1920x1080) are asserted below
by projecting 3D landmarks through the camera.
"""
import math
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_3d as B  # noqa: E402

OUT = os.path.join(B.ART, "assets", "hybrid")
W, H = 1920, 1080
AC_RECT = (680, 170, 1240, 390)  # x0, y0, x1, y1 in stage px
LINE_HEX = "#4a3428"

# Camera: low, nearly frontal, no pitch (so the wall/floor line is level);
# lens shift puts the horizon above centre so the floor reads as a floor.
CAM_LOC = Vector((0.0, -4.0, 1.0))
FOCAL_PX = 1800.0          # => 300 px per metre at the back wall (6 m away)
HORIZON_PX = 420.0


def make_camera():
    cd = bpy.data.cameras.new("HybridCam")
    cd.sensor_fit = "HORIZONTAL"
    cd.sensor_width = 36.0
    cd.lens = FOCAL_PX / W * 36.0
    cd.shift_y = -(540.0 - HORIZON_PX) / W  # negative shift = frame down = horizon above centre
    cd.clip_start = 0.1
    cd.clip_end = 60
    co = bpy.data.objects.new("HybridCam", cd)
    B.link(co)
    co.location = CAM_LOC
    co.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.scene.camera = co
    return co


def px(cam, p):
    sc = bpy.context.scene
    v = world_to_camera_view(sc, cam, Vector(p))
    return (v.x * W, (1 - v.y) * H)


def proj_bbox(cam, objs):
    dg = bpy.context.evaluated_depsgraph_get()
    xs, ys = [], []
    for ob in objs:
        if ob.type != "MESH" or ob.hide_render:
            continue
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        for v in me.vertices:
            x, y = px(cam, mw @ v.co)
            xs.append(x)
            ys.append(y)
        ev.to_mesh_clear()
    return min(xs), min(ys), max(xs), max(ys)


def setup_render(res_x, res_y, line_px):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = res_x, res_y
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.eevee.taa_render_samples = 64
    sc.eevee.use_raytracing = True
    sc.eevee.use_shadows = True
    sc.eevee.fast_gi_method = "GLOBAL_ILLUMINATION"
    sc.eevee.use_fast_gi = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    # Freestyle line art
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    sc.render.line_thickness = 1.0
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(128)
    fs.use_smoothness = True
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("Lines")
    ls.select_by_visibility = True
    ls.visibility = "VISIBLE"
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_material_boundary = True
    ls.select_external_contour = True
    style = ls.linestyle
    style.color = B.hexcol(LINE_HEX)[:3]
    style.thickness = line_px
    style.thickness_position = "CENTER"
    style.caps = "ROUND"
    style.chaining = "PLAIN"
    if not any(m.type == "PERLIN_NOISE_1D" for m in style.geometry_modifiers):
        m = style.geometry_modifiers.new("wobble", "PERLIN_NOISE_1D")
        m.frequency = 12.0
        m.amplitude = 0.7 * line_px / 2.2
        m.octaves = 2
        t = style.thickness_modifiers.new("taper", "ALONG_STROKE")
        t.blend = "MULTIPLY"
        t.mapping = "CURVE"
        cm = t.curve
        pts = cm.curves[0].points
        pts[0].location = (0.0, 0.55)
        pts[1].location = (1.0, 0.55)
        pts.new(0.5, 1.0)
        cm.update()
    else:
        for m in style.geometry_modifiers:
            if m.type == "PERLIN_NOISE_1D":
                m.amplitude = 0.7 * line_px / 2.2


def setup_lights():
    sc = bpy.context.scene
    world = bpy.data.worlds.new("World")
    sc.world = world
    bg = world.node_tree.nodes.get("Background") if world.node_tree else None
    if bg is None:
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = B.hexcol("#ffe9c9")
    bg.inputs["Strength"].default_value = 0.5
    # warm sun streaming in through the left window toward the room
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = 7.0
    sun.color = B.hexcol("#ffe2a8")[:3]
    sun.angle = math.radians(6)  # soft shadow edges
    so = bpy.data.objects.new("SunLight", sun)
    B.link(so)
    so.rotation_euler = Vector((0.55, -0.75, -0.62)).to_track_quat("-Z", "Y").to_euler()
    # soft fill from the camera side (big area light = gentle shading)
    fill = bpy.data.lights.new("Fill", "AREA")
    fill.energy = 320
    fill.size = 6
    fill.color = B.hexcol("#fff3e4")[:3]
    fo = bpy.data.objects.new("FillLight", fill)
    B.link(fo)
    fo.location = (0.0, -3.2, 2.6)
    fo.rotation_euler = (Vector((0, 1.5, 0.6)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    # warm bounce from the floor
    bounce = bpy.data.lights.new("Bounce", "AREA")
    bounce.energy = 120
    bounce.size = 5
    bounce.color = B.hexcol("#ffcf9a")[:3]
    bo = bpy.data.objects.new("BounceLight", bounce)
    B.link(bo)
    bo.location = (0.0, 0.0, 0.05)
    bo.rotation_euler = (math.radians(180), 0, 0)
    # the sky backdrop must not block the sun: light only enters via the window
    bpy.data.objects["Room_Sky"].visible_shadow = False


def report_layout(cam):
    bpy.context.view_layer.update()
    print("== layout check (px)")
    checks = {
        "floor line @ wall x=0 (target y=720)": (0, B.WALL_Y, 0),
        "window outer top-left (target 120,170)": (-2.8, B.WALL_Y, 1.83),
        "window outer bottom-right (target 520,560)": (-1.47, B.WALL_Y, 0.53),
        "caterpillar leaf top (target 1560,640)": tuple(B.LEAF_TOP),
    }
    for k, p in checks.items():
        if p is None:
            continue
        x, y = px(cam, p)
        print(f"  {k}: ({x:.1f}, {y:.1f})")
    for n in ("Room_Couch", "Room_Plant", "Room_Window", "Room_Picture", "Room_Truck", "Room_Rug"):
        ob = bpy.data.objects[n]
        print(f"  bbox {n}: " + ", ".join(f"{v:.0f}" for v in proj_bbox(cam, [ob])))


def fit_ac(cam):
    """Place/scale the AC so its projected bbox (closed AND 30deg-open flap)
    fills AC_RECT. Returns (center, scale)."""
    x0, y0, x1, y1 = AC_RECT
    s = 1.3
    zc = 1.45
    xc = 0.0
    for it in range(6):
        for o in [o for o in bpy.data.objects if o.name.startswith("AC")]:
            bpy.data.objects.remove(o, do_unlink=True)
        D = B.AC_DIMS[1] * s
        center = Vector((xc, B.WALL_Y - D / 2, zc))
        B.build_ac(center, scale=s)
        objs = [o for o in bpy.data.objects if o.name.startswith("AC")]
        flap = bpy.data.objects["AC_Flap"]
        bb0 = proj_bbox(cam, objs)
        flap.rotation_euler.x = math.radians(-30)
        bb1 = proj_bbox(cam, objs)
        flap.rotation_euler.x = 0
        bb = (min(bb0[0], bb1[0]), min(bb0[1], bb1[1]), max(bb0[2], bb1[2]), max(bb0[3], bb1[3]))
        w = bb[2] - bb[0]
        h = bb[3] - bb[1]
        print(f"  fit iter {it}: scale={s:.4f} centre=({xc:.3f},{zc:.3f}) bbox={[round(v, 1) for v in bb]} w={w:.1f} h={h:.1f}")
        # uniform scale limited by whichever dimension is tighter (keep 1px margin)
        k = min((x1 - x0 - 2) / w, (y1 - y0 - 2) / h)
        if abs(k - 1) < 0.002 and abs((bb[1] + bb[3]) / 2 - (y0 + y1) / 2) < 0.5:
            break
        s *= k
        # recentre vertically: px offset -> metres at the AC depth
        dy_px = (bb[1] + bb[3]) / 2 - (y0 + y1) / 2
        depth = (center.y - cam.location.y)
        zc += dy_px * depth / FOCAL_PX
    return center, s, bb0, bb1


def render(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    B.build_scene(characters=False, ac=False, outlines=False, painterly=True)
    cam = make_camera()
    setup_lights()
    report_layout(cam)

    # ---- room
    setup_render(W, H, line_px=2.2)
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.render.use_border = False
    render(os.path.join(OUT, "room.png"))

    # ---- AC alone, transparent, 2x, cropped to the stage rect
    center, s, bb0, bb1 = fit_ac(cam)
    print(f"== AC hybrid placement: centre={tuple(round(v, 4) for v in center)} scale={s:.4f}")
    print(f"   closed bbox px={[round(v, 1) for v in bb0]}  open bbox px={[round(v, 1) for v in bb1]}")
    room_objs = [o for o in bpy.data.objects if o.name.startswith("Room")]
    for o in room_objs:
        o.hide_render = True
    setup_render(W * 2, H * 2, line_px=4.4)
    sc.render.film_transparent = True
    x0, y0, x1, y1 = AC_RECT
    sc.render.use_border = True
    sc.render.use_crop_to_border = True
    sc.render.border_min_x = x0 / W
    sc.render.border_max_x = x1 / W
    sc.render.border_min_y = 1 - y1 / H
    sc.render.border_max_y = 1 - y0 / H
    bpy.data.objects["AC_LightOn"].hide_render = True
    bpy.data.objects["AC_LightOff"].hide_render = False
    bpy.data.objects["AC_Flap"].rotation_euler.x = 0
    render(os.path.join(OUT, "ac.png"))
    bpy.data.objects["AC_LightOn"].hide_render = False
    bpy.data.objects["AC_LightOff"].hide_render = True
    bpy.data.objects["AC_Flap"].rotation_euler.x = math.radians(-30)
    render(os.path.join(OUT, "ac_on.png"))
    for n in ("ac.png", "ac_on.png", "room.png"):
        img = bpy.data.images.load(os.path.join(OUT, n))
        print(f"   {n}: {img.size[0]}x{img.size[1]}")
    print("RENDER_HYBRID_DONE")


if __name__ == "__main__":
    main()
