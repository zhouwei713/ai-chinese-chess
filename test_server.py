#!/usr/bin/env python
"""
测试服务器启动脚本
"""
import uvicorn
from backend.main import app

if __name__ == "__main__":
    print("启动AI中国象棋服务器...")
    print("服务器地址: http://localhost:8001")
    print("按 Ctrl+C 停止服务器")
    
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8001,
        reload=False,
        access_log=True
    )