const mongoose = require("mongoose");

const blogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 200,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    excerpt: { type: String, required: true, trim: true, minlength: 10, maxlength: 500 },
    content: { type: String, required: true, trim: true, minlength: 20, maxlength: 50000 },
    coverImage: { type: String, trim: true, maxlength: 2048, default: "" },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    publishedAt: { type: Date, default: null, index: true },
    readTimeMinutes: { type: Number, required: true, min: 1, max: 300 },
  },
  { timestamps: true, versionKey: false },
);

blogPostSchema.index({ slug: 1 }, { unique: true, name: "uniq_blog_post_slug" });
blogPostSchema.index({ status: 1, publishedAt: -1 });
blogPostSchema.index({ title: "text", excerpt: "text", content: "text" });

module.exports = mongoose.model("BlogPost", blogPostSchema);
