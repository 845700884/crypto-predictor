// 全局配置
const CONFIG = {
    binanceAPI: 'https://api.binance.com',
    proxy: {
        http: 'http://127.0.0.1:10810',
        https: 'http://127.0.0.1:10810'
    }
};

// PWA安装相关
let deferredPrompt;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    loadPrices();
    setupEventListeners();
});

// 初始化应用
function initializeApp() {
    console.log('🚀 加密货币预测APP启动');
    
    // 检查震动支持
    if ('vibrate' in navigator) {
        console.log('✅ 设备支持震动功能');
    } else {
        console.log('❌ 设备不支持震动功能');
    }
    
    // 检查通知支持
    if ('Notification' in window) {
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }
    
    // 注册Service Worker (PWA)
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch(console.error);
    }
}

// 设置事件监听器
function setupEventListeners() {
    // 温度滑块
    document.getElementById('temperature').addEventListener('input', function(e) {
        document.getElementById('temp-value').textContent = e.target.value;
    });
    
    // 阈值滑块
    document.getElementById('alert-threshold').addEventListener('input', function(e) {
        document.getElementById('threshold-value').textContent = e.target.value + '%';
    });
    
    // PWA安装提示
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        document.getElementById('install-prompt').style.display = 'block';
    });
}

// 获取币安价格数据
async function getBinancePrice(symbol) {
    try {
        const response = await fetch(`${CONFIG.binanceAPI}/api/v3/ticker/price?symbol=${symbol}USDT`);
        const data = await response.json();
        return parseFloat(data.price);
    } catch (error) {
        console.error('获取价格失败:', error);
        return null;
    }
}

// 获取币安K线数据
async function getBinanceKlines(symbol, interval = '1m', limit = 180) {
    try {
        const url = `${CONFIG.binanceAPI}/api/v3/klines?symbol=${symbol}USDT&interval=${interval}&limit=${limit}`;
        const response = await fetch(url);
        const klines = await response.json();
        
        return klines.map(k => ({
            openTime: new Date(k[0]).toLocaleString(),
            open: parseFloat(k[1]),
            high: parseFloat(k[2]),
            low: parseFloat(k[3]),
            close: parseFloat(k[4]),
            volume: parseFloat(k[5])
        }));
    } catch (error) {
        console.error('获取K线数据失败:', error);
        return null;
    }
}

// 加载当前价格
async function loadPrices() {
    const btcPrice = await getBinancePrice('BTC');
    const ethPrice = await getBinancePrice('ETH');
    
    if (btcPrice) {
        document.getElementById('btc-price').textContent = `$${btcPrice.toFixed(2)}`;
    }
    
    if (ethPrice) {
        document.getElementById('eth-price').textContent = `$${ethPrice.toFixed(2)}`;
    }
}

// 预测币种
async function predictCoin(coinType) {
    const button = document.getElementById(`${coinType.toLowerCase()}-btn`);
    const resultDiv = document.getElementById(`${coinType.toLowerCase()}-result`);
    
    // 禁用按钮，显示加载状态
    button.disabled = true;
    button.textContent = '🔄 分析中...';
    resultDiv.innerHTML = '<div class="loading">正在获取市场数据并进行AI分析...</div>';
    
    try {
        // 1. 获取市场数据
        const klines = await getBinanceKlines(coinType, '1m', 1440);
        if (!klines) {
            throw new Error('无法获取市场数据');
        }
        
        // 2. 计算市场摘要
        const marketSummary = calculateMarketSummary(klines, coinType);
        
        // 3. 调用AI预测
        const prediction = await callAIPrediction(coinType, marketSummary);
        
        // 4. 显示结果
        displayPrediction(coinType, prediction, marketSummary);
        
        // 5. 检查是否需要提醒
        checkAlertConditions(prediction);
        
    } catch (error) {
        console.error('预测失败:', error);
        resultDiv.innerHTML = `<div class="error">❌ 预测失败: ${error.message}</div>`;
    } finally {
        // 恢复按钮状态
        button.disabled = false;
        button.textContent = `🔮 预测${coinType}`;
    }
}

