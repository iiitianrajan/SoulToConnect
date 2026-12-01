const express = require("express");
const { authMiddleware } = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/roleMiddleware");
const controller = require("../controllers/blog.controller");

const router = express.Router();

router.get("/", controller.listPublishedPosts);
router.get("/admin/all", authMiddleware, adminMiddleware, controller.listAdminPosts);
router.post("/", authMiddleware, adminMiddleware, controller.createPost);
router.patch("/admin/:id", authMiddleware, adminMiddleware, controller.updatePost);
router.delete("/admin/:id", authMiddleware, adminMiddleware, controller.deletePost);
router.get("/:identifier", controller.getPublishedPost);

module.exports = router;
