import json
import socket
import time
import sys

def send_cmd(cmd_type, params=None):
    payload = json.dumps({"type": cmd_type, "params": params or {}})
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(300)  # 5 min timeout for render
    s.connect(("127.0.0.1", 9876))
    s.sendall(payload.encode())
    chunks = []
    while True:
        try:
            c = s.recv(16384)
            if not c:
                break
            chunks.append(c)
            try:
                res = json.loads(b"".join(chunks).decode())
                s.close()
                return res
            except json.JSONDecodeError:
                continue
        except socket.timeout:
            break
    s.close()
    return json.loads(b"".join(chunks).decode()) if chunks else {}

# Read the build script
with open("build_hero_scene.py", "r", encoding="utf-8") as f:
    code = f.read()

print(f"Sending {len(code)} bytes of build script to Blender MCP...")
print(f"Time: {time.strftime('%H:%M:%S')}")
sys.stdout.flush()

t0 = time.time()
res = send_cmd("execute_code", {"code": code})
elapsed = time.time() - t0

status = res.get("status", "unknown")
output = res.get("result", {}).get("output", "")
message = res.get("message", "")

print(f"\nStatus: {status}")
print(f"Elapsed: {elapsed:.1f}s")
if output:
    print(f"Output:\n{output}")
if message:
    print(f"Message:\n{message[:2000]}")
