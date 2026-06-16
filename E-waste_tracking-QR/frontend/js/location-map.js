// location-map.js - For displaying maps on tracking page
function initPickupMap(lat, lng, address) {
    const mapDiv = document.getElementById('pickup-map');
    if (!mapDiv) return;
    
    const location = { 
        lat: parseFloat(lat), 
        lng: parseFloat(lng) 
    };
    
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
    if (addressDiv && address) {
        addressDiv.innerHTML = `📍 ${address}`;
    }
}

// For the selection page
function initSelectionMap() {
    // This is called from select-location.html
    console.log('Selection map initialized');
}