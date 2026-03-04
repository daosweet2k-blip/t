import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("game.db");

// Initialize DB
db.exec(`
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT,
    task TEXT,
    image TEXT,
    score INTEGER,
    comment TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer);
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // API Routes
  app.get("/api/state", (req, res) => {
    const history = db.prepare("SELECT * FROM history ORDER BY timestamp DESC").all();
    const leaderboard = db.prepare(`
      SELECT user as Tên, SUM(score) as Điểm 
      FROM history 
      GROUP BY user 
      ORDER BY Điểm DESC
    `).all();
    res.json({ history, leaderboard });
  });

  app.post("/api/submit", (req, res) => {
    const { user, task, image, score, comment } = req.body;
    const result = db.prepare(
      "INSERT INTO history (user, task, image, score, comment) VALUES (?, ?, ?, ?, ?)"
    ).run(user, task, image, score, comment);
    
    // Broadcast update
    const history = db.prepare("SELECT * FROM history ORDER BY timestamp DESC").all();
    const leaderboard = db.prepare(`
      SELECT user as Tên, SUM(score) as Điểm 
      FROM history 
      GROUP BY user 
      ORDER BY Điểm DESC
    `).all();
    
    io.emit("update", { history, leaderboard });
    res.json({ success: true, id: result.lastInsertRowid });
  });

  app.post("/api/admin/reset", (req, res) => {
    const { password } = req.body;
    if (password === "123456") {
      db.prepare("DELETE FROM history").run();
      io.emit("update", { history: [], leaderboard: [] });
      res.json({ success: true });
    } else {
      res.status(401).json({ error: "Unauthorized" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
