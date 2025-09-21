# MongoDB Setup Guide

## Option 1: Install MongoDB Community Edition locally

### Windows Installation:
1. Download MongoDB Community Server from: https://www.mongodb.com/try/download/community
2. Run the installer and follow the setup wizard
3. Make sure to install "MongoDB Compass" (GUI tool) when prompted
4. Add MongoDB to your system PATH:
   - Add `C:\Program Files\MongoDB\Server\[version]\bin` to your PATH environment variable
5. Create data directory: `mkdir C:\data\db`
6. Start MongoDB: `mongod`

### Quick Windows Installation with Chocolatey:
```powershell
# Install Chocolatey first (if not installed):
# Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

choco install mongodb
mkdir C:\data\db
mongod
```

## Option 2: Use MongoDB Atlas (Cloud Database) - RECOMMENDED

1. Go to https://www.mongodb.com/atlas
2. Sign up for a free account
3. Create a new cluster (choose free tier)
4. Create a database user
5. Whitelist your IP address (0.0.0.0/0 for development)
6. Get your connection string

Then update the MONGO_URI in server.js to your Atlas connection string:
```javascript
const MONGO_URI = 'mongodb+srv://username:password@cluster.mongodb.net/stock_store';
```

## Option 3: Use Docker (if you have Docker installed)

```bash
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

## Testing the Connection

Once MongoDB is running, you can test the connection by starting the backend server:

```bash
cd backend-stock
npm start
```

If successful, you should see: "เชื่อมต่อ MongoDB สำเร็จ"