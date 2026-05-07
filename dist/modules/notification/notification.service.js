"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const notification_service_1 = require("../../common/services/notification.service");
class ModuleNotificationService {
    notification;
    constructor() {
        this.notification = notification_service_1.notificationService;
    }
    async getMyNotifications(receiverId, pagination) {
        return await this.notification.getMyNotifications(receiverId, pagination);
    }
    async markAsRead(notificationId, receiverId) {
        return await this.notification.markAsRead(notificationId, receiverId);
    }
    async markAllAsRead(receiverId) {
        return await this.notification.markAllAsRead(receiverId);
    }
}
exports.default = new ModuleNotificationService();
