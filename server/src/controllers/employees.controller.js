import { poolPromise } from "../config/db.js";
import bcrypt from "bcrypt";
import multer from "multer";

// Use memory storage to access file as buffer
const storage = multer.memoryStorage();
export const upload = multer({ storage });

// Fetch all employees
export const getAllEmployees = async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT User_ID, Name, Designation, ID_Number, Position,
             Username, Role, Photo, Email_Address, Sub_System
      FROM dbo.dbmain_records_tb_employees
    `);

    // Convert Photo to Base64 and mask password
    const employees = result.recordset.map((emp) => ({
      ...emp,
      Photo: emp.Photo ? Buffer.from(emp.Photo).toString("base64") : null,
    }));

    res.json(employees);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch employees" });
  }
};

// Add new employee
export const addEmployee = async (req, res) => {
  const {
    User_ID,
    Name,
    Designation,
    ID_Number,
    Position,
    Username,
    Password,
    Role,
    Photo,
    Email_Address,
    Sub_System,
  } = req.body;

  if (!User_ID || !Name || !Username || !Password) {
    return res
      .status(400)
      .json({ message: "User_ID, Name, Username, and Password are required" });
  }

  try {
    const pool = await poolPromise;
    const hashedPassword = await hashPassword(Password);

    await pool
      .request()
      .input("User_ID", User_ID)
      .input("Name", Name)
      .input("Designation", Designation || null)
      .input("ID_Number", ID_Number || null)
      .input("Position", Position || null)
      .input("Username", Username)
      .input("Password", hashedPassword)
      .input("Role", Role || null)
      .input("Photo", Photo || null)
      .input("Email_Address", Email_Address || null)
      .input("Sub_System", Sub_System || null).query(`
        INSERT INTO dbo.dbmain_records_tb_employees 
        (User_ID, Name, Designation, ID_Number, Position, Username, Password, Role, Photo, Email_Address, Sub_System)
        VALUES (@User_ID, @Name, @Designation, @ID_Number, @Position, @Username, @Password, @Role, @Photo, @Email_Address, @Sub_System)
      `);

    res.status(201).json({ message: "Employee added successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to add employee" });
  }
};

// Update existing employee
export const updateEmployeeProfile = async (req, res) => {
  const { id } = req.params; // User_ID
  const {
    Name,
    Designation,
    ID_Number,
    Position,
    Role,
    Email_Address,
    Sub_System,
  } = req.body;

  let Photo = req.file ? req.file.buffer : undefined; // multer gives us buffer

  try {
    const pool = await poolPromise;

    let query = "UPDATE dbo.dbmain_records_tb_employees SET ";
    const inputs = {};

    if (Name) {
      query += "Name=@Name, ";
      inputs.Name = Name;
    }
    if (Designation) {
      query += "Designation=@Designation, ";
      inputs.Designation = Designation;
    }
    if (ID_Number) {
      query += "ID_Number=@ID_Number, ";
      inputs.ID_Number = ID_Number;
    }
    if (Position) {
      query += "Position=@Position, ";
      inputs.Position = Position;
    }
    if (Role) {
      query += "Role=@Role, ";
      inputs.Role = Role;
    }
    if (Email_Address) {
      query += "Email_Address=@Email_Address, ";
      inputs.Email_Address = Email_Address;
    }
    if (Sub_System) {
      query += "Sub_System=@Sub_System, ";
      inputs.Sub_System = Sub_System;
    }
    if (Photo) {
      query += "Photo=@Photo, ";
      inputs.Photo = Photo;
    }

    query = query.replace(/, $/, ""); // remove trailing comma
    query += " WHERE User_ID=@User_ID";
    inputs.User_ID = id;

    const request = pool.request();
    for (const key in inputs) {
      if (key === "Photo") {
        request.input("Photo", sql.VarBinary(sql.MAX), inputs.Photo);
      } else {
        request.input(key, inputs[key]);
      }
    }

    const result = await request.query(query);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json({ message: "Employee profile updated successfully" });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({
        message: "Failed to update employee profile",
        error: err.message,
      });
  }
};

export const updateEmployeeCredentials = async (req, res) => {
  const { id } = req.params; // User_ID
  const { Username, Password } = req.body;

  if (!Username) {
    return res.status(400).json({ message: "Username is required" });
  }

  try {
    const pool = await poolPromise;

    // Prepare query dynamically
    let query = "UPDATE dbo.dbmain_records_tb_employees SET ";
    const inputs = { Username };

    query += "Username=@Username";

    if (Password) {
      const hashedPassword = await bcrypt.hash(Password, 10);
      query += ", Password=@Password";
      inputs.Password = hashedPassword;
    }

    query += " WHERE User_ID=@User_ID";
    inputs.User_ID = id;

    const request = pool.request();
    for (const key in inputs) request.input(key, inputs[key]);

    const result = await request.query(query);

    if (result.rowsAffected[0] === 0)
      return res.status(404).json({ message: "Employee not found" });

    res.json({ message: "Employee credentials updated successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update credentials" });
  }
};
