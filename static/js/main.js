// 主应用程序
class ChessApp {
    constructor() {
        this.game = null;
        this.settings = storageManager.loadSettings();
        this.replayMode = false;
        this.replayIndex = 0;
        this.replayTimer = null;
        
        this.init();
    }
    
    init() {
        this.initializeGame();
        this.setupEventListeners();
        this.loadSettings();
        this.updateTimer();
        
        // 尝试加载保存的游戏
        if (this.settings.autoSave) {
            this.loadSavedGame();
        }
    }
    
    initializeGame() {
        this.game = new ChessGameClient();
    }
    
    setupEventListeners() {
        // 设置模态框事件
        this.setupSettingsModal();
        this.setupGameOverModal();
        
        // 键盘快捷键
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
        
        // 页面可见性变化时暂停/恢复计时器
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                this.updateTimer();
            } else {
                if (this.timerInterval) {
                    clearInterval(this.timerInterval);
                }
            }
        });
        
        // 页面关闭前保存游戏
        window.addEventListener('beforeunload', () => {
            if (this.settings.autoSave && this.game) {
                this.game.saveGame();
            }
        });
    }
    
    setupSettingsModal() {
        const modal = document.getElementById('settingsModal');
        const openBtn = document.getElementById('settingsBtn');
        const closeBtn = document.getElementById('closeSettings');
        const saveBtn = document.getElementById('saveSettings');
        const cancelBtn = document.getElementById('cancelSettings');
        
        openBtn.addEventListener('click', () => this.showSettings());
        closeBtn.addEventListener('click', () => this.hideSettings());
        cancelBtn.addEventListener('click', () => this.hideSettings());
        saveBtn.addEventListener('click', () => this.saveSettings());
        
        // 点击背景关闭
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.hideSettings();
            }
        });
    }
    
    setupGameOverModal() {
        const modal = document.getElementById('gameOverModal');
        const newGameBtn = document.getElementById('newGameFromModal');
        const reviewBtn = document.getElementById('reviewGame');
        
        newGameBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            this.game.newGame();
        });
        
        reviewBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            this.startReplay();
        });
    }
    
    showSettings() {
        const modal = document.getElementById('settingsModal');
        
        // 加载当前设置到界面
        document.getElementById('boardTheme').value = this.settings.boardTheme;
        document.getElementById('soundEnabled').checked = this.settings.soundEnabled;
        document.getElementById('autoSave').checked = this.settings.autoSave;
        
        modal.classList.remove('hidden');
    }
    
    hideSettings() {
        document.getElementById('settingsModal').classList.add('hidden');
    }
    
    saveSettings() {
        // 收集设置
        const newSettings = {
            boardTheme: document.getElementById('boardTheme').value,
            soundEnabled: document.getElementById('soundEnabled').checked,
            autoSave: document.getElementById('autoSave').checked
        };
        
        // 保存设置
        this.settings = { ...this.settings, ...newSettings };
        storageManager.saveSettings(this.settings);
        
        // 应用设置
        this.applySettings();
        
        this.hideSettings();
        this.showNotification('设置已保存');
    }
    
    loadSettings() {
        this.settings = storageManager.loadSettings();
        this.applySettings();
    }
    
    applySettings() {
        // 应用棋盘主题
        this.applyBoardTheme(this.settings.boardTheme);
        
        // 应用其他设置
        if (this.settings.soundEnabled) {
            this.enableSounds();
        } else {
            this.disableSounds();
        }
    }
    
    applyBoardTheme(theme) {
        const board = document.getElementById('chessBoard');
        board.className = board.className.replace(/theme-\w+/g, '');
        board.classList.add(`theme-${theme}`);
        
        // 根据主题设置样式
        switch (theme) {
            case 'wood':
                board.style.background = '#8B4513';
                break;
            case 'modern':
                board.style.background = '#2D3748';
                break;
            default:
                board.style.background = '#f4f1e8';
        }
    }
    
    enableSounds() {
        // 启用音效
        this.soundEnabled = true;
    }
    
    disableSounds() {
        // 禁用音效
        this.soundEnabled = false;
    }
    
    handleKeyboard(e) {
        if (e.ctrlKey || e.metaKey) {
            switch (e.key) {
                case 'z':
                    e.preventDefault();
                    this.game.undoMove();
                    break;
                case 'n':
                    e.preventDefault();
                    this.game.newGame();
                    break;
                case 's':
                    e.preventDefault();
                    this.game.saveGame();
                    this.showNotification('游戏已保存');
                    break;
            }
        } else {
            switch (e.key) {
                case 'Escape':
                    if (this.replayMode) {
                        this.stopReplay();
                    }
                    break;
                case ' ':
                    if (this.replayMode) {
                        e.preventDefault();
                        this.toggleReplayPause();
                    }
                    break;
                case 'ArrowLeft':
                    if (this.replayMode) {
                        e.preventDefault();
                        this.replayPrevious();
                    }
                    break;
                case 'ArrowRight':
                    if (this.replayMode) {
                        e.preventDefault();
                        this.replayNext();
                    }
                    break;
            }
        }
    }
    
    loadSavedGame() {
        const savedGame = storageManager.loadGame();
        if (savedGame && this.game) {
            if (confirm('发现保存的游戏，是否继续？')) {
                this.game.loadGame();
                this.showNotification('游戏已加载');
            }
        }
    }
    
    startReplay() {
        if (!this.game.moveHistory || this.game.moveHistory.length === 0) {
            this.showNotification('没有可回放的记录');
            return;
        }
        
        this.replayMode = true;
        this.replayIndex = 0;
        this.setupReplayUI();
        this.replayToMove(0);
    }
    
    setupReplayUI() {
        // 创建回放控制界面
        const replayControls = document.createElement('div');
        replayControls.id = 'replayControls';
        replayControls.className = 'fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-white rounded-lg shadow-lg p-4 flex items-center space-x-4 z-50';
        replayControls.innerHTML = `
            <button id="replayFirst" class="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700">⏮</button>
            <button id="replayPrev" class="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700">⏪</button>
            <button id="replayPlay" class="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700">▶</button>
            <button id="replayNext" class="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700">⏩</button>
            <button id="replayLast" class="px-3 py-1 bg-gray-600 text-white rounded hover:bg-gray-700">⏭</button>
            <span id="replayProgress" class="text-sm text-gray-600">0 / ${this.game.moveHistory.length}</span>
            <button id="replayExit" class="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700">退出</button>
        `;
        
        document.body.appendChild(replayControls);
        
        // 绑定事件
        document.getElementById('replayFirst').addEventListener('click', () => this.replayToMove(0));
        document.getElementById('replayPrev').addEventListener('click', () => this.replayPrevious());
        document.getElementById('replayPlay').addEventListener('click', () => this.toggleReplayPause());
        document.getElementById('replayNext').addEventListener('click', () => this.replayNext());
        document.getElementById('replayLast').addEventListener('click', () => this.replayToMove(this.game.moveHistory.length));
        document.getElementById('replayExit').addEventListener('click', () => this.stopReplay());
    }
    
    replayToMove(moveIndex) {
        this.replayIndex = Math.max(0, Math.min(moveIndex, this.game.moveHistory.length));
        
        // 重置棋盘到初始状态
        this.game.board = this.game.initBoard();
        this.game.currentPlayer = "red";
        
        // 重新执行到指定步数的移动
        for (let i = 0; i < this.replayIndex; i++) {
            const move = this.game.moveHistory[i];
            const [fromRow, fromCol] = move.from;
            const [toRow, toCol] = move.to;
            
            this.game.board[toRow][toCol] = this.game.board[fromRow][fromCol];
            this.game.board[fromRow][fromCol] = null;
            this.game.currentPlayer = this.game.currentPlayer === "red" ? "black" : "red";
        }
        
        this.game.renderBoard();
        this.updateReplayProgress();
    }
    
    replayNext() {
        if (this.replayIndex < this.game.moveHistory.length) {
            this.replayToMove(this.replayIndex + 1);
        }
    }
    
    replayPrevious() {
        if (this.replayIndex > 0) {
            this.replayToMove(this.replayIndex - 1);
        }
    }
    
    toggleReplayPause() {
        const playBtn = document.getElementById('replayPlay');
        
        if (this.replayTimer) {
            clearInterval(this.replayTimer);
            this.replayTimer = null;
            playBtn.textContent = '▶';
        } else {
            this.replayTimer = setInterval(() => {
                if (this.replayIndex >= this.game.moveHistory.length) {
                    this.toggleReplayPause();
                } else {
                    this.replayNext();
                }
            }, 1000);
            playBtn.textContent = '⏸';
        }
    }
    
    stopReplay() {
        this.replayMode = false;
        
        if (this.replayTimer) {
            clearInterval(this.replayTimer);
            this.replayTimer = null;
        }
        
        // 移除回放控制界面
        const controls = document.getElementById('replayControls');
        if (controls) {
            controls.remove();
        }
        
        // 恢复到最新状态
        this.replayToMove(this.game.moveHistory.length);
    }
    
    updateReplayProgress() {
        const progress = document.getElementById('replayProgress');
        if (progress) {
            progress.textContent = `${this.replayIndex} / ${this.game.moveHistory.length}`;
        }
    }
    
    updateTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
        }
        
        this.timerInterval = setInterval(() => {
            if (this.game && !this.replayMode) {
                this.game.updateUI();
            }
        }, 1000);
    }
    
    showNotification(message, type = 'info') {
        // 创建通知元素
        const notification = document.createElement('div');
        notification.className = `fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg text-white max-w-sm transform translate-x-full transition-transform duration-300`;
        
        switch (type) {
            case 'success':
                notification.classList.add('bg-green-600');
                break;
            case 'error':
                notification.classList.add('bg-red-600');
                break;
            case 'warning':
                notification.classList.add('bg-yellow-600');
                break;
            default:
                notification.classList.add('bg-blue-600');
        }
        
        notification.textContent = message;
        document.body.appendChild(notification);
        
        // 动画显示
        setTimeout(() => {
            notification.classList.remove('translate-x-full');
        }, 100);
        
        // 自动隐藏
        setTimeout(() => {
            notification.classList.add('translate-x-full');
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    window.chessApp = new ChessApp();
});