import os
import glob
import base64
import rawpy
import imageio
from openai import OpenAI

# 提取 RAW 文件的预览图并保存为临时 JPG 供大模型读取
def extract_preview(arw_path, temp_jpg_path="temp_preview.jpg"):
    print(f"正在从 {arw_path} 提取/转换预览图 (这可能需要几秒钟)...")
    # 使用 half_size=True 加速解码，同时生成的图片较小，利于上传给大模型
    with rawpy.imread(arw_path) as raw:
        rgb = raw.postprocess(half_size=True, use_camera_wb=True)
    imageio.imsave(temp_jpg_path, rgb)
    return temp_jpg_path

# 将本地图片转换为 Base64 格式，方便传给大模型
def encode_image(image_path):
    with open(image_path, "rb") as image_file:
        return base64.b64encode(image_file.read()).decode('utf-8')

def analyze_photo(image_path, api_key):
    client = OpenAI(
        api_key=api_key,
        base_url="https://dashscope.aliyuncs.com/compatible-mode/v1"
    )

    base64_image = encode_image(image_path)

    print("正在呼叫通义千问 (qwen-vl-plus) 分析照片，请稍候...\n")
    
    # 构建请求
    response = client.chat.completions.create(
        model="qwen-vl-plus",
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": """
你现在是一位世界顶级的摄影师和 Lightroom 调色专家。请仔细分析这张照片的光影、曝光、色彩分布和氛围。
我希望你能给出专业的后期参数调整建议，使这张照片更有质感、色彩更通透。

请务必以标准的 JSON 格式返回结果，包含以下字段：
- exposure (曝光度: -5.0 到 +5.0 之间的小数)
- contrast (对比度: -100 到 +100 之间的整数)
- highlights (高光: -100 到 +100 之间的整数)
- shadows (阴影: -100 到 +100 之间的整数)
- whites (白色色阶: -100 到 +100 之间的整数)
- blacks (黑色色阶: -100 到 +100 之间的整数)
- temperature (色温: 2000 到 50000 之间的整数，原图如果不偏色则设为原有或推荐值)
- vibrance (自然饱和度: -100 到 +100 之间的整数)
- saturation (饱和度: -100 到 +100 之间的整数)
- reasoning (调色思路说明，50字以内，解释为什么要这么调)

输出请仅包含 JSON 数据，不要包含其他啰嗦的话。
"""
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{base64_image}"
                        }
                    }
                ]
            }
        ]
    )

    return response.choices[0].message.content

if __name__ == "__main__":
    API_KEY = "sk-536c1a793d164a7d8ece48f4c40bf2b5"
    
    # 在当前目录查找所有的 .arw/.ARW 或 .jpg/.JPG 文件
    supported_files = []
    for ext in ["*.arw", "*.ARW", "*.jpg", "*.JPG", "*.jpeg", "*.JPEG"]:
        supported_files.extend(glob.glob(ext))
    
    if not supported_files:
        print("找不到支持的图片文件！请在同级目录下放入一张 .ARW 或 .JPG 格式的图片。")
    else:
        # 取第一个找到的图片
        target_file = supported_files[0]
        temp_file = None
        
        try:
            print(f"找到图片: {target_file}")
            
            # 如果是 RAW 格式，先转换出临时 JPG
            if target_file.lower().endswith(".arw"):
                temp_file = "temp_preview.jpg"
                extract_preview(target_file, temp_file)
                process_file = temp_file
            else:
                process_file = target_file
                
            result = analyze_photo(process_file, API_KEY)
            print("=== AI 调色参数建议 ===")
            print(result)
            print("=======================")
            
        except Exception as e:
            print(f"请求失败，发生错误: {e}")
            
        finally:
            # 清理临时文件
            if temp_file and os.path.exists(temp_file):
                os.remove(temp_file)
                print("(临时 JPG 图片已清理)")
