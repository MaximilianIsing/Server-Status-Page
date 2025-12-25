// Server configuration
const servers = {
    snapwise: {
        name: 'SNAPwise Server',
        url: 'https://snapwise.nyc/health'
    },
    stagify: {
        name: 'Stagify Server',
        url: 'https://stagify.ai/api/health'
    },
    'stagify-agent': {
        name: 'Stagify Agent Emailer',
        url: 'https://stagify-agent-emailer.onrender.com/health'
    },
    quotely: {
        name: 'Quotely Server',
        url: 'https://quotely-rmgh.onrender.com/health'
    },
    pathpal: {
        name: 'Path Pal Server',
        url: 'https://www.pathpal.us/health'
    },
    'pathpal-scanner': {
        name: 'Path Pal Scanner Server',
        url: 'https://path-pal-college-scanner.onrender.com/health'
    }
};

// Storage keys
const STORAGE_PREFIX = 'server_status_';
const CHECK_INTERVAL = 30 * 60 * 1000; // 30 minutes in milliseconds
const DATA_RETENTION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

// Initialize
let checkTimer = null;
let countdownTimer = null;
let customTooltip = null;

// Check server status and measure response time
async function checkServerStatus(serverId) {
    const server = servers[serverId];
    if (!server) return null;

    const startTime = performance.now();
    
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

        const response = await fetch(server.url, {
            method: 'GET',
            signal: controller.signal,
            mode: 'cors'
        });

        clearTimeout(timeoutId);
        const endTime = performance.now();
        const responseTime = Math.round(endTime - startTime);

        if (response.ok) {
            updateServerStatus(serverId, true, responseTime);
            return responseTime;
        } else {
            updateServerStatus(serverId, false, null);
            return null;
        }
    } catch (error) {
        console.error(`Error checking ${server.name}:`, error);
        updateServerStatus(serverId, false, null);
        return null;
    }
}

// Update server status display
function updateServerStatus(serverId, isOnline, responseTime) {
    const statusIndicator = document.getElementById(`status-${serverId}`);
    const statusDot = statusIndicator.querySelector('.status-dot');
    const statusText = statusIndicator.querySelector('.status-text');
    const pingText = document.getElementById(`ping-${serverId}`);

    if (isOnline && responseTime !== null) {
        statusDot.classList.add('online');
        statusDot.classList.remove('offline');
        statusText.textContent = 'Online';
        statusText.classList.add('online');
        statusText.classList.remove('offline');
        if (pingText) {
            pingText.textContent = `${responseTime}ms`;
            pingText.style.display = 'block';
        }
    } else {
        statusDot.classList.add('offline');
        statusDot.classList.remove('online');
        statusText.textContent = 'Offline';
        statusText.classList.add('offline');
        statusText.classList.remove('online');
        if (pingText) {
            pingText.textContent = '';
            pingText.style.display = 'none';
        }
    }
}

// Store status in localStorage
function storeStatus(serverId, responseTime) {
    const key = STORAGE_PREFIX + serverId;
    let history = JSON.parse(localStorage.getItem(key) || '[]');
    const now = Date.now();

    // Add new status with response time (null if offline)
    history.push({
        timestamp: now,
        responseTime: responseTime
    });

    // Remove entries older than 24 hours
    const cutoff = now - DATA_RETENTION;
    history = history.filter(entry => entry.timestamp > cutoff);

    // Keep only last 48 entries (24 hours / 30 minutes = 48)
    if (history.length > 48) {
        history = history.slice(-48);
    }

    localStorage.setItem(key, JSON.stringify(history));
}

// Create and setup custom tooltip for a bar
function setupBarTooltip(bar, responseTime, timestamp) {
    bar.addEventListener('mouseenter', (e) => {
        showCustomTooltip(e, responseTime, timestamp);
    });
    
    bar.addEventListener('mouseleave', () => {
        hideCustomTooltip();
    });
    
    bar.addEventListener('mousemove', (e) => {
        if (customTooltip && customTooltip.classList.contains('show')) {
            updateTooltipPosition(e);   
        }
    });
}

