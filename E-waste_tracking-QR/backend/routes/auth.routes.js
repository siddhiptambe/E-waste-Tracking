const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const router = express.Router();

// Agent Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        console.log('Login attempt:', email); // Debug log
        
        // Check if email exists
        const result = await db.query(
            'SELECT id, email, password_hash, full_name, ngo_id FROM agents WHERE email = $1 AND is_active = true',
            [email]
        );
        
        if (result.rows.length === 0) {
            console.log('No agent found with email:', email);
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
        
        const agent = result.rows[0];
        
        // Compare password
        const validPassword = await bcrypt.compare(password, agent.password_hash);
        
        if (!validPassword) {
            console.log('Invalid password for:', email);
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }
        
        // Create JWT token
        const token = jwt.sign(
            { agentId: agent.id, email: agent.email },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '24h' }
        );
        
        console.log('Login successful:', email);
        
        res.json({
            success: true,
            token,
            agent: {
                id: agent.id,
                email: agent.email,
                fullName: agent.full_name,
                ngoId: agent.ngo_id
            }
        });
        
    } catch (error) {
        console.error('Login error details:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Server error during login',
            details: error.message 
        });
    }
});

// Verify Token
router.get('/verify', async (req, res) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
        return res.status(401).json({ valid: false });
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        res.json({ valid: true, agentId: decoded.agentId });
    } catch (error) {
        res.status(401).json({ valid: false });
    }
});

module.exports = router;