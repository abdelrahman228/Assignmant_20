"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationService = exports.NotificationService = void 0;
const firebase_admin_1 = __importDefault(require("firebase-admin"));
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const notification_repository_1 = require("../../DB/repository/notification.repository");
const redis_service_1 = require("./redis.service");
class NotificationService {
    client;
    notificationRepository;
    constructor() {
        var serviceAccount = JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.resolve)('./src/config/c45-app-firebase-adminsdk-fbsvc-4b77d89d5c.json')));
        this.client = firebase_admin_1.default.initializeApp({
            credential: firebase_admin_1.default.credential.cert(serviceAccount)
        });
        this.notificationRepository = new notification_repository_1.NotificationRepository();
    }
    async sendNotification({ token, data }) {
        return await this.client.messaging().send({ token, data });
    }
    async sendNotifications({ tokens, data }) {
        await Promise.allSettled(tokens.map(token => this.sendNotification({ token, data })));
    }
    async send({ title, body, sender, receiver, }) {
        const notification = await this.notificationRepository.createOne({
            title,
            body,
            sender,
            receiver
        });
        const tokens = await redis_service_1.redisService.getFCMs(receiver);
        if (tokens.length) {
            await this.sendNotifications({ tokens, data: { title, body } });
        }
        return notification;
    }
    async getMyNotifications(receiverId, pagination) {
        const [notifications, unreadCount] = await Promise.all([
            this.notificationRepository.findByReceiver(receiverId, pagination),
            this.notificationRepository.countUnread(receiverId)
        ]);
        return { notifications, unreadCount };
    }
    async markAsRead(notificationId, receiverId) {
        return await this.notificationRepository.markAsRead(notificationId, receiverId);
    }
    async markAllAsRead(receiverId) {
        return await this.notificationRepository.markAllAsRead(receiverId);
    }
}
exports.NotificationService = NotificationService;
exports.notificationService = new NotificationService();