// Show custom tooltip
function showCustomTooltip(event, responseTime, timestamp) {
    if (!customTooltip) {
        customTooltip = document.createElement('div');
        customTooltip.className = 'custom-tooltip';
        document.body.appendChild(customTooltip);
    }
    
    const msElement = document.createElement('div');
    msElement.className = 'tooltip-ms';
    if (responseTime !== null) {
        msElement.textContent = `${responseTime}ms`;
    } else {
        msElement.textContent = 'Offline';
        msElement.style.color = '#e74c3c';
    }
    
    const timeElement = document.createElement('div');
    timeElement.className = 'tooltip-time';
    timeElement.textContent = timestamp;
    
    customTooltip.innerHTML = '';
    customTooltip.appendChild(msElement);
    customTooltip.appendChild(timeElement);
    
    updateTooltipPosition(event);
    customTooltip.classList.add('show');
}

// Update tooltip position
function updateTooltipPosition(event) {
    if (!customTooltip) return;
    
    const tooltipWidth = customTooltip.offsetWidth;
    const tooltipHeight = customTooltip.offsetHeight;
    const padding = 15;
    
    let left = event.clientX - tooltipWidth / 2;
    let top = event.clientY - tooltipHeight - padding;
    
    // Keep tooltip within viewport
    if (left < padding) {
        left = padding;
    } else if (left + tooltipWidth > window.innerWidth - padding) {
        left = window.innerWidth - tooltipWidth - padding;
    }
    
    if (top < padding) {
        top = event.clientY + padding;
    }
    
    customTooltip.style.left = `${left}px`;
    customTooltip.style.top = `${top}px`;
}

// Hide custom tooltip
function hideCustomTooltip() {
    if (customTooltip) {
        customTooltip.classList.remove('show');
    }
}

// Get color based on response time using smooth equation
// Closer to 0ms = greener (better), further from 0ms = redder (worse)
function getResponseTimeColor(responseTime, maxResponseTime = 2000) {
    if (responseTime === null) {
        return '#e74c3c'; // Red for offline
    }
    
    // Normalize response time to 0-1 scale (0ms = 0, maxResponseTime = 1)
    // Clamp to ensure it stays within bounds
    const normalized = Math.min(responseTime / maxResponseTime, 1);
    
    // Use smooth interpolation: green (0) -> yellow (0.5) -> red (1)
    // Green: RGB(46, 204, 113) = #2ecc71
    // Yellow: RGB(241, 196, 15) = #f1c40f
    // Red: RGB(231, 76, 60) = #e74c3c
    
    let r, g, b;
    
    if (normalized < 0.5) {
        // Interpolate from green to yellow (0 to 0.5)
        const t = normalized * 2; // Scale to 0-1
        r = Math.round(46 + (241 - 46) * t);
        g = Math.round(204 + (196 - 204) * t);
        b = Math.round(113 + (15 - 113) * t);
    } else {
        // Interpolate from yellow to red (0.5 to 1)
        const t = (normalized - 0.5) * 2; // Scale to 0-1
        r = Math.round(241 + (231 - 241) * t);
        g = Math.round(196 + (76 - 196) * t);
        b = Math.round(15 + (60 - 15) * t);
    }
    
    return `rgb(${r}, ${g}, ${b})`;
}

