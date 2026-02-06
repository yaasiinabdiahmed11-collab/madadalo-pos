require('dotenv').config();
const { connectToDb, getDb } = require('./db');

async function fixPermissions() {
    try {
        const db = await connectToDb();
        const roles = db.collection('roles');

        console.log('Updating Employee permissions...');

        // Explicitly set the permissions for Employee, ensuring CREATE_ORDER is present
        const result = await roles.updateOne(
            { name: 'Employee' },
            {
                $addToSet: {
                    permissions: {
                        $each: ['CREATE_ORDER', 'MANAGE_MENU_ITEMS', 'VIEW_ORDERS', 'SEARCH_ORDERS', 'UPDATE_ORDER_STATUS', 'RECEIVE_NOTIFICATIONS']
                    }
                }
            },
            { upsert: true } // Create if it somehow doesn't exist
        );

        console.log('Update result:', result);
        console.log('Successfully added permissions to Employee role.');

        process.exit(0);
    } catch (err) {
        console.error('Error updating permissions:', err);
        process.exit(1);
    }
}

fixPermissions();
