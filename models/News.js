const mongoose = require("mongoose");

const newsSchema = new mongoose.Schema(
  {
    newsTitle: {
      type: String,
      sparse: true,
    },
    newsDescription: {
      type: String,
      sparse: true,
    },
    newsPublishedAt: {
      type: String,
      sparse: true,
    },
    isShowPlaceholder: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("News", newsSchema);
