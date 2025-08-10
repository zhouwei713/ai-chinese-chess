class AIInterface {
    constructor() {
        this.providers = {
            openrouter: {
                name: "OpenRouter",
                models: ["anthropic/claude-3-haiku", "meta-llama/llama-3.1-8b-instruct", "openai/gpt-3.5-turbo"]
            },
            qwen: {
                name: "通义千问",
                models: ["qwen-turbo", "qwen-plus", "qwen-max"]
            },
            kimi: {
                name: "Kimi",
                models: ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"]
            },
            deepseek: {
                name: "DeepSeek",
                models: ["deepseek-chat", "deepseek-coder"]
            },
            gemini: {
                name: "Gemini",
                models: ["gemini-pro", "gemini-pro-vision"]
            },
            claude: {
                name: "Claude",
                models: ["claude-3-haiku-20240307", "claude-3-sonnet-20240229"]
            },
            gpt: {
                name: "GPT",
                models: ["gpt-3.5-turbo", "gpt-4", "gpt-4-turbo"]
            }
        };
        
        this.initializeProviderUI();
    }
    
    initializeProviderUI() {
        const providerSelect = document.getElementById('aiProvider');
        const modelInput = document.getElementById('model');
        
        providerSelect.addEventListener('change', (e) => {
            this.updateModelSuggestions(e.target.value);
        });
        
        // 为模型输入框添加自动完成
        this.addModelAutocomplete(modelInput);
    }
    
    updateModelSuggestions(provider) {
        const modelInput = document.getElementById('model');
        const providerConfig = this.providers[provider];
        
        if (providerConfig && providerConfig.models.length > 0) {
            modelInput.placeholder = `推荐: ${providerConfig.models[0]}`;
            modelInput.setAttribute('list', 'modelSuggestions');
            
            // 创建或更新datalist
            let datalist = document.getElementById('modelSuggestions');
            if (!datalist) {
                datalist = document.createElement('datalist');
                datalist.id = 'modelSuggestions';
                document.body.appendChild(datalist);
            }
            
            datalist.innerHTML = '';
            providerConfig.models.forEach(model => {
                const option = document.createElement('option');
                option.value = model;
                datalist.appendChild(option);
            });
        } else {
            modelInput.placeholder = '模型名称(可选)';
            modelInput.removeAttribute('list');
        }
    }
    
    addModelAutocomplete(input) {
        let currentProvider = 'traditional';
        
        input.addEventListener('focus', () => {
            currentProvider = document.getElementById('aiProvider').value;
            this.updateModelSuggestions(currentProvider);
        });
    }
    
    async testConnection(provider, apiKey, model) {
        try {
            const response = await fetch('/api/test-ai-connection', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ai_type: provider,
                    api_key: apiKey,
                    model: model
                })
            });
            
            const result = await response.json();
            return { success: response.ok, message: result.message || '连接成功' };
        } catch (error) {
            return { success: false, message: error.message };
        }
    }
    
    validateApiKey(provider, apiKey) {
        if (provider === 'traditional') {
            return { valid: true, message: '传统AI不需要API密钥' };
        }
        
        if (!apiKey || apiKey.trim() === '') {
            return { valid: false, message: 'API密钥不能为空' };
        }
        
        // 基本格式验证
        const patterns = {
            openrouter: /^sk-or-v1-[a-f0-9]{64}$/,
            qwen: /^sk-[a-f0-9]{32}$/,
            kimi: /^sk-[a-zA-Z0-9]{48}$/,
            deepseek: /^sk-[a-f0-9]{48}$/,
            claude: /^sk-ant-api03-[a-zA-Z0-9_-]{95}$/,
            gpt: /^sk-[a-zA-Z0-9]{48}$/
        };
        
        const pattern = patterns[provider];
        if (pattern && !pattern.test(apiKey)) {
            return { valid: false, message: 'API密钥格式不正确' };
        }
        
        return { valid: true, message: 'API密钥格式正确' };
    }
    
    createChessPrompt(boardState, currentPlayer) {
        let boardStr = '';
        for (let row = 0; row < 10; row++) {
            let rowStr = '';
            for (let col = 0; col < 9; col++) {
                const piece = boardState[row][col];
                rowStr += (piece || '  ') + '|';
            }
            boardStr += rowStr.slice(0, -1) + '\n';
        }
        
        const playerText = currentPlayer === 'red' ? '红方' : '黑方';
        
        return `你是一个中国象棋大师。当前棋盘状态如下：

${boardStr}

当前轮到：${playerText}

请分析棋局并给出最佳走法。考虑以下因素：
1. 保护己方将/帅的安全
2. 寻找攻击对方将/帅的机会
3. 控制关键位置
4. 子力价值最大化
5. 战术组合

返回格式（只返回JSON，不要其他内容）：
{
    "from": [行, 列],
    "to": [行, 列],
    "piece": "棋子名称",
    "reason": "走棋理由"
}`;
    }
    
    parseAIResponse(responseText) {
        try {
            // 尝试直接解析JSON
            const parsed = JSON.parse(responseText);
            if (parsed.from && parsed.to) {
                return parsed;
            }
        } catch (e) {
            // 如果直接解析失败，尝试提取JSON
        }
        
        // 使用正则表达式提取JSON
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            try {
                const parsed = JSON.parse(jsonMatch[0]);
                if (parsed.from && parsed.to) {
                    return parsed;
                }
            } catch (e) {
                console.error('JSON解析失败:', e);
            }
        }
        
        // 如果都失败了，尝试解析文本格式
        return this.parseTextResponse(responseText);
    }
    
    parseTextResponse(responseText) {
        // 尝试解析文本格式的回复
        const lines = responseText.split('\n');
        let from = null, to = null, piece = null, reason = null;
        
        for (const line of lines) {
            if (line.includes('从') && line.includes('到')) {
                // 解析移动描述
                const match = line.match(/从.*?([a-i][1-9]).*?到.*?([a-i][1-9])/);
                if (match) {
                    from = this.textToPosition(match[1]);
                    to = this.textToPosition(match[2]);
                }
            }
            
            if (line.includes('棋子') || line.includes('移动')) {
                // 提取棋子名称
                const pieceMatch = line.match(/(车|马|象|士|将|炮|卒|車|馬|相|仕|帥|兵)/);
                if (pieceMatch) {
                    piece = pieceMatch[1];
                }
            }
            
            if (line.includes('理由') || line.includes('因为')) {
                reason = line.replace(/.*?(理由|因为)[:：]?\s*/, '');
            }
        }
        
        if (from && to) {
            return { from, to, piece, reason };
        }
        
        throw new Error('无法解析AI回复');
    }
    
    textToPosition(text) {
        // 将 "a1" 格式转换为 [row, col]
        const col = text.charCodeAt(0) - 97; // 'a' = 97
        const row = 10 - parseInt(text[1]);
        return [row, col];
    }
    
    positionToText([row, col]) {
        // 将 [row, col] 转换为 "a1" 格式
        return String.fromCharCode(97 + col) + (10 - row);
    }
}

// 全局AI接口实例
window.aiInterface = new AIInterface();