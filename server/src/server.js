import 'dotenv/config';
import app from "./app.js";

const PORT = process.env.PORT || 5000;

// Bind to all interfaces (0.0.0.0) so LAN devices can reach it
app.listen(PORT, "0.0.0.0", () =>
  console.log(`Server running on port ${PORT}`)
);
