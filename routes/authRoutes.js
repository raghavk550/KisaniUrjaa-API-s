const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  getOtp,
  verifyOtp,
  resendOTP,
  createProfile,
  createUserId,
  createPassword,
  loginUserWithId,
  getToken,
  logoutUser,
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");

router.put("/create-profile", protect, createProfile);
router.post("/create-user-id", protect, createUserId);
router.post("/create-password", protect, createPassword);

router.post("/get-otp", getOtp);
router.post("/verify-otp", protect, verifyOtp);
router.post("/resend-otp", protect, resendOTP);
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/login-with-id", loginUserWithId);
router.post("/token", protect, getToken);
router.post("/logout", protect, logoutUser);

module.exports = router;
