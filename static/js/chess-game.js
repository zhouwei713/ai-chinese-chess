class ChessGameClient {
    constructor() {
        this.board = this.initBoard();
        this.currentPlayer = "red";
        this.selectedPiece = null;
        this.moveHistory = [];
        this.gameStatus = "playing";
        this.validMoves = [];
        this.gameStartTime = Date.now();
        this.turnCount = 1;
        
        this.initEventListeners();
        this.renderBoard();
        this.updateUI();
    }
    
    initBoard() {
        const board = Array(10).fill(null).map(() => Array(9).fill(null));
        
        // 红方（下方）
        board[9] = ["車", "馬", "相", "仕", "帥", "仕", "相", "馬", "車"];
        board[7] = [null, "炮", null, null, null, null, null, "炮", null];
        board[6] = ["兵", null, "兵", null, "兵", null, "兵", null, "兵"];
        
        // 黑方（上方）
        board[0] = ["车", "马", "象", "士", "将", "士", "象", "马", "车"];
        board[2] = [null, "砲", null, null, null, null, null, "砲", null];
        board[3] = ["卒", null, "卒", null, "卒", null, "卒", null, "卒"];
        
        return board;
    }
    
    initEventListeners() {
        // 棋盘点击事件
        document.getElementById('chessBoard').addEventListener('click', (e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const col = Math.round((x - 25) / 50);
            const row = Math.round((y - 25) / 50);
            
            if (this.isValidPosition(row, col)) {
                this.handleBoardClick(row, col);
            }
        });
        
        // 控制按钮事件
        document.getElementById('newGameBtn').addEventListener('click', () => this.newGame());
        document.getElementById('undoBtn').addEventListener('click', () => this.undoMove());
        document.getElementById('replayBtn').addEventListener('click', () => this.startReplay());
        document.getElementById('settingsBtn').addEventListener('click', () => this.showSettings());
        
        // 游戏模式变化
        document.querySelectorAll('input[name="gameMode"]').forEach(radio => {
            radio.addEventListener('change', (e) => this.handleGameModeChange(e.target.value));
        });
        
        // AI提供商变化
        document.getElementById('aiProvider').addEventListener('change', (e) => {
            this.handleAIProviderChange(e.target.value);
        });
    }
    
    isValidPosition(row, col) {
        return row >= 0 && row < 10 && col >= 0 && col < 9;
    }
    
    isRedPiece(piece) {
        return piece && ["帥", "仕", "相", "馬", "車", "炮", "兵"].includes(piece);
    }
    
    handleBoardClick(row, col) {
        if (this.gameStatus !== "playing") return;
        
        const rect = document.getElementById('chessBoard').getBoundingClientRect();
        
        // 根据棋盘实际大小调整点击坐标计算
        const boardWidth = rect.width;
        const boardHeight = rect.height;
        const cellWidth = (boardWidth - 50) / 8;
        const cellHeight = (boardHeight - 50) / 9;
        
        // 重新计算点击的行列坐标
        const clickX = event.clientX - rect.left;
        const clickY = event.clientY - rect.top;
        
        const actualCol = Math.round((clickX - 25) / cellWidth);
        const actualRow = Math.round((clickY - 25) / cellHeight);
        
        // 使用实际计算的坐标
        row = actualRow;
        col = actualCol;
        
        if (!this.isValidPosition(row, col)) return;
        
        const piece = this.board[row][col];
        
        if (this.selectedPiece) {
            // 已选择棋子，尝试移动
            const [fromRow, fromCol] = this.selectedPiece;
            
            if (row === fromRow && col === fromCol) {
                // 取消选择
                this.selectedPiece = null;
                this.validMoves = [];
            } else if (this.isValidMove(fromRow, fromCol, row, col)) {
                // 执行移动
                this.makeMove(fromRow, fromCol, row, col);
            } else if (piece && this.canSelectPiece(piece)) {
                // 选择新棋子
                this.selectPiece(row, col);
            } else {
                // 无效移动
                this.selectedPiece = null;
                this.validMoves = [];
            }
        } else {
            // 未选择棋子，尝试选择
            if (piece && this.canSelectPiece(piece)) {
                this.selectPiece(row, col);
            }
        }
        
        this.renderBoard();
    }
    
    canSelectPiece(piece) {
        const isRed = this.isRedPiece(piece);
        return (this.currentPlayer === "red" && isRed) || 
               (this.currentPlayer === "black" && !isRed);
    }
    
    selectPiece(row, col) {
        this.selectedPiece = [row, col];
        this.validMoves = this.getValidMoves(row, col);
    }
    
    getValidMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];
        
        const moves = [];
        const pieceType = this.getPieceType(piece);
        
        switch (pieceType) {
            case "帥":
                moves.push(...this.getKingMoves(row, col));
                break;
            case "仕":
                moves.push(...this.getAdvisorMoves(row, col));
                break;
            case "相":
                moves.push(...this.getElephantMoves(row, col));
                break;
            case "馬":
                moves.push(...this.getHorseMoves(row, col));
                break;
            case "車":
                moves.push(...this.getRookMoves(row, col));
                break;
            case "炮":
                moves.push(...this.getCannonMoves(row, col));
                break;
            case "兵":
                moves.push(...this.getPawnMoves(row, col));
                break;
        }
        
        return moves.filter(([r, c]) => this.isValidPosition(r, c));
    }
    
    getPieceType(piece) {
        const pieceMap = {
            "帥": "帥", "将": "帥",
            "仕": "仕", "士": "仕", 
            "相": "相", "象": "相",
            "馬": "馬", "马": "馬",
            "車": "車", "车": "車",
            "炮": "炮", "砲": "炮",
            "兵": "兵", "卒": "兵"
        };
        return pieceMap[piece] || piece;
    }
    
    getKingMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        const palaceRows = isRed ? [7, 8, 9] : [0, 1, 2];
        const palaceCols = [3, 4, 5];
        
        const directions = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        
        for (const [dr, dc] of directions) {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (palaceRows.includes(newRow) && palaceCols.includes(newCol)) {
                const target = this.board[newRow][newCol];
                if (!target || this.isRedPiece(target) !== isRed) {
                    moves.push([newRow, newCol]);
                }
            }
        }
        
        return moves;
    }
    
    getAdvisorMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        const palaceRows = isRed ? [7, 8, 9] : [0, 1, 2];
        const palaceCols = [3, 4, 5];
        
        const directions = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
        
        for (const [dr, dc] of directions) {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (palaceRows.includes(newRow) && palaceCols.includes(newCol)) {
                const target = this.board[newRow][newCol];
                if (!target || this.isRedPiece(target) !== isRed) {
                    moves.push([newRow, newCol]);
                }
            }
        }
        
        return moves;
    }
    
    getElephantMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        const validRows = isRed ? [5, 6, 7, 8, 9] : [0, 1, 2, 3, 4];
        
        const elephantMoves = [[2, 2], [2, -2], [-2, 2], [-2, -2]];
        
        for (const [dr, dc] of elephantMoves) {
            const newRow = row + dr;
            const newCol = col + dc;
            
            if (this.isValidPosition(newRow, newCol) && validRows.includes(newRow)) {
                const eyeRow = row + dr / 2;
                const eyeCol = col + dc / 2;
                
                if (!this.board[eyeRow][eyeCol]) {
                    const target = this.board[newRow][newCol];
                    if (!target || this.isRedPiece(target) !== isRed) {
                        moves.push([newRow, newCol]);
                    }
                }
            }
        }
        
        return moves;
    }
    
    getHorseMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        const horseMoves = [
            [2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0],
            [1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1]
        ];
        
        for (const [dr, dc, legR, legC] of horseMoves) {
            const newRow = row + dr;
            const newCol = col + dc;
            const legRow = row + legR;
            const legCol = col + legC;
            
            if (this.isValidPosition(newRow, newCol) && !this.board[legRow][legCol]) {
                const target = this.board[newRow][newCol];
                if (!target || this.isRedPiece(target) !== isRed) {
                    moves.push([newRow, newCol]);
                }
            }
        }
        
        return moves;
    }
    
    getRookMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        const directions = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        
        for (const [dr, dc] of directions) {
            for (let i = 1; i < 10; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                
                if (!this.isValidPosition(newRow, newCol)) break;
                
                const target = this.board[newRow][newCol];
                if (target) {
                    if (this.isRedPiece(target) !== isRed) {
                        moves.push([newRow, newCol]);
                    }
                    break;
                } else {
                    moves.push([newRow, newCol]);
                }
            }
        }
        
        return moves;
    }
    
    getCannonMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        const directions = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        
        for (const [dr, dc] of directions) {
            let platformFound = false;
            
            for (let i = 1; i < 10; i++) {
                const newRow = row + dr * i;
                const newCol = col + dc * i;
                
                if (!this.isValidPosition(newRow, newCol)) break;
                
                const target = this.board[newRow][newCol];
                if (target) {
                    if (!platformFound) {
                        platformFound = true;
                    } else {
                        if (this.isRedPiece(target) !== isRed) {
                            moves.push([newRow, newCol]);
                        }
                        break;
                    }
                } else {
                    if (!platformFound) {
                        moves.push([newRow, newCol]);
                    }
                }
            }
        }
        
        return moves;
    }
    
    getPawnMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const isRed = this.isRedPiece(piece);
        
        if (isRed) {
            if (row > 4) {
                const newRow = row - 1;
                if (this.isValidPosition(newRow, col)) {
                    const target = this.board[newRow][col];
                    if (!target || !this.isRedPiece(target)) {
                        moves.push([newRow, col]);
                    }
                }
            } else {
                const directions = [[-1, 0], [0, 1], [0, -1]];
                for (const [dr, dc] of directions) {
                    const newRow = row + dr;
                    const newCol = col + dc;
                    if (this.isValidPosition(newRow, newCol)) {
                        const target = this.board[newRow][newCol];
                        if (!target || !this.isRedPiece(target)) {
                            moves.push([newRow, newCol]);
                        }
                    }
                }
            }
        } else {
            if (row < 5) {
                const newRow = row + 1;
                if (this.isValidPosition(newRow, col)) {
                    const target = this.board[newRow][col];
                    if (!target || this.isRedPiece(target)) {
                        moves.push([newRow, col]);
                    }
                }
            } else {
                const directions = [[1, 0], [0, 1], [0, -1]];
                for (const [dr, dc] of directions) {
                    const newRow = row + dr;
                    const newCol = col + dc;
                    if (this.isValidPosition(newRow, newCol)) {
                        const target = this.board[newRow][newCol];
                        if (!target || this.isRedPiece(target)) {
                            moves.push([newRow, newCol]);
                        }
                    }
                }
            }
        }
        
        return moves;
    }
    
    isValidMove(fromRow, fromCol, toRow, toCol) {
        return this.validMoves.some(([r, c]) => r === toRow && c === toCol);
    }
    
    async makeMove(fromRow, fromCol, toRow, toCol) {
        const piece = this.board[fromRow][fromCol];
        const captured = this.board[toRow][toCol];
        
        const move = {
            from: [fromRow, fromCol],
            to: [toRow, toCol],
            piece: piece,
            captured: captured,
            timestamp: new Date().toISOString()
        };
        
        this.moveHistory.push(move);
        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = null;
        
        this.selectedPiece = null;
        this.validMoves = [];
        
        this.checkGameStatus();
        this.updateMoveHistory();
        this.updateCapturedPieces();
        
        if (this.gameStatus === "playing") {
            this.currentPlayer = this.currentPlayer === "red" ? "black" : "red";
            this.turnCount++;
        }
        
        // 强制刷新界面 - 这是关键的修复
        this.renderBoard();
        this.updateUI();
        
        console.log('移动完成，界面已刷新');
        
        if (this.gameStatus !== "playing") {
            this.showGameOver();
        } else {
            // 自动保存
            if (document.getElementById('autoSave').checked) {
                this.saveGame();
            }
            
            // 如果是AI回合，请求AI移动
            const gameMode = document.querySelector('input[name="gameMode"]:checked').value;
            if (this.shouldRequestAIMove(gameMode)) {
                await this.requestAIMove();
            }
        }
    }
    
    shouldRequestAIMove(gameMode) {
        console.log(`检查是否需要AI移动: 游戏模式=${gameMode}, 当前玩家=${this.currentPlayer}`);
        
        if (gameMode === "human-vs-traditional" || gameMode === "human-vs-llm") {
            const needAI = this.currentPlayer === "black";
            console.log(`人机对战模式，${this.currentPlayer}方行棋，需要AI: ${needAI}`);
            return needAI;
        } else if (gameMode === "ai-vs-ai") {
            console.log('AI对战模式，总是需要AI移动');
            return true;
        }
        console.log('人人对战模式，不需要AI');
        return false;
    }
    
    async requestAIMove() {
        const gameMode = document.querySelector('input[name="gameMode"]:checked').value;
        const aiProvider = document.getElementById('aiProvider').value;
        const apiKey = document.getElementById('apiKey').value;
        const model = document.getElementById('model').value;
        
        const aiThinking = document.getElementById('aiThinking');
        aiThinking.textContent = "思考中...";
        
        console.log('=== AI开始思考 ===');
        console.log('游戏模式:', gameMode);
        console.log('AI提供商:', aiProvider);
        console.log('当前玩家:', this.currentPlayer);
        console.log('当前棋盘状态:', this.board);
        
        try {
            const response = await fetch('/api/ai-move', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    board_state: this.board,
                    current_player: this.currentPlayer,
                    ai_type: aiProvider,
                    api_key: apiKey || undefined,
                    model: model || undefined
                })
            });
            
            if (!response.ok) {
                throw new Error(`AI请求失败: ${response.status}`);
            }
            
            const result = await response.json();
            console.log('=== AI响应结果 ===');
            console.log('原始响应:', result);
            
            const aiMove = result.move;
            console.log('AI移动:', aiMove);
            
            if (result.thinking) {
                console.log('=== AI思考过程 ===');
                console.log(result.thinking);
                aiThinking.textContent = result.thinking.slice(0, 20) + '...';
            }
            
            if (aiMove && aiMove.from && aiMove.to) {
                const [fromRow, fromCol] = aiMove.from;
                const [toRow, toCol] = aiMove.to;
                
                console.log(`AI决定移动: 从 [${fromRow}, ${fromCol}] 到 [${toRow}, ${toCol}]`);
                console.log(`目标位置的棋子: ${this.board[fromRow][fromCol]}`);
                console.log(`移动到位置: ${this.board[toRow][toCol] || '空'}`);
                
                // 检查移动是否有效
                if (this.isValidPosition(fromRow, fromCol) && this.isValidPosition(toRow, toCol)) {
                    const piece = this.board[fromRow][fromCol];
                    console.log(`起始位置棋子: ${piece || '无'}`);
                    
                    if (piece) {
                        // 检查是否是当前玩家的棋子
                        const isPieceRed = this.isRedPiece(piece);
                        const isCurrentPlayerRed = this.currentPlayer === "red";
                        
                        console.log(`棋子是红方: ${isPieceRed}, 当前玩家是红方: ${isCurrentPlayerRed}`);
                        
                        if (isPieceRed === isCurrentPlayerRed) {
                            // 进一步验证移动的有效性
                            const validMoves = this.getValidMoves(fromRow, fromCol);
                            const isValidMove = validMoves.some(([r, c]) => r === toRow && c === toCol);
                            
                            console.log(`棋子的有效移动: ${JSON.stringify(validMoves)}`);
                            console.log(`AI移动是否有效: ${isValidMove}`);
                            
                            if (isValidMove) {
                                console.log('移动验证通过，开始执行移动');
                                
                                // 先选中棋子（视觉效果）
                                this.selectPiece(fromRow, fromCol);
                                this.renderBoard();
                                
                                // 延迟一下让用户看到选中效果，然后执行移动
                                setTimeout(() => {
                                    console.log('执行AI移动');
                                    // 直接更新棋盘状态
                                    const piece = this.board[fromRow][fromCol];
                                    const captured = this.board[toRow][toCol];
                                    
                                    const move = {
                                        from: [fromRow, fromCol],
                                        to: [toRow, toCol],
                                        piece: piece,
                                        captured: captured,
                                        timestamp: new Date().toISOString()
                                    };
                                    
                                    this.moveHistory.push(move);
                                    this.board[toRow][toCol] = piece;
                                    this.board[fromRow][fromCol] = null;
                                    
                                    this.selectedPiece = null;
                                    this.validMoves = [];
                                    
                                    this.checkGameStatus();
                                    this.updateMoveHistory();
                                    this.updateCapturedPieces();
                                    
                                    // 切换玩家
                                    if (this.gameStatus === "playing") {
                                        this.currentPlayer = this.currentPlayer === "red" ? "black" : "red";
                                        this.turnCount++;
                                    }
                                    
                                    // 强制刷新界面
                                    this.renderBoard();
                                    this.updateUI();
                                    
                                    console.log('AI移动完成，界面已刷新');
                                    
                                    // 检查是否游戏结束
                                    if (this.gameStatus !== "playing") {
                                        this.showGameOver();
                                    } else {
                                        // 自动保存
                                        if (document.getElementById('autoSave').checked) {
                                            this.saveGame();
                                        }
                                        
                                        // 如果是AI对战模式，继续请求下一个AI移动
                                        const gameMode = document.querySelector('input[name="gameMode"]:checked').value;
                                        if (this.shouldRequestAIMove(gameMode)) {
                                            setTimeout(() => {
                                                this.requestAIMove();
                                            }, 1000);
                                        }
                                    }
                                }, 800);
                            } else {
                                console.error('=== AI移动规则验证失败 ===');
                                console.error(`AI试图移动: ${piece} 从 [${fromRow}, ${fromCol}] 到 [${toRow}, ${toCol}]`);
                                console.error(`该棋子的所有有效移动:`, validMoves);
                                console.error('可能的问题:');
                                console.error('1. AI计算的目标位置不符合棋子移动规则');
                                console.error('2. 目标位置被阻挡或无法到达');
                                console.error('3. 违反了象棋的特殊规则（如马被蹩腿、象被塞眼等）');
                                
                                // 提供具体的错误信息
                                let errorDetail = "移动不符合象棋规则";
                                const pieceType = this.getPieceType(piece);
                                if (validMoves.length === 0) {
                                    errorDetail = `${piece}当前无法移动（被困或无有效位置）`;
                                } else {
                                    const validTargets = validMoves.map(([r, c]) => `[${r},${c}]`).join(', ');
                                    errorDetail = `${piece}只能移动到: ${validTargets}`;
                                }
                                
                                aiThinking.textContent = `AI错误：${errorDetail}`;
                                
                                // 显示调试信息给用户
                                console.log('=== 为AI提供学习信息 ===');
                                console.log(`棋盘状态快照:`, this.board);
                                console.log(`当前轮次: ${this.currentPlayer}`);
                                console.log(`尝试移动的棋子: ${piece} (${pieceType})`);
                                console.log(`起始位置 [${fromRow}, ${fromCol}] 的实际棋子:`, this.board[fromRow][fromCol]);
                                console.log(`目标位置 [${toRow}, ${toCol}] 的状态:`, this.board[toRow][toCol] || '空');
                                
                                // 自动切换到传统AI作为应急措施
                                console.log('尝试传统AI后备方案...');
                                setTimeout(() => {
                                    this.requestTraditionalAIMove();
                                }, 2000);
                            }
                        } else {
                            console.error('AI试图移动不属于自己的棋子');
                            aiThinking.textContent = "AI错误：试图移动对方棋子";
                        }
                    } else {
                        console.error(`AI试图移动空位置的棋子，位置[${fromRow}, ${fromCol}]为空`);
                        console.log('完整棋盘状态:');
                        this.board.forEach((row, i) => {
                            console.log(`第${i}行:`, row);
                        });
                        aiThinking.textContent = "AI错误：移动位置为空";
                    }
                } else {
                    console.error('AI移动位置超出棋盘范围');
                    aiThinking.textContent = "AI错误：移动位置无效";
                }
            } else {
                console.error('AI返回了无效的移动');
                console.log('期望格式: {from: [row, col], to: [row, col]}');
                aiThinking.textContent = "AI错误：无效移动";
            }
            
        } catch (error) {
            console.error('=== AI移动错误 ===');
            console.error('错误详情:', error);
            aiThinking.textContent = "AI错误";
            alert('AI移动失败: ' + error.message);
        }
    }
    
    async requestTraditionalAIMove() {
        console.log('=== 切换到传统AI后备方案 ===');
        const aiThinking = document.getElementById('aiThinking');
        aiThinking.textContent = "使用传统AI后备...";
        
        try {
            const response = await fetch('/api/ai-move', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    board_state: this.board,
                    current_player: this.currentPlayer,
                    ai_type: "traditional"
                })
            });
            
            if (!response.ok) {
                throw new Error(`传统AI请求失败: ${response.status}`);
            }
            
            const result = await response.json();
            console.log('传统AI后备响应:', result);
            
            const aiMove = result.move;
            if (aiMove && aiMove.from && aiMove.to) {
                const [fromRow, fromCol] = aiMove.from;
                const [toRow, toCol] = aiMove.to;
                
                console.log(`传统AI移动: 从 [${fromRow}, ${fromCol}] 到 [${toRow}, ${toCol}]`);
                
                // 验证并执行传统AI的移动
                if (this.isValidPosition(fromRow, fromCol) && this.isValidPosition(toRow, toCol)) {
                    const piece = this.board[fromRow][fromCol];
                    if (piece) {
                        const validMoves = this.getValidMoves(fromRow, fromCol);
                        const isValidMove = validMoves.some(([r, c]) => r === toRow && c === toCol);
                        
                        if (isValidMove) {
                            await this.makeMove(fromRow, fromCol, toRow, toCol);
                            aiThinking.textContent = "传统AI完成移动";
                            console.log('传统AI后备方案成功');
                        } else {
                            aiThinking.textContent = "传统AI移动也无效";
                            console.error('连传统AI的移动也无效，可能棋盘状态有问题');
                        }
                    }
                }
            } else {
                aiThinking.textContent = "传统AI无有效移动";
                console.error('传统AI没有返回有效移动');
            }
            
        } catch (error) {
            console.error('传统AI后备方案也失败:', error);
            aiThinking.textContent = "所有AI都失败";
        }
    }
    
    checkGameStatus() {
        let redKingFound = false;
        let blackKingFound = false;
        
        for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 9; col++) {
                const piece = this.board[row][col];
                if (piece === "帥") {
                    redKingFound = true;
                } else if (piece === "将") {
                    blackKingFound = true;
                }
            }
        }
        
        if (!redKingFound) {
            this.gameStatus = "black_wins";
        } else if (!blackKingFound) {
            this.gameStatus = "red_wins";
        }
    }
    
    undoMove() {
        if (this.moveHistory.length === 0) return;
        
        const lastMove = this.moveHistory.pop();
        const [fromRow, fromCol] = lastMove.from;
        const [toRow, toCol] = lastMove.to;
        
        this.board[fromRow][fromCol] = lastMove.piece;
        this.board[toRow][toCol] = lastMove.captured;
        
        this.currentPlayer = this.currentPlayer === "red" ? "black" : "red";
        this.turnCount--;
        this.gameStatus = "playing";
        
        this.selectedPiece = null;
        this.validMoves = [];
        
        this.renderBoard();
        this.updateUI();
        this.updateMoveHistory();
        this.updateCapturedPieces();
    }
    
    newGame() {
        this.board = this.initBoard();
        this.currentPlayer = "red";
        this.selectedPiece = null;
        this.moveHistory = [];
        this.gameStatus = "playing";
        this.validMoves = [];
        this.gameStartTime = Date.now();
        this.turnCount = 1;
        
        this.renderBoard();
        this.updateUI();
        this.updateMoveHistory();
        this.updateCapturedPieces();
        
        document.getElementById('gameOverModal').classList.add('hidden');
    }
    
    renderBoard() {
        const piecesContainer = document.getElementById('pieces');
        const hintsContainer = document.getElementById('moveHints');
        
        piecesContainer.innerHTML = '';
        hintsContainer.innerHTML = '';
        
        // 渲染棋子
        for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 9; col++) {
                const piece = this.board[row][col];
                if (piece) {
                    this.renderPiece(piecesContainer, piece, row, col);
                }
            }
        }
        
        // 渲染移动提示
        if (this.selectedPiece) {
            const [selectedRow, selectedCol] = this.selectedPiece;
            this.renderSelectedPiece(hintsContainer, selectedRow, selectedCol);
            
            this.validMoves.forEach(([row, col]) => {
                this.renderValidMove(hintsContainer, row, col);
            });
        }
        
        // 渲染最后一步移动
        if (this.moveHistory.length > 0) {
            const lastMove = this.moveHistory[this.moveHistory.length - 1];
            this.renderLastMove(hintsContainer, lastMove);
        }
    }
    
    renderPiece(container, piece, row, col) {
        const boardWidth = document.getElementById('chessBoard').clientWidth || 450;
        const boardHeight = document.getElementById('chessBoard').clientHeight || 500;
        
        // 根据棋盘实际大小调整坐标
        const cellWidth = (boardWidth - 50) / 8;
        const cellHeight = (boardHeight - 50) / 9;
        
        const x = 25 + col * cellWidth;
        const y = 25 + row * cellHeight;
        
        const isRed = this.isRedPiece(piece);
        const isSelected = this.selectedPiece && this.selectedPiece[0] === row && this.selectedPiece[1] === col;
        
        const pieceGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        pieceGroup.classList.add('chess-piece');
        if (isRed) pieceGroup.classList.add('red');
        else pieceGroup.classList.add('black');
        if (isSelected) pieceGroup.classList.add('selected-piece');
        
        // 根据棋盘大小调整棋子半径
        const radius = Math.min(cellWidth, cellHeight) * 0.45;
        
        // 创建外圈阴影
        const shadowCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        shadowCircle.setAttribute('cx', x + 1);
        shadowCircle.setAttribute('cy', y + 1);
        shadowCircle.setAttribute('r', radius);
        shadowCircle.setAttribute('fill', 'rgba(0,0,0,0.3)');
        shadowCircle.setAttribute('stroke', 'none');
        
        // 创建棋子背景圆
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', radius);
        
        // 使用白色渐变填充
        circle.setAttribute('fill', 'url(#whitePieceGradient)');
        
        // 设置边框颜色
        if (isRed) {
            circle.setAttribute('stroke', '#dc2626');
        } else {
            circle.setAttribute('stroke', '#1f2937');
        }
        
        // 选中状态的视觉效果
        if (isSelected) {
            circle.setAttribute('stroke-width', '4');
            circle.setAttribute('filter', 'url(#glow)');
        } else {
            circle.setAttribute('stroke-width', '3');
        }
        
        // 创建内圈增加立体感
        const innerCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        innerCircle.setAttribute('cx', x);
        innerCircle.setAttribute('cy', y - radius * 0.25);
        innerCircle.setAttribute('r', radius * 0.25);
        innerCircle.setAttribute('fill', 'rgba(255,255,255,0.6)');
        innerCircle.setAttribute('stroke', 'none');
        innerCircle.setAttribute('filter', 'url(#innerShadow)');
        
        // 创建文字
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', x);
        text.setAttribute('y', y + radius * 0.35);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'middle');
        
        // 设置文字颜色
        if (isRed) {
            text.setAttribute('fill', '#fbbf24');
        } else {
            text.setAttribute('fill', '#ffffff');
        }
        
        // 设置字体
        text.setAttribute('font-family', '"KaiTi", "楷体", "STKaiti", "华文楷体", serif');
        text.setAttribute('font-weight', '900');
        text.setAttribute('font-style', 'normal');
        
        // 根据棋盘大小调整字体大小
        const fontSize = Math.max(20, radius * 1.1);
        text.setAttribute('font-size', fontSize);
        
        // 添加文字描边增强清晰度
        text.setAttribute('stroke', '#000000');
        text.setAttribute('stroke-width', '0.5');
        text.setAttribute('paint-order', 'stroke fill');
        
        text.textContent = piece;
        
        pieceGroup.appendChild(shadowCircle);
        pieceGroup.appendChild(circle);
        pieceGroup.appendChild(innerCircle);
        pieceGroup.appendChild(text);
        container.appendChild(pieceGroup);
    }
    
    renderSelectedPiece(container, row, col) {
        // 选中效果已经在 renderPiece 中通过颜色变化实现，不需要额外的视觉元素
    }
    
    renderValidMove(container, row, col) {
        const x = 25 + col * 50;
        const y = 25 + row * 50;
        
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', this.board[row][col] ? '22' : '8');
        circle.classList.add('valid-move');
        
        container.appendChild(circle);
    }
    
    renderLastMove(container, move) {
        const [fromRow, fromCol] = move.from;
        const [toRow, toCol] = move.to;
        
        const fromX = 25 + fromCol * 50;
        const fromY = 25 + fromRow * 50;
        const toX = 25 + toCol * 50;
        const toY = 25 + toRow * 50;
        
        const fromCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        fromCircle.setAttribute('cx', fromX);
        fromCircle.setAttribute('cy', fromY);
        fromCircle.setAttribute('r', '20');
        fromCircle.classList.add('last-move');
        
        const toCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        toCircle.setAttribute('cx', toX);
        toCircle.setAttribute('cy', toY);
        toCircle.setAttribute('r', '20');
        toCircle.classList.add('last-move');
        
        container.appendChild(fromCircle);
        container.appendChild(toCircle);
    }
    
    updateUI() {
        document.getElementById('currentPlayer').textContent = this.currentPlayer === "red" ? "红方" : "黑方";
        document.getElementById('currentPlayer').className = this.currentPlayer === "red" ? "text-red-600" : "text-gray-800";
        document.getElementById('turnCount').textContent = this.turnCount;
        
        const gameTime = Math.floor((Date.now() - this.gameStartTime) / 1000);
        const minutes = Math.floor(gameTime / 60);
        const seconds = gameTime % 60;
        document.getElementById('gameTime').textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        let statusText = "游戏进行中";
        if (this.gameStatus === "red_wins") {
            statusText = "红方获胜";
        } else if (this.gameStatus === "black_wins") {
            statusText = "黑方获胜";
        }
        document.getElementById('gameStatus').textContent = statusText;
    }
    
    updateMoveHistory() {
        const container = document.getElementById('moveHistory');
        container.innerHTML = '';
        
        this.moveHistory.forEach((move, index) => {
            const moveDiv = document.createElement('div');
            moveDiv.className = 'flex justify-between text-xs p-1 hover:bg-gray-100 rounded';
            
            const moveText = `${index + 1}. ${move.piece} ${this.positionToText(move.from)} → ${this.positionToText(move.to)}`;
            const capturedText = move.captured ? `吃${move.captured}` : '';
            
            moveDiv.innerHTML = `
                <span>${moveText}</span>
                <span class="text-red-600">${capturedText}</span>
            `;
            
            container.appendChild(moveDiv);
        });
        
        container.scrollTop = container.scrollHeight;
    }
    
    updateCapturedPieces() {
        const redContainer = document.getElementById('capturedRed');
        const blackContainer = document.getElementById('capturedBlack');
        
        redContainer.innerHTML = '';
        blackContainer.innerHTML = '';
        
        this.moveHistory.forEach(move => {
            if (move.captured) {
                const pieceSpan = document.createElement('span');
                pieceSpan.className = 'inline-block w-6 h-6 text-center text-xs border rounded';
                pieceSpan.textContent = move.captured;
                
                if (this.isRedPiece(move.captured)) {
                    pieceSpan.classList.add('bg-red-100', 'text-red-800', 'border-red-300');
                    redContainer.appendChild(pieceSpan);
                } else {
                    pieceSpan.classList.add('bg-gray-100', 'text-gray-800', 'border-gray-300');
                    blackContainer.appendChild(pieceSpan);
                }
            }
        });
    }
    
    positionToText([row, col]) {
        return `${String.fromCharCode(97 + col)}${10 - row}`;
    }
    
    handleGameModeChange(mode) {
        const aiSettings = document.getElementById('aiSettings');
        const aiProvider = document.getElementById('aiProvider');
        
        if (mode === "human-vs-human") {
            aiSettings.style.display = 'none';
        } else {
            aiSettings.style.display = 'block';
            
            if (mode === "human-vs-traditional") {
                aiProvider.value = 'traditional';
                this.handleAIProviderChange('traditional');
            }
        }
    }
    
    handleAIProviderChange(provider) {
        const apiKeySection = document.getElementById('apiKeySection');
        const modelSection = document.getElementById('modelSection');
        
        if (provider === 'traditional') {
            apiKeySection.style.display = 'none';
            modelSection.style.display = 'none';
        } else {
            apiKeySection.style.display = 'block';
            modelSection.style.display = 'block';
        }
    }
    
    showSettings() {
        document.getElementById('settingsModal').classList.remove('hidden');
    }
    
    showGameOver() {
        const modal = document.getElementById('gameOverModal');
        const title = document.getElementById('gameOverTitle');
        const message = document.getElementById('gameOverMessage');
        
        if (this.gameStatus === "red_wins") {
            title.textContent = "红方获胜！";
            message.textContent = "恭喜红方赢得了这局比赛";
        } else if (this.gameStatus === "black_wins") {
            title.textContent = "黑方获胜！";
            message.textContent = "恭喜黑方赢得了这局比赛";
        }
        
        modal.classList.remove('hidden');
    }
    
    saveGame() {
        const gameData = {
            board: this.board,
            currentPlayer: this.currentPlayer,
            moveHistory: this.moveHistory,
            gameStatus: this.gameStatus,
            gameStartTime: this.gameStartTime,
            turnCount: this.turnCount,
            timestamp: Date.now()
        };
        
        localStorage.setItem('chessGame', JSON.stringify(gameData));
    }
    
    loadGame() {
        const saved = localStorage.getItem('chessGame');
        if (saved) {
            const gameData = JSON.parse(saved);
            this.board = gameData.board;
            this.currentPlayer = gameData.currentPlayer;
            this.moveHistory = gameData.moveHistory;
            this.gameStatus = gameData.gameStatus;
            this.gameStartTime = gameData.gameStartTime;
            this.turnCount = gameData.turnCount;
            
            this.renderBoard();
            this.updateUI();
            this.updateMoveHistory();
            this.updateCapturedPieces();
            
            return true;
        }
        return false;
    }
    
    startReplay() {
        // 回放功能实现
        console.log('开始回放');
    }
}