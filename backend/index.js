const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(cors());

/* ===========================
   MongoDB Connection
=========================== */
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));

/* ===========================
   Student Schema
=========================== */
const studentSchema = new mongoose.Schema({
    name:     { type: String, required: true },
    email:    { type: String, required: true, unique: true },
    password: { type: String, required: true },
}, { timestamps: true });

const Student = mongoose.model("Student", studentSchema);

/* ===========================
   Grievance Schema
=========================== */
const grievanceSchema = new mongoose.Schema({
    studentId:   { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    title:       { type: String, required: true },
    description: { type: String, required: true },
    category:    { type: String, enum: ["Academic", "Hostel", "Transport", "Other"], required: true },
    date:        { type: Date, default: Date.now },
    status:      { type: String, enum: ["Pending", "Resolved"], default: "Pending" },
}, { timestamps: true });

const Grievance = mongoose.model("Grievance", grievanceSchema);

/* ===========================
   Auth Middleware
=========================== */
const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({ message: "No token provided" });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({ message: "Token format invalid" });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ message: "Invalid or expired token" });
    }
};

/* ===========================
   AUTH ROUTES
=========================== */

/* 🔹 POST /api/register */
app.post("/api/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const existing = await Student.findOne({ email });
        if (existing) {
            return res.status(400).json({ message: "Email already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const student = new Student({ name, email, password: hashedPassword });
        await student.save();

        res.status(201).json({ message: "Registration successful" });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 POST /api/login */
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const student = await Student.findOne({ email });
        if (!student) {
            return res.status(400).json({ message: "Invalid email" });
        }

        const isMatch = await bcrypt.compare(password, student.password);
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid password" });
        }

        const token = jwt.sign(
            { id: student._id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.json({ token, message: "Login successful" });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* ===========================
   GRIEVANCE ROUTES (Protected)
=========================== */

/* 🔹 POST /api/grievances → Submit grievance */
app.post("/api/grievances", authMiddleware, async (req, res) => {
    try {
        const { title, description, category } = req.body;

        if (!title || !description || !category) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const grievance = new Grievance({
            studentId: req.user.id,
            title,
            description,
            category,
        });

        await grievance.save();
        res.status(201).json({ message: "Grievance submitted successfully", grievance });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 GET /api/grievances/search?title=xyz → Search grievance by title */
// NOTE: This route must be BEFORE /api/grievances/:id to avoid conflict
app.get("/api/grievances/search", authMiddleware, async (req, res) => {
    try {
        const { title } = req.query;

        if (!title) {
            return res.status(400).json({ message: "Please provide a title to search" });
        }

        const grievances = await Grievance.find({
            studentId: req.user.id,
            title: { $regex: title, $options: "i" }, // case-insensitive search
        });

        res.json({ grievances });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 GET /api/grievances → View all grievances of logged-in student */
app.get("/api/grievances", authMiddleware, async (req, res) => {
    try {
        const grievances = await Grievance.find({ studentId: req.user.id }).sort({ createdAt: -1 });
        res.json({ grievances });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 GET /api/grievances/:id → View grievance by ID */
app.get("/api/grievances/:id", authMiddleware, async (req, res) => {
    try {
        const grievance = await Grievance.findOne({
            _id: req.params.id,
            studentId: req.user.id,
        });

        if (!grievance) {
            return res.status(404).json({ message: "Grievance not found or unauthorized" });
        }

        res.json({ grievance });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 PUT /api/grievances/:id → Update grievance */
app.put("/api/grievances/:id", authMiddleware, async (req, res) => {
    try {
        const { title, description, category, status } = req.body;

        const grievance = await Grievance.findOneAndUpdate(
            { _id: req.params.id, studentId: req.user.id },
            { title, description, category, status },
            { new: true, runValidators: true }
        );

        if (!grievance) {
            return res.status(404).json({ message: "Grievance not found or unauthorized" });
        }

        res.json({ message: "Grievance updated successfully", grievance });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 DELETE /api/grievances/:id → Delete grievance */
app.delete("/api/grievances/:id", authMiddleware, async (req, res) => {
    try {
        const grievance = await Grievance.findOneAndDelete({
            _id: req.params.id,
            studentId: req.user.id,
        });

        if (!grievance) {
            return res.status(404).json({ message: "Grievance not found or unauthorized" });
        }

        res.json({ message: "Grievance deleted successfully" });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* 🔹 GET /api/dashboard → Protected dashboard */
app.get("/api/dashboard", authMiddleware, async (req, res) => {
    try {
        const student = await Student.findById(req.user.id).select("-password");
        res.json({ message: "Welcome to dashboard", student });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

/* ===========================
   Server Start
=========================== */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});