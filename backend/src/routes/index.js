/**
 * All REST routes. Every handler is wrapped so async errors reach the error middleware.
 * See docs/api-documentation.md for request/response examples.
 */
const express = require("express");
const h = require("../utils/asyncHandler");
const validate = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimit");
const { upload } = require("../middleware/upload");
const { idParam, z, pagination, search } = require("../validators/common");
const authV = require("../validators/auth.validators");
const eventV = require("../validators/event.validators");
const partV = require("../validators/participation.validators");
const catV = require("../validators/catalog.validators");
const adminV = require("../validators/admin.validators");

const auth = require("../controllers/auth.controller");
const users = require("../controllers/user.controller");
const students = require("../controllers/student.controller");
const events = require("../controllers/event.controller");
const parts = require("../controllers/participation.controller");
const catalog = require("../controllers/catalog.controller");
const redemptions = require("../controllers/redemption.controller");
const credentials = require("../controllers/credential.controller");
const admin = require("../controllers/admin.controller");
const organizers = require("../controllers/organizer.controller");
const blockchain = require("../controllers/blockchain.controller");

const router = express.Router();
const ADMIN = authorize("ADMIN");
const ORGANIZER = authorize("ORGANIZER");
const STUDENT = authorize("STUDENT");
const STAFF = authorize("ADMIN", "ORGANIZER");
const pageQuery = z.object({ ...pagination, search });

// ---------------------------------------------------------------- auth
router.post("/auth/register", authLimiter, validate({ body: authV.register }), h(auth.register));
router.post("/auth/login", authLimiter, validate({ body: authV.login }), h(auth.login));
router.get("/auth/me", authenticate, h(auth.me));
router.post("/auth/change-password", authenticate, validate({ body: authV.changePassword }), h(auth.changePassword));

// ---------------------------------------------------------------- users (any signed-in user)
router.patch("/users/me", authenticate, validate({ body: authV.updateProfile }), h(users.updateProfile));
router.post("/users/me/avatar", authenticate, upload.single("image"), h(users.uploadAvatar));
router.get("/users/me/wallet", authenticate, h(users.wallet));
router.get("/users/me/notifications", authenticate, h(users.notifications));
router.post("/users/me/notifications/read", authenticate, h(users.markNotificationsRead));
router.post("/uploads", authenticate, ADMIN, upload.single("image"), h(users.upload));

// ---------------------------------------------------------------- student
router.get("/students/me/overview", authenticate, STUDENT, h(students.overview));
router.get("/students/me/achievements", authenticate, STUDENT, h(students.achievements));
router.get("/students/me/badges", authenticate, STUDENT, h(students.badges));
router.get("/students/me/credentials", authenticate, STUDENT, h(students.credentials));
router.get("/students/me/points-history", authenticate, STUDENT, h(students.pointsHistory));
router.get("/students/me/redemptions", authenticate, STUDENT, h(students.redemptions));

// ---------------------------------------------------------------- admin
router.get("/admin/overview", authenticate, ADMIN, h(admin.overview));
router.get("/admin/students", authenticate, ADMIN, validate({ query: adminV.listUsers }), h(admin.listStudents));
router.get("/admin/students/:id", authenticate, ADMIN, validate({ params: idParam }), h(admin.getStudent));
router.post("/admin/students/:id/badges", authenticate, ADMIN, validate({ params: idParam, body: adminV.awardBadge }), h(admin.awardBadge));
router.patch("/admin/users/:id/status", authenticate, ADMIN, validate({ params: idParam, body: adminV.setStatus }), h(admin.setUserStatus));
router.get("/admin/settings", authenticate, ADMIN, h(admin.getSettings));
router.put("/admin/settings", authenticate, ADMIN, validate({ body: adminV.settings }), h(admin.updateSettings));
router.get("/admin/activity", authenticate, ADMIN, h(admin.activity));

// ---------------------------------------------------------------- organizers
router.get("/organizers/me/overview", authenticate, ORGANIZER, h(organizers.overview));
router.get("/organizers", authenticate, ADMIN, h(organizers.list));
router.post("/organizers", authenticate, ADMIN, validate({ body: adminV.createOrganizer }), h(organizers.create));
router.patch("/organizers/:id", authenticate, ADMIN, validate({ params: idParam, body: adminV.updateOrganizer }), h(organizers.update));
router.put("/organizers/:id/events", authenticate, ADMIN, validate({ params: idParam, body: adminV.assignEvents }), h(organizers.assignEvents));

