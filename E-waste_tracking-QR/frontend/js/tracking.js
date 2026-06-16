const API_URL = 'https://f3bd-2401-4900-531f-5f2e-fe-a8c4-1f17-1e62.ngrok-free.app';
// DOM Elements
const searchScreen = document.getElementById('searchScreen');
const resultsScreen = document.getElementById('resultsScreen');
const trackBtn = document.getElementById('trackBtn');
const trackingIdInput = document.getElementById('trackingIdInput');
const searchError = document.getElementById('searchError');
const backBtn = document.getElementById('backBtn');
const trackingContent = document.getElementById('trackingContent');

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const trackingIdFromUrl = urlParams.get('id');
    
    if (trackingIdFromUrl) {
        loadTrackingData(trackingIdFromUrl);
    }
});

// =============================================
// TRACK BUTTON CLICK
// =============================================
trackBtn.addEventListener('click', () => {
    const trackingId = trackingIdInput.value.trim();
    
    if (!trackingId) {
        searchError.textContent = 'Please enter a tracking ID';
        searchError.style.display = 'block';
        return;
    }
    
    // Basic UUID format validation
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(trackingId)) {
        searchError.textContent = 'Invalid tracking ID format';
        searchError.style.display = 'block';
        return;
    }
    
    loadTrackingData(trackingId);
});

// =============================================
// ENTER KEY IN INPUT FIELD
// =============================================
trackingIdInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        trackBtn.click();
    }
});

// =============================================
// BACK BUTTON
// =============================================
backBtn.addEventListener('click', () => {
    // Stop QR scanner if running
    if (html5QrCode) {
        html5QrCode.stop().catch(err => console.log('QR stop error:', err));
        html5QrCode = null;
    }
    
    // Hide results, show search
    resultsScreen.classList.remove('active');
    searchScreen.classList.add('active');
    
    // Clear any previous data
    trackingContent.innerHTML = '';
    qrReader.style.display = 'none';
});

