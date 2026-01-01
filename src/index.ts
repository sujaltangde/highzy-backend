import "reflect-metadata";
import express, { Application } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { musicRoutes } from "./routes/music.routes";
import { AppDataSource } from "./data-source";

dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: "*" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use("/api/music", musicRoutes);

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    message: "Highzy Backend API is running",
    version: "1.0.0",
  });
});

// Initialize database connection
AppDataSource.initialize()
  .then(() => {
    console.log("Database connection established");

    app.listen(Number(PORT), "0.0.0.0", () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });
  })
  .catch((error) => {
    console.error("Error initializing database:", error);
    process.exit(1);
  });
