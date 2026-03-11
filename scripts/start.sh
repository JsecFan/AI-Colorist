#!/bin/bash
# AI 调色师工作台 — 一键启动脚本

# 定位到项目根目录（scripts/ 的上级）
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "🚀 正在启动 AI 调色师工作台..."
echo ""

# 加载 .env 环境变量
if [ -f "$ROOT_DIR/.env" ]; then
  export $(grep -v '^#' "$ROOT_DIR/.env" | xargs)
fi

# 启动后端（后台运行）
echo "🐍 启动后端 (http://localhost:8000)..."
cd "$ROOT_DIR/backend"
uvicorn main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
echo "  后端 PID: $BACKEND_PID"

# 等待后端就绪
sleep 2

# 启动前端（后台运行）
echo ""
echo "⚛️  启动前端 (http://localhost:5173)..."
cd "$ROOT_DIR/frontend"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ 两个服务均已启动！"
echo "   前端地址: http://localhost:5173"
echo "   后端地址: http://localhost:8000"
echo ""
echo "按下 Ctrl+C 停止所有服务..."

# 等待，Ctrl+C 时同时停止两个进程
trap "echo ''; echo '正在停止所有服务...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT
wait
