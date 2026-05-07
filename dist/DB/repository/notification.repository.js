"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationRepository = void 0;
const model_1 = require("../model");
class NotificationRepository {
    async createOne(data) {
        return await model_1.NotificationModel.create(data);
    }
    async findByReceiver(receiverId, { page = 1, limit = 10 }) {
        return await model_1.NotificationModel
            .find({ receiver: receiverId })
            .populate("sender", "username profilePictures")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);
    }
    async markAsRead(notificationId, receiverId) {
        return await model_1.NotificationModel.findOneAndUpdate({ _id: notificationId, receiver: receiverId }, { isRead: true }, { new: true });
    }
    async markAllAsRead(receiverId) {
        return await model_1.NotificationModel.updateMany({ receiver: receiverId, isRead: false }, { isRead: true });
    }
    async countUnread(receiverId) {
        return await model_1.NotificationModel.countDocuments({ receiver: receiverId, isRead: false });
    }
}
exports.NotificationRepository = NotificationRepository;
