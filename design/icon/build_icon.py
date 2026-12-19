"""App-Symbol: drei gestapelte Foto-Abzüge auf tannengrünem Grund.
Aufruf: /Applications/Blender.app/Contents/MacOS/Blender -b -P design/icon/build_icon.py
"""
import bpy, bmesh, math, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))


def lin(hex_):
    def f(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(hex_[i:i + 2], 16)) for i in (0, 2, 4)) + (1,)


def material(name, hex_, rough=0.75):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(hex_)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.2
    return m


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def slab(name, pts, depth, mat, parent=None, z=0.0, bevel=0.0):
    """Extrudiert ein 2D-Polygon zu einer flachen Platte."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, y, 0)) for x, y in pts]
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in (e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)):
        v.co.z += depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location.z = z
    ob.parent = parent
    if bevel:
        mod = ob.modifiers.new("Fase", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = "ANGLE"
    return ob


def rounded(w, h, r, n=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                       (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def tile(name, x, y, z, w, h, angle, sky, motif):
    root = link(bpy.data.objects.new(name, None))
    root.location = (x, y, z)
    root.rotation_euler.z = math.radians(angle)
    slab(name + "_papier", rounded(w, h, 0.28), 0.30, PAPIER, root, 0, 0.06)
    b = 0.22
    iw, ih = w - 2 * b, h - 2 * b
    slab(name + "_bild", rounded(iw, ih, 0.12), 0.04, sky, root, 0.30)
    motif(name, root, iw, ih)


def berge(name, root, w, h):
    l, r, u = -w / 2, w / 2, -h / 2
    slab(name + "_hinten", [(l, u + 0.05), (r, u + 0.05), (r, u + h * 0.36), (r - w * 0.3, u + h * 0.52), (l + w * 0.14, u + h * 0.16), (l, u + h * 0.2)], 0.05, WALD_HELL, root, 0.34, 0.015)
    slab(name + "_vorn", [(l, u + 0.02), (r - w * 0.12, u + 0.02), (l + w * 0.34, u + h * 0.40), (l, u + h * 0.24)], 0.05, WALD, root, 0.39, 0.015)
    slab(name + "_sonne", circle(l + w * 0.34, u + h * 0.72, w * 0.14), 0.09, SONNE, root, 0.34, 0.03)


def meer(name, root, w, h):
    l, r, u = -w / 2, w / 2, -h / 2
    slab(name + "_sonne", circle(w * 0.14, u + h * 0.46, h * 0.24), 0.07, CREME, root, 0.34, 0.02)
    slab(name + "_wasser", [(l, u), (r, u), (r, u + h * 0.42), (l, u + h * 0.42)], 0.07, MEER, root, 0.38, 0.015)


def huegel(name, root, w, h):
    l, r, u = -w / 2, w / 2, -h / 2
    pts = [(l, u), (r, u)]
    for i in range(25):
        x = r - w * i / 24
        pts.append((x, u + h * (0.34 + 0.2 * math.sin(math.pi * (i / 24) * 1.3 + 0.2))))
    slab(name + "_duene", pts, 0.06, OCKER, root, 0.34, 0.015)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
GRUND = material("grund", "1d5a49", 0.9)
PAPIER = material("papier", "f7f5f0", 0.6)
HIMMEL = material("himmel", "bfd9d0")
WALD = material("wald", "24493c")
WALD_HELL = material("wald_hell", "5d8c74")
SONNE = material("sonne", "f0b442", 0.6)
KORALLE = material("koralle", "e0714f")
CREME = material("creme", "fbe3b8")
MEER = material("meer", "2f6f7a")
SAND = material("sand", "f2d9a6")
OCKER = material("ocker", "c98a3c")

slab("grund", [(-12, -12), (12, -12), (12, 12), (-12, 12)], 0.2, GRUND, z=-0.2)
# Hochformat links, Querformat oben rechts, Quadrat unten rechts
tile("hoch", -1.52, 0.02, 0.10, 3.5, 6.0, 3.0, HIMMEL, berge)
tile("quer", 1.62, 1.55, 0.55, 3.5, 2.75, -4.0, KORALLE, meer)
tile("quadrat", 1.55, -1.48, 0.32, 3.05, 3.05, 2.5, SAND, huegel)

cam = bpy.data.cameras.new("kamera")
cam.lens = 135
co = link(bpy.data.objects.new("kamera", cam))
tilt = math.radians(9)
scene.camera = co

sun = bpy.data.lights.new("sonne", "SUN")
sun.energy = 2.6
sun.angle = math.radians(28)
so = link(bpy.data.objects.new("sonne", sun))
so.rotation_euler = (math.radians(-38), math.radians(-34), 0)
area = bpy.data.lights.new("fuell", "AREA")
area.energy = 160
area.size = 9
ao = link(bpy.data.objects.new("fuell", area))
ao.location = (3, -5, 7)
ao.rotation_euler = (math.radians(32), math.radians(20), 0)

world = bpy.data.worlds.new("welt")
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.9, 0.92, 0.95, 1)
bg.inputs["Strength"].default_value = 0.45
scene.world = world

scene.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as e:
    print("GPU nicht nutzbar:", e)
scene.cycles.samples = 160
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x = scene.render.resolution_y = 1024
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"


def render(name, breite):
    dist = breite * cam.lens / cam.sensor_width
    co.location = Vector((0, -math.sin(tilt) * dist, math.cos(tilt) * dist))
    co.rotation_euler = (tilt, 0, 0)
    scene.render.filepath = os.path.join(HERE, name)
    bpy.ops.render.render(write_still=True)


render("icon-maskable-1024.png", 10.6)  # Sicherheitszone für maskierbare Symbole
render("icon-1024.png", 8.3)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "icon.blend"))
