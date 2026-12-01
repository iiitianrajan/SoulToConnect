const mongoose = require("mongoose");
const slugify = require("slugify");
const BlogPost = require("../models/BlogPost");

const pageOptions = (req, maximum = 50) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(maximum, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  return { page, limit, skip: (page - 1) * limit };
};

const readTime = (content) => Math.max(1, Math.ceil(String(content).trim().split(/\s+/).filter(Boolean).length / 200));
const cleanSlug = (value) => slugify(String(value || ""), { lower: true, strict: true, trim: true }).slice(0, 180);
const validImageUrl = (value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
};

const uniqueSlug = async (value, excludeId = null) => {
  const base = cleanSlug(value) || `article-${Date.now()}`;
  let candidate = base;
  let suffix = 2;
  while (await BlogPost.exists({ slug: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
};

const publicPost = (post, includeContent = false) => {
  const author = post.authorId && typeof post.authorId === "object" && post.authorId.name
    ? { name: post.authorId.name, profilePicture: post.authorId.profilePicture || "" }
    : null;
  return {
    _id: post._id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    coverImage: post.coverImage || "",
    readTimeMinutes: post.readTimeMinutes,
    publishedAt: post.publishedAt,
    author,
    ...(includeContent ? { content: post.content } : {}),
  };
};

const listPublishedPosts = async (req, res) => {
  try {
    const { page, limit, skip } = pageOptions(req);
    const now = new Date();
    const filter = { status: "published", publishedAt: { $lte: now } };
    const query = String(req.query.q || "").trim().slice(0, 100);
    if (query) {
      const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: pattern }, { excerpt: pattern }, { content: pattern }];
    }

    const [posts, total] = await Promise.all([
      BlogPost.find(filter)
        .select("title slug excerpt coverImage authorId publishedAt readTimeMinutes")
        .populate("authorId", "name profilePicture")
        .sort({ publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BlogPost.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      posts: posts.map((post) => publicPost(post)),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("LIST BLOG POSTS ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load blog posts" });
  }
};

const getPublishedPost = async (req, res) => {
  try {
    const identifier = String(req.params.identifier || "").trim().slice(0, 200);
    const identityFilter = mongoose.isValidObjectId(identifier)
      ? { $or: [{ _id: identifier }, { slug: identifier.toLowerCase() }] }
      : { slug: identifier.toLowerCase() };
    const post = await BlogPost.findOne({
      ...identityFilter,
      status: "published",
      publishedAt: { $lte: new Date() },
    }).populate("authorId", "name profilePicture").lean();

    if (!post) return res.status(404).json({ success: false, message: "Blog post not found" });
    return res.json({ success: true, post: publicPost(post, true) });
  } catch (error) {
    console.error("GET BLOG POST ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load this blog post" });
  }
};

const listAdminPosts = async (req, res) => {
  try {
    const { page, limit, skip } = pageOptions(req, 100);
    const [posts, total] = await Promise.all([
      BlogPost.find({})
        .populate("authorId", "name email profilePicture")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BlogPost.countDocuments(),
    ]);
    return res.json({ success: true, posts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error("LIST ADMIN BLOG POSTS ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load blog posts" });
  }
};

const createPost = async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    const content = String(req.body.content || "").trim();
    const suppliedExcerpt = String(req.body.excerpt || "").trim();
    const excerpt = suppliedExcerpt || content.replace(/\s+/g, " ").slice(0, 240);
    const coverImage = String(req.body.coverImage || "").trim();
    const status = req.body.status === "published" ? "published" : "draft";

    if (title.length < 3 || content.length < 20 || excerpt.length < 10) {
      return res.status(400).json({ success: false, message: "Title, excerpt and article content are required" });
    }
    if (!validImageUrl(coverImage)) {
      return res.status(400).json({ success: false, message: "Cover image must be a valid HTTP or HTTPS URL" });
    }

    const post = await BlogPost.create({
      title,
      slug: await uniqueSlug(req.body.slug || title),
      excerpt,
      content,
      coverImage,
      authorId: req.user._id,
      status,
      publishedAt: status === "published" ? new Date() : null,
      readTimeMinutes: readTime(content),
    });
    return res.status(201).json({ success: true, message: "Blog post created", post });
  } catch (error) {
    console.error("CREATE BLOG POST ERROR:", error);
    if (error?.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "A post with this slug already exists" });
    return res.status(500).json({ success: false, message: "Unable to create blog post" });
  }
};

const updatePost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid blog post ID" });
    }
    const post = await BlogPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: "Blog post not found" });

    if (req.body.title !== undefined) post.title = String(req.body.title).trim();
    if (req.body.excerpt !== undefined) post.excerpt = String(req.body.excerpt).trim();
    if (req.body.content !== undefined) {
      post.content = String(req.body.content).trim();
      post.readTimeMinutes = readTime(post.content);
    }
    if (req.body.coverImage !== undefined) {
      const coverImage = String(req.body.coverImage).trim();
      if (!validImageUrl(coverImage)) {
        return res.status(400).json({ success: false, message: "Cover image must be a valid HTTP or HTTPS URL" });
      }
      post.coverImage = coverImage;
    }
    if (req.body.slug !== undefined) post.slug = await uniqueSlug(req.body.slug || post.title, post._id);
    if (req.body.status !== undefined) {
      if (!["draft", "published"].includes(req.body.status)) {
        return res.status(400).json({ success: false, message: "Status must be draft or published" });
      }
      post.status = req.body.status;
      post.publishedAt = req.body.status === "published" ? post.publishedAt || new Date() : null;
    }

    await post.save();
    return res.json({ success: true, message: "Blog post updated", post });
  } catch (error) {
    console.error("UPDATE BLOG POST ERROR:", error);
    if (error?.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "A post with this slug already exists" });
    return res.status(500).json({ success: false, message: "Unable to update blog post" });
  }
};

const deletePost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid blog post ID" });
    }
    const post = await BlogPost.findByIdAndDelete(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: "Blog post not found" });
    return res.json({ success: true, message: "Blog post deleted" });
  } catch (error) {
    console.error("DELETE BLOG POST ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to delete blog post" });
  }
};

module.exports = {
  createPost,
  deletePost,
  getPublishedPost,
  listAdminPosts,
  listPublishedPosts,
  updatePost,
};
