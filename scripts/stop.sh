#!/bin/bash
# AI 调色师工作台 — 停止脚本

echo "🛑 正在停止 AI 调色师工作台..."
echo ""

# 停止占用 8000 端口的进程（后端）
BACKEND_PID=$(lsof -ti:8000)
if [ -n "$BACKEND_PID" ]; then
    kill -9 $BACKEND_PID 2>/dev/null
    echo "🐍 后端已停止 (PID: $BACKEND_PID)"
else
    echo "🐍 后端未在运行"
fi

# 停止占用 5173 端口的进程（前端）
FRONTEND_PID=$(lsof -ti:5173)
if [ -n "$FRONTEND_PID" ]; then
    kill -9 $FRONTEND_PID 2>/dev/null
    echo "⚛️  前端已停止 (PID: $FRONTEND_PID)"
else
    echo "⚛️  前端未在运行"
fi

echo ""
echo "✅ 所有服务已停止。"