// 计算市场摘要
function calculateMarketSummary(klines, symbol) {
    const latest = klines[klines.length - 1];
    const first = klines[0];
    
    const highest = Math.max(...klines.map(k => k.high));
    const lowest = Math.min(...klines.map(k => k.low));
    const avgVolume = klines.reduce((sum, k) => sum + k.volume, 0) / klines.length;
    
    const priceChange = ((latest.close - first.open) / first.open) * 100;
    
    // 计算波动性
    const prices = klines.map(k => k.close);
    const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
    const volatility = (Math.sqrt(variance) / mean) * 100;
    
    return {
        symbol,
        latestPrice: latest.close,
        highestPrice: highest,
        lowestPrice: lowest,
        priceChangePercent: priceChange,
        volatilityPercent: volatility,
        avgVolume,
        startTime: first.openTime,
        endTime: latest.openTime,
        dataPoints: klines.length
    };
}

// 调用AI预测API
async function callAIPrediction(coinType, marketData) {
    const apiUrl = document.getElementById('api-url').value;
    const apiToken = document.getElementById('api-token').value;
    const model = document.getElementById('ai-model').value;
    const temperature = parseFloat(document.getElementById('temperature').value);
    
    const marketInfo = `
最新价格: ${marketData.latestPrice.toFixed(2)} USDT
24小时价格变动: ${marketData.priceChangePercent.toFixed(2)}%
最高价: ${marketData.highestPrice.toFixed(2)} USDT
最低价: ${marketData.lowestPrice.toFixed(2)} USDT
波动性: ${marketData.volatilityPercent.toFixed(2)}%
平均成交量: ${marketData.avgVolume.toFixed(2)}
数据范围: ${marketData.startTime} 至 ${marketData.endTime}
`;

    const prompt = `分析当前${coinType}价格趋势，预测未来10分钟、30分钟、60分钟的价格走势。

以下是过去24小时的市场数据:
${marketInfo}

请结合实时价格数据和你的加密货币市场知识进行综合分析。考虑当前市场情绪、技术指标和可能的宏观经济因素。

对于每个时间段(10分钟、30分钟、60分钟)，请提供:
1. 上涨和下跌的概率(百分比)
2. 整体趋势分类: "震荡"、"上升"或"下跌"
3. 目标价格预测(可能达到的价格区间)
4. 预测理由(一句话说明预测依据)

保持回复简洁，每个时间段一行。
使用这些表情符号表示涨跌: ⬆️ ⬇️

格式示例:
10分钟: ⬆️70% ⬇️30% - 趋势: 上升 - 目标价: 45000-46000 - 理由: 技术指标显示短期看涨
30分钟: ⬆️60% ⬇️40% - 趋势: 震荡 - 目标价: 44500-46500 - 理由: 市场情绪谨慎，预计横盘整理
60分钟: ⬆️40% ⬇️60% - 趋势: 下跌 - 目标价: 43000-45000 - 理由: 宏观压力可能导致回调

重要提示: 回复必须是中文，不要使用HTML标签，严格按照格式输出三行预测结果。`;

    const response = await fetch(`${apiUrl}/chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiToken}`
        },
        body: JSON.stringify({
            model: model,
            messages: [{ role: 'user', content: prompt }],
            temperature: temperature,
            stream: false
        })
    });

    if (!response.ok) {
        throw new Error(`API请求失败: ${response.status}`);
    }

    const result = await response.json();
    return result.choices[0].message.content;
}

// 显示预测结果
function displayPrediction(coinType, prediction, marketData) {
    const resultDiv = document.getElementById(`${coinType.toLowerCase()}-result`);
    const currentTime = new Date().toLocaleString();

    let html = `
        <div style="margin-bottom: 15px;">
            <strong>📊 ${coinType} 预测结果</strong><br>
            <small>更新时间: ${currentTime}</small><br>
            <small>当前价格: $${marketData.latestPrice.toFixed(2)}</small>
        </div>

        <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 15px;">
            <strong>🎯 凯莉公式仓位建议</strong><br>
            <small>盈亏比: 胜赚0.8倍，负亏1倍</small>
        </div>
    `;

    // 解析预测结果
    const lines = prediction.trim().split('\n');
    lines.forEach(line => {
        if (line.trim() && (line.includes('10分钟') || line.includes('30分钟') || line.includes('60分钟'))) {
            const kellyRecommendation = calculateKellyRecommendation(line);
            html += `
                <div style="margin-bottom: 15px; padding: 12px; background: white; border-radius: 8px; border-left: 3px solid #007bff;">
                    <div style="font-size: 14px; margin-bottom: 8px;">${line}</div>
                    <div style="font-size: 13px; color: #666; background: #f1f3f4; padding: 8px; border-radius: 5px;">
                        ${kellyRecommendation}
                    </div>
                </div>
            `;
        }
    });

    resultDiv.innerHTML = html;
}

