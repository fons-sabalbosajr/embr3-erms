// app.js
import express from "express";
import cors from "cors";
import recordsRoutes from "./routes/records.routes.js";
import authRoutes from "./routes/auth.routes.js";
import employeesRoutes from "./routes/employees.routes.js";


const app = express();

app.use(cors({
  origin: "http://10.14.77.107:5173", // front-end IP
  credentials: true
}));
app.use(express.json({ limit: "5mb" })); // adjust to your max base64 size
app.use(express.urlencoded({ limit: "5mb", extended: true }));
app.use("/api/records", recordsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeesRoutes);

export default app;
