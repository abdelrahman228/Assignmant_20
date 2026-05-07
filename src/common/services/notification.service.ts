// common/services/notification.service.ts
import admin from 'firebase-admin';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NotificationRepository } from "../../DB/repository/notification.repository";
import { Types } from "mongoose";
import { redisService } from "./redis.service";

export class NotificationService {
    private client: admin.app.App;
    private readonly notificationRepository: NotificationRepository

    constructor() {
        var serviceAccount = JSON.parse(readFileSync(resolve('./src/config/c45-app-firebase-adminsdk-fbsvc-4b77d89d5c.json')) as unknown as string);
        this.client = admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
        this.notificationRepository = new NotificationRepository()
    }

    // FCM
    async sendNotification({ token, data }: { token: string, data: { title: string, body: string } }) {
        return await this.client.messaging().send({ token, data });
    }

    async sendNotifications({ tokens, data }: { tokens: string[], data: { title: string, body: string } }) {
        await Promise.allSettled(tokens.map(token => this.sendNotification({ token, data })))
    }

    // DB + FCM
    async send({
        title,
        body,
        sender,
        receiver,
    }: {
        title: string,
        body: string,
        sender: Types.ObjectId,
        receiver: Types.ObjectId,
    }) {
        const notification = await this.notificationRepository.createOne({
            title,
            body,
            sender,
            receiver
        })

        const tokens = await redisService.getFCMs(receiver)
        if (tokens.length) {
            await this.sendNotifications({ tokens, data: { title, body } })
        }

        return notification
    }

    async getMyNotifications(receiverId: Types.ObjectId, pagination: { page?: number, limit?: number }) {
        const [notifications, unreadCount] = await Promise.all([
            this.notificationRepository.findByReceiver(receiverId, pagination),
            this.notificationRepository.countUnread(receiverId)
        ])
        return { notifications, unreadCount }
    }

    async markAsRead(notificationId: Types.ObjectId, receiverId: Types.ObjectId) {
        return await this.notificationRepository.markAsRead(notificationId, receiverId)
    }

    async markAllAsRead(receiverId: Types.ObjectId) {
        return await this.notificationRepository.markAllAsRead(receiverId)
    }
}

export const notificationService = new NotificationService()