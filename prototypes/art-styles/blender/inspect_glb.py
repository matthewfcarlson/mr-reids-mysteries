"""Standard-library GLB inspector: prints the node hierarchy, camera world
transforms/FOVs, Outline material flags and AC_Grille world corners.
Usage: python3 inspect_glb.py path/to/scene.glb"""
import json, struct, sys, math

def mmul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]

def node_matrix(n):
    if "matrix" in n:
        m = n["matrix"]
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get("translation", [0, 0, 0]); q = n.get("rotation", [0, 0, 0, 1]); s = n.get("scale", [1, 1, 1])
    x, y, z, w = q
    R = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[R[r][0] * s[0], R[r][1] * s[1], R[r][2] * s[2], t[r]] for r in range(3)] + [[0, 0, 0, 1]]

def apply(m, p):
    return [sum(m[r][c] * (p[c] if c < 3 else 1) for c in range(4)) for r in range(3)]

def main(path):
    data = open(path, "rb").read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20:20 + jlen])
    nodes = g["nodes"]
    parent = {}
    for i, n in enumerate(nodes):
        for c in n.get("children", []):
            parent[c] = i
    world = {}
    def W(i):
        if i not in world:
            m = node_matrix(nodes[i])
            world[i] = mmul(W(parent[i]), m) if i in parent else m
        return world[i]
    def tree(i, d=0):
        n = nodes[i]
        kind = "mesh" if "mesh" in n else ("camera" if "camera" in n else "empty")
        print("  " * d + f"{n.get('name')} [{kind}] t={[round(v, 3) for v in n.get('translation', [0, 0, 0])]}")
        for c in n.get("children", []):
            tree(c, d + 1)
    roots = g["scenes"][0]["nodes"]
    print("== hierarchy")
    for r in roots:
        tree(r)
    print("== materials")
    for m in g["materials"]:
        if m["name"] == "Outline":
            print("Outline:", m)
    used = set()
    for me in g["meshes"]:
        for p in me["primitives"]:
            used.add(g["materials"][p["material"]]["name"])
    print("material count", len(g["materials"]), "Outline used:", "Outline" in used)
    print("== cameras")
    for i, n in enumerate(nodes):
        if "camera" in n:
            cam = g["cameras"][n["camera"]]
            m = W(i)
            pos = [m[r][3] for r in range(3)]
            fwd = [-m[r][2] for r in range(3)]
            up = [m[r][1] for r in range(3)]
            p = cam["perspective"]
            print(n["name"], "pos", [round(v, 4) for v in pos], "forward(-Z)", [round(v, 4) for v in fwd],
                  "up", [round(v, 4) for v in up], "yfov_deg", round(math.degrees(p["yfov"]), 3),
                  "aspect", p.get("aspectRatio"), "znear", p.get("znear"), "zfar", p.get("zfar"))
            print("   world matrix rows:", [[round(v, 4) for v in row] for row in m])
    print("== AC_Grille")
    for i, n in enumerate(nodes):
        if n.get("name") == "AC_Grille":
            mn = [1e9] * 3; mx = [-1e9] * 3
            for p in g["meshes"][n["mesh"]]["primitives"]:
                a = g["accessors"][p["attributes"]["POSITION"]]
                mn = [min(x, y) for x, y in zip(mn, a["min"])]; mx = [max(x, y) for x, y in zip(mx, a["max"])]
            m = W(i)
            zf = mx[2]
            for lab, (x, y) in (("top-left", (mn[0], mx[1])), ("top-right", (mx[0], mx[1])),
                                ("bottom-right", (mx[0], mn[1])), ("bottom-left", (mn[0], mn[1]))):
                print(lab, [round(v, 4) for v in apply(m, [x, y, zf])])
            print("panel local bounds", [round(v, 4) for v in mn], [round(v, 4) for v in mx])
    no_outline = [n["name"] for n in nodes if "mesh" in n and not any(
        g["materials"][p["material"]]["name"] == "Outline" for p in g["meshes"][n["mesh"]]["primitives"])]
    print("== mesh nodes without an Outline primitive:", no_outline)
    print("== extensionsUsed:", g.get("extensionsUsed"), "extensionsRequired:", g.get("extensionsRequired"))
    print("== mesh node count", sum(1 for n in nodes if "mesh" in n), "nodes", len(nodes))

main(sys.argv[1])
