import ngrok from '@ngrok/ngrok';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configuration - Port 8090 for Docker deployment
const PORT = parseInt(process.env.PORT || '8090', 10);

// ANSI color codes for better console output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    green: '\x1b[32m',
    cyan: '\x1b[36m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    magenta: '\x1b[35m'
};

console.log(`${colors.bright}${colors.cyan}╔════════════════════════════════════════╗${colors.reset}`);
console.log(`${colors.bright}${colors.cyan}║   PDFZaf - Ngrok Publishing Tool      ║${colors.reset}`);
console.log(`${colors.bright}${colors.cyan}╚════════════════════════════════════════╝${colors.reset}\n`);

async function startNgrokTunnel() {
    let listener;

    try {
        console.log(`${colors.yellow}📦 Checking if server is running on port ${PORT}...${colors.reset}`);

        // Check if user has ngrok authtoken configured
        const ngrokConfigPath = path.join(os.homedir(), 'AppData', 'Local', 'ngrok', 'ngrok.yml');
        const ngrokConfigPath2 = path.join(os.homedir(), '.ngrok2', 'ngrok.yml');
        const hasAuthToken = fs.existsSync(ngrokConfigPath) || fs.existsSync(ngrokConfigPath2);

        if (!hasAuthToken) {
            console.log(`${colors.yellow}⚠️  No ngrok authtoken found.${colors.reset}`);
            console.log(`${colors.cyan}💡 To get an authtoken:${colors.reset}`);
            console.log(`   1. Sign up at https://dashboard.ngrok.com/signup`);
            console.log(`   2. Get your authtoken from https://dashboard.ngrok.com/get-started/your-authtoken`);
            console.log(`   3. Run: npx ngrok config add-authtoken YOUR_TOKEN\n`);
        }

        console.log(`${colors.yellow}🌐 Starting ngrok tunnel...${colors.reset}\n`);

        // Read authtoken from ngrok config if it exists
        let authtoken = undefined;
        if (hasAuthToken) {
            try {
                const configPath = fs.existsSync(ngrokConfigPath) ? ngrokConfigPath : ngrokConfigPath2;
                const configContent = fs.readFileSync(configPath, 'utf8');
                const authtokenMatch = configContent.match(/authtoken:\s*(.+)/);
                if (authtokenMatch) {
                    authtoken = authtokenMatch[1].trim();
                }
            } catch (error) {
                console.log(`${colors.yellow}⚠️  Could not read authtoken from config file${colors.reset}`);
            }
        }

        // Start ngrok tunnel
        const options = {
            addr: PORT,
        };

        if (authtoken) {
            options.authtoken = authtoken;
        }

        listener = await ngrok.forward(options);
        const url = listener.url();

        console.log(`${colors.bright}${colors.green}╔════════════════════════════════════════╗${colors.reset}`);
        console.log(`${colors.bright}${colors.green}║          🎉 TUNNEL ACTIVE! 🎉         ║${colors.reset}`);
        console.log(`${colors.bright}${colors.green}╚════════════════════════════════════════╝${colors.reset}\n`);

        console.log(`${colors.bright}${colors.magenta}📡 Public URL:${colors.reset} ${colors.bright}${colors.cyan}${url}${colors.reset}`);
        console.log(`${colors.bright}${colors.magenta}🏠 Local URL:${colors.reset}  ${colors.bright}${colors.cyan}http://localhost:${PORT}${colors.reset}\n`);

        console.log(`${colors.green}✅ Your PDFZaf app is now publicly accessible!${colors.reset}`);
        console.log(`${colors.yellow}⚠️  Make sure your Docker container is running on port ${PORT}${colors.reset}`);
        console.log(`${colors.yellow}⚠️  Press Ctrl+C to stop the tunnel.${colors.reset}\n`);

        // Save the URL to a file for easy reference
        const urlFile = path.join(__dirname, '..', '.ngrok-url.txt');
        fs.writeFileSync(urlFile, `Public URL: ${url}\nLocal URL: http://localhost:${PORT}\nStarted: ${new Date().toISOString()}\n`);
        console.log(`${colors.cyan}📝 Public URL saved to: .ngrok-url.txt${colors.reset}\n`);

        // Keep the process running
        process.on('SIGINT', async () => {
            console.log(`\n\n${colors.yellow}🛑 Shutting down...${colors.reset}`);

            try {
                await listener.close();
                console.log(`${colors.green}✅ Ngrok tunnel closed${colors.reset}`);
            } catch (error) {
                console.error(`${colors.red}❌ Error closing ngrok:${colors.reset}`, error.message);
            }

            console.log(`${colors.cyan}👋 Goodbye!${colors.reset}\n`);
            process.exit(0);
        });

        // Keep process alive
        await new Promise(() => { });

    } catch (error) {
        console.error(`\n${colors.red}❌ Failed to start ngrok tunnel:${colors.reset}`, error.message);
        console.error(`\n${colors.yellow}💡 Troubleshooting tips:${colors.reset}`);
        console.error(`   1. Make sure ngrok is installed: npm install`);
        console.error(`   2. Check if port ${PORT} is in use: netstat -ano | findstr :${PORT}`);
        console.error(`   3. Make sure your Docker container is running: docker ps`);
        console.error(`   4. Try setting an authtoken: npx ngrok config add-authtoken YOUR_TOKEN`);
        console.error(`   5. Check your internet connection\n`);

        process.exit(1);
    }
}

// Start the tunnel
startNgrokTunnel();
