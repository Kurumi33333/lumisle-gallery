#!/usr/bin/env python3
"""Repair the corner of the *actual* authored rear cover, without deleting hardware.

Closed camera shows the backside gilded protector protruding from under the
front lower hinge corner. We deform only the back cover's hinge-side *end*
with a smooth local 3D coordinate warp, tucking the rear protector and its
support beneath the front brass ferrule. No changed topology, UV, texture,
index buffer, group transforms or page binding. All input materials preserved.
"""
import json
import struct
import argparse
from pathlib import Path

import numpy as np


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def repair(source, dest, report_file, max_inset_mm=23):
    src = Path(source).read_bytes()
    raw = bytearray(src)
    assert raw[:4] == b'glTF'
    jl = struct.unpack_from('<I', raw, 12)[0]
    j = json.loads(raw[20:20+jl])
    assert len(j['meshes']) == 1 and len(j['meshes'][0]['primitives']) == 1
    mesh = j['meshes'][0]['primitives'][0]
    a = j['accessors'][mesh['attributes']['POSITION']]
    assert a['componentType'] == 5126 and a['type'] == 'VEC3' and a['count'] == 357397
    v = j['bufferViews'][a['bufferView']]
    assert v.get('byteStride', 12) == 12
    start = 20+jl+8 + v.get('byteOffset', 0) + a.get('byteOffset', 0)
    stop = start+12*a['count']
    positions = np.ndarray((a['count'],3),dtype='<f4',buffer=raw,offset=start)
    before = positions.copy()

    # Authored GLB scale and approved 20.08mm closed pivot registration.
    wx = positions[:,0].astype(float)*.3556-.01008
    wz = positions[:,2].astype(float)*.3556
    # Corner fairing operates over the lower 6.6cm and hinge-side 7.4cm.
    # Smoothstep taper preserves the straight long decorative rails
    # and all right-side, top-side, and mid-cover celestial reliefs.
    near_hinge = smooth((.045-wx)/.074)
    near_foot = smooth((wz-.098)/.068)
    offset_mm = max_inset_mm * near_hinge * near_foot
    assert np.max(offset_mm) <= max_inset_mm+1e-8
    positions[:,2] -= (offset_mm/1000/.3556).astype('float32')

    delta=np.linalg.norm((positions-before)*.3556,axis=1)
    moved = delta>0.00005
    assert 1000 < moved.sum() < 80000, moved.sum()
    assert np.max(delta) <= max_inset_mm/1000+1e-4

    # The ONLY altered bytes are the positions in one accessor.
    assert bytes(raw[:start]) == src[:start] and bytes(raw[stop:]) == src[stop:]
    assert bytes(raw[start:stop]) != src[start:stop]
    output=Path(dest)
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_bytes(raw)
    info=dict(
        method='continuous 3D rear hinge-side lower-corner bevel, no vertex removal',
        source_vertices=int(a['count']),changed_vertices=int(moved.sum()),
        max_inset_mm=float(max_inset_mm),
        actual_max_vertex_displacement_mm=round(float(delta.max()*1000),3),
        changed_faces=0,vertex_count_preserved=True,indices_preserved=True,
        uv_preserved=True,normals_preserved=True,materials_preserved=True,
        textures_preserved=True,glb_bytes_before=len(src),glb_bytes_after=len(raw),
        position_byte_range=[start,stop],
    )
    Path(report_file).parent.mkdir(parents=True,exist_ok=True)
    Path(report_file).write_text(json.dumps(info,indent=2),encoding='utf-8')
    print('BEVEL_SURGERY_VALIDATED',json.dumps(info))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--source',default='public/models/grimoire_clean_back.glb')
    p.add_argument('--output',default='public/models/grimoire_clean_back.glb')
    p.add_argument('--manifest',default='qa/corner-model-inset/report.json')
    p.add_argument('--mm',type=float,default=23.)
    args=p.parse_args()
    src=args.source
    if Path(src).resolve()==Path(args.output).resolve():
        original=Path('/tmp/grimoire_back.before_model_inset.glb')
        original.write_bytes(Path(src).read_bytes())
        src=str(original)
    repair(src,args.output,args.manifest,args.mm)
