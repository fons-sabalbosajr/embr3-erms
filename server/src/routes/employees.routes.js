import { Router } from "express";
import {
  getAllEmployees,
  addEmployee,
  updateEmployeeProfile,
  updateEmployeeCredentials,
} from "../controllers/employees.controller.js";
import { upload } from "../controllers/employees.controller.js";

const router = Router();

router.get("/", getAllEmployees);
router.post("/", addEmployee);
router.put("/profile/:id", upload.single("Photo"), updateEmployeeProfile); // <--- multer
router.put("/credentials/:id", updateEmployeeCredentials);

export default router;
