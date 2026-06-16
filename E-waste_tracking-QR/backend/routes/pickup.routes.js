// routes/pickup.routes.js
const express = require('express');
const router = express.Router();
const Pickup = require('../models/Pickup');
const qrService = require('../services/qr.service');
const emailService = require('../services/email.service');  // Now using Email.js
const { authenticateAgent } = require('../middleware/auth');

router.post('/confirm', authenticateAgent, async (req, res) => {
    try {
        const { userEmail, itemDescription, estimatedWeight, latitude, longitude } = req.body;
        const agentId = req.agentId;
        
        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(userEmail)) {
            return res.status(400).json({ success: false, error: 'Invalid email address' });
        }
        
        // Create pickup record
        const pickup = await Pickup.create({
            userEmail,
            agentId,
            itemDescription,
            estimatedWeight,
            latitude,
            longitude
        });
        
        // Generate QR Code
        const qrResult = await qrService.generateQRCode(pickup.id);
        
        // Send email via Email.js (non-blocking)
        const emailResult = await emailService.sendTrackingEmail(
            userEmail,
            pickup.id,
            qrResult.dataUrl,
            qrResult.url,
            { itemDescription, estimatedWeight }
        );
        
        res.status(201).json({
            success: true,
            message: emailResult.success 
                ? 'Pickup confirmed. QR sent to user.' 
                : 'Pickup confirmed. (Email notification pending)',
            trackingId: pickup.id,
            trackingUrl: qrResult.url,
            qrDataUrl: qrResult.dataUrl,
            emailSent: emailResult.success
        });
        
    } catch (error) {
        console.error('Confirm pickup error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// UPDATE PICKUP LOCATION
router.put('/location/:trackingId', async (req, res) => {
    try {
        const { trackingId } = req.params;
        const { latitude, longitude, address } = req.body;
        
        const db = require('../config/db');
        
        const query = `
            UPDATE pickups 
            SET pickup_lat = $1, pickup_lng = $2, pickup_address = $3, updated_at = CURRENT_TIMESTAMP 
            WHERE id = $4 
            RETURNING *
        `;
        const result = await db.query(query, [latitude, longitude, address, trackingId]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Tracking ID not found' });
        }
        
        res.json({ success: true, pickup: result.rows[0] });
    } catch (error) {
        console.error('Update location error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ... rest of your routes
module.exports = router;