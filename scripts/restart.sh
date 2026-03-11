#!/bin/bash
# AI 调色师工作台 — 重启脚本

SCRIPT_DIR="$(dirname "$0")"

echo "🔄 正在重启 AI 调色师工作台..."
echo ""

# 先调用 stop.sh 停止旧进程
bash "$SCRIPT_DIR/stop.sh"

echo ""
sleep 1

# 再调用 start.sh 启动新进程
bash "$SCRIPT_DIR/start.sh"
