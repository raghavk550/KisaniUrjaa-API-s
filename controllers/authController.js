const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

const generateToken = (userId, expiresIn = "7d") => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET not defined");
  }

  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn });
};

exports.getToken = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!req.user || !req.token) {
      return res.status(401).json({ message: "Not authorized" });
    }

    if (userId && req.user.userId !== userId.trim()) {
      return res.status(403).json({ message: "User ID mismatch" });
    }

    return res.status(200).json({
      message: "Token fetched successfully",
      token: req.token,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.logoutUser = async (req, res) => {
  try {
    if (!req.user || !req.token) {
      return res.status(401).json({ message: "Not authorized" });
    }

    return res.status(200).json({
      message: "Logout successful",
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.registerUser = async (req, res) => {
  try {
    const { number } = req.body;

    // 1. Validation
    if (!number) {
      return res.status(400).json({ message: "Number is required" });
    }

    // 2. Check existing user
    const userExists = await User.findOne({ number });
    if (userExists) {
      return res.status(400).json({ message: "User already exists" });
    }

    // 3. Hash password
    // const salt = await bcrypt.genSalt(10);
    // const hashedPassword = await bcrypt.hash(password, salt);

    // 4. Save user
    const user = await User.create({
      number,
      isProfileCreated: false,
      isUserIdCreated: false,
    });

    // 5. Generate token
    const token = generateToken(user._id);

    return res.status(201).json({
      message: "User registered successfully",
      token,
      user: {
        id: user._id,
        userId: user.userId || null,
        number: user.number,
        isProfileCreated: user.isProfileCreated,
        isUserIdCreated: user.isUserIdCreated,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.loginUser = async (req, res) => {
  try {
    const { number } = req.body;

    // 1. Validation
    if (!number) {
      return res.status(400).json({ message: "Number is required" });
    }

    // 2. Find user
    const user = await User.findOne({ number });
    if (!user) {
      return res.status(400).json({ message: "Number not exist." });
    }

    // 3. Compare password
    // const isMatch = await bcrypt.compare(password, user.password);
    // if (!isMatch) {
    //   return res.status(400).json({ message: "Invalid credentials" });
    // }

    // 4. Generate token
    const token = generateToken(user._id);

    // 5. Send response
    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id.toString(),
        userId: user.userId || null,
        number: user.number,
        isProfileCreated: user.isProfileCreated,
        isUserIdCreated: user.isUserIdCreated,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.loginUserWithId = async (req, res) => {
  try {
    const { userId, password } = req.body;

    // 1. Validation
    if (!userId) {
      return res.status(400).json({ message: "User id is required" });
    }

    if (!password) {
      return res.status(400).json({ message: "Password is required" });
    }

    // 2. Find user
    const normalizedUserId = userId.trim();

    const user = await User.findOne({ userId: normalizedUserId }).select(
      "-otp -otpExpiresAt -__v",
    );
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // 3. Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // 4. Generate token
    const token = generateToken(user._id);

    // 5. Prepare user object for response (exclude password)
    const responseUser = user.toObject();
    delete responseUser.password;

    // 6. Send response
    return res.status(200).json({
      message: "Login successful",
      token,
      user: responseUser,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.getOtp = async (req, res) => {
  try {
    const { number } = req.body;

    if (!number) {
      return res.status(400).json({ message: "Number is required" });
    }

    const existingUser = await User.findOne({ number });

    if (
      existingUser &&
      existingUser.otpExpiresAt &&
      existingUser.otpExpiresAt > new Date()
    ) {
      const remainingTimeMs = existingUser.otpExpiresAt.getTime() - Date.now();

      const remainingSeconds = Math.ceil(remainingTimeMs / 1000);

      return res.status(429).json({
        message: `Please wait ${remainingSeconds} seconds before requesting OTP again`,
      });
    }

    const otp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 1 * 60 * 1000);
    const isUserIdCreatedOnInsert = existingUser
      ? existingUser.isUserIdCreated
      : false;

    const user = await User.findOneAndUpdate(
      { number },
      {
        $set: {
          otp,
          otpExpiresAt,
        },
        $setOnInsert: {
          number,
          isProfileCreated: false,
          isUserIdCreated: isUserIdCreatedOnInsert,
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
      },
    );

    // Short-lived temp token to identify the user in verify-otp
    const tempToken = generateToken(user._id, "10m");

    return res.status(200).json({
      message: "OTP generated successfully",
      tempToken,
      expiresAt: user.otpExpiresAt,
      user: {
        id: user._id.toString(),
        userId: user.userId || null,
        number: user.number,
        isProfileCreated: user.isProfileCreated,
        otp,
        isUserIdCreated: user.isUserIdCreated,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const { otp } = req.body;

    if (!otp) {
      return res.status(400).json({ message: "OTP is required" });
    }

    const user = await User.findById(req.user._id);

    if (!user || !user.otp || !user.otpExpiresAt) {
      return res.status(400).json({ message: "OTP not found for this number" });
    }

    if (user.otpExpiresAt < new Date()) {
      user.otp = null;
      user.otpExpiresAt = null;
      await user.save();

      return res.status(400).json({ message: "OTP has expired" });
    }

    if (user.otp !== otp.toString()) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    user.otp = null;
    user.otpExpiresAt = null;
    await user.save();

    const token = generateToken(user._id);

    return res.status(200).json({
      message: "OTP verified successfully",
      token,
      user: {
        id: user._id.toString(),
        userId: user.userId || null,
        number: user.number,
        isProfileCreated: user.isProfileCreated,
        isUserIdCreated: user.isUserIdCreated,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.resendOTP = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.otpExpiresAt && user.otpExpiresAt > new Date()) {
      const remainingTimeMs = user.otpExpiresAt.getTime() - Date.now();
      const remainingSeconds = Math.ceil(remainingTimeMs / 1000);

      return res.status(429).json({
        message: `Please wait ${remainingSeconds} seconds before requesting OTP again`,
      });
    }

    const otp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 1 * 60 * 1000);

    user.otp = otp;
    user.otpExpiresAt = otpExpiresAt;
    await user.save();

    const tempToken = generateToken(user._id, "10m");

    return res.status(200).json({
      message: "OTP resent successfully",
      tempToken,
      expiresAt: user.otpExpiresAt,
      user: {
        id: user._id.toString(),
        userId: user.userId || null,
        number: user.number,
        isProfileCreated: user.isProfileCreated,
        otp,
        isUserIdCreated: user.isUserIdCreated,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.createProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    // Update user
    const user = await User.findByIdAndUpdate(
      userId,
      { isProfileCreated: true },
      { returnDocument: "after", runValidators: true },
    ).select("-password -__v -password");

    return res.status(200).json({
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.createUserId = async (req, res) => {
  try {
    const dbUserId = req.user._id;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ message: "userId is required" });
    }

    const normalizedUserId = userId.trim();

    const existingUser = await User.findById(dbUserId);

    if (!existingUser) {
      return res.status(404).json({ message: "User not found" });
    }

    if (existingUser.userId) {
      return res.status(400).json({
        message: "User ID already assigned",
      });
    }

    const conflict = await User.findOne({ userId: normalizedUserId });

    if (conflict) {
      return res.status(400).json({ message: "User ID already taken" });
    }

    const user = await User.findByIdAndUpdate(
      dbUserId,
      { isUserIdCreated: true, userId: normalizedUserId },
      { returnDocument: "after", runValidators: true },
    ).select("-otp -otpExpiresAt -__v -password");

    return res.status(200).json({
      message: "User ID created successfully",
      token: req.token,
      user,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.createPassword = async (req, res) => {
  try {
    const dbUserId = req.user._id;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ message: "Password is required" });
    }

    const existingUser = await User.findById(dbUserId);

    if (!existingUser) {
      return res.status(404).json({ message: "User not found" });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.findByIdAndUpdate(
      dbUserId,
      { password: hashedPassword },
      { returnDocument: "after", runValidators: true },
    ).select("-otp -otpExpiresAt -__v -password");

    return res.status(200).json({
      message: "Password created successfully",
      token: req.token,
      user,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
