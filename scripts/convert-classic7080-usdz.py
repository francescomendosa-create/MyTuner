"""Convert Classic 70/80 lucido USDZ (Blender USDA) to high-definition GLB.

Preserves 100% of original vertices, face-varying normals, all 171 named parts
(for gameplay rigging: knobs, needle, cursor, rockers, selectors, LEDs) and
all 12 PBR materials in linear color space, with exact ear-clipping for concave
n-gons (fluted/splined knobs, bevelled caps).
"""

import json
import math
import re
import struct
import zipfile
from pathlib import Path
import numpy as np

USDZ_PATH = Path(r'C:\Users\franc\Pictures\MYRADIO\radio\classic 70.80- lucido .usdz')
OUT_GLB = Path('public/img/bg/soggiorno-radio-3d/classic7080-hq.glb')
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def parse_vec3(s: str) -> np.ndarray:
    nums = [float(x) for x in re.findall(r'[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?', s)]
    return np.array(nums[:3], dtype=np.float64)


def rot_xyz_deg(rx: float, ry: float, rz: float) -> np.ndarray:
    ax, ay, az = map(math.radians, (rx, ry, rz))
    Rx = np.array([
        [1.0, 0.0, 0.0],
        [0.0, math.cos(ax), -math.sin(ax)],
        [0.0, math.sin(ax), math.cos(ax)],
    ], dtype=np.float64)
    Ry = np.array([
        [math.cos(ay), 0.0, math.sin(ay)],
        [0.0, 1.0, 0.0],
        [-math.sin(ay), 0.0, math.cos(ay)],
    ], dtype=np.float64)
    Rz = np.array([
        [math.cos(az), -math.sin(az), 0.0],
        [math.sin(az), math.cos(az), 0.0],
        [0.0, 0.0, 1.0],
    ], dtype=np.float64)
    return Rz @ Ry @ Rx


def parse_vec3_array(text: str) -> np.ndarray:
    nums = np.fromstring(text.replace('(', '').replace(')', ''), sep=',', dtype=np.float64)
    return nums.reshape(-1, 3)


def parse_int_array(text: str) -> np.ndarray:
    return np.fromstring(text, sep=',', dtype=np.int32)


def _point_in_tri_2d(px, py, ax, ay, bx, by, cx, cy) -> bool:
    d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by)
    d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy)
    d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay)
    has_neg = (d1 < -1e-11) or (d2 < -1e-11) or (d3 < -1e-11)
    has_pos = (d1 > 1e-11) or (d2 > 1e-11) or (d3 > 1e-11)
    return not (has_neg and has_pos)


