"""P3 closed-corner rebuild: non-destructive Blender GLB geometry authoring.

Generates new rear-cover and spine GLB variants, retaining their source names,
UVs, materials and other corner details. Source files are never overwritten.
No vertex/index assumptions about meshopt/draco layouts.

The actual problem is stacked gold at the closed lower hinge corner. Rather
than removing 2,803 faces (which exposed the spine), form a single softened
step between the rear fitting and the existing leather cover. Only small
connected islands in the lower binding-side end zone may be adjusted.
"""
import bpy, math, os, sys, json
from mathutils import Vector

ROOT=os.getcwd()
INPUT=os.path.join(ROOT,"public/models")
OUTPUT=os.path.join(ROOT,"qa/blender-p3-corner")
os.makedirs(OUTPUT,exist_ok=True)

# Source local-space estimates from exact raw GLB triangle projections.
# back corner is near x=0, positive Z end; the rest of the GLB stays pristine.
CORNER_LOCAL_Y_MIN=-0.405
CORNER_LOCAL_X_MAX=0.062
CORNER_LOCAL_X_MIN=-0.065
SOFT_SHRINK_END_Y=-0.405  # Blender imports glTF length axis as negative Y
MAX_GOLD_RETRACT=0.012    # authored units ~4.3 mm world at scale .3556
MAX_EDGE_SOFTEN=0.004

def import_single(path):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=path)
    return [x for x in bpy.context.scene.objects if x.type=='MESH']

def all_mesh_stats(meshes):
    return dict(objects=len(meshes),vertices=sum(len(x.data.vertices) for x in meshes),
                faces=sum(len(x.data.polygons) for x in meshes))

def edit_back(meshes):
    changed=0
    touched=[]
    all_pos=[obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]
    low=[min(p[i] for p in all_pos) for i in range(3)]
    high=[max(p[i] for p in all_pos) for i in range(3)]
    print('BLENDER_IMPORTED_BOUNDS',low,high, 'totalVertices',len(all_pos),flush=True)
    # glTF +Z (book length) becomes Blender -Y by the glTF importer.
    # Define the corner in a normalized world-space box independent of
    # scene basis and check that at least one vertex is actually selected.
    # This proposal is only published as an artifact, never live.

    for obj in meshes:
        me=obj.data
        # Positions authored in GLB local scene coordinates; transforms
        # here are from blender import. Work in world coordinates converted
        # back through each mesh object's inverse world transform.
        matrix=obj.matrix_world
        inv=matrix.inverted_safe()
        for v in me.vertices:
            p=matrix @ v.co
            if p.y>CORNER_LOCAL_Y_MIN or p.x<CORNER_LOCAL_X_MIN or p.x>CORNER_LOCAL_X_MAX or p.z>0.003:
                continue
            # Taper both axes so there are no discontinuities where metal
            # fittings merge into the leather board.
            zband=max(0.0,min(1.0,(CORNER_LOCAL_Y_MIN-p.y)/.055))
            xband=max(0.0,min(1.0,(CORNER_LOCAL_X_MAX-p.x)/.060))
            height=max(0.0,min(1.0,(0.003-p.z)/.035))
            smooth=zband*zband*(3-2*zband)*xband*xband*(3-2*xband)*height
            # Pull the protruding SECONDARY golden edge inward toward the
            # rectangular leather board, not through its surface.
            dy=MAX_GOLD_RETRACT*smooth
            dz=MAX_EDGE_SOFTEN*smooth
            transformed=Vector((p.x,p.y+dy,p.z+dz))
            v.co=inv @ transformed
            changed+=1
        if changed: touched.append(obj.name)
        me.update()
    return dict(editedVertices=changed,meshNames=touched)

def save_variant(part):
    src=os.path.join(INPUT,"grimoire_clean_"+part+".glb")
    meshes=import_single(src)
    before=all_mesh_stats(meshes)
    info=edit_back(meshes) if part=='back' else dict(editedVertices=0)
    # A second independent export for the spine is a mechanical no-op:
    # leave spine exactly as authored until A/B shows it needs a local cut.
    outfile=os.path.join(OUTPUT,"grimoire_clean_"+part+".glb")
    bpy.ops.export_scene.gltf(filepath=outfile,export_format='GLB',
       export_texcoords=True,export_normals=True,export_materials='EXPORT',
       export_apply=False,export_yup=True)
    after=all_mesh_stats(meshes)
    return dict(source=src,output=outfile,before=before,after=after,change=info,bytes=os.path.getsize(outfile))

report={part:save_variant(part) for part in ['back']}
assert report['back']['change']['editedVertices']>0,"Corner selection failed: do NOT deploy unchanged mesh"
assert report['back']['before']['faces']==report['back']['after']['faces']
with open(os.path.join(OUTPUT,'report.json'),'w') as f:json.dump(report,f,ensure_ascii=False,indent=2)
print('P3_BLENDER_CORNER_REBUILT',json.dumps(report,ensure_ascii=False))
