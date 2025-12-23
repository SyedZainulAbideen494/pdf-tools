#!/usr/bin/env node

/**
 * Restart Apache script for XAMPP
 * This script stops and starts Apache to apply .htaccess changes
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const XAMPP_PATH = 'C:\\xampp';
const STOP_SCRIPT = `${XAMPP_PATH}\\apache_stop.bat`;
const START_SCRIPT = `${XAMPP_PATH}\\apache_start.bat`;

async function restartApache() {
    console.log('\n🔄 Restarting Apache...\n');

    try {
        // Stop Apache
        console.log('⏹️  Stopping Apache...');
        try {
            await execAsync(`"${STOP_SCRIPT}"`);
            console.log('✅ Apache stopped');
        } catch (error) {
            // Apache might not be running, that's okay
            console.log('ℹ️  Apache was not running');
        }

        // Wait a moment
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Start Apache (don't wait for completion)
        console.log('▶️  Starting Apache...');
        exec(`start /B "" "${START_SCRIPT}"`, { detached: true, stdio: 'ignore' });

        // Give it a moment to start
        await new Promise(resolve => setTimeout(resolve, 1500));

        console.log('✅ Apache started');
        console.log('\n🎉 Deployment complete!');
        console.log('📍 Access your app at: https://localhost/pdf-tools/\n');

    } catch (error) {
        console.error('❌ Error restarting Apache:', error.message);
        console.log('\n⚠️  Please restart Apache manually using XAMPP Control Panel\n');
        process.exit(1);
    }
}

restartApache();
