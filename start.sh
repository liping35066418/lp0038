#!/bin/bash
# 海岛生存游戏启动脚本
echo "🏝️ 启动海岛生存建造游戏..."
echo ""

cd "$(dirname "$0")"

# 安装后端依赖
if [ ! -d "backend/node_modules" ]; then
    echo "📦 安装后端依赖..."
    cd backend && npm install --silent && cd ..
    echo "✅ 后端依赖安装完成"
fi

# 杀死可能占用端口的进程
lsof -ti:9678 | xargs kill -9 2>/dev/null || true
lsof -ti:3678 | xargs kill -9 2>/dev/null || true

sleep 0.5

echo "🚀 启动后端服务 (端口 9678)..."
cd backend && nohup node server.js > ../backend.log 2>&1 &
BACKEND_PID=$!
cd ..

sleep 1

echo "🎮 启动前端服务 (端口 3678)..."
cd frontend && nohup node server.js > ../frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..

sleep 1.5

echo ""
echo "============================================="
echo "  ✅ 服务启动完成！"
echo "  🌐 前端H5访问:  http://localhost:3678"
echo "  🔌 后端API:     http://localhost:9678"
echo ""
echo "  后端PID: $BACKEND_PID"
echo "  前端PID: $FRONTEND_PID"
echo "============================================="
echo ""
echo "📝 日志文件:"
echo "  后端: $(pwd)/backend.log"
echo "  前端: $(pwd)/frontend.log"
echo ""
echo "停止命令: kill $BACKEND_PID $FRONTEND_PID"
