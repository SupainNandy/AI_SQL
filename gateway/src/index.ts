import cors from "cors";
import express from "express";
import { config } from "./config";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { queryRouter } from "./routes/query";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "gateway" });
});

app.use("/api/auth", authRouter);
app.use("/api", queryRouter);
app.use("/api/admin", adminRouter);

app.listen(config.port, () => {
  console.log(`Gateway listening on port ${config.port}`);
});
