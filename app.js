// ==========================================
// CONFIGURATION
// ==========================================
const CONFIG = {
    DEMO_MODE: true,
    UPDATE_INTERVAL: 5000, // 5 seconds
    
    // Sensor Ranges
    TEMP_MIN: 25,
    TEMP_MAX: 35,
    HUMID_MIN: 60,
    HUMID_MAX: 90,
    PRESSURE_MIN: 1000,
    PRESSURE_MAX: 1020,
    RAIN_PROBABILITY: 50, // 50% chance of rain for testing (increased from 20)
    MAX_RAINFALL: 100,
    
    // Chart Settings
    MAX_DATA_POINTS: 20,
    ANIMATION_DURATION: 750,
    
    // ThingSpeak (for production)
    THINGSPEAK: {
        CHANNEL_ID: 'YOUR_CHANNEL_ID',
        READ_API_KEY: 'YOUR_READ_API_KEY',
        WRITE_API_KEY: 'YOUR_WRITE_API_KEY',
        LED_CHANNEL_ID: 'YOUR_LED_CHANNEL_ID',
        LED_WRITE_API_KEY: 'YOUR_LED_WRITE_API_KEY',
        API_BASE: 'https://api.thingspeak.com'
    }
};

// ==========================================
// GLOBAL STATE
// ==========================================
let chartT, chartH, chartP;
let tempHistoryChart, rainRateChart;
let autoUpdateTimer = null;
let isAutoUpdating = true;
let updateCounter = 0;
let currentRainState = -1;

// Current sensor values (for smooth transitions)
let currentTemp = 28;
let currentHumid = 75;
let currentPressure = 1013;

// Rain tracking
let currentRainfall = 0;
let currentRainRate = 0;
let todayRain = 0;
let hourRain = 0;
let peakRate = 0;
let lastRainTime = null;
let simulatedRainState = null; // For manual rain simulation

// ==========================================
// THEME MANAGEMENT
// ==========================================
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // Update chart colors
    updateChartColors();
}

function updateChartColors() {
    const textColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--text-primary').trim();
    
    // Update ApexCharts
    if (chartT) {
        chartT.updateOptions({
            plotOptions: {
                radialBar: {
                    dataLabels: {
                        value: { color: textColor }
                    }
                }
            }
        });
    }
    if (chartH) {
        chartH.updateOptions({
            plotOptions: {
                radialBar: {
                    dataLabels: {
                        value: { color: textColor }
                    }
                }
            }
        });
    }
    if (chartP) {
        chartP.updateOptions({
            plotOptions: {
                radialBar: {
                    dataLabels: {
                        value: { color: textColor }
                    }
                }
            }
        });
    }
}

// ==========================================
// CHART INITIALIZATION
// ==========================================
function initCharts() {
    // ApexCharts - Radial Gauges
    const tempOptions = createGaugeOptions('°C', '#ff7675', CONFIG.TEMP_MIN, CONFIG.TEMP_MAX);
    chartT = new ApexCharts(document.querySelector("#chartTemp"), tempOptions);
    chartT.render();

    const humOptions = createGaugeOptions('%', '#74ebd5', CONFIG.HUMID_MIN, CONFIG.HUMID_MAX);
    chartH = new ApexCharts(document.querySelector("#chartHum"), humOptions);
    chartH.render();

    const presOptions = createGaugeOptions('hPa', '#a29bfe', CONFIG.PRESSURE_MIN, CONFIG.PRESSURE_MAX);
    chartP = new ApexCharts(document.querySelector("#chartPres"), presOptions);
    chartP.render();
    
    // Chart.js - Line & Bar Charts
    initTempHistoryChart();
    initRainRateChart();
}

function createGaugeOptions(unit, color, minVal, maxVal) {
    const textColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--text-primary').trim();
    
    return {
        series: [0],
        chart: { 
            height: 180,
            type: 'radialBar',
            fontFamily: 'Outfit, sans-serif',
            animations: { enabled: true, easing: 'easeinout', speed: 800, dynamicAnimation: { enabled: true, speed: 800 } }
        },
        plotOptions: {
            radialBar: {
                startAngle: -135,
                endAngle: 135,
                hollow: { size: '65%', background: 'transparent' },
                track: { background: 'rgba(0,0,0,0.05)', strokeWidth: '100%' },
                dataLabels: {
                    show: true,
                    name: { show: false },
                    value: {
                        offsetY: 5,
                        fontSize: '22px',
                        fontWeight: 800,
                        color: textColor,
                        formatter: (val) => parseFloat(val).toFixed(1) + unit
                    }
                }
            }
        },
        fill: {
            type: 'gradient',
            gradient: { 
                shade: 'dark', 
                type: 'horizontal', 
                gradientToColors: [color], 
                stops: [0, 100] 
            }
        },
        stroke: { lineCap: 'round' },
        colors: [color],
        labels: [''],
        yaxis: {
            min: minVal,
            max: maxVal
        }
    };
}

