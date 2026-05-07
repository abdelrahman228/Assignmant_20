import { NotificationModel } from "../model";
import { INotification } from "../../common/interfaces";
import { Types } from "mongoose";

export class NotificationRepository {
    
    async createOne(data: Partial<INotification>) {
        return await NotificationModel.create(data)
    }

    async findByReceiver(receiverId: Types.ObjectId, { page = 1, limit = 10 }: { page?: number, limit?: number }) {
        return await NotificationModel
            .find({ receiver: receiverId })
            .populate("sender", "username profilePictures")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
    }

    async markAsRead(notificationId: Types.ObjectId, receiverId: Types.ObjectId) {
        return await NotificationModel.findOneAndUpdate(
            { _id: notificationId, receiver: receiverId },
            { isRead: true },
            { new: true }
        )
    }

    async markAllAsRead(receiverId: Types.ObjectId) {
        return await NotificationModel.updateMany(
            { receiver: receiverId, isRead: false },
            { isRead: true }
        )
    }

    async countUnread(receiverId: Types.ObjectId) {
        return await NotificationModel.countDocuments({ receiver: receiverId, isRead: false })
    }
    
}
