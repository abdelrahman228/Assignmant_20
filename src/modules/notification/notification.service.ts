import { Types } from "mongoose";
import { NotificationService, notificationService } from "../../common/services/notification.service";

class ModuleNotificationService {
    private readonly notification: NotificationService

    constructor() {
        this.notification = notificationService
    }

    async getMyNotifications(receiverId: Types.ObjectId, pagination: { page?: number, limit?: number }) {
        return await this.notification.getMyNotifications(receiverId, pagination)
    }

    async markAsRead(notificationId: Types.ObjectId, receiverId: Types.ObjectId) {
        return await this.notification.markAsRead(notificationId, receiverId)
    }

    async markAllAsRead(receiverId: Types.ObjectId) {
        return await this.notification.markAllAsRead(receiverId)
    }
}

export default new ModuleNotificationService()