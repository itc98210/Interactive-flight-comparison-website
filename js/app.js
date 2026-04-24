// 初始化 Lucide 圖示
lucide.createIcons();

// DOM 元素
const themeToggle = document.getElementById('theme-toggle');
const searchBtn = document.getElementById('search-btn');
const monitorBtn = document.getElementById('monitor-btn');
const destSelect = document.getElementById('destination');
const dDateInput = document.getElementById('depart-date');
const rDateInput = document.getElementById('return-date');
const thresholdInput = document.getElementById('threshold');

const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const lastUpdate = document.getElementById('last-update');

const bestPriceEl = document.getElementById('best-price');
const bestPriceCard = document.getElementById('best-price-card');
const routeInfo = document.getElementById('route-info');
const savingsInfo = document.getElementById('savings-info');
const tableBody = document.getElementById('table-body');

let priceChart = null;
let monitorInterval = null;

// 設定預設日期 (出發: 明天, 回程: 4天後)
const today = new Date();
const tmr = new Date(today); tmr.setDate(tmr.getDate() + 1);
const ret = new Date(today); ret.setDate(ret.getDate() + 4);

dDateInput.value = tmr.toISOString().split('T')[0];
rDateInput.value = ret.toISOString().split('T')[0];

// 城市名稱映射
const cityMap = {
    'oka': '沖繩', 'fuk': '福岡', 'osa': '大阪', 
    'tyo': '東京', 'sel': '首爾', 'pus': '釜山'
};

// 深色/淺色模式切換
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const target = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('theme', target);
    updateThemeIcon(target);
    
    // 更新圖表顏色
    if(priceChart) {
        priceChart.options.scales.x.ticks.color = target === 'dark' ? '#F3F6F9' : '#263238';
        priceChart.options.scales.y.ticks.color = target === 'dark' ? '#F3F6F9' : '#263238';
        priceChart.update();
    }
}

function updateThemeIcon(theme) {
    const iconName = theme === 'light' ? 'moon' : 'sun';
    themeToggle.innerHTML = `<i data-lucide="${iconName}"></i>`;
    lucide.createIcons();
}

themeToggle.addEventListener('click', toggleTheme);
initTheme();

// 模擬資料產生器
function generateMockData(basePrice) {
    const dates = [];
    const prices = [];
    const tableData = [];
    let minPrice = Infinity;
    
    let currentDDate = new Date(dDateInput.value);
    
    for(let i=0; i<7; i++) {
        const dateStr = currentDDate.toISOString().split('T')[0].substring(5); // MM-DD
        // 隨機波動價格 ±15%
        const fluctuation = 1 + ((Math.random() * 0.3) - 0.15);
        let price = Math.floor(basePrice * fluctuation / 10) * 10;
        
        dates.push(dateStr);
        prices.push(price);
        tableData.push({ date: dateStr, price: price });
        
        if(price < minPrice) minPrice = price;
        currentDDate.setDate(currentDDate.getDate() + 1);
    }
    
    return { dates, prices, tableData, minPrice };
}

// 初始化/更新圖表
function updateChart(dates, prices) {
    const ctx = document.getElementById('priceChart').getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#F3F6F9' : '#263238';
    
    if(priceChart) priceChart.destroy();
    
    priceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: '預估價格 (TWD)',
                data: prices,
                borderColor: '#00BFA5',
                backgroundColor: 'rgba(0, 191, 165, 0.2)',
                borderWidth: 2,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#006064',
                pointRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { ticks: { color: textColor }, grid: { display: false } },
                y: { ticks: { color: textColor }, grid: { color: isDark ? '#1E4976' : '#B2EBF2' } }
            }
        }
    });
}

// 執行查詢
function doSearch() {
    searchBtn.innerHTML = `<i data-lucide="loader" class="lucide-spin"></i> 查詢中...`;
    lucide.createIcons();
    
    // 取得輸入值
    const dest = destSelect.value;
    const destName = cityMap[dest];
    const threshold = parseInt(thresholdInput.value, 10);
    
    // 模擬 API 延遲
    setTimeout(() => {
        const basePrices = { 'oka': 7500, 'fuk': 8500, 'osa': 9500, 'tyo': 11000, 'sel': 7000, 'pus': 6500 };
        const data = generateMockData(basePrices[dest]);
        
        // 更新圖表
        updateChart(data.dates, data.prices);
        
        // 更新表格
        tableBody.innerHTML = '';
        data.tableData.forEach(item => {
            const isMin = item.price === data.minPrice;
            const isBelowThreshold = item.price < threshold;
            const statusHtml = isMin ? '<span class="badge" style="background:#FF1744">最低</span>' : '';
            
            tableBody.innerHTML += `
                <tr style="${isMin ? 'background:rgba(0,191,165,0.1)' : ''}">
                    <td>${item.date} 出發</td>
                    <td class="text-right font-mono ${isBelowThreshold ? 'text-danger' : ''}">${item.price.toLocaleString()}</td>
                    <td>${statusHtml}</td>
                </tr>
            `;
        });
        
        // 更新大卡片
        bestPriceEl.innerText = data.minPrice.toLocaleString();
        routeInfo.innerText = `台北(TPE) → ${destName}(${dest.toUpperCase()})`;
        
        if (data.minPrice < threshold) {
            const save = threshold - data.minPrice;
            savingsInfo.innerHTML = `<i data-lucide="bell-ring"></i> 低於門檻！省 TWD ${save.toLocaleString()}`;
            bestPriceCard.classList.add('alert');
            // 如果填了 TG Token 且在監控中，這裡可以觸發推播 (前端模擬不實作實際 API 呼叫)
        } else {
            savingsInfo.innerText = `尚未達到門檻 (TWD ${threshold.toLocaleString()})`;
            bestPriceCard.classList.remove('alert');
        }
        
        // 更新狀態時間
        const now = new Date();
        lastUpdate.innerText = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
        
        // 恢復按鈕
        searchBtn.innerHTML = `<i data-lucide="search"></i> 立即查詢`;
        lucide.createIcons();
        
    }, 1500);
}

// 監聽按鈕
searchBtn.addEventListener('click', doSearch);

monitorBtn.addEventListener('click', () => {
    if(monitorInterval) {
        // 停止監控
        clearInterval(monitorInterval);
        monitorInterval = null;
        monitorBtn.innerHTML = `<i data-lucide="radar"></i> 啟動監控`;
        monitorBtn.classList.remove('btn-danger');
        monitorBtn.classList.add('btn-secondary');
        
        statusDot.classList.remove('active');
        statusDot.classList.add('stopped');
        statusText.innerText = '系統待命中';
    } else {
        // 啟動監控
        doSearch(); // 先查一次
        monitorInterval = setInterval(doSearch, 10000); // 模擬每10秒查一次
        
        monitorBtn.innerHTML = `<i data-lucide="pause-circle"></i> 停止監控`;
        monitorBtn.classList.remove('btn-secondary');
        monitorBtn.classList.add('btn-danger');
        
        statusDot.classList.remove('stopped');
        statusDot.classList.add('active');
        statusText.innerText = '即時監控中...';
    }
    lucide.createIcons();
});

// 測試推播 (僅視覺模擬)
document.getElementById('test-tg-btn').addEventListener('click', () => {
    const token = document.getElementById('tg-token').value;
    const chatId = document.getElementById('tg-chat-id').value;
    if(!token || !chatId) {
        alert('請先填寫 Token 與 Chat ID');
        return;
    }
    alert('測試推播發送成功！(此為前端模擬，不會實際發送)');
});

// 初始載入假資料圖表
updateChart(['--','--','--','--','--'], [0,0,0,0,0]);
