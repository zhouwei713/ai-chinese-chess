from backend.chess_game import ChessGame
import random
import time

def get_best_move(board_state, current_player, depth=3):
    game = ChessGame()
    game.board = board_state
    game.current_player = current_player
    
    print(f"传统AI开始分析，深度: {depth}")
    
    result = minimax_alpha_beta(game, depth, True, float('-inf'), float('inf'), current_player)
    best_move = result.get("move")
    
    if best_move:
        print(f"传统AI找到最佳移动: {best_move}")
        # 确保返回正确的格式
        return {
            "move": {
                "from": best_move["from"],
                "to": best_move["to"], 
                "piece": best_move["piece"]
            },
            "score": result.get("score", 0)
        }
    else:
        print("传统AI未找到有效移动")
        # 如果没找到移动，尝试随机移动
        moves = game.get_all_valid_moves(current_player)
        if moves:
            random_move = moves[0]  # 取第一个有效移动
            print(f"使用随机移动: {random_move}")
            return {
                "move": random_move,
                "score": 0
            }
        return None

def minimax_alpha_beta(game, depth, maximizing_player, alpha, beta, original_player):
    if depth == 0 or game.game_status != "playing":
        score = game.evaluate_position()
        if original_player == "black":
            score = -score
        return {"score": score, "move": None}
    
    moves = game.get_all_valid_moves(game.current_player)
    if not moves:
        return {"score": -10000 if maximizing_player else 10000, "move": None}
    
    best_move = None
    
    if maximizing_player:
        max_eval = float('-inf')
        for move in moves:
            from_row, from_col = move["from"]
            to_row, to_col = move["to"]
            
            # 保存当前状态
            original_piece = game.board[to_row][to_col]
            original_player_turn = game.current_player
            original_game_status = game.game_status
            
            # 执行移动
            game.board[to_row][to_col] = game.board[from_row][from_col]
            game.board[from_row][from_col] = None
            game.current_player = "black" if game.current_player == "red" else "red"
            game.check_game_status()
            
            # 递归评估
            eval_result = minimax_alpha_beta(game, depth - 1, False, alpha, beta, original_player)
            eval_score = eval_result["score"]
            
            # 恢复状态
            game.board[from_row][from_col] = game.board[to_row][to_col]
            game.board[to_row][to_col] = original_piece
            game.current_player = original_player_turn
            game.game_status = original_game_status
            
            if eval_score > max_eval:
                max_eval = eval_score
                best_move = move
            
            alpha = max(alpha, eval_score)
            if beta <= alpha:
                break
    else:
        min_eval = float('inf')
        for move in moves:
            from_row, from_col = move["from"]
            to_row, to_col = move["to"]
            
            # 保存当前状态
            original_piece = game.board[to_row][to_col]
            original_player_turn = game.current_player
            original_game_status = game.game_status
            
            # 执行移动
            game.board[to_row][to_col] = game.board[from_row][from_col]
            game.board[from_row][from_col] = None
            game.current_player = "black" if game.current_player == "red" else "red"
            game.check_game_status()
            
            # 递归评估
            eval_result = minimax_alpha_beta(game, depth - 1, True, alpha, beta, original_player)
            eval_score = eval_result["score"]
            
            # 恢复状态
            game.board[from_row][from_col] = game.board[to_row][to_col]
            game.board[to_row][to_col] = original_piece
            game.current_player = original_player_turn
            game.game_status = original_game_status
            
            if eval_score < min_eval:
                min_eval = eval_score
                best_move = move
            
            beta = min(beta, eval_score)
            if beta <= alpha:
                break
    
    return {"score": max_eval if maximizing_player else min_eval, "move": best_move}

def get_random_move(board_state, current_player):
    game = ChessGame()
    game.board = board_state
    game.current_player = current_player
    
    moves = game.get_all_valid_moves(current_player)
    if moves:
        return random.choice(moves)
    return None