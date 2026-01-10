import torch
import numpy as np
from PIL import Image
import base64
import io

class ThreeD_Human_Pose:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "horizontal_angle": ("INT", {"default": 0, "min": -3600, "max": 3600, "step": 1}),
                "vertical_angle": ("INT", {"default": 0, "min": -90, "max": 90, "step": 1}),
                "zoom": ("FLOAT", {"default": 5.0, "min": 0.5, "max": 100.0, "step": 0.1}),
            },
            "hidden": {
                # 即使在这里定义为 hidden，我们也需要在前端手动创建一个 widget 来接收它
                "snapshot": ("STRING", {"default": ""}), 
                "prompt_output": ("STRING", {"default": ""}),
            }
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("image", "prompt")
    FUNCTION = "process"
    CATEGORY = "3D Pose"

    def get_calc_prompt(self, h, v, z):
        # --- 核心算法 (保持你的 8 方向 + 专业术语) ---
        h = h % 360
        if h < 0: h += 360
        
        # 1. Horizontal
        if h < 22.5 or h >= 337.5: h_str = "front view"
        elif h < 67.5: h_str = "front-right three-quarter view"
        elif h < 112.5: h_str = "right side profile"
        elif h < 157.5: h_str = "back-right view"
        elif h < 202.5: h_str = "back view"
        elif h < 247.5: h_str = "back-left view"
        elif h < 292.5: h_str = "left side profile"
        else: h_str = "front-left three-quarter view"

        # 2. Vertical
        if v > 70: v_str = "overhead shot, bird's-eye view"
        elif v > 35: v_str = "high angle shot"
        elif v > 15: v_str = "slightly high angle"
        elif v > -15: v_str = "eye level shot"
        elif v > -50: v_str = "low angle shot"
        else: v_str = "worm's-eye view"

        # 3. Distance
        if z < 2.0: z_str = "extreme close-up"
        elif z < 4.0: z_str = "close-up"
        elif z < 6.5: z_str = "medium shot"
        elif z < 12.0: z_str = "full body shot"
        else: z_str = "wide shot"

        return f"{h_str}, {v_str}, {z_str}"

    def process(self, horizontal_angle, vertical_angle, zoom, snapshot=None, prompt_output=None):
        # 默认黑图 (防止空数据报错)
        img_tensor = torch.zeros((1, 512, 512, 3))
        
        # 1. 图像解码 (修复黑图的核心：确保接收到了数据)
        if snapshot and isinstance(snapshot, str) and snapshot.startswith("data:image"):
            try:
                # 分割 data:image/jpeg;base64,......
                header, encoded = snapshot.split(",", 1)
                data = base64.b64decode(encoded)
                img = Image.open(io.BytesIO(data))
                
                # 转换为 RGB (处理透明通道)
                if img.mode != 'RGB':
                    img = img.convert('RGB')
                
                img = np.array(img).astype(np.float32) / 255.0
                img_tensor = torch.from_numpy(img)[None,]
            except Exception as e:
                print(f"[3D Pose Error] Image decode failed: {e}")
                pass
        
        # 2. 计算 Prompt
        final_prompt = self.get_calc_prompt(horizontal_angle, vertical_angle, zoom)
        
        return (img_tensor, final_prompt)

NODE_CLASS_MAPPINGS = { "ThreeD_Human_Pose": ThreeD_Human_Pose }
NODE_DISPLAY_NAME_MAPPINGS = { "ThreeD_Human_Pose": "3D Cinematic Pose" }
WEB_DIRECTORY = "./web"
__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]