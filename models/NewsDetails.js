const mongoose = require("mongoose");

const newsDetailsSchema = new mongoose.Schema(
  {
    newsId: {
      type: String,
      sparse: true,
      unique: true,
    },
    newsTitle: {
      type: String,
      sparse: true,
    },
    newsSubDesc: {
      type: String,
      sparse: true,
    },
    newsDesc: {
      type: String,
      sparse: true,
    },
    publishedAt: {
      type: String,
      sparse: true,
    },
    newsSourceName: {
      type: String,
      sparse: true,
    },
    newsSource: {
      type: String,
      sparse: true,
    },
  },
  {
    timestamps: true,
    collection: "newsDetails",
  },
);

module.exports = mongoose.model("NewsDetails", newsDetailsSchema);