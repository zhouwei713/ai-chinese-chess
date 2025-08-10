from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import asyncio
import aiohttp
import json
from datetime import datetime

app = FastAPI(title="AI Chinese Chess")

app.mount("/static", StaticFiles(directory="static"), name="static")

class GameMove(BaseModel):
    from_pos: List[int]
    to_pos: List[int]
    piece: str
    captured: Optional[str] = None

class GameState(BaseModel):
    board: List[List[Optional[str]]]
    current_player: str
    move_history: List[GameMove]
    game_status: str

class AIRequest(BaseModel):
    board_state: List[List[Optional[str]]]
    current_player: str
    ai_type: str
    api_key: Optional[str] = None
    model: Optional[str] = None

class AIResponse(BaseModel):
    move: Dict[str, Any]
    confidence: Optional[float] = None
    thinking: Optional[str] = None

AI_PROVIDERS = {
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "default_model": "anthropic/claude-3-haiku"
    },
    "qwen": {
        "url": "https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation",
        "default_model": "qwen-turbo"
    },
    "kimi": {
        "url": "https://api.moonshot.cn/v1/chat/completions",
        "default_model": "moonshot-v1-8k"
    },
    "deepseek": {
        "url": "https://api.deepseek.com/v1/chat/completions",
        "default_model": "deepseek-chat"
    },
    "gemini": {
        "url": "https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent",
        "default_model": "gemini-pro"
    },
    "claude": {
        "url": "https://api.anthropic.com/v1/messages",
        "default_model": "claude-3-haiku-20240307"
    },
    "gpt": {
        "url": "https://api.openai.com/v1/chat/completions",
        "default_model": "gpt-3.5-turbo"
    }
}

@app.get("/", response_class=HTMLResponse)
async def read_root():
    with open("frontend/index.html", "r", encoding="utf-8") as f:
        return HTMLResponse(content=f.read())

