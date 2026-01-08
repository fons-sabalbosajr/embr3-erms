import { poolPromise } from "../config/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey"; // put in .env

export const login = async (req, res) => {
  const { username, password } = req.body;

  try {
    const pool = await poolPromise;

    // Query employees by multiple columns (case-insensitive trimmed comparison).
    // Use COL_LENGTH guards so the query won't error if a column doesn't exist.
    const result = await pool
      .request()
      .input("username", username)
      .query(`
        SELECT TOP 1 *
        FROM dbo.dbmain_records_tb_employees
        WHERE (
          COL_LENGTH('dbo.dbmain_records_tb_employees','Email_Address') IS NOT NULL
          AND LOWER(LTRIM(RTRIM(Email_Address))) = LOWER(LTRIM(RTRIM(@username)))
        ) OR (
          COL_LENGTH('dbo.dbmain_records_tb_employees','Username') IS NOT NULL
          AND LOWER(LTRIM(RTRIM(Username))) = LOWER(LTRIM(RTRIM(@username)))
        ) OR (
          COL_LENGTH('dbo.dbmain_records_tb_employees','ID_Number') IS NOT NULL
          AND LOWER(LTRIM(RTRIM(ID_Number))) = LOWER(LTRIM(RTRIM(@username)))
        ) OR (
          COL_LENGTH('dbo.dbmain_records_tb_employees','Name') IS NOT NULL
          AND LOWER(LTRIM(RTRIM(Name))) = LOWER(LTRIM(RTRIM(@username)))
        ) OR (
          COL_LENGTH('dbo.dbmain_records_tb_employees','Role') IS NOT NULL
          AND LOWER(LTRIM(RTRIM(Role))) = LOWER(LTRIM(RTRIM(@username)))
        ) OR (
          COL_LENGTH('dbo.dbmain_records_tb_employees','User_ID') IS NOT NULL
          AND CAST(User_ID AS VARCHAR(100)) = @username
        )
      `);

    const user = result.recordset[0];
    if (!user) {
      console.warn(`Login attempt for unknown user: ${username}`);
      return res.status(401).json({ message: "Invalid username or password" });
    }

    // Detect password-like column name (case-insensitive)
    const pwField = Object.keys(user).find((k) => /pass|password/i.test(k));
    if (!pwField) {
      console.error("No password column found on user record; cannot authenticate.");
      return res.status(500).json({ message: "Authentication is not configured on the users table (no password column)." });
    }

    // Validate password: support hashed (bcrypt) and plain-text (fallback)
    let valid = false;
    const stored = user[pwField];
    if (typeof stored === "string" && stored.startsWith("$2")) {
      // likely bcrypt hash
      valid = await bcrypt.compare(password, stored);
    } else {
      // plain-text comparison (not recommended)
      valid = password === stored;
    }

    if (!valid) {
      console.warn(`Invalid password for user: ${username}`);
      return res.status(401).json({ message: "Invalid username or password" });
    }

    // Build user payload to return to client (avoid leaking sensitive fields)
    const userPayload = {
      userId: user.User_ID || user.UserID || null,
      name: user.Name,
      username: user.UsernameL || user.Email_Address || user.ID_Number || null,
      email: user.Email_Address || null,
      role: user.Role || null,
    };

    // Generate JWT token
    const token = jwt.sign(
      { userId: userPayload.userId, username: userPayload.username },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    res.json({ token, user: userPayload });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
