"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const response_1 = require("../../common/response");
const user_service_1 = __importDefault(require("./user.service"));
const middleware_1 = require("../../middleware");
const user_authorization_1 = require("./user.authorization");
const enums_1 = require("../../common/enums");
const multer_1 = require("../../common/utils/multer");
const mongoose_1 = require("mongoose");
const exceptions_1 = require("../../common/exceptions");
const user_validation_1 = require("./user.validation");
const router = (0, express_1.Router)();
router.patch("/profile-image", (0, middleware_1.authentication)(), async (req, res, next) => {
    const data = await user_service_1.default.profileImage(req.body, req.user);
    return (0, response_1.successResponse)({ res, data });
});
router.patch("/profile-cover-image", (0, middleware_1.authentication)(), (0, multer_1.cloudFileUpload)({
    validation: multer_1.fileFieldValidation.image,
    storageApproach: enums_1.StorageApproachEnum.DISK
}).array("attachments", 2), async (req, res, next) => {
    const data = await user_service_1.default.profileCoverImages(req.files, req.user);
    return (0, response_1.successResponse)({ res, data });
});
router.get("/", (0, middleware_1.authentication)(), (0, middleware_1.authorization)(user_authorization_1.endpoint.profile), async (req, res, next) => {
    const data = await user_service_1.default.profile(req.user);
    return (0, response_1.successResponse)({ res, data });
});
router.get("/:userId", (0, middleware_1.authentication)(), async (req, res, next) => {
    const userId = req.params.userId;
    if (!mongoose_1.Types.ObjectId.isValid(userId)) {
        throw new exceptions_1.BadRequestException("Invalid userId format");
    }
    const data = await user_service_1.default.getProfile(userId);
    return (0, response_1.successResponse)({ res, data });
});
router.patch("/update-profile", (0, middleware_1.authentication)(), (0, middleware_1.validation)(user_validation_1.updateProfile), async (req, res, next) => {
    const data = await user_service_1.default.updateProfile(req.body, req.user);
    return (0, response_1.successResponse)({ res, data });
});
router.delete("/soft-delete", (0, middleware_1.authentication)(), (0, middleware_1.authorization)(user_authorization_1.endpoint.softDelete), async (req, res, next) => {
    await user_service_1.default.softDelete(req.user);
    return (0, response_1.successResponse)({ res, data: "Account deactivated successfully" });
});
router.delete("/hard-delete/:userId", (0, middleware_1.authentication)(), (0, middleware_1.authorization)(user_authorization_1.endpoint.hardDelete), async (req, res, next) => {
    const userId = req.params.userId;
    if (!mongoose_1.Types.ObjectId.isValid(userId)) {
        throw new exceptions_1.BadRequestException("Invalid userId format");
    }
    await user_service_1.default.hardDelete(new mongoose_1.Types.ObjectId(userId));
    return (0, response_1.successResponse)({ res, data: "Account permanently deleted" });
});
router.post("/rotate-token", (0, middleware_1.authentication)(enums_1.TokenTypeEnum.REFRESH), async (req, res, next) => {
    const credentials = await user_service_1.default.rotateToken(req.user, req.decoded, `${req.protocol}://${req.host}`);
    return (0, response_1.successResponse)({ res, status: 201, data: { ...credentials } });
});
router.post("/logout", (0, middleware_1.authentication)(), async (req, res, next) => {
    const status = await user_service_1.default.logout(req.body, req.user, req.decoded);
    return (0, response_1.successResponse)({ res, status });
});
router.delete("/", (0, middleware_1.authentication)(), async (req, res, next) => {
    const data = await user_service_1.default.deleteprofile(req.user);
    return (0, response_1.successResponse)({ res, data });
});
exports.default = router;