// 计算凯莉公式建议
function calculateKellyRecommendation(predictionLine) {
    // 提取上涨概率
    const upMatch = predictionLine.match(/⬆️(\d+)%/);
    if (!upMatch) return '【仓位: 无法计算】';

    const upProbability = parseInt(upMatch[1]) / 100;
    const timeMatch = predictionLine.match(/(\d+分钟)/);
    const timePeriod = timeMatch ? timeMatch[1] : '当前时间段';

    // 凯莉公式计算
    const winAmount = 0.8; // 胜利时赚0.8倍
    const lossAmount = 1.0; // 失败时亏1倍

    const longKelly = Math.max(0, (winAmount * upProbability - (1 - upProbability)) / winAmount);
    const shortKelly = Math.max(0, (winAmount * (1 - upProbability) - upProbability) / winAmount);

    // 使用半凯莉策略
    const halfLongKelly = longKelly / 2;
    const halfShortKelly = shortKelly / 2;

    let direction, kelly, actionText, winRate;

    if (halfLongKelly > halfShortKelly) {
        direction = '做多📈';
        kelly = halfLongKelly;
        actionText = '买入看涨';
        winRate = upProbability * 100;
    } else {
        direction = '做空📉';
        kelly = halfShortKelly;
        actionText = '买入看跌';
        winRate = (1 - upProbability) * 100;
    }

    if (kelly < 0.01) {
        return `【${timePeriod}仓位: 不建议交易❌】<br>理由: 预测胜率不足，风险大于收益`;
    }

    let strength, confidence;
    if (kelly > 0.2) {
        strength = '💰💰💰';
        confidence = '强烈建议';
    } else if (kelly > 0.1) {
        strength = '💰💰';
        confidence = '适量建仓';
    } else {
        strength = '💰';
        confidence = '谨慎小仓';
    }

    const kellyPercent = (kelly * 100).toFixed(1);

    return `【${timePeriod}仓位: ${direction} ${kellyPercent}% ${strength}】<br>
            建议: ${confidence}${actionText}，资金比例${kellyPercent}%<br>
            理由: ${direction.replace('📈', '').replace('📉', '')}胜率${winRate.toFixed(0)}%`;
}

// 检查提醒条件
function checkAlertConditions(prediction) {
    const threshold = parseInt(document.getElementById('alert-threshold').value);

    // 提取所有概率
    const upMatches = prediction.match(/⬆️(\d+)%/g);
    if (!upMatches) return;

    const probabilities = upMatches.map(match => parseInt(match.match(/\d+/)[0]));
    const maxProbability = Math.max(...probabilities);

    if (maxProbability >= threshold) {
        triggerAlert(maxProbability);
    }
}

// 触发提醒
function triggerAlert(winRate) {
    console.log(`🚨 高胜率提醒: ${winRate}%`);

    // 震动提醒
    if ('vibrate' in navigator) {
        navigator.vibrate([500, 200, 500, 200, 500]); // 强烈震动模式
    }

    // 弹窗提醒
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('🚨 高胜率提醒', {
            body: `检测到${winRate}%胜率，建议关注！`,
            icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🚨</text></svg>',
            vibrate: [500, 200, 500]
        });
    } else {
        // 浏览器弹窗
        alert(`🚨 高胜率提醒\n\n检测到${winRate}%胜率，建议关注！`);
    }

    // 页面视觉提醒
    document.body.style.background = 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)';
    setTimeout(() => {
        document.body.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    }, 3000);
}

// PWA安装功能
function installApp() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            if (choiceResult.outcome === 'accepted') {
                console.log('用户安装了PWA');
            }
            deferredPrompt = null;
            hideInstallPrompt();
        });
    }
}

function hideInstallPrompt() {
    document.getElementById('install-prompt').style.display = 'none';
}

// 定期更新价格
setInterval(loadPrices, 30000); // 每30秒更新一次价格
