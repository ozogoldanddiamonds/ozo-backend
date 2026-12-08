const dotenv = require("dotenv");
const {spawn} = require("child_process");
const fs = require("fs");
const path = require("path");

// Load existing OZO backend .env
dotenv.config({path: "D:/OZO Project/OZO Backend/.env", quiet: true});

const mongoUri = process.env.MONGO_URI;
const databaseName = "live_ozo_database";
const backupDir = "D:/OZO_Backups";

if (!mongoUri) {
    console.error("MONGO_URI not found in backend .env");
    process.exit(1);
}

if (!mongoUri.startsWith("mongodb+srv://") && !mongoUri.startsWith("mongodb://")) {
    console.error("Invalid MongoDB connection URI format");
    process.exit(1);
}

fs.mkdirSync(backupDir, {recursive: true});

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

const backupFile = path.join(backupDir, `OZO_${databaseName}_${timestamp}.archive.gz`);

console.log("OZO PRODUCTION BACKUP STARTED");
console.log("Database:", databaseName);

const args = [`--uri=${mongoUri}`, `--db=${databaseName}`, `--archive=${backupFile}`, "--gzip"];

const dump = spawn("mongodump", args, {windowsHide: true});

dump.stderr.on("data", (data) => {
    console.log(data.toString());
});

dump.on("error", (error) => {
    console.error("Backup error:", error.message);
    process.exitCode = 1;
});

dump.on("close", (code) => {
    if (code === 0 && fs.existsSync(backupFile)) {
        const size = fs.statSync(backupFile).size;

        console.log("BACKUP SUCCESSFUL");
        console.log("File:", backupFile);
        console.log("Size:", (size / 1024 / 1024).toFixed(2), "MB");
    } else {
        console.error("BACKUP FAILED. Exit code:", code);

        if (fs.existsSync(backupFile)) {
            fs.unlinkSync(backupFile);
        }

        process.exitCode = 1;
    }
});
