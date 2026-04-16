const express = require("express");
const router = express.Router();
const { getWeather, getNews, getNewsDetails } = require("../controllers/homeController");
const protect = require("../middleware/authMiddleware");

router.post("/get-weather", protect, getWeather);
router.post("/get-news", protect, getNews);
router.post("/get-news-details", protect, getNewsDetails);

module.exports = router;