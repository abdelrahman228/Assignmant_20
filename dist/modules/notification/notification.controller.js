"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const response_1 = require("../../common/response");
const notification_service_1 = __importDefault(require("./notification.service"));
const middleware_1 = require("../../middleware");
const mongoose_1 = require("mongoose");
const exceptions_1 = require("../../common/exceptions");
const router = (0, express_1.Router)();
router.get("/", (0, middleware_1.authentication)(), async (req, res, next) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const data = await notification_service_1.default.getMyNotifications(req.user._id, { page, limit });
    return (0, response_1.successResponse)({ res, data });
});
router.patch("/read-all", (0, middleware_1.authentication)(), async (req, res, next) => {
    const data = await notification_service_1.default.markAllAsRead(req.user._id);
    return (0, response_1.successResponse)({ res, data });
});
router.patch("/:notificationId/read", (0, middleware_1.authentication)(), async (req, res, next) => {
    const { notificationId } = req.params;
    if (!mongoose_1.Types.ObjectId.isValid(notificationId)) {
        throw new exceptions_1.BadRequestException("Invalid notificationId format");
    }
    const data = await notification_service_1.default.markAsRead(new mongoose_1.Types.ObjectId(notificationId), req.user._id);
    return (0, response_1.successResponse)({ res, data });
});
exports.default = router;