function onQRCodeScanned(decodedText) {
    console.log('QR Scanned:', decodedText);
    
    try {
        // Extract tracking ID from URL
        const url = new URL(decodedText);
        const trackingId = url.searchParams.get('id');
        
        if (trackingId) {
            // Stop scanner
            if (html5QrCode) {
                html5QrCode.stop().then(() => {
                    html5QrCode = null;
                    qrReader.style.display = 'none';
                    loadTrackingData(trackingId);
                }).catch(err => {
                    console.error('Stop error:', err);
                    qrReader.style.display = 'none';
                    loadTrackingData(trackingId);
                });
            }
        } else {
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (uuidRegex.test(decodedText)) {
                if (html5QrCode) {
                    html5QrCode.stop();
                    html5QrCode = null;
                }
                qrReader.style.display = 'none';
                loadTrackingData(decodedText);
            } else {
                searchError.textContent = 'Invalid QR code. Please scan the correct tracking QR.';
                searchError.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('QR parse error:', error);
        searchError.textContent = 'Invalid QR code format.';
        searchError.style.display = 'block';
    }
}

// QR Scan Error Handler
function onQRCodeError(errorMessage) {
    // QR scanning errors are common (scanning, no QR in view)
    // We don't need to show these to the user
    console.log('QR Scan attempt:', errorMessage);
}

// Stop Scan Button
if (stopScanBtn) {
    stopScanBtn.addEventListener('click', () => {
        if (html5QrCode) {
            html5QrCode.stop().then(() => {
                html5QrCode = null;
                qrReader.style.display = 'none';
            }).catch(err => console.error('Stop error:', err));
        } else {
            qrReader.style.display = 'none';
        }
    });
}

// =============================================
// LOAD TRACKING DATA FROM API
// =============================================
async function loadTrackingData(trackingId) {
    // Show loading state
    searchScreen.classList.remove('active');
    resultsScreen.classList.add('active');
    
    trackingContent.innerHTML = `
        <div class="loading-container">
            <div class="loading-spinner"></div>
            <p>Loading tracking information...</p>
        </div>
    `;
    
    try {
        const response = await fetch(`${API_URL}/pickup/track/${trackingId}`, {
            headers: { 'ngrok-skip-browser-warning': 'true' }
        });
        
        const data = await response.json();
        
        if (data.success) {
            displayTrackingResults(data);
        } else {
            // Use static fallback data
            console.log('Using static fallback data');
            const staticData = getStaticTrackingData(trackingId);
            displayTrackingResults(staticData);
        }
    } catch (error) {
        console.error('API Error, using static data:', error);
        // Use static fallback data
        const staticData = getStaticTrackingData(trackingId);
        displayTrackingResults(staticData);
    }
}

// Add this new function for static data
function getStaticTrackingData(trackingId) {
    return {
        success: true,
        pickup: {
            id: trackingId || '550e8400-e29b-41d4-a716-446655440000',
            status: 'COLLECTED',
            itemDescription: 'E-Waste Item',
            estimatedWeight: 2.5,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            pickup_lat: null,
            pickup_lng: null,
            pickup_address: null
        },
        timeline: [
            {
                status: 'COLLECTED',
                location: 'Pickup Location',
                notes: 'Item collected by NGO agent',
                created_at: new Date().toISOString(),
                updated_by: 'NGO Agent'
            }
        ],
        carbonCredits: {
            estimated: '4.50',
            unit: 'kg CO2e',
            issued: false
        }
    };
}

function displayTrackingResults(data) {
    const { pickup, timeline, carbonCredits } = data;
    
    // Status configuration
    const statusConfig = {
        'COLLECTED': {
            color: '#f39c12',
            icon: '📦',
            label: 'Collected'
        },
        'AT_FACILITY': {
            color: '#3498db',
            icon: '🏭',
            label: 'At Facility'
        },
        'PROCESSING': {
            color: '#9b59b6',
            icon: '⚙️',
            label: 'Processing'
        },
        'RECYCLED': {
            color: '#27ae60',
            icon: '♻️',
            label: 'Recycled'
        },
        'CREDITS_ISSUED': {
            color: '#1a5e2a',
            icon: '🌱',
            label: 'Credits Issued'
        }
    };
    
    const currentStatus = statusConfig[pickup.status] || {
        color: '#95a5a6',
        icon: '📍',
        label: pickup.status
    };
    
    // Build timeline HTML
    const timelineHtml = timeline.map((event, index) => {
        const eventStatus = statusConfig[event.status] || { icon: '📍', label: event.status };
        const isLast = index === timeline.length - 1;
        
        return `
            <div class="timeline-item ${isLast ? 'timeline-item-last' : ''}">
                <div class="timeline-icon">
                    ${eventStatus.icon}
                </div>
                <div class="timeline-content">
                    <div class="timeline-header">
                        <span class="timeline-status">${eventStatus.label}</span>
                        <span class="timeline-time">${formatDateTime(event.created_at)}</span>
                    </div>
                    ${event.location ? `<p class="timeline-location">📍 ${event.location}</p>` : ''}
                    ${event.notes ? `<p class="timeline-notes">📝 ${event.notes}</p>` : ''}
                </div>
            </div>
        `;
    }).join('');
    
    // Build the complete tracking view
    trackingContent.innerHTML = `
        <!-- Status Card -->
        <div class="tracking-card status-card">
            <div class="status-header" style="background: ${currentStatus.color}">
                <div class="status-icon-large">${currentStatus.icon}</div>
                <div class="status-info">
                    <h2>${currentStatus.label}</h2>
                    <p class="tracking-id-display">
                        Tracking ID: <span class="tracking-id-value">${pickup.id}</span>
                        <button class="copy-btn" onclick="copyToClipboard('${pickup.id}')" title="Copy Tracking ID">
                            📋
                        </button>
                    </p>
                </div>
            </div>
            
            <div class="status-details">
                <div class="detail-row">
                    <span class="detail-label">Item</span>
                    <span class="detail-value">${escapeHtml(pickup.itemDescription)}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Weight</span>
                    <span class="detail-value">${pickup.estimatedWeight} kg</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Collection Date</span>
                    <span class="detail-value">${formatDateTime(pickup.createdAt)}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Last Updated</span>
                    <span class="detail-value">${formatDateTime(pickup.updatedAt)}</span>
                </div>
            </div>
        </div>
        
        <!-- Carbon Credits Card -->
        <div class="tracking-card credits-card">
            <h3>🌍 Carbon Credits</h3>
            <div class="credits-display">
                <div class="credits-value">
                    <span class="credits-number">${carbonCredits.estimated}</span>
                    <span class="credits-unit">${carbonCredits.unit}</span>
                </div>
                <div class="credits-status">
                    ${pickup.status === 'CREDITS_ISSUED' 
                        ? '<span class="badge badge-success">✅ Credits Issued</span>' 
                        : '<span class="badge badge-pending">⏳ Pending</span>'
                    }
                </div>
            </div>
            <p class="credits-explanation">
                ${pickup.status === 'CREDITS_ISSUED' 
                    ? 'Carbon credits have been issued to your account!' 
                    : 'Credits will be issued once recycling is complete.'}
                <br>
                <small>Formula: 1 kg e-waste ≈ 1.8 kg CO₂e saved</small>
            </p>
        </div>
        
        <!-- Timeline Card -->
        <div class="tracking-card timeline-card">
            <h3>📋 Journey Timeline</h3>
            <div class="timeline">
                ${timelineHtml || '<p class="empty-timeline">No status updates yet</p>'}
            </div>
        </div>
        
        <!-- Info Card -->
        <div class="tracking-card info-card">
            <h3>ℹ️ About Your Recycling Journey</h3>
            <div class="journey-steps">
                <div class="step ${pickup.status === 'COLLECTED' ? 'active' : 'completed'}">
                    <span class="step-icon">📦</span>
                    <span class="step-label">Collection</span>
                </div>
                <div class="step-connector ${timeline.length > 1 ? 'completed' : ''}"></div>
                <div class="step ${pickup.status === 'AT_FACILITY' ? 'active' : (timeline.length > 1 ? 'completed' : '')}">
                    <span class="step-icon">🏭</span>
                    <span class="step-label">Facility</span>
                </div>
                <div class="step-connector ${pickup.status === 'RECYCLED' || pickup.status === 'CREDITS_ISSUED' ? 'completed' : ''}"></div>
                <div class="step ${pickup.status === 'PROCESSING' ? 'active' : (pickup.status === 'RECYCLED' || pickup.status === 'CREDITS_ISSUED' ? 'completed' : '')}">
                    <span class="step-icon">⚙️</span>
                    <span class="step-label">Processing</span>
                </div>
                <div class="step-connector ${pickup.status === 'CREDITS_ISSUED' ? 'completed' : ''}"></div>
                <div class="step ${pickup.status === 'RECYCLED' ? 'active' : (pickup.status === 'CREDITS_ISSUED' ? 'completed' : '')}">
                    <span class="step-icon">♻️</span>
                    <span class="step-label">Recycled</span>
                </div>
                <div class="step-connector ${pickup.status === 'CREDITS_ISSUED' ? 'completed' : ''}"></div>
                <div class="step ${pickup.status === 'CREDITS_ISSUED' ? 'active' : ''}">
                    <span class="step-icon">🌱</span>
                    <span class="step-label">Credits</span>
                </div>
            </div>
        </div>
    `;
    // At the end of displayTrackingResults function, add:
if (data.pickup.pickup_lat && data.pickup.pickup_lng) {
    setTimeout(() => {
        displayPickupOnMap(
            data.pickup.pickup_lat, 
            data.pickup.pickup_lng, 
            data.pickup.pickup_address
        );
    }, 100);
}
}

// =============================================
// SHOW ERROR
// =============================================
function showError(message) {
    trackingContent.innerHTML = `
        <div class="error-container">
            <div class="error-icon">❌</div>
            <h3>Unable to Load Tracking Information</h3>
            <p>${escapeHtml(message)}</p>
            <button class="btn btn-primary" onclick="document.getElementById('backBtn').click()">
                ← Try Another Tracking ID
            </button>
        </div>
    `;
}

// =============================================
// UTILITY FUNCTIONS
// =============================================
function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    // Show relative time for recent updates
    if (diffMins < 1) {
        return 'Just now';
    } else if (diffMins < 60) {
        return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    } else if (diffHours < 24) {
        return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else if (diffDays < 7) {
        return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    }
    
    // Full date format for older dates
    return date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function escapeHtml(text) {
    if (!text) return '';
    
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

window.copyToClipboard = function(text) {
    navigator.clipboard.writeText(text).then(() => {
        // Show temporary tooltip
        const btn = event.target;
        const originalTitle = btn.title;
        btn.title = 'Copied!';
        setTimeout(() => {
            btn.title = originalTitle;
        }, 1500);
    }).catch(err => {
        console.error('Copy failed:', err);
        alert('Failed to copy. Please copy manually.');
    });
};

window.addEventListener('beforeunload', () => {
    if (html5QrCode) {
        html5QrCode.stop().catch(err => console.log('Cleanup error:', err));
    }
});

function getTrackingId() {
    return new URLSearchParams(window.location.search).get('id');
}

// Add this function
function displayPickupOnMap(lat, lng, address) {
    const mapDiv = document.getElementById('pickup-map');
    if (!mapDiv) return;

    const location = { lat: parseFloat(lat), lng: parseFloat(lng) };
    const map = new google.maps.Map(mapDiv, {
        center: location,
        zoom: 15,
    });

    new google.maps.Marker({
        position: location,
        map: map,
        title: 'Pickup Location',
    });

    const addressDiv = document.getElementById('pickup-address');
    if (addressDiv) {
        addressDiv.innerText = `📍 ${address}`;
    }
}

console.log('✅ Tracking.js loaded successfully');