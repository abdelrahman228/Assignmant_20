import { model, Schema } from "mongoose";
import { INotification } from "../../common/interfaces";

const notificationSchema = new Schema<INotification>({
    title: { type: String, required: true },
    body: { type: String, required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    receiver: { type: Schema.Types.ObjectId, ref: "User", required: true },
    isRead: { type: Boolean, default: false }
}, {
    timestamps: true,
    collection: "SOCIAL_MEDIA_NOTIFICATIONS"
})

notificationSchema.index({ receiver: 1, createdAt: -1 })
export const NotificationModel = model<INotification>('Notification', notificationSchema)