@app.post("/api/ai-move", response_model=AIResponse)
async def get_ai_move(request: AIRequest):
    try:
        if request.ai_type == "traditional":
            return await get_traditional_ai_move(request.board_state, request.current_player)
        else:
            return await get_llm_ai_move(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

async def get_traditional_ai_move(board_state: List[List[Optional[str]]], current_player: str) -> AIResponse:
    from backend.traditional_ai import get_best_move
    print(f"=== 传统AI开始思考 ===")
    print(f"当前玩家: {current_player}")
    print(f"棋盘状态: {board_state}")
    
    # 检查棋盘状态的有效性
    if not board_state or len(board_state) != 10:
        print("错误：棋盘状态无效")
        return AIResponse(move=None, confidence=0, thinking="棋盘状态无效")
    
    # 统计当前玩家的棋子
    player_pieces = []
    for row in range(10):
        for col in range(9):
            piece = board_state[row][col]
            if piece:
                if current_player == "red":
                    if piece in ["帥", "仕", "相", "馬", "車", "炮", "兵"]:
                        player_pieces.append(f"{piece}@[{row},{col}]")
                else:  # black
                    if piece in ["将", "士", "象", "马", "车", "砲", "卒"]:
                        player_pieces.append(f"{piece}@[{row},{col}]")
    
    print(f"{current_player}方棋子: {player_pieces}")
    
    if not player_pieces:
        print(f"错误：{current_player}方没有棋子")
        return AIResponse(move=None, confidence=0, thinking=f"{current_player}方没有棋子")
    
    move = get_best_move(board_state, current_player)
    print(f"传统AI返回移动: {move}")
    
    if move and move.get("move"):
        actual_move = move["move"]
        thinking = f"传统AI分析了当前局势，选择了最优移动: {actual_move.get('piece', '棋子')} 从 {actual_move.get('from')} 到 {actual_move.get('to')}"
        print(f"AI思考: {thinking}")
        return AIResponse(move=actual_move, confidence=0.8, thinking=thinking)
    else:
        print("传统AI未返回有效移动")
        return AIResponse(move=move, confidence=0.8, thinking="传统AI完成分析")

async def get_llm_ai_move(request: AIRequest) -> AIResponse:
    if request.ai_type not in AI_PROVIDERS:
        raise HTTPException(status_code=400, detail="Unsupported AI provider")
    
    provider_config = AI_PROVIDERS[request.ai_type]
    
    print(f"=== 大模型AI开始思考 ===")
    print(f"AI提供商: {request.ai_type}")
    print(f"当前玩家: {request.current_player}")
    
    prompt = create_chess_prompt(request.board_state, request.current_player)
    print(f"发送给AI的提示: {prompt[:200]}...")
    
    try:
        async with aiohttp.ClientSession() as session:
            headers = get_provider_headers(request.ai_type, request.api_key)
            payload = create_provider_payload(request.ai_type, prompt, request.model or provider_config["default_model"])
            
            print(f"请求头: {headers}")
            print(f"请求负载: {payload}")
            
            async with session.post(provider_config["url"], headers=headers, json=payload) as response:
                if response.status != 200:
                    error_text = await response.text()
                    print(f"AI API错误: {response.status} - {error_text}")
                    
                    # 如果API调用失败，使用传统AI作为后备
                    print("大模型API失败，切换到传统AI")
                    return await get_traditional_ai_move(request.board_state, request.current_player)
                
                result = await response.json()
                print(f"AI原始响应: {result}")
                
                try:
                    move = parse_ai_response(result, request.ai_type)
                    print(f"解析后的移动: {move}")
                    
                    thinking = result.get("thinking", f"{request.ai_type} AI 完成分析")
                    print(f"AI思考过程: {thinking}")
                    
                    return AIResponse(move=move, thinking=thinking)
                
                except ValueError as parse_error:
                    print(f"大模型响应解析失败: {parse_error}")
                    print("切换到传统AI作为后备方案")
                    
                    # 如果解析失败，使用传统AI
                    traditional_result = await get_traditional_ai_move(request.board_state, request.current_player)
                    traditional_result.thinking = f"{request.ai_type} AI解析失败，使用传统AI: {traditional_result.thinking}"
                    return traditional_result
    
    except Exception as e:
        print(f"大模型AI错误: {str(e)}")
        print("切换到传统AI作为后备方案")
        
        # 如果出现任何错误，使用传统AI
        try:
            traditional_result = await get_traditional_ai_move(request.board_state, request.current_player)
            traditional_result.thinking = f"{request.ai_type} AI出错，使用传统AI: {traditional_result.thinking}"
            return traditional_result
        except Exception as fallback_error:
            print(f"传统AI后备方案也失败: {fallback_error}")
            raise HTTPException(status_code=500, detail=f"所有AI都失败了: {str(e)}")

def get_piece_possible_moves(board_state: List[List[Optional[str]]], row: int, col: int, current_player: str) -> List[tuple]:
    """获取指定棋子的所有可能移动"""
    from backend.chess_game import ChessGame
    
    game = ChessGame()
    game.board = board_state
    game.current_player = current_player
    
    try:
        moves = game.get_piece_moves(row, col)
        return moves
    except Exception as e:
        print(f"获取棋子移动时出错: {e}")
        return []

def create_chess_prompt(board_state: List[List[Optional[str]]], current_player: str) -> str:
    board_str = ""
    for row_idx, row in enumerate(board_state):
        row_display = ""
        for col_idx, piece in enumerate(row):
            if piece:
                row_display += f"{piece}({row_idx},{col_idx}) "
            else:
                row_display += "   ·   "
        board_str += f"第{row_idx}行: {row_display}\n"
    
    player_text = "红方" if current_player == "red" else "黑方"
    
    # 列出当前玩家的所有棋子和可能的移动
    player_pieces = []
    available_moves = []
    
    for row in range(10):
        for col in range(9):
            piece = board_state[row][col]
            if piece:
                if current_player == "red":
                    if piece in ["帥", "仕", "相", "馬", "車", "炮", "兵"]:
                        player_pieces.append(f"{piece}在[{row},{col}]")
                        # 获取该棋子的可能移动
                        moves = get_piece_possible_moves(board_state, row, col, current_player)
                        for to_row, to_col in moves:
                            available_moves.append(f"可移动: {piece}从[{row},{col}]到[{to_row},{to_col}]")
                else:  # black
                    if piece in ["将", "士", "象", "马", "车", "砲", "卒"]:
                        player_pieces.append(f"{piece}在[{row},{col}]")
                        # 获取该棋子的可能移动
                        moves = get_piece_possible_moves(board_state, row, col, current_player)
                        for to_row, to_col in moves:
                            available_moves.append(f"可移动: {piece}从[{row},{col}]到[{to_row},{to_col}]")
    
    # 限制可移动选项数量，避免prompt过长
    if len(available_moves) > 20:
        available_moves = available_moves[:20]
        available_moves.append("... (还有更多移动选项)")
    
    return f"""你是中国象棋大师。请仔细分析当前棋盘状态并选择最佳移动。

=== 棋盘状态 ===
{board_str}

=== 基本信息 ===
当前轮到：{player_text}
你的棋子：{', '.join(player_pieces)}

=== 坐标系统说明 ===
- 棋盘大小：10行×9列
- 行号：0-9（第0行是最上方黑方，第9行是最下方红方）
- 列号：0-8（第0列是最左侧，第8列是最右侧）
- 坐标格式：[行号, 列号]

=== 部分可选移动 ===
{chr(10).join(available_moves[:10]) if available_moves else "请选择合法移动"}

=== 重要规则提醒 ===
1. 必须移动自己的棋子（{player_text}）
2. 移动必须符合象棋规则
3. 不能移动到被自己棋子占据的位置
4. 仔细检查起始位置确实有你的棋子

请返回严格的JSON格式，不要任何额外文字：

{{
    "from": [起始行号, 起始列号],
    "to": [目标行号, 目标列号],
    "piece": "移动的棋子名称",
    "reason": "走棋理由"
}}

示例（红方兵前进）：
{{
    "from": [6, 0],
    "to": [5, 0],
    "piece": "兵",
    "reason": "向前进攻"
}}"""

def get_provider_headers(ai_type: str, api_key: str) -> Dict[str, str]:
    base_headers = {"Content-Type": "application/json"}
    
    if ai_type in ["openrouter", "kimi", "deepseek", "gpt"]:
        base_headers["Authorization"] = f"Bearer {api_key}"
    elif ai_type == "qwen":
        base_headers["Authorization"] = f"Bearer {api_key}"
        base_headers["X-DashScope-SSE"] = "disable"
    elif ai_type == "claude":
        base_headers["x-api-key"] = api_key
        base_headers["anthropic-version"] = "2023-06-01"
    elif ai_type == "gemini":
        base_headers = {"Content-Type": "application/json"}
    
    return base_headers

def create_provider_payload(ai_type: str, prompt: str, model: str) -> Dict[str, Any]:
    if ai_type in ["openrouter", "kimi", "deepseek", "gpt"]:
        return {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.7,
            "max_tokens": 200
        }
    elif ai_type == "qwen":
        return {
            "model": model,
            "input": {"messages": [{"role": "user", "content": prompt}]},
            "parameters": {"temperature": 0.7, "max_tokens": 200}
        }
    elif ai_type == "claude":
        return {
            "model": model,
            "max_tokens": 200,
            "messages": [{"role": "user", "content": prompt}]
        }
    elif ai_type == "gemini":
        return {
            "contents": [{
                "parts": [{"text": prompt}]
            }]
        }
    
    return {}

def parse_ai_response(response: Dict[str, Any], ai_type: str) -> Dict[str, Any]:
    try:
        print(f"开始解析{ai_type}的响应")
        
        if ai_type in ["openrouter", "kimi", "deepseek", "gpt"]:
            content = response["choices"][0]["message"]["content"]
        elif ai_type == "qwen":
            content = response["output"]["choices"][0]["message"]["content"]
        elif ai_type == "claude":
            content = response["content"][0]["text"]
        elif ai_type == "gemini":
            content = response["candidates"][0]["content"]["parts"][0]["text"]
        else:
            raise ValueError(f"Unsupported AI type: {ai_type}")
        
        print(f"提取的内容: {content}")
        
        # 尝试多种解析方法
        parsed_move = None
        
        # 方法1: 直接JSON解析
        import re, json
        json_patterns = [
            r'\{[^{}]*"from"[^{}]*"to"[^{}]*\}',  # 包含from和to的JSON
            r'\{[^{}]*\}',  # 任何JSON对象
        ]
        
        for pattern in json_patterns:
            json_matches = re.findall(pattern, content, re.IGNORECASE)
            for json_str in json_matches:
                try:
                    parsed = json.loads(json_str)
                    print(f"尝试解析JSON: {parsed}")
                    
                    # 验证并格式化
                    if "from" in parsed and "to" in parsed:
                        from_pos = parsed["from"]
                        to_pos = parsed["to"]
                        
                        # 确保坐标是数字列表格式
                        if isinstance(from_pos, list) and len(from_pos) == 2:
                            if isinstance(to_pos, list) and len(to_pos) == 2:
                                # 验证坐标范围
                                from_row, from_col = int(from_pos[0]), int(from_pos[1])
                                to_row, to_col = int(to_pos[0]), int(to_pos[1])
                                
                                if (0 <= from_row < 10 and 0 <= from_col < 9 and 
                                    0 <= to_row < 10 and 0 <= to_col < 9):
                                    parsed_move = {
                                        "from": [from_row, from_col],
                                        "to": [to_row, to_col],
                                        "piece": parsed.get("piece", ""),
                                        "reason": parsed.get("reason", "")
                                    }
                                    print(f"JSON解析成功: {parsed_move}")
                                    break
                                else:
                                    print(f"坐标超出范围: from=[{from_row},{from_col}], to=[{to_row},{to_col}]")
                except (json.JSONDecodeError, ValueError, KeyError) as e:
                    print(f"JSON解析失败: {e}")
                    continue
            
            if parsed_move:
                break
        
        # 方法2: 文本解析（如果JSON解析失败）
        if not parsed_move:
            print("JSON解析失败，尝试文本解析")
            text_patterns = [
                r'从.*?(\d+).*?(\d+).*?到.*?(\d+).*?(\d+)',  # 从X,Y到A,B
                r'(\d+)\s*,\s*(\d+).*?(\d+)\s*,\s*(\d+)',  # X,Y到A,B
                r'\[(\d+),\s*(\d+)\].*?\[(\d+),\s*(\d+)\]',  # [X,Y]到[A,B]
            ]
            
            for pattern in text_patterns:
                match = re.search(pattern, content)
                if match:
                    try:
                        groups = match.groups()
                        if len(groups) >= 4:
                            from_row, from_col, to_row, to_col = [int(x) for x in groups[:4]]
                            
                            # 验证坐标范围
                            if (0 <= from_row < 10 and 0 <= from_col < 9 and 
                                0 <= to_row < 10 and 0 <= to_col < 9):
                                parsed_move = {
                                    "from": [from_row, from_col],
                                    "to": [to_row, to_col],
                                    "piece": "",
                                    "reason": "文本解析结果"
                                }
                                print(f"文本解析成功: {parsed_move}")
                                break
                            else:
                                print(f"文本解析坐标超出范围: from=[{from_row},{from_col}], to=[{to_row},{to_col}]")
                    except ValueError as e:
                        print(f"文本解析失败: {e}")
                        continue
        
        # 方法3: 智能推测（基于常见模式）
        if not parsed_move:
            print("尝试智能推测移动")
            # 查找所有数字对
            number_pairs = re.findall(r'(\d+)[,\s]+(\d+)', content)
            if len(number_pairs) >= 2:
                try:
                    from_row, from_col = int(number_pairs[0][0]), int(number_pairs[0][1])
                    to_row, to_col = int(number_pairs[1][0]), int(number_pairs[1][1])
                    
                    if (0 <= from_row < 10 and 0 <= from_col < 9 and 
                        0 <= to_row < 10 and 0 <= to_col < 9):
                        parsed_move = {
                            "from": [from_row, from_col],
                            "to": [to_row, to_col],
                            "piece": "",
                            "reason": "智能推测结果"
                        }
                        print(f"智能推测成功: {parsed_move}")
                except ValueError as e:
                    print(f"智能推测失败: {e}")
        
        if parsed_move:
            print(f"最终解析结果: {parsed_move}")
            return parsed_move
        else:
            # 记录详细的解析失败信息
            print("=== 所有解析方法都失败了 ===")
            print(f"原始内容: {content}")
            print("尝试过的解析方法:")
            print("1. JSON格式解析")
            print("2. 文本模式匹配") 
            print("3. 智能数字对推测")
            raise ValueError(f"无法解析AI响应中的移动信息，原始内容: {content[:200]}...")
    
    except Exception as e:
        print(f"解析AI响应时出错: {str(e)}")
        print(f"原始响应内容: {response}")
        raise ValueError(f"Failed to parse AI response: {str(e)}")

@app.get("/api/game-state")
async def get_game_state():
    return {"status": "ready"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)