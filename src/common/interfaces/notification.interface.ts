import { Types } from "mongoose";

export interface INotification {
    title: string;
    body: string;
    sender: Types.ObjectId;
    receiver: Types.ObjectId;
    isRead: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}