// Render bar chart for a server
function renderChart(serverId) {
    const key = STORAGE_PREFIX + serverId;
    const history = JSON.parse(localStorage.getItem(key) || '[]');
    const chartContainer = document.getElementById(`chart-${serverId}`);
    
    // Clear existing bars
    chartContainer.innerHTML = '';

    const maxBars = 48; // 24 hours / 30 minutes
    const maxBarHeight = 70; // Maximum bar height in pixels
    const minBarHeight = 15; // Minimum bar height in pixels

    if (history.length === 0) {
        // Show placeholder bars
        for (let i = 0; i < maxBars; i++) {
            const bar = document.createElement('div');
            bar.className = 'bar';
            bar.style.height = '10px';
            bar.style.opacity = '0.3';
            chartContainer.appendChild(bar);
        }
        return;
    }

    // Find the minimum and maximum response times in the history (excluding null/offline entries)
    const validResponseTimes = history
        .filter(entry => entry.responseTime !== null && entry.responseTime !== undefined)
        .map(entry => entry.responseTime);
    
    let minResponseTime = 0;
    let maxResponseTime = 2000; // Default max for bar height scaling
    let maxResponseTimeForColor = 2000; // For color calculation
    
    if (validResponseTimes.length > 0) {
        minResponseTime = Math.min(...validResponseTimes);
        maxResponseTime = Math.max(...validResponseTimes);
        
        // If all values are the same, add a small range to avoid division by zero
        if (minResponseTime === maxResponseTime) {
            maxResponseTime = minResponseTime + 100;
        }
        
        // For color scaling, use the max response time but ensure minimum of 500ms for better color distribution
        maxResponseTimeForColor = Math.max(maxResponseTime, 500);
    }

    // Fill with empty bars if we don't have enough data
    const emptyBars = Math.max(0, maxBars - history.length);
    for (let i = 0; i < emptyBars; i++) {
        const bar = document.createElement('div');
        bar.className = 'bar';
        bar.style.height = '10px';
        bar.style.opacity = '0.2';
        chartContainer.appendChild(bar);
    }

    // Add bars for actual data
    history.forEach(entry => {
        const bar = document.createElement('div');
        bar.className = 'bar';
        
        if (entry.responseTime === null || entry.responseTime === undefined) {
            // Offline - show as small red bar
            bar.style.height = `${minBarHeight}px`;
            bar.style.backgroundColor = '#e74c3c';
            const timestamp = new Date(entry.timestamp).toLocaleString();
            setupBarTooltip(bar, null, timestamp);
        } else {
            // Online - scale height inversely (lower ping = taller bar)
            // The fastest response (lowest ping) should be the tallest
            // Formula: height = maxHeight - ((responseTime - minResponseTime) / (maxResponseTime - minResponseTime)) * (maxHeight - minHeight)
            const range = maxResponseTime - minResponseTime;
            const normalizedTime = (entry.responseTime - minResponseTime) / range;
            const barHeight = maxBarHeight - (normalizedTime * (maxBarHeight - minBarHeight));
            bar.style.height = `${barHeight}px`;
            bar.style.backgroundColor = getResponseTimeColor(entry.responseTime, maxResponseTimeForColor);
            const timestamp = new Date(entry.timestamp).toLocaleString();
            setupBarTooltip(bar, entry.responseTime, timestamp);
        }
        
        chartContainer.appendChild(bar);
    });
}

// Check all servers
async function checkAllServers() {
    console.log('Checking all servers...');
    const promises = Object.keys(servers).map(async (serverId) => {
        const responseTime = await checkServerStatus(serverId);
        storeStatus(serverId, responseTime);
        renderChart(serverId);
    });

    await Promise.all(promises);
    updateLastCheckTime();
    startCountdown();
}

// Update last check time display
function updateLastCheckTime() {
    const lastUpdate = document.getElementById('last-update');
    lastUpdate.textContent = new Date().toLocaleTimeString();
}

// Start countdown timer
function startCountdown() {
    if (countdownTimer) {
        clearInterval(countdownTimer);
    }

    let secondsRemaining = CHECK_INTERVAL / 1000;
    const nextCheck = document.getElementById('next-check');

    countdownTimer = setInterval(() => {
        secondsRemaining--;
        if (secondsRemaining <= 0) {
            secondsRemaining = CHECK_INTERVAL / 1000;
        }

        const minutes = Math.floor(secondsRemaining / 60);
        const seconds = secondsRemaining % 60;
        nextCheck.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
}

// Initialize the application
function init() {
    // Render charts for all servers
    Object.keys(servers).forEach(serverId => {
        renderChart(serverId);
    });

    // Check all servers immediately
    checkAllServers();

    // Set up periodic checks
    checkTimer = setInterval(checkAllServers, CHECK_INTERVAL);

    // Start countdown
    startCountdown();
}

// Clean up old data on load
function cleanupOldData() {
    const now = Date.now();
    const cutoff = now - DATA_RETENTION;

    Object.keys(servers).forEach(serverId => {
        const key = STORAGE_PREFIX + serverId;
        let history = JSON.parse(localStorage.getItem(key) || '[]');
        
        // Remove entries older than 24 hours
        history = history.filter(entry => entry.timestamp > cutoff);
        
        if (history.length === 0) {
            localStorage.removeItem(key);
        } else {
            localStorage.setItem(key, JSON.stringify(history));
        }
    });
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    cleanupOldData();
    init();
});

// Clean up on page unload
window.addEventListener('beforeunload', () => {
    if (checkTimer) clearInterval(checkTimer);
    if (countdownTimer) clearInterval(countdownTimer);
});

