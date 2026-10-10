#!/usr/bin/env python3
"""Remove redundant LOWER HINGE / BACK-COVER GOLD HARDWARE from an actual GLB.

This is an offline asset repair, not a runtime visibility trick or transform.
The authored textures, normals, UVs, GLB node tree and all non-target faces
remain byte-for-byte unchanged. Use only on a separate experimental branch.

Connected-component selection, unlike raw triangle numbers, is independent
of glTF compression index reorder. Mask the raw source GLB then let the
existing build pipeline regenerate the Meshopt variant.
"""
from __future__ import annotations

import argparse
import json
import hashlib
import struct
from pathlib import Path

import numpy as np
import trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def select_redundant_hardware(path: Path) -> tuple[np.ndarray, dict]:
    mesh = trimesh.load(str(path), force="scene").dump(concatenate=True)
    verts, faces = mesh.vertices, mesh.faces
    uv = mesh.visual.uv
    image = np.asarray(mesh.visual.material.baseColorTexture.convert("RGB"))
    assert len(faces) == 541664 and len(verts) == 357397
    assert uv is not None and image.ndim == 3
    adjacency = mesh.face_adjacency
    graph = coo_matrix(
        (np.ones(len(adjacency) * 2, dtype=np.uint8),
         (np.r_[adjacency[:, 0], adjacency[:, 1]],
          np.r_[adjacency[:, 1], adjacency[:, 0]])),
        shape=(len(faces), len(faces)),
    ).tocsr()
    num_components, component_id = connected_components(graph, directed=False)
    # GLB vertices are in authoring space; these are the measured CLOSED
    # case transforms after the P3.1 20.08mm registration correction.
    world = verts * 0.3556 + np.array([-0.01008, 0.004, 0])
    selected_ids = []
    reasons = []
    for cid in range(num_components):
        fi = np.flatnonzero(component_id == cid)
        if len(fi) < 35:
            continue
        part = world[np.unique(faces[fi].ravel())]
        low, high = part.min(axis=0), part.max(axis=0)
        # Physical lower-left HINGE-side rim, NOT entire cover, and NOT
        # right-side long brass rail or central celestial sculpt.
        # Length bounds prevent cutting the authored edge molding.
        if (low[0] <= -0.037 or high[0] >= 0.020 or
                low[2] <= 0.101 or high[2] >= 0.1695 or
                high[0] - low[0] >= 0.063 or
                high[2] - low[2] >= 0.064):
            continue

        face_samples = fi[:: max(1, len(fi) // 80)]
        uvs = uv[faces[face_samples]].mean(axis=1)
        px = np.mod(np.rint(uvs[:, 0] * (image.shape[1] - 1)).astype(int), image.shape[1])
        py = np.mod(np.rint((1 - uvs[:, 1]) * (image.shape[0] - 1)).astype(int), image.shape[0])
        col = image[py, px].astype(float)
        gold = ((col[:, 0] > 75) &
                (col[:, 0] > col[:, 2] * 1.3) &
                (col[:, 0] > col[:, 1] * 1.07) &
                (col[:, 1] > 45))
        fraction = float(gold.mean())
        # Leave dark leather, screws with mostly dark PBR colors and
        # continuous structural base geometry alone.
        if fraction < 0.67:
            continue
        selected_ids.append(cid)
        reasons.append(dict(
            component=cid, triangles=len(fi),
            gold_fraction=round(fraction, 3),
            min=np.round(low, 6).tolist(),
            max=np.round(high, 6).tolist(),
        ))

    target = np.isin(component_id, selected_ids)
    summary = dict(
        method="PBR UV + connected ornament components + physical hinge-end bounds",
        source_faces=int(len(faces)),
        source_components=int(num_components),
        changed_components=len(selected_ids),
        affected_faces=int(target.sum()),
        selected=reasons,
    )
    return target, summary


def patch_glb(source: Path, output: Path, manifest: Path) -> None:
    target, report = select_redundant_hardware(source)
    assert 4000 <= report["affected_faces"] <= 13000, (
        "Incorrect component geometry selection; no asset modified", report
    )
    buf = bytearray(source.read_bytes())
    assert buf[:4] == b"glTF"
    json_len = struct.unpack_from("<I", buf, 12)[0]
    data = json.loads(buf[20:20 + json_len])
    assert len(data["meshes"]) == 1
    primitives = data["meshes"][0]["primitives"]
    assert len(primitives) == 1
    accessor = data["accessors"][primitives[0]["indices"]]
    assert accessor["componentType"] == 5125 and accessor["count"] == 1624992
    view = data["bufferViews"][accessor["bufferView"]]
    assert view.get("byteStride") in [None, 4]
    binary_start = 20 + json_len + 8
    index_start = binary_start + view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    indices = np.frombuffer(buf, dtype="<u4", count=1624992, offset=index_start)
    indices_before = indices.copy()
    # Degenerate every face of selected disconnected gold protectors. Keeping
    # index count constant ensures all authored glTF accessors and UV/material
    # mappings retain exact correspondence.
    idx = np.flatnonzero(target) * 3
    indices[idx + 1] = indices[idx]
    indices[idx + 2] = indices[idx]

    changed = np.flatnonzero(indices != indices_before)
    assert len(changed) == len(idx) * 2
    assert np.all(changed.reshape(-1, 2) == np.column_stack([idx + 1, idx + 2]))
    # The binary header and all texture / vertex streams remain untouched.
    assert len(buf) == source.stat().st_size
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(buf)
    report.update(dict(
        source_sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
        repaired_sha256=hashlib.sha256(buf).hexdigest(),
        changed_index_values=int(len(changed)),
        bytes_before=len(buf), bytes_after=len(buf),
        images_unchanged=True, vertex_positions_unchanged=True,
        normals_unchanged=True, uv_unchanged=True,
    ))
    manifest.parent.mkdir(parents=True, exist_ok=True)
    manifest.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print("SURGERY_DONE", json.dumps({k: v for k, v in report.items() if k != "selected"}))
    print("REAR_COMPONENT_IDS", [x["component"] for x in report["selected"]])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", default="public/models/grimoire_clean_back.glb")
    parser.add_argument("--output", default="public/models/grimoire_clean_back.glb")
    parser.add_argument("--manifest", default="qa/corner-model-surgery/report.json")
    a = parser.parse_args()
    path = Path(a.source)
    if Path(a.output).resolve() == path.resolve():
        backup = Path("/tmp/grimoire_clean_back.original.glb")
        backup.write_bytes(path.read_bytes())
        path = backup
    patch_glb(path, Path(a.output), Path(a.manifest))