def ear_clip_polygon_3d(pts_3d: np.ndarray) -> list[tuple[int, int, int]]:
    """Triangulate a planar 3D polygon (convex or concave) returning local index triples."""
    n = len(pts_3d)
    if n < 3:
        return []
    if n == 3:
        return [(0, 1, 2)]

    # Newell's method for robust polygon normal
    nxt = np.roll(pts_3d, -1, axis=0)
    normal = np.array([
        np.sum((pts_3d[:, 1] - nxt[:, 1]) * (pts_3d[:, 2] + nxt[:, 2])),
        np.sum((pts_3d[:, 2] - nxt[:, 2]) * (pts_3d[:, 0] + nxt[:, 0])),
        np.sum((pts_3d[:, 0] - nxt[:, 0]) * (pts_3d[:, 1] + nxt[:, 1])),
    ], dtype=np.float64)
    nlen = np.linalg.norm(normal)
    if nlen < 1e-12:
        return [(0, i, i + 1) for i in range(1, n - 1)]
    normal /= nlen

    # Build orthonormal 2D basis (u, v) on polygon plane with u x v = normal
    ref = np.array([1.0, 0.0, 0.0]) if abs(normal[0]) < 0.8 else np.array([0.0, 1.0, 0.0])
    u = np.cross(normal, ref)
    u /= np.linalg.norm(u)
    v = np.cross(normal, u)

    rel = pts_3d - pts_3d[0]
    p2 = np.column_stack([rel @ u, rel @ v])

    # Signed area in 2D (>0 means CCW)
    x = p2[:, 0]
    y = p2[:, 1]
    area2 = float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))
    ccw = area2 >= 0.0

    # Check if already strictly convex -> fast fan
    is_convex = True
    for i in range(n):
        a = p2[(i - 1) % n]
        b = p2[i]
        c = p2[(i + 1) % n]
        cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if (ccw and cross < -1e-10) or ((not ccw) and cross > 1e-10):
            is_convex = False
            break
    if is_convex:
        return [(0, i, i + 1) for i in range(1, n - 1)]

    # Ear-clipping for concave polygons (e.g. fluted/splined knobs)
    idx_list = list(range(n))
    tris: list[tuple[int, int, int]] = []
    guard = n * n + 10
    steps = 0
    while len(idx_list) > 3 and steps < guard:
        steps += 1
        m = len(idx_list)
        ear_found = False
        for i in range(m):
            i_prev = idx_list[(i - 1) % m]
            i_curr = idx_list[i]
            i_next = idx_list[(i + 1) % m]
            ax, ay = p2[i_prev]
            bx, by = p2[i_curr]
            cx, cy = p2[i_next]
            cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
            if ccw:
                if cross <= 1e-12:
                    continue
            else:
                if cross >= -1e-12:
                    continue

            # Check no other polygon vertex lies inside triangle (a, b, c)
            inside = False
            for j in idx_list:
                if j == i_prev or j == i_curr or j == i_next:
                    continue
                px, py = p2[j]
                if _point_in_tri_2d(px, py, ax, ay, bx, by, cx, cy):
                    inside = True
                    break
            if not inside:
                tris.append((i_prev, i_curr, i_next))
                idx_list.pop(i)
                ear_found = True
                break

        if not ear_found:
            # Degenerate fallback: clip sharpest valid corner
            best_i = 0
            best_score = -1e18
            for i in range(m):
                i_prev = idx_list[(i - 1) % m]
                i_curr = idx_list[i]
                i_next = idx_list[(i + 1) % m]
                ax, ay = p2[i_prev]
                bx, by = p2[i_curr]
                cx, cy = p2[i_next]
                cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
                score = cross if ccw else -cross
                if score > best_score:
                    best_score = score
                    best_i = i
            i_prev = idx_list[(best_i - 1) % m]
            i_curr = idx_list[best_i]
            i_next = idx_list[(best_i + 1) % m]
            tris.append((i_prev, i_curr, i_next))
            idx_list.pop(best_i)

    if len(idx_list) == 3:
        tris.append((idx_list[0], idx_list[1], idx_list[2]))
    return tris