// ---------------------------------------------------------------- events
router.get("/events", authenticate, validate({ query: eventV.listEvents }), h(events.list));
router.get("/events/:id", authenticate, validate({ params: idParam }), h(events.get));
router.post("/events", authenticate, ADMIN, validate({ body: eventV.createEvent }), h(events.create));
router.put("/events/:id", authenticate, ADMIN, validate({ params: idParam, body: eventV.updateEvent }), h(events.update));
router.post("/events/:id/archive", authenticate, ADMIN, validate({ params: idParam }), h(events.archive));
router.post("/events/:id/restore", authenticate, ADMIN, validate({ params: idParam }), h(events.restore));
router.delete("/events/:id", authenticate, ADMIN, validate({ params: idParam }), h(events.remove));
router.get("/events/:id/participants", authenticate, STAFF, validate({ params: idParam }), h(events.participants));

// ---------------------------------------------------------------- participations
router.post("/participations", authenticate, STUDENT, validate({ body: partV.requestParticipation }), h(parts.request));
router.get("/participations/mine", authenticate, STUDENT, h(parts.mine));
router.delete("/participations/:id", authenticate, STUDENT, validate({ params: idParam }), h(parts.cancel));
router.get("/participations", authenticate, STAFF, validate({ query: partV.list }), h(parts.list));
router.post("/participations/:id/approve", authenticate, STAFF, validate({ params: idParam, body: partV.review }), h(parts.approve));
router.post("/participations/:id/reject", authenticate, STAFF, validate({ params: idParam, body: partV.reject }), h(parts.reject));
router.post("/participations/:id/process-reward", authenticate, STAFF, validate({ params: idParam }), h(parts.processReward));

// ---------------------------------------------------------------- badges
router.get("/badges", authenticate, h(catalog.listBadges));
router.post("/badges", authenticate, ADMIN, validate({ body: catV.badge }), h(catalog.createBadge));
router.put("/badges/:id", authenticate, ADMIN, validate({ params: idParam, body: catV.badgeUpdate }), h(catalog.updateBadge));
router.delete("/badges/:id", authenticate, ADMIN, validate({ params: idParam }), h(catalog.deleteBadge));

// ---------------------------------------------------------------- rewards & redemptions
router.get("/rewards", authenticate, h(catalog.listRewards));
router.post("/rewards", authenticate, ADMIN, validate({ body: catV.reward }), h(catalog.createReward));
router.put("/rewards/:id", authenticate, ADMIN, validate({ params: idParam, body: catV.rewardUpdate }), h(catalog.updateReward));
router.delete("/rewards/:id", authenticate, ADMIN, validate({ params: idParam }), h(catalog.deleteReward));

router.post("/redemptions", authenticate, STUDENT, validate({ body: catV.redeem }), h(redemptions.redeem));
router.get("/redemptions/mine", authenticate, STUDENT, h(redemptions.mine));
router.get("/redemptions", authenticate, ADMIN, validate({ query: pageQuery }), h(redemptions.list));
router.patch("/redemptions/:id/fulfill", authenticate, ADMIN, validate({ params: idParam }), h(redemptions.fulfill));

// ---------------------------------------------------------------- credentials
router.get("/credentials/verify/:credentialId", validate({ params: z.object({ credentialId: z.string().trim().min(3).max(40) }) }), h(credentials.verify));
router.get("/credentials", authenticate, ADMIN, validate({ query: pageQuery }), h(credentials.list));
router.post("/credentials/:id/revoke", authenticate, ADMIN, validate({ params: idParam, body: catV.revoke }), h(credentials.revoke));

// ---------------------------------------------------------------- blockchain
router.get("/blockchain/status", h(blockchain.status));
router.get("/blockchain/transactions", authenticate, ADMIN, validate({ query: adminV.listTx }), h(blockchain.transactions));
router.get("/blockchain/transactions/:id", authenticate, ADMIN, validate({ params: idParam }), h(blockchain.transaction));
router.post("/blockchain/reconcile", authenticate, ADMIN, h(blockchain.reconcile));

module.exports = router;