function initTempHistoryChart() {
    const ctx = document.getElementById('tempHistoryChart');
    
    tempHistoryChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Temperature',
                data: [],
                borderColor: '#f5576c',
                backgroundColor: 'rgba(245, 87, 108, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: CONFIG.ANIMATION_DURATION },
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(30, 37, 48, 0.95)',
                    titleColor: '#e4e6eb',
                    bodyColor: '#e4e6eb',
                    borderColor: '#f5576c',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: (context) => `${context.parsed.y.toFixed(1)}°C`
                    }
                }
            },
            scales: {
                x: { display: false },
                y: {
                    beginAtZero: false,
                    grid: {
                        color: 'rgba(139, 149, 165, 0.1)',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#8b95a5',
                        font: { size: 11 },
                        callback: (value) => value + '°C'
                    }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

function initRainRateChart() {
    const ctx = document.getElementById('rainRateChart');
    
    rainRateChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Rain Rate',
                data: [],
                backgroundColor: 'rgba(59, 130, 246, 0.3)',
                borderColor: '#3b82f6',
                borderWidth: 2,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: CONFIG.ANIMATION_DURATION },
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(30, 37, 48, 0.95)',
                    titleColor: '#e4e6eb',
                    bodyColor: '#e4e6eb',
                    borderColor: '#3b82f6',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: (context) => `${context.parsed.y.toFixed(1)} mm/h`
                    }
                }
            },
            scales: {
                x: { display: false },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(139, 149, 165, 0.1)',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#8b95a5',
                        font: { size: 11 },
                        callback: (value) => value + ' mm/h'
                    }
                }
            }
        }
    });
}

