class StorageManager {
    constructor() {
        this.gameKey = 'chessGame';
        this.settingsKey = 'chessSettings';
        this.historyKey = 'chessHistory';
        this.apiKeysKey = 'chessApiKeys';
        
        this.defaultSettings = {
            boardTheme: 'classic',
            soundEnabled: true,
            autoSave: true,
            difficulty: 'medium',
            showMoveHints: true,
            animationSpeed: 'normal'
        };
    }
    
    // 游戏状态管理
    saveGame(gameData) {
        try {
            const saveData = {
                ...gameData,
                timestamp: Date.now(),
                version: '1.0'
            };
            localStorage.setItem(this.gameKey, JSON.stringify(saveData));
            return true;
        } catch (error) {
            console.error('保存游戏失败:', error);
            return false;
        }
    }
    
    loadGame() {
        try {
            const saved = localStorage.getItem(this.gameKey);
            if (saved) {
                const gameData = JSON.parse(saved);
                // 验证数据完整性
                if (this.validateGameData(gameData)) {
                    return gameData;
                }
            }
            return null;
        } catch (error) {
            console.error('加载游戏失败:', error);
            return null;
        }
    }
    
    deleteGame() {
        try {
            localStorage.removeItem(this.gameKey);
            return true;
        } catch (error) {
            console.error('删除游戏失败:', error);
            return false;
        }
    }
    
    validateGameData(data) {
        return data && 
               data.board && 
               Array.isArray(data.board) && 
               data.board.length === 10 &&
               data.currentPlayer &&
               Array.isArray(data.moveHistory);
    }
    
    // 设置管理
    saveSettings(settings) {
        try {
            const mergedSettings = { ...this.defaultSettings, ...settings };
            localStorage.setItem(this.settingsKey, JSON.stringify(mergedSettings));
            return true;
        } catch (error) {
            console.error('保存设置失败:', error);
            return false;
        }
    }
    
    loadSettings() {
        try {
            const saved = localStorage.getItem(this.settingsKey);
            if (saved) {
                const settings = JSON.parse(saved);
                return { ...this.defaultSettings, ...settings };
            }
            return this.defaultSettings;
        } catch (error) {
            console.error('加载设置失败:', error);
            return this.defaultSettings;
        }
    }
    
    // API密钥管理
    saveApiKeys(apiKeys) {
        try {
            // 加密敏感信息
            const encryptedKeys = this.encryptApiKeys(apiKeys);
            localStorage.setItem(this.apiKeysKey, JSON.stringify(encryptedKeys));
            return true;
        } catch (error) {
            console.error('保存API密钥失败:', error);
            return false;
        }
    }
    
    loadApiKeys() {
        try {
            const saved = localStorage.getItem(this.apiKeysKey);
            if (saved) {
                const encryptedKeys = JSON.parse(saved);
                return this.decryptApiKeys(encryptedKeys);
            }
            return {};
        } catch (error) {
            console.error('加载API密钥失败:', error);
            return {};
        }
    }
    
    encryptApiKeys(apiKeys) {
        // 简单的Base64编码（实际应用中应使用更强的加密）
        const encrypted = {};
        for (const [provider, key] of Object.entries(apiKeys)) {
            if (key) {
                encrypted[provider] = btoa(key);
            }
        }
        return encrypted;
    }
    
    decryptApiKeys(encryptedKeys) {
        // 解码Base64
        const decrypted = {};
        for (const [provider, encryptedKey] of Object.entries(encryptedKeys)) {
            if (encryptedKey) {
                try {
                    decrypted[provider] = atob(encryptedKey);
                } catch (error) {
                    console.error(`解密${provider}密钥失败:`, error);
                }
            }
        }
        return decrypted;
    }
    
