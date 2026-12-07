"""
将 assets/raw_sprites/ 中的绿幕序列帧去绿幕、去绿溢色（Despill），
并按人物主体连通域精准分离为【每帧独立透明 PNG】，统一居中与脚底基线对齐，
输出到 public/sprites/beisheng/<action>_0.png ~ <action>_3.png。
"""
import os
from collections import deque
from PIL import Image

RAW_DIR = r"d:\格斗游戏demo\assets\raw_sprites"
OUT_DIR = r"d:\格斗游戏demo\public\sprites\beisheng"

FILES = {
    "beisheng_idle.jpg": ("idle", 4),
    "beisheng_dash_guard.jpg": ("dash_guard", 4),
    "beisheng_guard.jpg": ("guard", 4),
}

FRAME_W = 480
FRAME_H = 768
FOOT_BASELINE_Y = 742


def chroma_key_despill(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size

    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            max_rb = r if r > b else b
            green_excess = g - max_rb

            if green_excess > 62 and g > 110:
                px[x, y] = (0, 0, 0, 0)
            elif green_excess > 20 and g > 85:
                alpha = int(255 * (1.0 - (green_excess - 20) / 42.0))
                alpha = max(0, min(255, alpha))
                px[x, y] = (r, max_rb, b, alpha)
            elif green_excess > 10 and g > 70:
                px[x, y] = (r, max_rb + 6, b, 255)

    return rgba


def split_into_independent_frames(rgba: Image.Image, expected_frames: int) -> list[Image.Image]:
    """
    通过 8 邻域连通域找到面积最大的 expected_frames 个人物主体，
    将每个主体及其就近附属特效（如速度线、护盾光环）分配到各自独立帧，
    彻底消除等宽硬切导致的裁脸和左右串帧残留。
    """
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)

    components: list[dict] = []

    for y in range(h):
        row_off = y * w
        for x in range(w):
            idx = row_off + x
            if visited[idx]:
                continue
            if px[x, y][3] < 24:
                visited[idx] = 1
                continue

            # BFS 收集连通块
            q = deque([(x, y)])
            visited[idx] = 1
            pixels: list[tuple[int, int]] = []
            min_x = max_x = x
            min_y = max_y = y
            sum_x = 0

            while q:
                cx, cy = q.popleft()
                pixels.append((cx, cy))
                sum_x += cx
                if cx < min_x: min_x = cx
                if cx > max_x: max_x = cx
                if cy < min_y: min_y = cy
                if cy > max_y: max_y = cy

                for ny in (cy - 1, cy, cy + 1):
                    if ny < 0 or ny >= h:
                        continue
                    nrow = ny * w
                    for nx in (cx - 1, cx, cx + 1):
                        if nx < 0 or nx >= w:
                            continue
                        nidx = nrow + nx
                        if not visited[nidx] and px[nx, ny][3] >= 24:
                            visited[nidx] = 1
                            q.append((nx, ny))

            area = len(pixels)
            if area >= 6:
                components.append({
                    "pixels": pixels,
                    "area": area,
                    "cx": sum_x / area,
                    "min_x": min_x,
                    "max_x": max_x,
                    "min_y": min_y,
                    "max_y": max_y,
                })

    # 取面积最大的 expected_frames 个作为人物主体，并按从左到右排序
    bodies = sorted(components, key=lambda c: c["area"], reverse=True)[:expected_frames]
    bodies.sort(key=lambda c: c["cx"])
    body_set = {id(b) for b in bodies}

    frame_groups: list[list[dict]] = [[b] for b in bodies]

    # 将其余附属特效连通块（气浪、蓝盾、速度线）归属到水平距离最近的人物主体
    for comp in components:
        if id(comp) in body_set:
            continue
        best_i = 0
        best_dist = 1e18
        for i, body in enumerate(bodies):
            # 到主体包围盒水平区间或中心的距离
            if body["min_x"] <= comp["cx"] <= body["max_x"]:
                dist = 0.0
            else:
                dist = min(abs(comp["cx"] - body["min_x"]), abs(comp["cx"] - body["max_x"]))
            if dist < best_dist:
                best_dist = dist
                best_i = i
        # 只保留距离主体 120px 以内的附属特效
        if best_dist <= 120:
            frame_groups[best_i].append(comp)

    results: list[Image.Image] = []
    for i, group in enumerate(frame_groups):
        body = bodies[i]
        # 以人物主体水平中心对齐画布中轴，脚底对齐统一基线
        anchor_x = int((body["min_x"] + body["max_x"]) / 2)
        foot_y = body["max_y"]
        shift_x = FRAME_W // 2 - anchor_x
        shift_y = FOOT_BASELINE_Y - foot_y

        canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        out_px = canvas.load()

        for comp in group:
            for (ox, oy) in comp["pixels"]:
                nx = ox + shift_x
                ny = oy + shift_y
                if 0 <= nx < FRAME_W and 0 <= ny < FRAME_H:
                    out_px[nx, ny] = px[ox, oy]

        results.append(canvas)

    return results


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    # 清理旧的整张拼图文件，避免混淆
    for old_name in ("idle.png", "dash_guard.png", "guard.png"):
        old_path = os.path.join(OUT_DIR, old_name)
        if os.path.exists(old_path):
            os.remove(old_path)

    for src_name, (prefix, count) in FILES.items():
        src_path = os.path.join(RAW_DIR, src_name)
        if not os.path.exists(src_path):
            print(f"[skip] not found: {src_path}")
            continue
        im = Image.open(src_path)
        rgba = chroma_key_despill(im)
        frames = split_into_independent_frames(rgba, count)
        for idx, fr in enumerate(frames):
            dst_path = os.path.join(OUT_DIR, f"{prefix}_{idx}.png")
            fr.save(dst_path, "PNG")
        print(f"[ok] {src_name} -> {prefix}_0.png .. {prefix}_{len(frames)-1}.png ({FRAME_W}x{FRAME_H})")


if __name__ == "__main__":
    main()
