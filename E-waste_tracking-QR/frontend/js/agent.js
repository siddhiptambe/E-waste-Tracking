// Configuration
const API_URL = 'https://f3bd-2401-4900-531f-5f2e-fe-a8c4-1f17-1e62.ngrok-free.app/api';
let authToken = localStorage.getItem('authToken');

// DOM Elements
const loginScreen = document.getElementById('loginScreen');
const dashboardScreen = document.getElementById('dashboardScreen');
const loginForm = document.getElementById('loginForm');
const pickupForm = document.getElementById('pickupForm');
const logoutBtn = document.getElementById('logoutBtn');
const loginError = document.getElementById('loginError');
const pickupMessage = document.getElementById('pickupMessage');

// Check authentication on page load
if (authToken) {
    verifyToken();
}

// Login Handler
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const loginBtnText = document.getElementById('loginBtnText');
    
    loginBtnText.textContent = 'Logging in...';
    loginError.textContent = '';
    
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            authToken = data.token;
            localStorage.setItem('authToken', authToken);
            document.getElementById('agentName').textContent = data.agent.fullName;
            showDashboard();
            loadRecentPickups();
        } else {
            loginError.textContent = data.error || 'Login failed';
        }
    } catch (error) {
        loginError.textContent = 'Network error. Please check your connection.';
    } finally {
        loginBtnText.textContent = 'Login';
    }
});

// Pickup Form Handler
pickupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const userEmail = document.getElementById('userEmail').value;
    const itemDescription = document.getElementById('itemDescription').value;
    const estimatedWeight = parseFloat(document.getElementById('estimatedWeight').value);
    const useLocation = document.getElementById('useLocation').checked;
    const submitBtn = document.getElementById('submitBtnText');
    
    submitBtn.textContent = 'Processing...';
    pickupMessage.innerHTML = '';
    
    let location = { latitude: null, longitude: null };
    
    if (useLocation) {
        try {
            const position = await getCurrentPosition();
            location = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };
        } catch (error) {
            pickupMessage.innerHTML = '<div class="error-message">Location access denied</div>';
            submitBtn.textContent = 'Confirm Pickup & Send QR';
            return;
        }
    }
    
    try {
        const response = await fetch(`${API_URL}/pickup/confirm`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({
                userEmail,
                itemDescription,
                estimatedWeight,
                ...location
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            const emailStatus = data.emailSent 
                ? '✅ QR code has been sent to the user\'s email' 
                : '⚠️ Pickup recorded (email notification pending)';
            
            pickupMessage.innerHTML = `
                <div class="success-message">
                    <strong>✅ Pickup Confirmed!</strong><br>
                    <br>
                    Tracking ID: <code>${data.trackingId}</code><br>
                    <br>
                    ${emailStatus}<br>
                    <br>
                    <small>The user can track their item using the QR code sent to their email.</small>
                </div>
            `;
            
            pickupForm.reset();
            loadRecentPickups();
        } else {
            pickupMessage.innerHTML = `<div class="error-message">${data.error || 'Failed to confirm pickup'}</div>`;
        }
    } catch (error) {
        console.error('Pickup error:', error);
        pickupMessage.innerHTML = '<div class="error-message">Network error. Please try again.</div>';
    } finally {
        submitBtn.textContent = 'Confirm Pickup & Send QR';
    }
});

// Load Recent Pickups
async function loadRecentPickups() {
    const container = document.getElementById('recentPickups');
    
    try {
        const response = await fetch(`${API_URL}/pickup/agent/pickups`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        
        const data = await response.json();
        
        if (data.success && data.pickups.length > 0) {
            container.innerHTML = data.pickups.slice(0, 10).map(p => `
                <div class="pickup-item">
                    <div class="pickup-header">
                        <span class="pickup-id">${p.id ? p.id.slice(0, 8) : 'N/A'}...</span>
                        <span class="status-badge status-${p.status ? p.status.toLowerCase() : 'unknown'}">${p.status || 'UNKNOWN'}</span>
                    </div>
                    <div class="pickup-details">
                        <div>📧 ${p.user_email || 'N/A'}</div>
                        <div>📦 ${p.item_description || 'N/A'}</div>
                        <div>⚖️ ${p.estimated_weight_kg || 0} kg</div>
                        <div class="pickup-time">${p.created_at ? new Date(p.created_at).toLocaleString() : 'N/A'}</div>
                    </div>
                </div>
            `).join('');
        } else {
            container.innerHTML = '<p class="empty-state">No pickups recorded yet</p>';
        }
    } catch (error) {
        console.error('Load pickups error:', error);
        container.innerHTML = '<p class="error-message">Failed to load pickups</p>';
    }
}

// Helper Functions
function getCurrentPosition() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
        } else {
            navigator.geolocation.getCurrentPosition(resolve, reject);
        }
    });
}

async function verifyToken() {
    try {
        const response = await fetch(`${API_URL}/auth/verify`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await response.json();
        
        if (data.valid) {
            showDashboard();
            loadRecentPickups();
        } else {
            localStorage.removeItem('authToken');
            showLogin();
        }
    } catch (error) {
        console.error('Token verification error:', error);
        showLogin();
    }
}

function showDashboard() {
    loginScreen.classList.remove('active');
    dashboardScreen.classList.add('active');
}

function showLogin() {
    dashboardScreen.classList.remove('active');
    loginScreen.classList.add('active');
    authToken = null;
}

// Logout
logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('authToken');
    showLogin();
});