def main():
    print(f'Reading USDZ: {USDZ_PATH}')
    with zipfile.ZipFile(USDZ_PATH) as z:
        data = z.read('scene.usda').decode('utf-8', errors='replace')

    # 1) Parse all materials from _materials Scope
    materials = []
    mat_id_to_idx = {}
    for m in re.finditer(r'def Material "([^"]+)"[\s\S]*?def Shader "Principled_BSDF"\s*\{([\s\S]*?)\}', data):
        mat_id = m.group(1)
        block = m.group(0)
        shader = m.group(2)
        dn_m = re.search(r'blender:data_name\s*=\s*"([^"]+)"', block)
        mat_name = dn_m.group(1) if dn_m else mat_id

        def fval(key, default):
            mm = re.search(rf'float\s+inputs:{key}\s*=\s*([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)', shader)
            return float(mm.group(1)) if mm else default

        c_m = re.search(r'color3f\s+inputs:diffuseColor\s*=\s*\(([^)]+)\)', shader)
        rgb = parse_vec3(c_m.group(1)) if c_m else np.array([0.5, 0.5, 0.5])
        metallic = fval('metallic', 0.0)
        roughness = fval('roughness', 0.5)
        opacity = fval('opacity', 1.0)
        clearcoat = fval('clearcoat', 0.0)
        clearcoat_r = fval('clearcoatRoughness', 0.03)

        gmat = {
            'name': mat_name,
            'pbrMetallicRoughness': {
                'baseColorFactor': [float(rgb[0]), float(rgb[1]), float(rgb[2]), float(opacity)],
                'metallicFactor': float(metallic),
                'roughnessFactor': float(roughness),
            },
            'doubleSided': True,
        }
        if opacity < 0.999:
            gmat['alphaMode'] = 'BLEND'
        if clearcoat > 0.001:
            gmat['extensions'] = {
                'KHR_materials_clearcoat': {
                    'clearcoatFactor': float(clearcoat),
                    'clearcoatRoughnessFactor': float(clearcoat_r),
                }
            }
        mat_id_to_idx[mat_id] = len(materials)
        materials.append(gmat)

    print(f'Parsed {len(materials)} PBR materials.')

    # 2) Parse all Mesh parts inside WORLD (preserve WORLD coordinates = exact match with vintage60-hq.glb)
    world_start = data.find('def SkelRoot "WORLD"')
    mat_start = data.find('def Scope "_materials"')
    world_txt = data[world_start:mat_start]
    blocks = re.split(r'\n        def Xform "', world_txt)[1:]

    chunks = []
    views = []
    accessors = []
    meshes = []
    nodes = []
    offset = 0

    def add_view(raw: bytes, target=None, stride=None):
        nonlocal offset
        pad = (-len(raw)) % 4
        padded = raw + (b'\x00' * pad)
        idx = len(views)
        bv = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(raw)}
        if target is not None:
            bv['target'] = target
        if stride is not None:
            bv['byteStride'] = stride
        views.append(bv)
        chunks.append(padded)
        offset += len(padded)
        return idx

    total_tris = 0
    total_verts = 0
    concave_count = 0

    for b in blocks:
        mesh_pos = b.find('def Mesh ')
        if mesh_pos == -1:
            continue
        xf_txt = b[:mesh_pos]
        mesh_txt = b[mesh_pos:]

        m_dn = re.search(r'displayName\s*=\s*"([^"]+)"', mesh_txt)
        m_mn = re.search(r'def Mesh "([^"]+)"', mesh_txt)
        name = m_dn.group(1) if m_dn else (m_mn.group(1) if m_mn else f'Part_{len(meshes)}')

        m_t = re.search(r'xformOp:translate\s*=\s*\(([^)]+)\)', xf_txt)
        m_r = re.search(r'xformOp:rotateXYZ\s*=\s*\(([^)]+)\)', xf_txt)
        m_s = re.search(r'xformOp:scale\s*=\s*\(([^)]+)\)', xf_txt)
        t = parse_vec3(m_t.group(1)) if m_t else np.zeros(3)
        r = parse_vec3(m_r.group(1)) if m_r else np.zeros(3)
        s = parse_vec3(m_s.group(1)) if m_s else np.ones(3)
        R = rot_xyz_deg(*r)
        # Normal matrix = inverse transpose of (R @ diag(s)) = R @ diag(1/s)
        inv_s = np.where(np.abs(s) > 1e-9, 1.0 / s, 1.0)

        m_mat = re.search(r'rel material:binding\s*=\s*</Asset/_materials/([^>]+)>', mesh_txt)
        mat_idx = mat_id_to_idx.get(m_mat.group(1), 0) if m_mat else 0

        m_pts = re.search(r'point3f\[\]\s+points\s*=\s*\[([^\]]+)\]', mesh_txt)
        m_nrm = re.search(r'normal3f\[\]\s+normals\s*=\s*\[([^\]]+)\]', mesh_txt)
        m_fvc = re.search(r'int\[\]\s+faceVertexCounts\s*=\s*\[([^\]]+)\]', mesh_txt)
        m_fvi = re.search(r'int\[\]\s+faceVertexIndices\s*=\s*\[([^\]]+)\]', mesh_txt)
        if not (m_pts and m_nrm and m_fvc and m_fvi):
            continue

        pts_local = parse_vec3_array(m_pts.group(1))
        nrm_local = parse_vec3_array(m_nrm.group(1))
        fvc = parse_int_array(m_fvc.group(1))
        fvi = parse_int_array(m_fvi.group(1))

        # Transform vertices & normals into WORLD space
        pts_w = (pts_local * s) @ R.T + t
        nrm_w = (nrm_local * inv_s) @ R.T
        nlen = np.linalg.norm(nrm_w, axis=1, keepdims=True)
        nlen[nlen < 1e-9] = 1.0
        nrm_w = nrm_w / nlen

        # Build deduplicated vertex/normal pairs (faceVarying normals -> exact sharp/smooth edges!)
        # Each corner k in [0..len(fvi)-1] has position fvi[k] and normal k
        tri_corners = []
        cursor = 0
        for count in fvc:
            c = int(count)
            if c == 3:
                tri_corners.append((cursor, cursor + 1, cursor + 2))
            elif c == 4:
                # Check concavity / best diagonal
                face_pts = pts_w[fvi[cursor:cursor + 4]]
                local_tris = ear_clip_polygon_3d(face_pts)
                for a, bb, cc in local_tris:
                    tri_corners.append((cursor + a, cursor + bb, cursor + cc))
            elif c > 4:
                concave_count += 1
                face_pts = pts_w[fvi[cursor:cursor + c]]
                local_tris = ear_clip_polygon_3d(face_pts)
                for a, bb, cc in local_tris:
                    tri_corners.append((cursor + a, cursor + bb, cursor + cc))
            cursor += c

        if not tri_corners:
            continue

        tri_arr = np.asarray(tri_corners, dtype=np.int32).reshape(-1)
        # Quantize normals to 1e-4 for exact dedup while keeping sharp edges intact
        c_pos = pts_w[fvi[tri_arr]].astype(np.float32)
        c_nrm = nrm_w[tri_arr].astype(np.float32)

        # Dedup by (vertex_index, quantized_normal)
        nq = np.round(c_nrm * 2000.0).astype(np.int16)
        keys = np.empty(len(tri_arr), dtype=[('v', 'i4'), ('nx', 'i2'), ('ny', 'i2'), ('nz', 'i2')])
        keys['v'] = fvi[tri_arr]
        keys['nx'] = nq[:, 0]
        keys['ny'] = nq[:, 1]
        keys['nz'] = nq[:, 2]
        _, first, inv = np.unique(keys, return_index=True, return_inverse=True)

        out_pos = np.ascontiguousarray(c_pos[first], dtype=np.float32)
        out_nrm = np.ascontiguousarray(c_nrm[first], dtype=np.float32)
        if len(out_pos) < 65535:
            out_idx = np.ascontiguousarray(inv, dtype=np.uint16)
            idx_comp = 5123
        else:
            out_idx = np.ascontiguousarray(inv, dtype=np.uint32)
            idx_comp = 5125

        bv_p = add_view(out_pos.tobytes(), target=34962, stride=12)
        bv_n = add_view(out_nrm.tobytes(), target=34962, stride=12)
        bv_i = add_view(out_idx.tobytes(), target=34963)

        a_pos = len(accessors)
        accessors.append({
            'bufferView': bv_p,
            'componentType': 5126,
            'count': len(out_pos),
            'type': 'VEC3',
            'min': [float(out_pos[:, 0].min()), float(out_pos[:, 1].min()), float(out_pos[:, 2].min())],
            'max': [float(out_pos[:, 0].max()), float(out_pos[:, 1].max()), float(out_pos[:, 2].max())],
        })
        a_nrm = len(accessors)
        accessors.append({
            'bufferView': bv_n,
            'componentType': 5126,
            'count': len(out_nrm),
            'type': 'VEC3',
        })
        a_idx = len(accessors)
        accessors.append({
            'bufferView': bv_i,
            'componentType': idx_comp,
            'count': len(out_idx),
            'type': 'SCALAR',
        })

        mesh_idx = len(meshes)
        meshes.append({
            'name': name,
            'primitives': [{
                'attributes': {'POSITION': a_pos, 'NORMAL': a_nrm},
                'indices': a_idx,
                'material': mat_idx,
            }],
        })
        nodes.append({'name': name, 'mesh': mesh_idx})

        total_tris += len(tri_corners)
        total_verts += len(out_pos)

    root_node_idx = len(nodes)
    nodes.append({
        'name': 'Classic7080',
        'children': list(range(root_node_idx)),
    })

    bin_data = b''.join(chunks)
    gltf = {
        'asset': {'version': '2.0', 'generator': 'mytuner-classic7080-hq-converter'},
        'scene': 0,
        'scenes': [{'nodes': [root_node_idx]}],
        'nodes': nodes,
        'meshes': meshes,
        'materials': materials,
        'buffers': [{'byteLength': len(bin_data)}],
        'bufferViews': views,
        'accessors': accessors,
    }
    if any('extensions' in m for m in materials):
        gltf['extensionsUsed'] = ['KHR_materials_clearcoat']

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    json_pad = (-len(json_bytes)) % 4
    json_chunk = json_bytes + (b' ' * json_pad)

    total_len = 12 + 8 + len(json_chunk) + 8 + len(bin_data)
    with open(OUT_GLB, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total_len))
        f.write(struct.pack('<I4s', len(json_chunk), b'JSON'))
        f.write(json_chunk)
        f.write(struct.pack('<I4s', len(bin_data), b'BIN\x00'))
        f.write(bin_data)

    print(
        f'Exported HQ GLB: {OUT_GLB} ({OUT_GLB.stat().st_size / 1e6:.2f} MB) | '
        f'{len(meshes)} parts, {total_verts:,} verts, {total_tris:,} tris (n-gons ear-clipped: {concave_count})'
    )


if __name__ == '__main__':
    main()