// ==========================================
// DATA GENERATION
// ==========================================
function generateSensorData() {
    // Temperature - smooth change
    const tempChange = (Math.random() - 0.5) * 2;
    currentTemp = clamp(currentTemp + tempChange, CONFIG.TEMP_MIN, CONFIG.TEMP_MAX);
    
    // Humidity - smooth change
    const humidChange = (Math.random() - 0.5) * 4;
    currentHumid = clamp(currentHumid + humidChange, CONFIG.HUMID_MIN, CONFIG.HUMID_MAX);
    
    // Pressure - smooth change
    const pressureChange = (Math.random() - 0.5) * 2;
    currentPressure = clamp(currentPressure + pressureChange, CONFIG.PRESSURE_MIN, CONFIG.PRESSURE_MAX);
    
    // Rain detection with state changes (auto mode)
    if (simulatedRainState !== null) {
        // Use manually simulated rain state
        currentRainState = simulatedRainState;
    } else if (currentRainState === -1) {
        // Initial state - determine if it's raining
        currentRainState = Math.random() * 100 < CONFIG.RAIN_PROBABILITY ? 1 : 0;
    } else {
        // Change rain state with a small probability (10% chance to change state each update)
        if (Math.random() * 100 < 10) {
            currentRainState = currentRainState === 1 ? 0 : 1;
        }
    }
    
    // Calculate rainfall
    if (currentRainState === 1) {
        const rainIncrement = Math.random() * 2; // 0-2mm per reading
        currentRainfall += rainIncrement;
        currentRainRate = rainIncrement * 12; // Convert to mm/hour
        
        todayRain += rainIncrement;
        hourRain += rainIncrement;
        
        if (currentRainRate > peakRate) {
            peakRate = currentRainRate;
        }
        
        lastRainTime = new Date();
    } else {
        currentRainRate = Math.max(0, currentRainRate - 1); // Decay
    }
    
    // Clamp rainfall to max
    currentRainfall = Math.min(currentRainfall, CONFIG.MAX_RAINFALL);
    
    return {
        temperature: currentTemp,
        humidity: currentHumid,
        pressure: currentPressure,
        rain: currentRainState,
        rainfall: currentRainfall,
        rainRate: currentRainRate,
        timestamp: new Date()
    };
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

// ==========================================
// UI UPDATES
// ==========================================
function updateDashboard(data) {
    // Update ApexCharts gauges
    chartT.updateSeries([data.temperature]);
    chartH.updateSeries([data.humidity]);
    chartP.updateSeries([data.pressure]);
    
    // Update sensor animations
    updateThermometer(data.temperature);
    updateWaterDrop(data.humidity);
    // Removed updatePressureGauge to prevent double animation conflict
    
    // Update sensor value displays
    document.getElementById('tempValue').textContent = data.temperature.toFixed(1) + '°C';
    document.getElementById('humidValue').textContent = data.humidity.toFixed(1) + '%';
    document.getElementById('pressValue').textContent = Math.round(data.pressure) + ' hPa';
    
    // Update rain status
    updateRainStatus(data.rain);
    
    // Update rain gauge
    updateGauge(data.rainfall);
    
    // Update rain stats
    document.getElementById('todayRain').textContent = todayRain.toFixed(1) + ' mm';
    document.getElementById('hourRain').textContent = hourRain.toFixed(1) + ' mm';
    document.getElementById('peakRate').textContent = peakRate.toFixed(1) + ' mm/h';
    
    // Update sensor badge
    const sensorBadge = document.getElementById('sensorBadge');
    if (data.rain === 1) {
        sensorBadge.textContent = 'Triggered';
        sensorBadge.style.background = 'rgba(239, 68, 68, 0.1)';
        sensorBadge.style.borderColor = 'rgba(239, 68, 68, 0.2)';
        sensorBadge.style.color = '#ef4444';
    } else {
        sensorBadge.textContent = 'Active';
        sensorBadge.style.background = 'rgba(16, 185, 129, 0.1)';
        sensorBadge.style.borderColor = 'rgba(16, 185, 129, 0.2)';
        sensorBadge.style.color = '#10b981';
    }
    
    // Update last detection time
    if (lastRainTime) {
        document.getElementById('lastDetection').textContent = 
            lastRainTime.toLocaleTimeString('en-MY', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
    }
    
    // Update timestamps
    const timeStr = data.timestamp.toLocaleTimeString('en-MY', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    });
    document.getElementById('updateTime').textContent = 'Last Update: ' + timeStr;
    document.getElementById('lastUpdate').textContent = timeStr;
    
    // Update charts
    updateTempHistory(data.temperature, data.timestamp);
    updateRainRate(data.rainRate, data.timestamp);
}

function updateRainStatus(rain) {
    const rainCard = document.getElementById('rainCard');
    const rainText = document.getElementById('rainText');
    const rainSub = document.getElementById('rainSub');
    const rainIcon = document.getElementById('rainIcon');

    if (rain === 1) {
        rainCard.className = "weather-banner wb-rain";
        rainText.innerText = "Rain Detected";
        rainSub.innerText = "Hall Effect Sensor: TRIGGERED";
        rainIcon.innerText = "🌧️";
        startRainEffect();
    } else {
        rainCard.className = "weather-banner wb-clear";
        rainText.innerText = "Clear Skies";
        rainSub.innerText = "Hall Effect Sensor: Inactive";
        rainIcon.innerText = "☀️";
        stopRainEffect();
    }
}

// ==========================================
// SENSOR ANIMATIONS
// ==========================================
function updateThermometer(temp) {
    const percentage = ((temp - CONFIG.TEMP_MIN) / (CONFIG.TEMP_MAX - CONFIG.TEMP_MIN)) * 100;
    const mercuryTube = document.getElementById('mercuryTube');
    if (mercuryTube) {
        mercuryTube.style.height = percentage + '%';
    }
}

function updateWaterDrop(humid) {
    const percentage = ((humid - CONFIG.HUMID_MIN) / (CONFIG.HUMID_MAX - CONFIG.HUMID_MIN)) * 100;
    const waterFill = document.getElementById('waterFill');
    if (waterFill) {
        const yPos = 120 - (120 * percentage / 100);
        waterFill.setAttribute('y', yPos);
    }
}

function updatePressureGauge(pres) {
    const percentage = ((pres - CONFIG.PRESSURE_MIN) / (CONFIG.PRESSURE_MAX - CONFIG.PRESSURE_MIN)) * 100;
    
    // Update arc
    const arc = document.getElementById('pressureArc');
    if (arc) {
        const dashOffset = 126 - (126 * percentage / 100);
        arc.style.strokeDashoffset = dashOffset;
    }
    
    // Update needle
    const needle = document.getElementById('pressureNeedle');
    if (needle) {
        const angle = -135 + (270 * percentage / 100);
        needle.style.transform = `rotate(${angle}deg)`;
    }
}

function updateGauge(rainfall) {
    const percentage = (rainfall / CONFIG.MAX_RAINFALL) * 100;
    const gaugeFill = document.getElementById('gaugeFill');
    const gaugeValue = document.getElementById('gaugeValue');
    
    console.log('Gauge Update - Rainfall:', rainfall, 'Percentage:', percentage);
    
    if (gaugeFill) {
        gaugeFill.style.height = percentage + '%';
    }
    if (gaugeValue) {
        gaugeValue.textContent = rainfall.toFixed(1);
    }
    
    // Add visual feedback when rainfall is active
    const gaugeContainer = document.querySelector('.gauge-background');
    if (gaugeContainer) {
        if (percentage > 0) {
            gaugeContainer.style.boxShadow = '0 0 15px rgba(79, 172, 254, 0.3)';
        } else {
            gaugeContainer.style.boxShadow = 'none';
        }
    }
}

// ==========================================
// CHART UPDATES
// ==========================================
function updateTempHistory(value, timestamp) {
    const label = timestamp.toLocaleTimeString('en-MY', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    tempHistoryChart.data.labels.push(label);
    tempHistoryChart.data.datasets[0].data.push(value);
    
    // Keep only last N points
    if (tempHistoryChart.data.labels.length > CONFIG.MAX_DATA_POINTS) {
        tempHistoryChart.data.labels.shift();
        tempHistoryChart.data.datasets[0].data.shift();
    }
    
    tempHistoryChart.update('none');
}

function updateRainRate(value, timestamp) {
    const label = timestamp.toLocaleTimeString('en-MY', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    rainRateChart.data.labels.push(label);
    rainRateChart.data.datasets[0].data.push(value);
    
    // Keep only last N points
    if (rainRateChart.data.labels.length > CONFIG.MAX_DATA_POINTS) {
        rainRateChart.data.labels.shift();
        rainRateChart.data.datasets[0].data.shift();
    }
    
    rainRateChart.update('none');
}

// ==========================================
// RAIN EFFECTS
// ==========================================
function setupRainOverlay() {
    const overlay = document.getElementById('rainEffect');
    
    // Create rain drops
    for (let i = 0; i < 80; i++) {
        const drop = document.createElement('div');
        drop.className = 'rain-drop';
        drop.style.left = Math.random() * 100 + '%';
        drop.style.animationDuration = (Math.random() * 0.5 + 0.5) + 's';
        drop.style.animationDelay = Math.random() * 2 + 's';
        overlay.appendChild(drop);
    }
}

function startRainEffect() {
    const container = document.getElementById('rainEffect');
    if (container.classList.contains('active')) return;
    container.classList.add('active');
}

function stopRainEffect() {
    const container = document.getElementById('rainEffect');
    container.classList.remove('active');
}

// ==========================================
// CONTROL FUNCTIONS
// ==========================================
function refreshData() {
    const data = generateSensorData();
    updateCounter++;
    
    document.getElementById('updateCount').textContent = updateCounter;
    document.getElementById('infoUpdateCount').textContent = updateCounter;
    
    updateDashboard(data);
    
    console.log(`[Update #${updateCounter}]`, data);
}

function manualRefresh() {
    console.log('🔄 Manual refresh triggered');
    refreshData();
}

function simulateRain(isRaining) {
    simulatedRainState = isRaining ? 1 : 0;
    console.log('🎮 Simulating:', isRaining ? 'RAIN' : 'CLEAR');
    refreshData();
}

function toggleAutoUpdate() {
    isAutoUpdating = !isAutoUpdating;
    const icon = document.getElementById('autoIcon');
    const text = document.getElementById('autoText');
    
    if (isAutoUpdating) {
        startAutoUpdate();
        icon.textContent = '⏸️';
        text.textContent = 'Pause Auto';
        console.log('▶️ Auto-update resumed');
    } else {
        stopAutoUpdate();
        icon.textContent = '▶️';
        text.textContent = 'Resume Auto';
        console.log('⏸️ Auto-update paused');
    }
}

function startAutoUpdate() {
    if (autoUpdateTimer) clearInterval(autoUpdateTimer);
    currentRainState = -1; // Reset to auto mode
    autoUpdateTimer = setInterval(refreshData, CONFIG.UPDATE_INTERVAL);
}

function stopAutoUpdate() {
    if (autoUpdateTimer) {
        clearInterval(autoUpdateTimer);
        autoUpdateTimer = null;
    }
}

// ==========================================
// INITIALIZATION
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 UMT Weather Station Dashboard Initializing...');
    console.log('📊 Configuration:', CONFIG);
    
    // Initialize theme
    initTheme();
    
    // Initialize charts
    initCharts();
    
    // Setup rain overlay
    setupRainOverlay();
    
    // Theme toggle event
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    
    // First data update
    refreshData();
    
    // Start auto-refresh
    startAutoUpdate();
    
    console.log('✅ Dashboard Ready!');
    console.log('⏱️ Auto-update interval: 5 seconds');
});

window.addEventListener('beforeunload', () => {
    stopAutoUpdate();
});
