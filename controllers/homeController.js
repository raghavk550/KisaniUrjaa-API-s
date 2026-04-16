const axios = require("axios");
const News = require("../models/News");
const NewsDetails = require("../models/NewsDetails");

exports.getWeather = async (req, res) => {
  try {
    const { lat, long } = req.body;
    const apiKey = process.env.ACCUWEATHER_API_KEY;
    if (!req.token) {
      return res.status(401).json({ message: "Not authorized" });
    }
    if (!lat || !long) {
      return res.status(400).json({ message: "Lat and Long are required" });
    }
    // 1. Get Location Key for the city
    const locationUrl = `https://dataservice.accuweather.com/locations/v1/geoposition/search?apikey=${apiKey}&q=${lat},${long}`;
    const locationResponse = await axios.get(locationUrl);

    if (!locationResponse.data) {
      return res.status(404).json({ error: "Wrong Lat or Long" });
    }

    const locationKey = locationResponse.data[0].Key;
    const cityName = locationResponse.data[0].LocalizedName;
    const stateName = locationResponse.data[0].AdministrativeArea.LocalizedName;

    // 2. Get Current Conditions using Location Key
    const weatherUrl = `https://dataservice.accuweather.com/currentconditions/v1/${locationKey}?apikey=${apiKey}`;
    const weatherResponse = await axios.get(weatherUrl);
    const weatherData = weatherResponse.data[0];

    if (!weatherData) {
      return res
        .status(404)
        .json({ error: "No weather data available for this location" });
    }

    // 3. Customize the Response
    const customResponse = {
      message: `Right now in ${cityName}, it is ${weatherData.WeatherText.toLowerCase()} with a temperature of ${weatherData.Temperature.Metric.Value}°C.`,
      token: req.token,
      weatherData: {
        location: `${cityName}, ${stateName}`,
        temperature: `${weatherData.Temperature.Metric.Value}`,
        temperatureUnit: `${weatherData.Temperature.Metric.Value}°C`,
        description: weatherData.WeatherText,
        isDayTime: weatherData.IsDayTime,
      },
    };

    return res.json(customResponse);
  } catch (error) {
    if (error.response && error.response.data.status === 429) {
      return res.status(200).json({
        message: `Weather data is currently unavailable due to API rate limits. Sending dummy response.`,
        token: req.token,
        weatherData: {
          location: "Jalandhar, Punjab",
          temperature: "25",
          temperatureUnit: "25°C",
          description: "Sunny",
          isDayTime: true,
        },
      });
    }
    return res.status(500).json({ error: "Failed to fetch weather data" });
  }
};

exports.getNews = async (req, res) => {
  try {
    const news = await News.find({}).sort({ createdAt: -1 });

    return res.status(200).json({
      message: "News fetched successfully",
      token: req.token,
      count: news.length,
      news,
    });
  } catch (error) {
    return res.status(500).json({ error: "Failed to fetch news data" });
  }
};

exports.getNewsDetails = async (req, res) => {
  try {
    const { newsId } = req.body;
    if (!newsId) {
      return res.status(400).json({ message: "News ID is required" });
    }
    const newsData = await News.findById(newsId);

    if (!newsData) {
      return res.status(404).json({ message: "News not found" });
    }

    const newsDetails = await NewsDetails.findOne({ newsId: newsId });

    return res.status(200).json({
      message: "News details fetched successfully",
      token: req.token,
      newsData,
      newsDetails,
    });
  } catch (error) {
    return res.status(500).json({ error: "Failed to fetch news details" });
  }
};