    // 历史记录管理
    saveGameHistory(gameResult) {
        try {
            const history = this.loadGameHistory();
            const historyEntry = {
                id: Date.now(),
                timestamp: new Date().toISOString(),
                result: gameResult,
                moveCount: gameResult.moveHistory.length,
                duration: gameResult.duration || 0,
                gameMode: gameResult.gameMode || 'unknown'
            };
            
            history.unshift(historyEntry);
            
            // 只保留最近100场游戏
            if (history.length > 100) {
                history.splice(100);
            }
            
            localStorage.setItem(this.historyKey, JSON.stringify(history));
            return true;
        } catch (error) {
            console.error('保存历史记录失败:', error);
            return false;
        }
    }
    
    loadGameHistory() {
        try {
            const saved = localStorage.getItem(this.historyKey);
            if (saved) {
                return JSON.parse(saved);
            }
            return [];
        } catch (error) {
            console.error('加载历史记录失败:', error);
            return [];
        }
    }
    
    getGameStats() {
        const history = this.loadGameHistory();
        const stats = {
            totalGames: history.length,
            wins: 0,
            losses: 0,
            draws: 0,
            winRate: 0,
            averageMoves: 0,
            averageDuration: 0,
            longestGame: 0,
            shortestGame: Infinity
        };
        
        if (history.length === 0) {
            stats.shortestGame = 0;
            return stats;
        }
        
        let totalMoves = 0;
        let totalDuration = 0;
        
        history.forEach(game => {
            if (game.result === 'win') stats.wins++;
            else if (game.result === 'loss') stats.losses++;
            else stats.draws++;
            
            totalMoves += game.moveCount || 0;
            totalDuration += game.duration || 0;
            
            if (game.moveCount > stats.longestGame) {
                stats.longestGame = game.moveCount;
            }
            if (game.moveCount < stats.shortestGame) {
                stats.shortestGame = game.moveCount;
            }
        });
        
        stats.winRate = (stats.wins / history.length * 100).toFixed(1);
        stats.averageMoves = (totalMoves / history.length).toFixed(1);
        stats.averageDuration = (totalDuration / history.length).toFixed(0);
        
        return stats;
    }
    
    // 导出/导入功能
    exportData() {
        try {
            const data = {
                game: this.loadGame(),
                settings: this.loadSettings(),
                history: this.loadGameHistory(),
                exportTime: new Date().toISOString(),
                version: '1.0'
            };
            
            const dataStr = JSON.stringify(data, null, 2);
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = `chess-backup-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            return true;
        } catch (error) {
            console.error('导出数据失败:', error);
            return false;
        }
    }
    
    importData(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    
                    if (this.validateImportData(data)) {
                        if (data.settings) this.saveSettings(data.settings);
                        if (data.history) localStorage.setItem(this.historyKey, JSON.stringify(data.history));
                        if (data.game) this.saveGame(data.game);
                        
                        resolve(true);
                    } else {
                        reject(new Error('导入数据格式无效'));
                    }
                } catch (error) {
                    reject(new Error('解析导入文件失败: ' + error.message));
                }
            };
            reader.onerror = () => reject(new Error('读取文件失败'));
            reader.readAsText(file);
        });
    }
    
    validateImportData(data) {
        return data && 
               data.version && 
               (data.game || data.settings || data.history);
    }
    
    // 清理存储
    clearAllData() {
        try {
            localStorage.removeItem(this.gameKey);
            localStorage.removeItem(this.settingsKey);
            localStorage.removeItem(this.historyKey);
            localStorage.removeItem(this.apiKeysKey);
            return true;
        } catch (error) {
            console.error('清理数据失败:', error);
            return false;
        }
    }
    
    // 获取存储使用情况
    getStorageUsage() {
        try {
            let totalSize = 0;
            const sizes = {};
            
            for (const key of [this.gameKey, this.settingsKey, this.historyKey, this.apiKeysKey]) {
                const item = localStorage.getItem(key);
                const size = item ? new Blob([item]).size : 0;
                sizes[key] = size;
                totalSize += size;
            }
            
            return {
                total: totalSize,
                breakdown: sizes,
                formatted: this.formatBytes(totalSize)
            };
        } catch (error) {
            console.error('获取存储使用情况失败:', error);
            return { total: 0, breakdown: {}, formatted: '0 B' };
        }
    }
    
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// 全局存储管理器实例
window.storageManager = new StorageManager();