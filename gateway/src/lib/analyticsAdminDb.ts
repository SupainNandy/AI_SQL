import { Pool } from "pg";
import { config } from "../config";

export const analyticsAdminPool = new Pool({
  connectionString: config.analyticsAdminUrl,
  max: 5,
});
