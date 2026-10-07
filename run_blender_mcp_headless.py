import bpy
import time
import socket
import threading
import sys
import os

# Add addons path to sys.path
addon_dir = os.path.expandvars(r"%APPDATA%\Blender Foundation\Blender\5.2\scripts\addons")
if addon_dir not in sys.path:
    sys.path.insert(0, addon_dir)

import blender_mcp

# Properly register the addon classes and RNA scene properties
try:
    blender_mcp.register()
    print(">>> blender_mcp addon successfully registered.", flush=True)
except Exception as e:
    print(f">>> Note on register: {e}", flush=True)

server = blender_mcp.BlenderMCPServer(host="127.0.0.1", port=9876)
server.running = True

server.socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
server.socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
server.socket.bind((server.host, server.port))
server.socket.listen(5)

server.server_thread = threading.Thread(target=server._server_loop)
server.server_thread.daemon = True
server.server_thread.start()

bpy.types.blendermcp_server = server
print(">>> BLENDER_MCP_HEADLESS_READY on 9876", flush=True)

try:
    while server.running:
        server._drain_command_queue()
        time.sleep(0.01)
except (KeyboardInterrupt, SystemExit):
    server.stop()
    print(">>> Blender MCP Server stopped.", flush=True)
