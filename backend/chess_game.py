class ChessGame:
    def __init__(self):
        self.board = self.init_board()
        self.current_player = "red"
        self.move_history = []
        self.game_status = "playing"
        
    def init_board(self):
        board = [[None for _ in range(9)] for _ in range(10)]
        
        # 红方（下方）
        board[9] = ["車", "馬", "相", "仕", "帥", "仕", "相", "馬", "車"]
        board[7] = [None, "炮", None, None, None, None, None, "炮", None]
        board[6] = ["兵", None, "兵", None, "兵", None, "兵", None, "兵"]
        
        # 黑方（上方）
        board[0] = ["车", "马", "象", "士", "将", "士", "象", "马", "车"]
        board[2] = [None, "砲", None, None, None, None, None, "砲", None]
        board[3] = ["卒", None, "卒", None, "卒", None, "卒", None, "卒"]
        
        return board
    
    def is_valid_position(self, row, col):
        return 0 <= row < 10 and 0 <= col < 9
    
    def get_piece_moves(self, row, col):
        piece = self.board[row][col]
        if not piece:
            return []
        
        moves = []
        piece_type = self.get_piece_type(piece)
        
        if piece_type == "帥" or piece_type == "将":
            moves = self.get_king_moves(row, col)
        elif piece_type == "仕" or piece_type == "士":
            moves = self.get_advisor_moves(row, col)
        elif piece_type == "相" or piece_type == "象":
            moves = self.get_elephant_moves(row, col)
        elif piece_type == "馬" or piece_type == "马":
            moves = self.get_horse_moves(row, col)
        elif piece_type == "車" or piece_type == "车":
            moves = self.get_rook_moves(row, col)
        elif piece_type == "炮":
            moves = self.get_cannon_moves(row, col)
        elif piece_type == "兵" or piece_type == "卒":
            moves = self.get_pawn_moves(row, col)
        
        return moves
    
    def get_piece_type(self, piece):
        piece_map = {
            "帥": "帥", "将": "帥",
            "仕": "仕", "士": "仕", 
            "相": "相", "象": "相",
            "馬": "馬", "马": "馬",
            "車": "車", "车": "車",
            "炮": "炮", "砲": "炮",
            "兵": "兵", "卒": "兵"
        }
        return piece_map.get(piece, piece)
    
    def is_red_piece(self, piece):
        return piece in ["帥", "仕", "相", "馬", "車", "炮", "兵"]
    
    def get_king_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 帅/将只能在九宫格内移动
        palace_rows = range(7, 10) if is_red else range(0, 3)
        palace_cols = range(3, 6)
        
        for dr, dc in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            new_row, new_col = row + dr, col + dc
            if (new_row in palace_rows and new_col in palace_cols):
                target = self.board[new_row][new_col]
                if not target or self.is_red_piece(target) != is_red:
                    moves.append((new_row, new_col))
        
        return moves
    
    def get_advisor_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 仕/士只能在九宫格内斜着走
        palace_rows = range(7, 10) if is_red else range(0, 3)
        palace_cols = range(3, 6)
        
        for dr, dc in [(1, 1), (1, -1), (-1, 1), (-1, -1)]:
            new_row, new_col = row + dr, col + dc
            if (new_row in palace_rows and new_col in palace_cols):
                target = self.board[new_row][new_col]
                if not target or self.is_red_piece(target) != is_red:
                    moves.append((new_row, new_col))
        
        return moves
    
    def get_elephant_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 相/象不能过河
        valid_rows = range(5, 10) if is_red else range(0, 5)
        
        for dr, dc in [(2, 2), (2, -2), (-2, 2), (-2, -2)]:
            new_row, new_col = row + dr, col + dc
            if (self.is_valid_position(new_row, new_col) and 
                new_row in valid_rows):
                # 检查象眼是否被堵
                eye_row, eye_col = row + dr//2, col + dc//2
                if not self.board[eye_row][eye_col]:
                    target = self.board[new_row][new_col]
                    if not target or self.is_red_piece(target) != is_red:
                        moves.append((new_row, new_col))
        
        return moves
    
    def get_horse_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 马走日字，检查马腿
        horse_moves = [
            (2, 1, 1, 0), (2, -1, 1, 0), (-2, 1, -1, 0), (-2, -1, -1, 0),
            (1, 2, 0, 1), (-1, 2, 0, 1), (1, -2, 0, -1), (-1, -2, 0, -1)
        ]
        
        for dr, dc, leg_r, leg_c in horse_moves:
            new_row, new_col = row + dr, col + dc
            leg_row, leg_col = row + leg_r, col + leg_c
            
            if (self.is_valid_position(new_row, new_col) and 
                not self.board[leg_row][leg_col]):
                target = self.board[new_row][new_col]
                if not target or self.is_red_piece(target) != is_red:
                    moves.append((new_row, new_col))
        
        return moves
    
    def get_rook_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 车走直线
        for dr, dc in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            for i in range(1, 10):
                new_row, new_col = row + dr * i, col + dc * i
                if not self.is_valid_position(new_row, new_col):
                    break
                
                target = self.board[new_row][new_col]
                if target:
                    if self.is_red_piece(target) != is_red:
                        moves.append((new_row, new_col))
                    break
                else:
                    moves.append((new_row, new_col))
        
        return moves
    
    def get_cannon_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 炮走直线，吃子需要翻山
        for dr, dc in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            platform_found = False
            for i in range(1, 10):
                new_row, new_col = row + dr * i, col + dc * i
                if not self.is_valid_position(new_row, new_col):
                    break
                
                target = self.board[new_row][new_col]
                if target:
                    if not platform_found:
                        platform_found = True
                    else:
                        if self.is_red_piece(target) != is_red:
                            moves.append((new_row, new_col))
                        break
                else:
                    if not platform_found:
                        moves.append((new_row, new_col))
        
        return moves
    
    def get_pawn_moves(self, row, col):
        moves = []
        piece = self.board[row][col]
        is_red = self.is_red_piece(piece)
        
        # 兵/卒的移动规则
        if is_red:
            # 红兵向上走
            if row > 4:  # 未过河
                new_row = row - 1
                if self.is_valid_position(new_row, col):
                    target = self.board[new_row][col]
                    if not target or not self.is_red_piece(target):
                        moves.append((new_row, col))
            else:  # 已过河
                for dr, dc in [(-1, 0), (0, 1), (0, -1)]:
                    new_row, new_col = row + dr, col + dc
                    if self.is_valid_position(new_row, new_col):
                        target = self.board[new_row][new_col]
                        if not target or not self.is_red_piece(target):
                            moves.append((new_row, new_col))
        else:
            # 黑卒向下走
            if row < 5:  # 未过河
                new_row = row + 1
                if self.is_valid_position(new_row, col):
                    target = self.board[new_row][col]
                    if not target or self.is_red_piece(target):
                        moves.append((new_row, col))
            else:  # 已过河
                for dr, dc in [(1, 0), (0, 1), (0, -1)]:
                    new_row, new_col = row + dr, col + dc
                    if self.is_valid_position(new_row, new_col):
                        target = self.board[new_row][new_col]
                        if not target or self.is_red_piece(target):
                            moves.append((new_row, new_col))
        
        return moves
    
    def is_valid_move(self, from_row, from_col, to_row, to_col):
        if not self.is_valid_position(from_row, from_col) or not self.is_valid_position(to_row, to_col):
            return False
        
        piece = self.board[from_row][from_col]
        if not piece:
            return False
        
        # 检查是否是当前玩家的棋子
        is_red = self.is_red_piece(piece)
        if (self.current_player == "red") != is_red:
            return False
        
        # 检查目标位置
        target = self.board[to_row][to_col]
        if target and self.is_red_piece(target) == is_red:
            return False
        
        # 检查移动是否符合棋子规则
        valid_moves = self.get_piece_moves(from_row, from_col)
        return (to_row, to_col) in valid_moves
    
    def make_move(self, from_row, from_col, to_row, to_col):
        if not self.is_valid_move(from_row, from_col, to_row, to_col):
            return False
        
        piece = self.board[from_row][from_col]
        captured = self.board[to_row][to_col]
        
        # 记录移动
        move = {
            "from": [from_row, from_col],
            "to": [to_row, to_col],
            "piece": piece,
            "captured": captured,
            "timestamp": "2025-01-01T00:00:00"
        }
        self.move_history.append(move)
        
        # 执行移动
        self.board[to_row][to_col] = piece
        self.board[from_row][from_col] = None
        
        # 检查游戏状态
        self.check_game_status()
        
        # 切换玩家
        self.current_player = "black" if self.current_player == "red" else "red"
        
        return True
    
    def check_game_status(self):
        # 检查将/帅是否被吃
        red_king_found = False
        black_king_found = False
        
        for row in range(10):
            for col in range(9):
                piece = self.board[row][col]
                if piece == "帥":
                    red_king_found = True
                elif piece == "将":
                    black_king_found = True
        
        if not red_king_found:
            self.game_status = "black_wins"
        elif not black_king_found:
            self.game_status = "red_wins"
        else:
            self.game_status = "playing"
    
    def undo_move(self):
        if not self.move_history:
            return False
        
        last_move = self.move_history.pop()
        from_row, from_col = last_move["from"]
        to_row, to_col = last_move["to"]
        
        # 恢复棋子位置
        self.board[from_row][from_col] = last_move["piece"]
        self.board[to_row][to_col] = last_move["captured"]
        
        # 切换玩家
        self.current_player = "black" if self.current_player == "red" else "red"
        
        # 重新检查游戏状态
        self.check_game_status()
        
        return True
    
    def get_all_valid_moves(self, player):
        moves = []
        for row in range(10):
            for col in range(9):
                piece = self.board[row][col]
                if piece and ((player == "red" and self.is_red_piece(piece)) or 
                             (player == "black" and not self.is_red_piece(piece))):
                    piece_moves = self.get_piece_moves(row, col)
                    for to_row, to_col in piece_moves:
                        moves.append({
                            "from": [row, col],
                            "to": [to_row, to_col],
                            "piece": piece
                        })
        return moves
    
    def evaluate_position(self):
        piece_values = {
            "帥": 10000, "将": 10000,
            "仕": 20, "士": 20,
            "相": 20, "象": 20,
            "馬": 40, "马": 40,
            "車": 90, "车": 90,
            "炮": 45, "砲": 45,
            "兵": 10, "卒": 10
        }
        
        score = 0
        for row in range(10):
            for col in range(9):
                piece = self.board[row][col]
                if piece:
                    value = piece_values.get(piece, 0)
                    if self.is_red_piece(piece):
                        score += value
                    else:
                        score -= value
        
        return score