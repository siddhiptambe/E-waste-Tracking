const db = require('../config/db');

class Pickup {
    static async create({ userEmail, agentId, itemDescription, estimatedWeight, latitude, longitude }) {
        const query = `
            INSERT INTO pickups (user_email, agent_id, item_description, estimated_weight_kg, pickup_lat, pickup_lng)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `;
        const values = [userEmail, agentId, itemDescription, estimatedWeight, latitude, longitude];
        const result = await db.query(query, values);
        
        const pickup = result.rows[0];
        
        // Log initial status
        await this.addStatusUpdate(pickup.id, 'COLLECTED', null, 'Item collected by NGO agent', `Agent ${agentId}`);
        
        return pickup;
    }

    static async findById(id) {
        const query = 'SELECT * FROM pickups WHERE id = $1';
        const result = await db.query(query, [id]);
        return result.rows[0];
    }

    static async findByAgentId(agentId) {
        const query = `
            SELECT * FROM pickups 
            WHERE agent_id = $1 
            ORDER BY created_at DESC 
            LIMIT 50
        `;
        const result = await db.query(query, [agentId]);
        return result.rows;
    }

    static async updateStatus(id, status, location = null, notes = null, updatedBy = null) {
        // Update pickup status
        await db.query(
            'UPDATE pickups SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
            [status, id]
        );
        
        // Log status update
        await this.addStatusUpdate(id, status, location, notes, updatedBy);
        
        return this.findById(id);
    }

    static async addStatusUpdate(pickupId, status, location, notes, updatedBy) {
        const query = `
            INSERT INTO status_updates (pickup_id, status, location, notes, updated_by)
            VALUES ($1, $2, $3, $4, $5)
        `;
        await db.query(query, [pickupId, status, location, notes, updatedBy]);
    }

    static async getStatusHistory(id) {
        const query = `
            SELECT * FROM status_updates 
            WHERE pickup_id = $1 
            ORDER BY created_at ASC
        `;
        const result = await db.query(query, [id]);
        return result.rows;
    }
}

module.exports = Pickup;