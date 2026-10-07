import json
import socket
import sys
import os

def send_blender_command(cmd_type, params=None):
    if params is None:
        params = {}
    payload = json.dumps({"type": cmd_type, "params": params})
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(60.0)
    s.connect(("127.0.0.1", 9876))
    s.sendall(payload.encode('utf-8'))
    
    # Read response
    chunks = []
    while True:
        try:
            chunk = s.recv(16384)
            if not chunk:
                break
            chunks.append(chunk)
            data = b"".join(chunks).decode('utf-8')
            try:
                res = json.loads(data)
                s.close()
                return res
            except json.JSONDecodeError:
                continue
        except socket.timeout:
            break
    s.close()
    if chunks:
        return json.loads(b"".join(chunks).decode('utf-8'))
    raise TimeoutError("No response from Blender MCP socket")

print("1. Testing ping...")
ping_res = send_blender_command("ping")
print("Ping result:", ping_res)

print("2. Testing get_scene_info...")
scene_res = send_blender_command("get_scene_info", {"user_prompt": "scene status check"})
print("Scene objects count:", len(scene_res.get("result", {}).get("objects", [])))

test_code = r'''
import bpy
import math
import os

# 1. Clear existing objects safely without resetting factory settings
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for mesh in list(bpy.data.meshes):
    bpy.data.meshes.remove(mesh)
for mat in list(bpy.data.materials):
    bpy.data.materials.remove(mat)
for cam in list(bpy.data.cameras):
    bpy.data.cameras.remove(cam)
for light in list(bpy.data.lights):
    bpy.data.lights.remove(light)

# 2. Create Pedestal (Cylinder)
bpy.ops.mesh.primitive_cylinder_add(radius=1.5, depth=0.4, location=(0, 0, 0.2))
pedestal = bpy.context.active_object
pedestal.name = "Pedestal"

# Material for Pedestal (Matte Dark Slate)
mat_pedestal = bpy.data.materials.new(name="Mat_Pedestal")
mat_pedestal.use_nodes = True
bsdf_p = mat_pedestal.node_tree.nodes.get("Principled BSDF")
if bsdf_p:
    bsdf_p.inputs["Base Color"].default_value = (0.05, 0.05, 0.06, 1.0)
    bsdf_p.inputs["Roughness"].default_value = 0.8
pedestal.data.materials.append(mat_pedestal)

# 3. Create Suzanne monkey head
bpy.ops.mesh.primitive_monkey_add(size=1.0, location=(0, 0, 0.9), rotation=(0.1, 0, 0.3))
suzanne = bpy.context.active_object
suzanne.name = "Suzanne_Hero"
bpy.ops.object.shade_smooth()

# Add Subsurf modifier
mod = suzanne.modifiers.new(name="Subsurf", type='SUBSURF')
mod.levels = 2
mod.render_levels = 2

# Material for Suzanne (Cinematic Brushed Brass / Gold)
mat_gold = bpy.data.materials.new(name="Mat_Gold")
mat_gold.use_nodes = True
bsdf = mat_gold.node_tree.nodes.get("Principled BSDF")
if bsdf:
    bsdf.inputs["Base Color"].default_value = (0.95, 0.75, 0.35, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.95
    bsdf.inputs["Roughness"].default_value = 0.22
suzanne.data.materials.append(mat_gold)

# 4. Create Camera with Physical DoF
cam_data = bpy.data.cameras.new(name="Camera_Cinematic")
cam_data.lens = 65.0  # 65mm focal length
cam_data.dof.use_dof = True
cam_data.dof.focus_object = suzanne
cam_data.dof.aperture_fstop = 2.8

cam_obj = bpy.data.objects.new(name="Camera_Cinematic", object_data=cam_data)
bpy.context.collection.objects.link(cam_obj)
cam_obj.location = (2.8, -3.2, 2.2)
cam_obj.rotation_euler = (math.radians(62.0), 0, math.radians(41.0))
bpy.context.scene.camera = cam_obj

# 5. Create Key Warm Area Light
light_key_data = bpy.data.lights.new(name="Key_Warm_Area", type='AREA')
light_key_data.energy = 250.0
light_key_data.color = (1.0, 0.82, 0.6)  # Warm tungsten ~3000K
light_key_data.size = 2.0
light_key_obj = bpy.data.objects.new(name="Key_Warm_Area", object_data=light_key_data)
bpy.context.collection.objects.link(light_key_obj)
light_key_obj.location = (-2.5, -2.0, 3.5)
light_key_obj.rotation_euler = (math.radians(45.0), math.radians(-30.0), math.radians(-40.0))

# 6. Create Subtle Cool Fill Light
light_fill_data = bpy.data.lights.new(name="Fill_Cool_Point", type='POINT')
light_fill_data.energy = 30.0
light_fill_data.color = (0.7, 0.8, 1.0)
light_fill_obj = bpy.data.objects.new(name="Fill_Cool_Point", object_data=light_fill_data)
bpy.context.collection.objects.link(light_fill_obj)
light_fill_obj.location = (2.5, 2.0, 2.0)

# 7. Render Settings (EEVEE / CYCLES test)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 960
scene.render.resolution_y = 540
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'

output_dir = r"d:\Code_project\lumisle-gallery\test_output"
os.makedirs(output_dir, exist_ok=True)

# 8. Render Preview Image
render_path = os.path.join(output_dir, "mcp_capability_preview.png")
scene.render.filepath = render_path
bpy.ops.render.render(write_still=True)

# 9. Save .blend
blend_path = os.path.join(output_dir, "mcp_capability_test.blend")
bpy.ops.wm.save_as_mainfile(filepath=blend_path)

# 10. Export GLB
glb_path = os.path.join(output_dir, "mcp_capability_test.glb")
bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB')

print("TEST_COMPLETE: rendered to", render_path)
'''

print("3. Executing test scene build & render via Blender MCP...")
code_res = send_blender_command("execute_code", {"code": test_code})
print("Execute Code Result status:", code_res.get("status"))
if code_res.get("status") == "error":
    print("Error details:", code_res.get("message"))
else:
    print("Execution output:", code_res.get("result", {}).get("output", "")[:500])

print("4. Inspecting updated scene info...")
scene_res2 = send_blender_command("get_scene_info", {"user_prompt": "post test check"})
objs = [o.get("name") for o in scene_res2.get("result", {}).get("objects", [])]
print("Updated scene objects:", objs)
